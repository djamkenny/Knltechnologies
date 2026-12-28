import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Daily per-business generation limits, keeping AI spend predictable. */
const DAILY = { text: 30, image: 10, video: 3 } as const;

export interface OsCharacter { id: string; name: string; description: string; image_url: string | null; created_at: string }
export interface OsContentItem {
  id: string; kind: "text" | "image" | "video"; content_type: string; character_id: string | null;
  product: string; message: string; price: string; style: string; length: string; background: string;
  caption: string | null; image_url: string | null; video_url: string | null; status: string; error: string | null;
  scheduled_for: string | null; created_at: string;
}

async function partnerOf(supabase: unknown, userId: string): Promise<string> {
  const { assertUserModule } = await import("./business-modules.server");
  await assertUserModule(supabase as never,userId,"content");
  const { resolveCallerScope } = await import("@/lib/account-scope.server");
  const scope = await resolveCallerScope(supabase, userId);
  if (!scope.partnerId) throw new Error("No business is linked to your account yet.");
  return scope.partnerId;
}

async function writeCaption(prompt: string): Promise<string> {
  const { ownSdkModel } = await import("@/lib/ai-routing.server");
  const own = await ownSdkModel();
  const apiKey = process.env["LOVABLE_API_KEY"] ?? "";
  if (!own && !apiKey) throw new Error("The AI service is not configured.");
  const { createOpenAI } = await import("@ai-sdk/openai");
  const { streamText } = await import("ai");
  const provider = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey, headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
  try {
    const result = streamText({
      model: own ?? provider.responses("openai/gpt-6-astra"),
      system: "You write short, persuasive social media content for small businesses in Ghana. Use the facts given exactly; never invent prices or claims. Plain text, a few relevant hashtags at the end.",
      prompt,
      providerOptions: own ? {} : { openai: { forceReasoning: true, reasoningEffort: "low", reasoningSummary: "auto", store: false, include: ["reasoning.encrypted_content"] } },
    });
    return (await result.text).trim();
  } catch (e) {
    const msg = String((e as Error).message);
    if (msg.includes("402")) throw new Error("AI credits have run out. Please top up to keep generating.");
    if (msg.includes("429")) throw new Error("Too many requests right now — try again in a minute.");
    throw new Error("The AI writer is unavailable. Try again.");
  }
}

export const getOsContent = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const partnerId = await partnerOf(context.supabase, context.userId);
    const sb = context.supabase;
    const [b, c, i] = await Promise.all([
      sb.from("brand_profiles").select("brand_name, tagline, tone, voice, audience, default_cta, value_props").eq("partner_id", partnerId).maybeSingle(),
      sb.from("os_brand_characters").select("*").eq("partner_id", partnerId).order("created_at"),
      sb.from("os_content").select("*").eq("partner_id", partnerId).order("created_at", { ascending: false }).limit(60),
    ]);
    return {
      brand: (b.data ?? null) as Record<string, string> | null,
      characters: (c.data ?? []) as OsCharacter[],
      items: (i.data ?? []) as OsContentItem[],
      limits: DAILY,
    };
  });

export const createOsCharacter = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    name: z.string().trim().min(2).max(60),
    description: z.string().trim().min(10).max(600),
    photo: z.string().max(8_000_000).default(""), // data URL of an uploaded photo
  }).parse(i))
  .handler(async ({ data, context }) => {
    const partnerId = await partnerOf(context.supabase, context.userId);
    const { storeAsset, generatePromoImage } = await import("@/lib/marketing.server");
    let image: string | null = null;
    if (data.photo.startsWith("data:image/")) {
      const [, mime, b64] = data.photo.match(/^data:([^;]+);base64,(.*)$/) ?? [];
      if (!b64) return { ok: false, error: "That photo could not be read." };
      const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
      image = await storeAsset(bytes.buffer as ArrayBuffer, `${partnerId}/characters/${crypto.randomUUID()}.${mime?.split("/")[1] ?? "jpg"}`, mime ?? "image/jpeg");
    } else {
      const r = await generatePromoImage(`Brand model portrait for a fashion/retail brand. ${data.description}. Head-and-shoulders, studio lighting, clean background, no text.`, partnerId);
      if (!r.ok) return { ok: false, error: r.error ?? "Could not create the character image." };
      image = r.url ?? null;
    }
    const { data: row, error } = await context.supabase.from("os_brand_characters")
      .insert({ partner_id: partnerId, name: data.name, description: data.description, image_url: image }).select("id").single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, error: null, id: row.id as string };
  });

export const deleteOsCharacter = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("os_brand_characters").delete().eq("id", data.id);
    return { ok: !error, error: error?.message ?? null };
  });

