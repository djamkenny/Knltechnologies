/**
 * Server-only AI routing for KNL Studio.
 * Each job (text, image, video) is routed per user: their own encrypted provider key,
 * or KnL AI (Lovable AI Gateway). Non-admins on KnL AI pay with USD Studio credits.
 */
import { storeAsset } from "@/lib/marketing.server";
import { studioProviders, type StudioJob, type StudioProvider } from "@/lib/studio-credits";

export type StudioProviderId = StudioProvider;
export type StudioAI =
  | { kind: "lovable"; userId: string; billed: boolean }
  | { kind: "own"; userId: string; provider: StudioProvider; key: string };
type Own = Extract<StudioAI, { kind: "own" }>;

const GEMINI = "https://generativelanguage.googleapis.com/v1beta";
const OPENAI = "https://api.openai.com/v1";

// ---------- key encryption (AES-GCM, WebCrypto works on workerd) ----------
async function aesKey(): Promise<CryptoKey> {
  const secret = process.env["STUDIO_KEY_SECRET"];
  if (!secret) throw new Error("Studio key storage is not configured.");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}
const b64 = (bytes: Uint8Array) => {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const b64url = (bytes: Uint8Array) => b64(bytes).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

export async function encryptKey(plain: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(), new TextEncoder().encode(plain)));
  return `${b64(iv)}.${b64(enc)}`;
}
export async function decryptKey(cipher: string): Promise<string> {
  const [iv, data] = cipher.split(".");
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv!) }, await aesKey(), unb64(data!));
  return new TextDecoder().decode(plain);
}

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

async function ownKeys(userId: string): Promise<Partial<Record<StudioProvider, string>>> {
  const { data } = await (await admin()).from("studio_provider_keys").select("provider, ciphertext").eq("owner_id", userId);
  const out: Partial<Record<StudioProvider, string>> = {};
  for (const row of data ?? []) {
    const v = await decryptKey(row.ciphertext).catch(() => "");
    if (v) out[row.provider as StudioProvider] = v;
  }
  return out;
}

export async function getOwnKey(userId: string, provider: StudioProvider): Promise<Own> {
  const key = (await ownKeys(userId))[provider];
  if (!key) throw new Error(`Your ${provider} key is missing. Add it again in Studio → Account.`);
  return { kind: "own", userId, provider, key };
}

/** Decide which AI route a caller uses for one job. */
export async function resolveStudioAI(userId: string, isAdmin: boolean, job: StudioJob = "text"): Promise<StudioAI> {
  if (isAdmin) return { kind: "lovable", userId, billed: false };
  const sb = await admin();
  const { data: pref } = await sb.from("studio_preferences").select("*").eq("user_id", userId).maybeSingle();
  const choice = (pref?.[`${job}_provider` as "text_provider"] as string | undefined) ?? "auto";
  if (choice === "knl") return { kind: "lovable", userId, billed: true };
  const keys = await ownKeys(userId);
  const { data: w } = await sb.from("studio_wallets").select("pass_until").eq("user_id", userId).maybeSingle();
  const passOk = !!w?.pass_until && new Date(w.pass_until).getTime() > Date.now();
  if (choice !== "auto") {
    if (!passOk) throw new Error("Using your own API keys needs the $10 monthly Studio pass. Buy it in Studio → Account, or switch this step to KnL AI.");
    const p = choice as StudioProvider;
    if (!keys[p]) throw new Error(`You chose ${p} for this step but haven't saved its key. Add it in Studio → Account, or switch to KnL AI.`);
    return { kind: "own", userId, provider: p, key: keys[p]! };
  }
  if (passOk) for (const p of studioProviders) if (p.jobs.includes(job) && keys[p.id]) return { kind: "own", userId, provider: p.id, key: keys[p.id]! };
  return { kind: "lovable", userId, billed: true };
}

export async function logUsage(userId: string, kind: string, provider: string, status: string, detail?: string) {
  const sb = await admin();
  await sb.from("studio_usage").insert({ owner_id: userId, kind, provider, status, detail: detail?.slice(0, 300) ?? null });
}

