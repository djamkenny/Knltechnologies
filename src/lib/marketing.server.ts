/**
 * Server-only media generation for the marketing studio.
 *
 * Images and short videos are generated through the Lovable AI gateway and
 * stored in the private `marketing-media` bucket. They are served back through
 * /api/public/marketing-media/* so social platforms can fetch a stable URL.
 */
import { SITE_URL } from "@/lib/site";
import { imageDirection, videoDirection, type CreativeEngine } from "@/lib/creative";
import { loadCreativeDirection } from "@/lib/creative.server";

const GATEWAY = "https://ai.gateway.lovable.dev/v1";

const PREMIUM_PRODUCT_IMAGE_DIRECTION = `
HIGH-END COMMERCIAL PRODUCT ART DIRECTION — Create a polished, campaign-ready advertising image with the finish of an international retail brand and an award-winning product photography studio.

PRODUCT FIDELITY IS ABSOLUTE: The first attached product photo is the source of truth. Preserve the exact product identity, silhouette, proportions, colours, materials, label design, packaging, logos, controls and distinctive details. Do not redesign, substitute, duplicate, deform or invent features. The advertised product must be immediately recognizable and must remain the dominant focal point.

ART DIRECTION: Build a deliberate, elegant scene around the product rather than placing it on a generic background. Use a refined set with believable premium materials, restrained brand-colour accents, subtle depth, and only props that clarify the product's real use. Create clear foreground, subject and background separation. Keep the composition balanced, uncluttered and commercially persuasive, with intentional negative space for copy.

PHOTOGRAPHY: Use realistic high-end studio photography, crisp subject focus, natural lens perspective, controlled depth of field and immaculate material rendering. Show convincing texture in glass, metal, fabric, paper, plastic and food as applicable. Use a flattering three-quarter hero angle unless the brief or reference requests another view. The result must look photographed, art-directed and professionally retouched—not like generic AI art, a collage or a mock-up.

LIGHTING: Use a large soft key light shaped to the product, gentle directional fill, precise rim separation and realistic contact shadows. Preserve highlight detail and rich tonal range without crushed blacks, blown whites, plastic-looking surfaces or excessive glow. Make the lighting feel premium, dimensional and physically believable.

DESIGN AND COPY: Use strong retail hierarchy and editorial spacing. Render only the exact quoted text requested in the brief, spelled exactly once unless repetition is explicitly requested. Keep type highly legible, correctly aligned and safely inside the canvas. Never invent claims, prices, discounts, badges, reviews, awards, specifications, logos or extra words.

QUALITY CONTROL: No warped packaging, changed labels, floating objects, duplicated products, malformed hands, clutter, cheap stock-photo styling, watermarks, unreadable text, random symbols, excessive effects or unrelated decoration. Deliver one cohesive, sharp, luxurious, social-media-ready image.`.trim();

export interface MediaResult {
  ok: boolean;
  url?: string;
  jobId?: string;
  error?: string;
}

function key(): string | null {
  return process.env["LOVABLE_API_KEY"] ?? null;
}

function gatewayError(status: number, body: string): string {
  if (status === 429) return "The AI service is busy right now — try again in a moment.";
  if (status === 402) return "AI credits for this workspace are exhausted. Top up to keep generating.";
  if (status === 403) return "AI generation is blocked for this workspace.";
  return `Generation failed (${status}). ${body.slice(0, 160)}`;
}

/** Store bytes in the private bucket and return the permanent public link. */
export async function storeAsset(
  bytes: ArrayBuffer,
  path: string,
  contentType: string,
): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.storage
    .from("marketing-media")
    .upload(path, bytes, { contentType, upsert: true });
  if (error) return null;
  return `${SITE_URL}/api/public/marketing-media/${path}`;
}