export const generateOsContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    kind: z.enum(["text", "image", "video"]),
    content_type: z.string().max(40),
    character_id: z.string().uuid().nullable().default(null),
    product: z.string().trim().min(2).max(120),
    message: z.string().trim().min(5).max(400),
    price: z.string().max(40).default(""),
    style: z.string().max(40).default(""),
    length: z.string().max(20).default("8 seconds"),
    background: z.string().max(40).default(""),
  }).parse(i))
  .handler(async ({ data, context }) => {
    const partnerId = await partnerOf(context.supabase, context.userId);
    const sb = context.supabase;
    const since = new Date(Date.now() - 86_400_000).toISOString();
    const { count } = await sb.from("os_content").select("id", { count: "exact", head: true })
      .eq("partner_id", partnerId).eq("kind", data.kind).gte("created_at", since);
    if ((count ?? 0) >= DAILY[data.kind]) return { ok: false, error: `Daily limit reached (${DAILY[data.kind]} ${data.kind} generations per day).` };
    const { chargeCredits, refundCredits } = await import("@/lib/credits.server");
    const short = await chargeCredits(partnerId, data.kind, "os_content");
    if (short) return { ok: false, error: short };

    const [{ data: brand }, { data: ch }] = await Promise.all([
      sb.from("brand_profiles").select("brand_name, tagline, tone, audience, default_cta").eq("partner_id", partnerId).maybeSingle(),
      data.character_id ? sb.from("os_brand_characters").select("name, description, image_url").eq("id", data.character_id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    const b = (brand ?? {}) as Record<string, string | null>;
    const facts = [
      `Brand: ${b["brand_name"] || "our shop"}${b["tagline"] ? ` — ${b["tagline"]}` : ""}`,
      `Product: ${data.product}`, `Key message: ${data.message}`,
      data.price && `Price: ${data.price}`, data.style && `Style: ${data.style}`,
      b["audience"] && `Audience: ${b["audience"]}`, `Call to action: ${b["default_cta"] || "Order on WhatsApp today"}`,
    ].filter(Boolean).join("\n");

    const { data: row, error } = await sb.from("os_content").insert({
      partner_id: partnerId, kind: data.kind, content_type: data.content_type, character_id: data.character_id,
      product: data.product, message: data.message, price: data.price, style: data.style, length: data.length, background: data.background,
    }).select("id").single();
    if (error) { await refundCredits(partnerId, data.kind); return { ok: false, error: error.message }; }
    const id = row.id as string;
    const fail = async (msg: string) => { await refundCredits(partnerId, data.kind, id); await sb.from("os_content").update({ status: "failed", error: msg }).eq("id", id); return { ok: false, error: msg, id }; };

    try {
      const ask = data.kind === "video"
        ? `Write the post caption for a ${data.length} short video, then a line "SCRIPT:" with 3 short scene directions.\n${facts}`
        : `Write an engaging post caption.\n${facts}`;
      const caption = await writeCaption(ask);
      const { generatePromoImage, startPromoVideo } = await import("@/lib/marketing.server");
      const character = ch as { name: string; description: string; image_url: string | null } | null;
      const who = character ? ` Featuring the brand model ${character.name}: ${character.description}, identical face and look to the reference.` : "";
      const visual = `${data.product}. ${data.message}.${data.price ? ` Price badge "${data.price}".` : ""} Style: ${data.style}. Background: ${data.background}.${who}`;

      if (data.kind === "image") {
        const r = await generatePromoImage(visual, partnerId, character?.image_url ? [character.image_url] : []);
        if (!r.ok) return await fail(r.error ?? "Image generation failed.");
        await sb.from("os_content").update({ caption, image_url: r.url ?? null, status: "ready" }).eq("id", id);
      } else if (data.kind === "video") {
        const seconds = Math.min(10, Math.max(4, parseInt(data.length, 10) || 8));
        const { templateById } = await import("@/lib/video-templates");
        const tpl = templateById(data.content_type);
        const look = tpl ? tpl.prompt : "Smooth camera moves, premium commercial look.";
        const r = await startPromoVideo(`Vertical promo video. ${visual} ${look}`, { seconds, aspect: "9:16", imageUrl: character?.image_url ?? null });
        if (!r.ok || !r.jobId) return await fail(r.error ?? "Video generation could not start.");
        await sb.from("os_content").update({ caption, video_job: r.jobId, status: "rendering" }).eq("id", id);
      } else {
        await sb.from("os_content").update({ caption, status: "ready" }).eq("id", id);
      }
      return { ok: true, error: null, id };
    } catch (e) {
      return await fail((e as Error).message);
    }
  });

/** Check rendering videos and store finished clips. */
export const refreshOsVideos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const partnerId = await partnerOf(context.supabase, context.userId);
    const { data: rows } = await context.supabase.from("os_content").select("id, video_job").eq("partner_id", partnerId).eq("status", "rendering").limit(5);
    const { pollPromoVideo } = await import("@/lib/marketing.server");
    let changed = 0;
    for (const r of rows ?? []) {
      if (!r.video_job) continue;
      const p = await pollPromoVideo(r.video_job as string, partnerId);
      if (p.status === "completed" && p.url) { await context.supabase.from("os_content").update({ video_url: p.url, status: "ready" }).eq("id", r.id); changed++; }
      else if (!p.ok) { await context.supabase.from("os_content").update({ status: "failed", error: p.error ?? "Video failed" }).eq("id", r.id); changed++; }
    }
    return { changed };
  });

export const updateOsContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    id: z.string().uuid(),
    caption: z.string().max(5000).optional(),
    scheduled_for: z.string().max(40).nullable().optional(),
    posted: z.boolean().optional(),
  }).parse(i))
  .handler(async ({ data, context }) => {
    const patch: Record<string, unknown> = {};
    if (data.caption !== undefined) patch["caption"] = data.caption;
    if (data.scheduled_for !== undefined) { patch["scheduled_for"] = data.scheduled_for || null; patch["status"] = data.scheduled_for ? "scheduled" : "ready"; }
    if (data.posted !== undefined) patch["status"] = data.posted ? "posted" : data.scheduled_for ? "scheduled" : "ready";
    const { error } = await context.supabase.from("os_content").update(patch as never).eq("id", data.id);
    return { ok: !error, error: error?.message ?? null };
  });

export const deleteOsContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("os_content").delete().eq("id", data.id);
    return { ok: !error, error: error?.message ?? null };
  });
