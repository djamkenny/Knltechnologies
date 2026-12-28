/**
 * Server-only AI copywriter for social posts.
 *
 * The agent is given the account's brand kit plus a validated brief and is
 * asked to return one platform-native post. Everything runs through the
 * Lovable AI gateway — no key ever reaches the browser.
 */
import type { BrandProfile, PostBrief } from "@/lib/social";
import { platformLabel, socialPlatforms } from "@/lib/social";
import type { PostSeo } from "@/lib/creative";
import { loadSeoDirection } from "@/lib/creative.server";

export interface GeneratedPost {
  ok: boolean;
  body?: string;
  seo?: PostSeo | undefined;
  error?: string;
  status?: number;
}

function brandBlock(brand: BrandProfile): string {
  const handles = Object.entries(brand.handles ?? {})
    .filter(([, v]) => String(v ?? "").trim())
    .map(([k, v]) => `${k}: ${v}`)
    .join(", ");
  return [
    `Brand: ${brand.brand_name}`,
    brand.tagline && `Tagline: ${brand.tagline}`,
    `What they do: ${brand.description}`,
    `Industry: ${brand.industry}`,
    `Core audience: ${brand.audience}`,
    `Why customers choose them: ${brand.value_props}`,
    `Brand voice: ${brand.voice}; tone: ${brand.tone}`,
    brand.keywords && `Words/themes to lean on: ${brand.keywords}`,
    brand.hashtags && `Signature hashtags: ${brand.hashtags}`,
    brand.banned_words && `NEVER use: ${brand.banned_words}`,
    `Default call to action: ${brand.default_cta}`,
    brand.website && `Website: ${brand.website}`,
    handles && `Handles: ${handles}`,
    `Emoji usage: ${brand.emoji_use}`,
    `Language: ${brand.language || "English"}`,
  ]
    .filter(Boolean)
    .join("\n");
}

function briefBlock(brief: PostBrief, brand: BrandProfile): string {
  const platform = socialPlatforms.find((p) => p.id === brief.platform);
  return [
    `Platform: ${platformLabel(brief.platform)} — ${platform?.hint ?? ""}`,
    `Post format: ${brief.post_format}`,
    `Objective: ${brief.objective}`,
    `Topic / angle: ${brief.topic}`,
    `Key message: ${brief.key_message}`,
    `Audience for this post: ${brief.audience}`,
    `Facts, proof and specifics that may be stated: ${brief.proof}`,
    `Call to action: ${brief.cta || brand.default_cta}`,
    brief.link && `Link to include: ${brief.link}`,
    `Tone: ${brief.tone || brand.tone}`,
    `Emoji usage: ${brief.emoji_use || brand.emoji_use}`,
    `Language: ${brief.language || brand.language || "English"}`,
    `Hashtags: ${brief.hashtags || platform?.hashtags || "a few relevant hashtags"}`,
    brief.avoid && `Avoid: ${brief.avoid}`,
    brief.notes && `Extra notes: ${brief.notes}`,
    `Hard length ceiling: about ${platform?.maxChars ?? 800} characters.`,
  ]
    .filter(Boolean)
    .join("\n");
}

const SYSTEM = `You are a senior social media copywriter and SEO specialist for small and mid-sized businesses.
You write posts that sound human, specific and on-brand — never generic AI filler — and that are easy to find in search.

Rules:
- Invent nothing. Use only the facts given in the brief and brand kit.
- Open with a hook that earns the second line and naturally contains the primary keyword.
- Weave the secondary keywords and location terms in naturally (no keyword stuffing, no lists of keywords in the body).
- Write natively for the stated platform, respecting its length ceiling.
- End with the call to action, then a rich hashtag line on its own final line (unless the brief says no hashtags): mix brand tags, specific product/niche tags and local tags, sized for the platform.
- No headings, no markdown, no commentary, no "Here is your post".
- If the post format is a reel or video script, return the spoken script followed by the caption.
- After the post, output a line containing only ###SEO### followed by one line of JSON:
  {"title":"<=60 char SEO title","keywords":["primary","secondary",...],"alt_text":"<=125 char image description","tags":{"brand":["#..."],"niche":["#..."],"local":["#..."]}}`;