function providerError(name: string, status: number, body: string): Error {
  let msg = body.slice(0, 200);
  try {
    const j = JSON.parse(body) as { error?: { message?: string } | string; message?: string; detail?: string; failure?: string };
    msg = (typeof j.error === "string" ? j.error : j.error?.message) ?? j.message ?? j.detail ?? j.failure ?? msg;
  } catch { /* not json */ }
  if (status === 401 || status === 403) return new Error(`Your ${name} key was rejected: ${msg}`);
  if (status === 429) return new Error(`Your ${name} account is rate-limited or out of quota: ${msg}`);
  if (status === 402) return new Error(`Your ${name} account is out of credit: ${msg}`);
  return new Error(`${name} error (${status}): ${msg}`);
}
async function check(name: string, res: Response): Promise<string> {
  const body = await res.text();
  if (!res.ok) throw providerError(name, res.status, body);
  return body;
}

// ---------- Kling JWT ----------
async function klingToken(key: string): Promise<string> {
  const [access, secret] = key.split(":");
  if (!access || !secret) throw new Error("Kling needs both the access key and secret key.");
  const enc = new TextEncoder();
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const body = b64url(enc.encode(JSON.stringify({ iss: access, exp: now + 1800, nbf: now - 5 })));
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(`${head}.${body}`)));
  return `${head}.${body}.${b64url(sig)}`;
}
const KLING = "https://api-singapore.klingai.com/v1";
const RUNWAY = "https://api.dev.runwayml.com/v1";
const runwayHeaders = (key: string) => ({ Authorization: `Bearer ${key}`, "X-Runway-Version": "2024-11-06", "Content-Type": "application/json" });
const LUMA = "https://api.lumalabs.ai/dream-machine/v1";

// ---------- key test ----------
/** Returns true when the key was verified live, false when only its format could be checked. */
export async function testProviderKey(provider: StudioProvider, key: string): Promise<boolean> {
  switch (provider) {
    case "gemini": await check("Gemini", await fetch(`${GEMINI}/models?pageSize=1`, { headers: { "x-goog-api-key": key } })); return true;
    case "openai": await check("OpenAI", await fetch(`${OPENAI}/models`, { headers: { Authorization: `Bearer ${key}` } })); return true;
    case "anthropic": await check("Anthropic", await fetch("https://api.anthropic.com/v1/models", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } })); return true;
    case "stability": await check("Stability", await fetch("https://api.stability.ai/v1/user/account", { headers: { Authorization: `Bearer ${key}` } })); return true;
    case "runway": await check("Runway", await fetch(`${RUNWAY}/organization`, { headers: runwayHeaders(key) })); return true;
    case "luma": await check("Luma", await fetch(`${LUMA}/generations?limit=1`, { headers: { Authorization: `Bearer ${key}` } })); return true;
    case "kling": await klingToken(key); return false;
    default: return false; // fal, ideogram: no free check endpoint
  }
}

// ---------- text ----------
export async function ownText(ai: Own, system: string, prompt: string): Promise<string> {
  if (ai.provider === "gemini") {
    const body = await check("Gemini", await fetch(`${GEMINI}/models/gemini-2.5-flash:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": ai.key, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    }));
    const j = JSON.parse(body) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    return j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  }
  if (ai.provider === "anthropic") {
    const body = await check("Anthropic", await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": ai.key, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
      body: JSON.stringify({ model: "claude-sonnet-4-5", max_tokens: 12000, system: `${system} Reply with one JSON object only.`, messages: [{ role: "user", content: prompt }] }),
    }));
    const j = JSON.parse(body) as { content?: { type: string; text?: string }[] };
    return j.content?.filter((c) => c.type === "text").map((c) => c.text ?? "").join("") ?? "";
  }
  if (ai.provider === "openai") {
    const body = await check("OpenAI", await fetch(`${OPENAI}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ai.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4.1",
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: `${system} Respond in json.` }, { role: "user", content: prompt }],
      }),
    }));
    return (JSON.parse(body) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content ?? "";
  }
  throw new Error("This service can't write stories. Pick Gemini, OpenAI or Claude for writing.");
}

