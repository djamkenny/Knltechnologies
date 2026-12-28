/**
 * Server-only routing for platform AI generation (marketing, social, Business OS,
 * email). The admin chooses in /admin/ai whether calls use KnL's own business API
 * keys or the Lovable AI Gateway. Keys are AES-GCM encrypted, service-role only.
 */
import { decryptKey } from "@/lib/studio-providers.server";

export type AiTextProvider = "openai" | "gemini" | "anthropic";
export type AiImageProvider = "none" | "openai" | "gemini";
export type AiMode = "lovable" | "own" | "own_fallback";

export const TEXT_BASE: Record<AiTextProvider, string> = {
  openai: "https://api.openai.com/v1",
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai",
  anthropic: "https://api.anthropic.com/v1",
};
export const DEFAULT_TEXT_MODEL: Record<AiTextProvider, string> = {
  openai: "gpt-4o-mini",
  gemini: "gemini-2.5-flash",
  anthropic: "claude-sonnet-4-5",
};

export interface AiSettings {
  mode: AiMode;
  textProvider: AiTextProvider;
  textModel: string;
  imageProvider: AiImageProvider;
}

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export async function loadAiSettings(): Promise<AiSettings> {
  const { data } = await (await admin()).from("ai_business_settings" as never).select("*").eq("id", 1).maybeSingle();
  const r = (data ?? {}) as Record<string, string>;
  return {
    mode: (r["mode"] as AiMode) ?? "lovable",
    textProvider: (r["text_provider"] as AiTextProvider) ?? "openai",
    textModel: r["text_model"] ?? "",
    imageProvider: (r["image_provider"] as AiImageProvider) ?? "none",
  };
}

export async function loadAiKey(provider: string): Promise<string | null> {
  const { data } = await (await admin()).from("ai_business_keys" as never).select("ciphertext").eq("provider", provider).maybeSingle();
  const c = (data as { ciphertext?: string } | null)?.ciphertext;
  if (!c) return null;
  return (await decryptKey(c).catch(() => "")) || null;
}

export interface OwnText { provider: AiTextProvider; baseURL: string; apiKey: string; model: string }

/** Own text route, or null to use the Lovable gateway. Throws in strict mode when no key is saved. */
export async function resolveOwnText(): Promise<OwnText | null> {
  const s = await loadAiSettings();
  if (s.mode === "lovable") return null;
  const key = await loadAiKey(s.textProvider);
  if (!key) {
    if (s.mode === "own") throw new Error(`Business AI is set to your own keys, but no ${s.textProvider} key is saved. Add it in Admin → AI & APIs.`);
    return null;
  }
  return { provider: s.textProvider, baseURL: TEXT_BASE[s.textProvider], apiKey: key, model: s.textModel || DEFAULT_TEXT_MODEL[s.textProvider] };
}

/** AI SDK model for the own route, or null for the gateway. */
export async function ownSdkModel() {
  const own = await resolveOwnText();
  if (!own) return null;
  const { createOpenAI } = await import("@ai-sdk/openai");
  return createOpenAI({ baseURL: own.baseURL, apiKey: own.apiKey }).chat(own.model);
}

function friendly(name: string, status: number, body: string): Error {
  if (status === 401 || status === 403) return new Error(`Your ${name} key was rejected. Check it in Admin → AI & APIs.`);
  if (status === 429) return new Error(`Your ${name} account is rate-limited or out of quota.`);
  if (status === 402) return new Error(`Your ${name} account is out of credit.`);
  return new Error(`${name} error (${status}). ${body.slice(0, 160)}`);
}

export async function ownChatWith(own: OwnText, system: string, user: string): Promise<string> {
  const res = await fetch(`${own.baseURL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${own.apiKey}` },
    body: JSON.stringify({ model: own.model, messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
  });
  const body = await res.text();
  if (!res.ok) throw friendly(own.provider, res.status, body);
  const j = JSON.parse(body) as { choices?: { message?: { content?: string } }[] };
  return j.choices?.[0]?.message?.content ?? "";
}

/** Chat on the own route; null means "use the gateway". */
export async function ownChat(system: string, user: string): Promise<string | null> {
  const own = await resolveOwnText();
  return own ? ownChatWith(own, system, user) : null;
}

/**
 * Own image route. Returns base64 PNG, or null to use the gateway.
 * `refs` are data: URLs of reference photos.
 */
export async function ownImage(prompt: string, refs: string[]): Promise<string | null> {
  const s = await loadAiSettings();
  if (s.mode === "lovable") return null;
  const provider = s.imageProvider;
  const key = provider === "none" ? null : await loadAiKey(provider);
  if (!key) {
    if (s.mode === "own") throw new Error("Business AI is set to your own keys, but no image provider key is chosen. Set one in Admin → AI & APIs.");
    return null;
  }
  if (provider === "gemini") {
    const parts: Record<string, unknown>[] = [{ text: prompt }];
    for (const r of refs) {
      const m = /^data:([^;]+);base64,(.+)$/.exec(r);
      if (m) parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
    }
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ["IMAGE", "TEXT"] } }),
    });
    const body = await res.text();
    if (!res.ok) throw friendly("Gemini", res.status, body);
    const j = JSON.parse(body) as { candidates?: { content?: { parts?: { inlineData?: { data?: string } }[] } }[] };
    const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData?.data;
    if (!img) throw new Error("Gemini returned no image. Try again.");
    return img;
  }
  // OpenAI
  let res: Response;
  if (refs.length) {
    const form = new FormData();
    form.append("model", "gpt-image-1");
    form.append("prompt", prompt);
    for (const [i, r] of refs.slice(0, 4).entries()) {
      const blob = await (await fetch(r)).blob();
      form.append("image[]", blob, `ref${i}.png`);
    }
    res = await fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form });
  } else {
    res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: "gpt-image-1", prompt, size: "1024x1024" }),
    });
  }
  const body = await res.text();
  if (!res.ok) throw friendly("OpenAI", res.status, body);
  const b64 = (JSON.parse(body) as { data?: { b64_json?: string }[] }).data?.[0]?.b64_json;
  if (!b64) throw new Error("OpenAI returned no image. Try again.");
  return b64;
}

/** Light 1-call check that a key works. */
export async function testAiKey(provider: string, key: string): Promise<string | null> {
  try {
    if (provider === "anthropic") {
      const r = await fetch("https://api.anthropic.com/v1/models", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } });
      return r.ok ? null : `Anthropic rejected the key (${r.status}).`;
    }
    if (provider === "gemini") {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models", { headers: { "x-goog-api-key": key } });
      return r.ok ? null : `Gemini rejected the key (${r.status}).`;
    }
    const r = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${key}` } });
    return r.ok ? null : `OpenAI rejected the key (${r.status}).`;
  } catch (e) {
    return (e as Error).message;
  }
}