function seoBrief(seo: Awaited<ReturnType<typeof loadSeoDirection>>, brief: PostBrief, brand: BrandProfile): string {
  return [
    "SEO",
    `Primary keyword: ${seo.primary_keyword || `${brief.topic} (pick the most searched phrase)`}`,
    `Secondary keywords: ${seo.secondary_keywords || brand.keywords || "choose 3-5 closely related search phrases"}`,
    `Location terms: ${seo.location || "Ghana"}`,
    seo.brand_tags && `Always include these brand tags: ${seo.brand_tags}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Split the model output into the post body and its SEO metadata. */
function extractSeo(raw: string): { body: string; seo?: PostSeo } {
  const idx = raw.indexOf("###SEO###");
  if (idx < 0) return { body: raw.trim() };
  const body = raw.slice(0, idx).trim();
  const json = raw.slice(idx + 9).trim().replace(/^```(?:json)?/, "").replace(/```$/, "").trim();
  try {
    const p = JSON.parse(json) as Partial<PostSeo>;
    return {
      body,
      seo: {
        title: String(p.title ?? "").slice(0, 80),
        keywords: Array.isArray(p.keywords) ? p.keywords.map(String).slice(0, 12) : [],
        alt_text: String(p.alt_text ?? "").slice(0, 200),
        tags: {
          brand: p.tags?.brand?.map(String) ?? [],
          niche: p.tags?.niche?.map(String) ?? [],
          local: p.tags?.local?.map(String) ?? [],
        },
      },
    };
  } catch {
    return { body };
  }
}

/** Ask the agent for one post. Returns the raw post text. */
export async function writeSocialPost(
  brand: BrandProfile,
  brief: PostBrief,
  options: { premium?: boolean } = {},
): Promise<GeneratedPost> {
  const apiKey = process.env["LOVABLE_API_KEY"] ?? "";
  const seo = await loadSeoDirection();
  const userPrompt = `BRAND KIT\n${brandBlock(brand)}\n\nPOST BRIEF\n${briefBlock(brief, brand)}\n\n${seoBrief(seo, brief, brand)}\n\nWrite the post now.`;

  try {
    const { ownChat } = await import("@/lib/ai-routing.server");
    const ownText = await ownChat(SYSTEM, userPrompt);
    if (ownText !== null) {
      const parsed = extractSeo(ownText);
      if (!parsed.body) return { ok: false, error: "Your AI provider returned an empty post. Try again." };
      return { ok: true, body: parsed.body, seo: parsed.seo };
    }
    if (!apiKey) return { ok: false, error: "The AI writer is not configured yet." };
    if (options.premium) {
      const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Lovable-API-Key": apiKey,
          "X-Lovable-AIG-SDK": "fetch",
        },
        body: JSON.stringify({
          model: "openai/gpt-6-astra",
          input: [
            { role: "system", content: SYSTEM },
            { role: "user", content: userPrompt },
          ],
          stream: true,
          store: false,
          reasoning: { effort: "medium", summary: "auto" },
          include: ["reasoning.encrypted_content"],
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        if (res.status === 429) return { ok: false, status: 429, error: "The AI writer is busy right now — it will wait until the next run." };
        if (res.status === 402) return { ok: false, status: 402, error: "AI credits for this workspace are exhausted. Top up to keep generating." };
        return { ok: false, status: res.status, error: `The premium AI writer failed (${res.status}). ${text.slice(0, 180)}` };
      }
      if (!res.body) return { ok: false, error: "The premium AI writer returned no response stream." };
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let body = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const event = JSON.parse(payload) as { type?: string; delta?: string };
            if (event.type === "response.output_text.delta" && event.delta) body += event.delta;
          } catch {
            // Ignore keepalive and non-JSON stream lines.
          }
        }
      }
      const parsed = extractSeo(body);
      if (!parsed.body) return { ok: false, error: "The premium AI writer completed without usable post text." };
      return { ok: true, body: parsed.body, seo: parsed.seo };
    }

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-3.7-flash",
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (res.status === 429) {
      return { ok: false, status: 429, error: "The AI writer is busy right now — try again in a moment." };
    }
    if (res.status === 402) {
      return { ok: false, status: 402, error: "AI credits for this workspace are exhausted. Top up to keep generating." };
    }
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { ok: false, status: res.status, error: `The AI writer failed (${res.status}). ${text.slice(0, 160)}` };
    }

    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const parsed = extractSeo(json.choices?.[0]?.message?.content ?? "");
    if (!parsed.body) return { ok: false, error: "The AI writer returned an empty post. Try again." };
    return { ok: true, body: parsed.body, seo: parsed.seo };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}