// ---------- images ----------
async function absUrl(url: string) {
  const { SITE_URL } = await import("@/lib/site");
  return url.startsWith("http") || url.startsWith("data:") ? url : `${SITE_URL}${url}`;
}
async function readImage(url: string): Promise<{ data: string; mime: string } | null> {
  const res = await fetch(await absUrl(url)).catch(() => null);
  if (!res?.ok) return null;
  const mime = res.headers.get("content-type")?.split(";")[0] || "image/png";
  return { data: b64(new Uint8Array(await res.arrayBuffer())), mime };
}
async function saveRemote(url: string, userId: string, ext: "png" | "mp4", mime: string, headers?: Record<string, string>) {
  const file = await fetch(url, headers ? { headers } : undefined);
  if (!file.ok) throw new Error("The finished file could not be downloaded.");
  const saved = await storeAsset(await file.arrayBuffer(), `studio/${userId}/${crypto.randomUUID()}.${ext}`, mime);
  if (!saved) throw new Error("The file could not be saved.");
  return saved;
}

export async function ownImage(ai: Own, prompt: string, reference?: string): Promise<string> {
  let encoded = "";
  if (ai.provider === "gemini") {
    const ref = reference ? await readImage(reference) : null;
    const parts: Record<string, unknown>[] = [{ text: prompt }];
    if (ref) parts.push({ inlineData: { mimeType: ref.mime, data: ref.data } });
    const body = await check("Gemini", await fetch(`${GEMINI}/models/gemini-2.5-flash-image:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": ai.key, "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["IMAGE", "TEXT"] } }),
    }));
    const j = JSON.parse(body) as { candidates?: { content?: { parts?: { inlineData?: { data?: string } }[] } }[] };
    encoded = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData?.data ?? "";
  } else if (ai.provider === "openai") {
    const ref = reference ? await readImage(reference) : null;
    let res: Response;
    if (ref) {
      const form = new FormData();
      form.append("model", "gpt-image-1");
      form.append("prompt", prompt);
      form.append("image", new File([unb64(ref.data)], "ref.png", { type: ref.mime }));
      res = await fetch(`${OPENAI}/images/edits`, { method: "POST", headers: { Authorization: `Bearer ${ai.key}` }, body: form });
    } else {
      res = await fetch(`${OPENAI}/images/generations`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ai.key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "gpt-image-1", prompt, size: "1536x1024" }),
      });
    }
    encoded = (JSON.parse(await check("OpenAI", res)) as { data?: { b64_json?: string }[] }).data?.[0]?.b64_json ?? "";
  } else if (ai.provider === "stability") {
    const form = new FormData();
    form.append("prompt", prompt.slice(0, 9000));
    form.append("aspect_ratio", "16:9");
    form.append("output_format", "png");
    const body = await check("Stability", await fetch("https://api.stability.ai/v2beta/stable-image/generate/core", {
      method: "POST", headers: { Authorization: `Bearer ${ai.key}`, Accept: "application/json" }, body: form,
    }));
    encoded = (JSON.parse(body) as { image?: string }).image ?? "";
  } else if (ai.provider === "fal") {
    const body = await check("Flux", await fetch("https://fal.run/fal-ai/flux/dev", {
      method: "POST",
      headers: { Authorization: `Key ${ai.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: prompt.slice(0, 4000), image_size: "landscape_16_9" }),
    }));
    const url = (JSON.parse(body) as { images?: { url?: string }[] }).images?.[0]?.url;
    if (!url) throw new Error("Flux returned no image.");
    return saveRemote(url, ai.userId, "png", "image/png");
  } else if (ai.provider === "ideogram") {
    const form = new FormData();
    form.append("prompt", prompt.slice(0, 4000));
    form.append("aspect_ratio", "16x9");
    const body = await check("Ideogram", await fetch("https://api.ideogram.ai/v1/ideogram-v3/generate", {
      method: "POST", headers: { "Api-Key": ai.key }, body: form,
    }));
    const url = (JSON.parse(body) as { data?: { url?: string }[] }).data?.[0]?.url;
    if (!url) throw new Error("Ideogram returned no image.");
    return saveRemote(url, ai.userId, "png", "image/png");
  } else {
    throw new Error("This service can't make images. Pick an image service in Studio → Account.");
  }
  if (!encoded) throw new Error("The image provider returned no image.");
  const url = await storeAsset(unb64(encoded).buffer as ArrayBuffer, `studio/${ai.userId}/${crypto.randomUUID()}.png`, "image/png");
  if (!url) throw new Error("The generated frame could not be saved.");
  return url;
}