/** Download an image and inline it as a base64 data URL the model can read. */
async function inlineImage(url: string): Promise<string | null> {
  const abs = url.startsWith("http") ? url : `${SITE_URL}${url}`;
  try {
    const res = await fetch(abs, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    const mime = res.headers.get("content-type")?.split(";")[0] || "image/jpeg";
    return `data:${mime};base64,${Buffer.from(buf).toString("base64")}`;
  } catch (err) {
    console.error("[creative] load failed", err);
    return null;
  }
}

/** Generate a branded promo image with the headline text rendered on it. */
export async function generatePromoImage(
  basePrompt: string,
  partnerId: string,
  references: string[] = [],
  opts: { engine?: CreativeEngine } = {},
): Promise<MediaResult> {
  const apiKey = key() ?? "";

  // Apply the admin's Creative Direction (colours, style, start/middle/end refs).
  const direction = await loadCreativeDirection(opts.engine ?? "marketing");
  const dirRefs = direction
    ? [direction.refs.start, direction.refs.middle, direction.refs.end].map((r) => r.trim())
    : ["", "", ""];
  const prompt = direction
    ? `${PREMIUM_PRODUCT_IMAGE_DIRECTION}\n\nPRODUCT BRIEF:\n${basePrompt}${"\n\nCREATIVE DIRECTION OVERRIDE — the admin's creative direction below takes priority for colours, palette, fonts, layout, style, mood, lighting, wordmark and call to action. Product fidelity, factual accuracy, exact product names, prices and quoted text remain absolute.\n"}${imageDirection(direction, { start: !!dirRefs[0], middle: !!dirRefs[1], end: !!dirRefs[2] })}`
    : `${PREMIUM_PRODUCT_IMAGE_DIRECTION}\n\nPRODUCT BRIEF:\n${basePrompt}`;
  const allRefs = [...references.filter(Boolean).slice(0, 4), ...dirRefs.filter(Boolean)];

  const blocks: Record<string, unknown>[] = [{ type: "text", text: prompt }];
  for (const ref of allRefs.slice(0, 7)) {
    const data = await inlineImage(ref);
    if (data) blocks.push({ type: "image_url", image_url: { url: data } });
  }

  try {
    const { ownImage } = await import("@/lib/ai-routing.server");
    const ownB64 = await ownImage(
      prompt,
      blocks.slice(1).map((b) => (b as { image_url: { url: string } }).image_url.url),
    );
    if (ownB64) {
      const bytes = Uint8Array.from(atob(ownB64), (c) => c.charCodeAt(0));
      const url = await storeAsset(bytes.buffer as ArrayBuffer, `${partnerId}/${crypto.randomUUID()}.png`, "image/png");
      return url ? { ok: true, url } : { ok: false, error: "The image could not be saved." };
    }
    if (!apiKey) return { ok: false, error: "The AI service is not configured yet." };
    const res = await fetch(`${GATEWAY}/images/generations`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "google/gemini-3.1-flash-image",
        messages: [{ role: "user", content: blocks.length > 1 ? blocks : prompt }],
        modalities: ["image", "text"],
      }),
    });
    if (!res.ok) {
      return { ok: false, error: gatewayError(res.status, await res.text().catch(() => "")) };
    }
    const json = (await res.json()) as { data?: { b64_json?: string }[] };
    const b64 = json.data?.[0]?.b64_json;
    if (!b64) return { ok: false, error: "The image generator returned nothing. Try again." };

    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const url = await storeAsset(
      bytes.buffer as ArrayBuffer,
      `${partnerId}/${crypto.randomUUID()}.png`,
      "image/png",
    );
    if (!url) return { ok: false, error: "The image could not be saved." };
    return { ok: true, url };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