// ---------- video ----------
export async function ownStartVideo(ai: Own, prompt: string, opts: { imageUrl?: string | undefined; aspect: "16:9" | "9:16" }): Promise<string> {
  const portrait = opts.aspect === "9:16";
  if (ai.provider === "gemini") {
    const ref = opts.imageUrl ? await readImage(opts.imageUrl) : null;
    const instance: Record<string, unknown> = { prompt };
    if (ref) instance["image"] = { bytesBase64Encoded: ref.data, mimeType: ref.mime };
    const body = await check("Gemini", await fetch(`${GEMINI}/models/veo-3.0-generate-001:predictLongRunning`, {
      method: "POST",
      headers: { "x-goog-api-key": ai.key, "Content-Type": "application/json" },
      body: JSON.stringify({ instances: [instance], parameters: { aspectRatio: opts.aspect } }),
    }));
    const name = (JSON.parse(body) as { name?: string }).name;
    if (!name) throw new Error("Veo did not return a job.");
    return `veo:${name}`;
  }
  if (ai.provider === "runway") {
    if (!opts.imageUrl) throw new Error("Runway needs an approved story frame for this shot.");
    const body = await check("Runway", await fetch(`${RUNWAY}/image_to_video`, {
      method: "POST", headers: runwayHeaders(ai.key),
      body: JSON.stringify({ model: "gen4_turbo", promptImage: await absUrl(opts.imageUrl), promptText: prompt.slice(0, 1000), ratio: portrait ? "720:1280" : "1280:720", duration: 5 }),
    }));
    const id = (JSON.parse(body) as { id?: string }).id;
    if (!id) throw new Error("Runway did not return a job.");
    return `runway:${id}`;
  }
  if (ai.provider === "luma") {
    const payload: Record<string, unknown> = { prompt: prompt.slice(0, 5000), model: "ray-2", aspect_ratio: opts.aspect };
    if (opts.imageUrl) payload["keyframes"] = { frame0: { type: "image", url: await absUrl(opts.imageUrl) } };
    const body = await check("Luma", await fetch(`${LUMA}/generations`, {
      method: "POST", headers: { Authorization: `Bearer ${ai.key}`, "Content-Type": "application/json" }, body: JSON.stringify(payload),
    }));
    const id = (JSON.parse(body) as { id?: string }).id;
    if (!id) throw new Error("Luma did not return a job.");
    return `luma:${id}`;
  }
  if (ai.provider === "kling") {
    const mode = opts.imageUrl ? "image2video" : "text2video";
    const payload: Record<string, unknown> = { model_name: "kling-v2-1", prompt: prompt.slice(0, 2500), duration: "5", aspect_ratio: opts.aspect };
    if (opts.imageUrl) { const ref = await readImage(opts.imageUrl); if (ref) payload["image"] = ref.data; }
    const body = await check("Kling", await fetch(`${KLING}/videos/${mode}`, {
      method: "POST", headers: { Authorization: `Bearer ${await klingToken(ai.key)}`, "Content-Type": "application/json" }, body: JSON.stringify(payload),
    }));
    const id = (JSON.parse(body) as { data?: { task_id?: string } }).data?.task_id;
    if (!id) throw new Error("Kling did not return a job.");
    return `kling:${mode}:${id}`;
  }
  throw new Error("This service can't make video. Pick Gemini Veo, Runway, Luma or Kling in Studio → Account.");
}

/** Which own provider a job id belongs to, or null for KnL AI jobs. */
export function jobProvider(job: string): StudioProvider | null {
  if (job.startsWith("veo:")) return "gemini";
  if (job.startsWith("runway:")) return "runway";
  if (job.startsWith("luma:")) return "luma";
  if (job.startsWith("kling:")) return "kling";
  return null;
}