/** Start a short promo video. Returns the job id to poll. */
export async function startPromoVideo(
  basePrompt: string,
  opts: {
    seconds?: number;
    aspect?: "16:9" | "9:16";
    imageUrl?: string | null;
    engine?: CreativeEngine;
    /** Per-call start/middle/end references that override the saved ones. */
    refs?: { start?: string; middle?: string; end?: string };
  } = {},
): Promise<MediaResult> {
  const apiKey = key();
  if (!apiKey) return { ok: false, error: "The AI service is not configured yet." };

  const direction = await loadCreativeDirection(opts.engine ?? "marketing");
  const start = (opts.refs?.start || direction?.refs.start || "").trim();
  const middle = (opts.refs?.middle || direction?.refs.middle || "").trim();
  const end = (opts.refs?.end || direction?.refs.end || "").trim();
  const has = { start: !!start, middle: !!middle, end: !!end };
  const refLines = [
    has.start && "The clip opens on the START reference frame.",
    has.middle && "Midway it features the subject shown in the MIDDLE reference.",
    has.end && "It ends on framing that matches the END reference.",
  ].filter(Boolean).join(" ");
  const prompt = direction
    ? `${basePrompt}${"\n\nCREATIVE DIRECTION OVERRIDE — the admin's creative direction below takes priority: wherever it conflicts with the brief above (colours, palette, fonts, layout, style, mood, lighting, wordmark, call to action), follow the creative direction and ignore the conflicting brief instruction. Keep product names, prices and quoted text exactly as given.\n"}${videoDirection(direction, has)}`
    : refLines ? `${basePrompt} ${refLines}` : basePrompt;

  // Opening frame: the product photo when given, otherwise the START reference.
  // Middle/end references ride along as extra images.
  const images = [opts.imageUrl || start, middle, end].filter(Boolean) as string[];
  const parts: Record<string, unknown>[] = [];
  for (const url of images.slice(0, 3)) {
    const data = await inlineImage(url);
    if (!data) continue;
    const [, mime, b64] = data.match(/^data:([^;]+);base64,(.*)$/) ?? [];
    if (b64) parts.push({ type: "image", data: b64, mime_type: mime });
  }
  const input: unknown = parts.length ? [...parts, { type: "text", text: prompt }] : prompt;

  try {
    const res = await fetch(`${GATEWAY}/videos`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "google/gemini-omni-1.1-flash",
        input,
        response_format: {
          type: "video",
          resolution: "720p",
          duration: `${opts.seconds ?? 8}s`,
          aspect_ratio: opts.aspect ?? "9:16",
        },
      }),
    });
    if (!res.ok) {
      return { ok: false, error: gatewayError(res.status, await res.text().catch(() => "")) };
    }
    const job = (await res.json()) as { id?: string };
    if (!job.id) return { ok: false, error: "The video job could not be started." };
    return { ok: true, jobId: job.id };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

/** Poll a video job; on completion the clip is stored and its link returned. */
export async function pollPromoVideo(
  jobId: string,
  partnerId: string,
): Promise<MediaResult & { status: string }> {
  const apiKey = key();
  if (!apiKey) return { ok: false, status: "failed", error: "The AI service is not configured yet." };

  try {
    const res = await fetch(`${GATEWAY}/videos/${jobId}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
      return {
        ok: false,
        status: "failed",
        error: gatewayError(res.status, await res.text().catch(() => "")),
      };
    }
    const job = (await res.json()) as {
      status?: string;
      error?: { message?: string };
    };
    if (job.status === "failed") {
      return { ok: false, status: "failed", error: job.error?.message ?? "The video failed." };
    }
    if (job.status !== "completed") return { ok: true, status: job.status ?? "in_progress" };

    const content = await fetch(`${GATEWAY}/videos/${jobId}/content`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!content.ok) {
      return { ok: false, status: "failed", error: "The finished video could not be downloaded." };
    }
    const url = await storeAsset(
      await content.arrayBuffer(),
      `${partnerId}/${jobId}.mp4`,
      "video/mp4",
    );
    if (!url) return { ok: false, status: "failed", error: "The video could not be saved." };
    return { ok: true, status: "completed", url };
  } catch (err) {
    return { ok: false, status: "failed", error: (err as Error).message };
  }
}