type Poll = { status: string; url?: string; error?: string };
export async function ownPollVideo(ai: Own, job: string): Promise<Poll> {
  try {
    if (ai.provider === "gemini") {
      const op = JSON.parse(await check("Gemini", await fetch(`${GEMINI}/${job.slice(4)}`, { headers: { "x-goog-api-key": ai.key } }))) as {
        done?: boolean; error?: { message?: string };
        response?: { generateVideoResponse?: { generatedSamples?: { video?: { uri?: string } }[] } };
      };
      if (!op.done) return { status: "in_progress" };
      if (op.error) return { status: "failed", error: op.error.message ?? "Veo failed." };
      const uri = op.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
      if (!uri) return { status: "failed", error: "Veo returned no video (it may have been filtered)." };
      return { status: "completed", url: await saveRemote(uri, ai.userId, "mp4", "video/mp4", { "x-goog-api-key": ai.key }) };
    }
    if (ai.provider === "runway") {
      const t = JSON.parse(await check("Runway", await fetch(`${RUNWAY}/tasks/${job.slice(7)}`, { headers: runwayHeaders(ai.key) }))) as { status?: string; output?: string[]; failure?: string };
      if (t.status === "FAILED" || t.status === "CANCELLED") return { status: "failed", error: t.failure ?? "Runway failed." };
      if (t.status !== "SUCCEEDED" || !t.output?.[0]) return { status: "in_progress" };
      return { status: "completed", url: await saveRemote(t.output[0], ai.userId, "mp4", "video/mp4") };
    }
    if (ai.provider === "luma") {
      const g = JSON.parse(await check("Luma", await fetch(`${LUMA}/generations/${job.slice(5)}`, { headers: { Authorization: `Bearer ${ai.key}` } }))) as { state?: string; failure_reason?: string; assets?: { video?: string } };
      if (g.state === "failed") return { status: "failed", error: g.failure_reason ?? "Luma failed." };
      if (g.state !== "completed" || !g.assets?.video) return { status: "in_progress" };
      return { status: "completed", url: await saveRemote(g.assets.video, ai.userId, "mp4", "video/mp4") };
    }
    if (ai.provider === "kling") {
      const [, mode, id] = job.split(":");
      const k = JSON.parse(await check("Kling", await fetch(`${KLING}/videos/${mode}/${id}`, { headers: { Authorization: `Bearer ${await klingToken(ai.key)}` } }))) as {
        data?: { task_status?: string; task_status_msg?: string; task_result?: { videos?: { url?: string }[] } };
      };
      if (k.data?.task_status === "failed") return { status: "failed", error: k.data.task_status_msg ?? "Kling failed." };
      const url = k.data?.task_result?.videos?.[0]?.url;
      if (k.data?.task_status !== "succeed" || !url) return { status: "in_progress" };
      return { status: "completed", url: await saveRemote(url, ai.userId, "mp4", "video/mp4") };
    }
    return { status: "failed", error: "Unknown render." };
  } catch (e) {
    return { status: "failed", error: e instanceof Error ? e.message : "The render failed." };
  }
}

// ---------- Studio credit wallet ----------
export async function chargeStudio(ai: StudioAI, job: StudioJob, ref?: string): Promise<void> {
  if (ai.kind !== "lovable" || !ai.billed) return;
  const { studioCosts, studioJobLabel } = await import("@/lib/studio-credits");
  const { data, error } = await (await admin()).rpc("studio_credits_spend", { _user: ai.userId, _amount: studioCosts[job], _reason: studioJobLabel[job], _ref: ref ?? "" });
  if (error) throw new Error("Could not check your Studio credits. Please try again.");
  if (!data) throw new Error(`Not enough Studio credits — ${studioJobLabel[job]} costs ${studioCosts[job]}. Buy credits in Studio → Account, or add your own key.`);
}
export async function refundStudio(ai: StudioAI, job: StudioJob, ref?: string): Promise<void> {
  if (ai.kind !== "lovable" || !ai.billed) return;
  const { studioCosts, studioJobLabel } = await import("@/lib/studio-credits");
  await (await admin()).rpc("studio_credits_add", { _user: ai.userId, _amount: studioCosts[job], _reason: `Refund: ${studioJobLabel[job]} failed`, _ref: ref ?? "" });
}
