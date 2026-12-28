/**
 * Server-only awareness engine.
 *
 * It writes, illustrates and (optionally) films a post that promotes, educates
 * about, or raises awareness of KnL Mall and KnL Technologies, then sends it to
 * every page connected on the marketing account.
 */
import type { BrandProfile, PostBrief } from "@/lib/social";
import type { AwarenessSettings } from "@/lib/awareness";
import { defaultAwareness } from "@/lib/awareness";

interface Row extends Record<string, unknown> {
  enabled?: boolean;
  auto_publish?: boolean;
  media_mode?: string;
  frequency_hours?: number;
  platform?: string;
  focus?: string;
  style?: string;
  notes?: string;
  last_run_at?: string | null;
  last_status?: string | null;
  last_error?: string | null;
  runs?: number;
}

export function mapSettings(row: Row | null): AwarenessSettings {
  if (!row) return { ...defaultAwareness };
  return {
    enabled: Boolean(row.enabled),
    auto_publish: Boolean(row.auto_publish),
    media_mode: (row.media_mode as AwarenessSettings["media_mode"]) ?? "image",
    frequency_hours: Number(row.frequency_hours ?? 24),
    platform: row.platform ?? "instagram",
    focus: ["mixed", "mall", "tech"].includes(String(row.focus)) ? String(row.focus) : "mixed",
    style: row.style ?? "mixed",
    notes: row.notes ?? "",
    last_run_at: row.last_run_at ?? null,
    last_status: row.last_status ?? null,
    last_error: row.last_error ?? null,
    runs: Number(row.runs ?? 0),
  };
}

export async function loadSettings(partnerId: string): Promise<AwarenessSettings> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("awareness_settings")
    .select("*")
    .eq("partner_id", partnerId)
    .maybeSingle();
  return mapSettings((data ?? null) as Row | null);
}

/** The rotating story bank the engine draws from. */
const mallThemes = [
  {
    topic: "Why every Ghanaian business needs its own shop page",
    message:
      "KnL Mall gives any business a branded shop page where customers browse products and services and order in a few taps — no website build, no app download.",
    objective: "awareness",
  },
  {
    topic: "How ordering on KnL Mall works",
    message:
      "Shoppers open a merchant's KnL Mall page, pick a product or service, and send the order straight to the seller. Simple, fast, and traceable for both sides.",
    objective: "education",
  },
  {
    topic: "Discover trusted merchants on KnL Mall",
    message:
      "KnL Mall brings verified merchants together in one place so shoppers can find products and services they can trust, with real shop pages behind every listing.",
    objective: "awareness",
  },
  {
    topic: "Sell services, not just products",
    message:
      "On KnL Mall a business can list bookings and services alongside products — customers can book a service the same way they buy an item.",
    objective: "education",
  },
];

const techThemes = [
  {
    topic: "What KnL Technologies builds",
    message:
      "KnL Technologies builds the automation and growth systems behind KnL Mall — lead capture, follow-up, content and publishing that run without anyone chasing them.",
    objective: "awareness",
  },
  {
    topic: "Automation that answers your customers first",
    message:
      "Businesses lose sales to slow replies. KnL Technologies sets up automated qualification and follow-up so every enquiry gets a fast, consistent response.",
    objective: "education",
  },
  {
    topic: "One engine for content and customers",
    message:
      "The KnL Engine writes, schedules and publishes a business's content while tracking every lead it brings in — one system instead of five disconnected tools.",
    objective: "awareness",
  },
];

interface ShopPick {
  theme: { topic: string; message: string; objective: string };
  link: string;
  imageUrl: string | null;
  productName: string;
  priceLine: string;
  giftName: string | null;
  aisle: string;
  stock: number;
}

/** Pull a real Home & Style product so the engine sells something specific. */
async function pickShopTheme(index: number): Promise<ShopPick | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { SITE_URL } = await import("@/lib/site");
  const { data } = await supabaseAdmin
    .from("supermarket_products")
    .select("id, name, description, aisle, brand, unit, price, currency, image_url, stock, featured, giveaway_product_id")
    .eq("active", true)
    .gt("stock", 0)
    .order("featured", { ascending: false })
    .order("sort", { ascending: true })
    .order("name", { ascending: true });
  const rows = (data ?? []) as Array<Record<string, unknown>>;
  if (!rows.length) return null;
  const row = rows[index % rows.length]!;

  let giftName: string | null = null;
  const giftId = row['giveaway_product_id'] as string | null;
  if (giftId) {
    const { data: gift } = await supabaseAdmin
      .from("supermarket_products")
      .select("name, active, stock")
      .eq("id", giftId)
      .maybeSingle();
    const g = gift as { name?: string; active?: boolean; stock?: number } | null;
    if (g?.name && g.active && Number(g.stock ?? 0) > 0) giftName = g.name;
  }

  const name = String(row['name'] ?? "");
  const price = Number(row['price'] ?? 0);
  const currency = String(row['currency'] ?? "GHS");
  const usd = price > 0 ? ` (about $${Math.round(price / 12)})` : "";
  const priceLine = price > 0 ? `${currency} ${price.toFixed(2)}${usd}` : "Price on request";
  const unit = (row['unit'] as string | null) ?? "";
  const brandName = (row['brand'] as string | null) ?? "";
  const aisle = String(row['aisle'] ?? "Home & Living");
  const stock = Number(row['stock'] ?? 0);
  const description = String(row['description'] ?? "").trim();
  const link = `${SITE_URL}/supermarket/product/${String(row['id'])}`;

  const facts = [
    description || `${name} from the KnL Home & Style shop.`,
    `Price: ${priceLine}${unit ? ` per ${unit}` : ""}.`,
    brandName ? `Brand: ${brandName}.` : "",
    `Category: ${aisle}.`,
    stock <= 6 ? `Only ${stock} left in stock right now.` : "In stock and ready to deliver.",
    giftName ? `Free gift included with every purchase: ${giftName}.` : "",
    "Order on the product page — delivery arranged after the order is placed.",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    theme: {
      topic: name.slice(0, 120),
      message: facts,
      objective: "sales",
    },
    link,
    imageUrl: (row['image_url'] as string | null) ?? null,
    productName: name,
    priceLine,
    giftName,
    aisle,
    stock,
  };
}

function pickTheme(focus: string, index: number) {
  const bank =
    focus === "mall" ? mallThemes : focus === "tech" ? techThemes : [...mallThemes, ...techThemes];
  return bank[index % bank.length]!;
}

const fallbackBrand: BrandProfile = {
  partner_id: "",
  brand_name: "KnL Mall",
  tagline: "Ghana's marketplace for products and services",
  description:
    "KnL Mall is the marketplace where businesses get a branded shop page and customers order products and book services instantly. It is built by KnL Technologies, which builds automation and growth systems for African businesses.",
  industry: "Marketplace / technology",
  audience: "Ghanaian business owners and everyday shoppers",
  voice: "Confident, warm, practical",
  tone: "Professional but human",
  value_props: "Branded shop page, instant ordering, automated follow-up, no technical setup",
  keywords: "KnL Mall, KnL Technologies, online shop, Ghana marketplace",
  hashtags: "#KnLMall #KnLTechnologies #ShopGhana",
  banned_words: "",
  default_cta: "Visit KnL Mall",
  website: "",
  handles: {},
  emoji_use: "sparing",
  language: "English",
};

export interface CycleResult {
  ok: boolean;
  contentId: string | null;
  published: number;
  error: string | null;
  detail: string;
}

/** Create one awareness post and, when asked, publish it everywhere. */
export async function runAwarenessCycle(opts: {
  partnerId: string;
  ownerId: string;
  publish: boolean;
  settings?: AwarenessSettings;
}): Promise<CycleResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const settings = opts.settings ?? (await loadSettings(opts.partnerId));

  const { data: brandRow } = await supabaseAdmin
    .from("brand_profiles")
    .select("*")
    .eq("partner_id", opts.partnerId)
    .maybeSingle();
  const brand = (brandRow as unknown as BrandProfile | null) ?? fallbackBrand;

  // Home & Style now has its own product-by-product automation queue.
  // Keep this typed seam while the legacy mixed-campaign rendering is retired.
  const shop = await (async (): Promise<Awaited<ReturnType<typeof pickShopTheme>> | null> => null)();
  const theme = pickTheme(settings.focus, settings.runs);
  const { styleDirection } = await import("@/lib/awareness");
  const style = styleDirection(settings.style, settings.runs);
  const { SITE_URL } = await import("@/lib/site");

  const brief: PostBrief = {
    platform: settings.platform,
    post_format: "single",
    objective: theme.objective,
    topic: theme.topic,
    key_message: theme.message,
    audience: brand.audience || fallbackBrand.audience,
    proof: shop
      ? [
          shop.theme.message,
          "KnL Home & Style is the shop arm of KnL Mall — real stock, photographed products, orders confirmed by a person.",
          `Product page: ${shop.link}`,
        ].join("\n")
      : [
          "KnL Mall: every merchant gets a branded shop page with products, services and instant ordering.",
          "KnL Technologies: automation, content and lead systems behind the marketplace.",
          `Marketplace: ${SITE_URL}`,
        ].join("\n"),
    cta: shop ? "Order now on KnL Home & Style" : brand.default_cta || "Visit KnL Mall",
    link: shop ? shop.link : SITE_URL,
    tone: brand.tone,
    emoji_use: brand.emoji_use,
    language: brand.language,
    hashtags: brand.hashtags,
    avoid: brand.banned_words,
    notes: [
      style.direction,
      shop
        ? [
            "This is a product sales post for a real item that is in stock today.",
            `Sell "${shop.productName}" so a reader decides to buy quickly.`,
            "Open with a concrete benefit or a real moment of use, not a slogan.",
            `State the exact price (${shop.priceLine}) plainly — never hide it, never invent a discount or a fake original price.`,
            shop.giftName ? `Mention the free gift included: ${shop.giftName}.` : "",
            shop.stock <= 6 ? "Mention honestly that stock is low, using the real number only." : "",
            "Build trust: real photos, real stock, order confirmed by a person, delivery arranged after ordering.",
            "Finish with one clear call to action pointing to the product page link.",
            "Never invent reviews, testimonials, ratings, guarantees, delivery times or specifications that are not in the facts given.",
          ]
            .filter(Boolean)
            .join(" ")
        : "",
      settings.notes,
    ]
      .filter(Boolean)
      .join(" "),
    scheduled_for: "",
  };

  const { writeSocialPost } = await import("@/lib/social.server");
  const written = await writeSocialPost(brand, brief);
  if (!written.ok || !written.body) {
    await recordRun(opts.partnerId, settings, "failed", written.error ?? "The AI writer failed.");
    return {
      ok: false,
      contentId: null,
      published: 0,
      error: written.error ?? "The AI writer failed.",
      detail: "",
    };
  }

  const { data: inserted } = await supabaseAdmin
    .from("content_items")
    .insert({
      partner_id: opts.partnerId,
      title: theme.topic.slice(0, 120),
      channel: settings.platform,
      format: "marketing",
      topic: theme.topic,
      brief: theme.message,
      body: written.body,
      status: "review",
      automation_status: "done",
      spec: {
        ...brief,
        awareness: "1",
        style: style.id,
        shop_name: shop ? "KnL Home & Style" : "KnL Mall",
        listing_title: shop ? shop.productName : "",
        image_url: "",
        product_image: shop?.imageUrl ?? "",
        product_link: shop ? shop.link : "",
      } as unknown as Record<string, string>,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any)
    .select("id")
    .maybeSingle();
  const contentId = (inserted as { id?: string } | null)?.id ?? null;
  if (!contentId) {
    await recordRun(opts.partnerId, settings, "failed", "The post could not be saved.");
    return { ok: false, contentId: null, published: 0, error: "The post could not be saved.", detail: "" };
  }

  const notes: string[] = ["Post written"];
  const wantsImage = settings.media_mode === "image" || settings.media_mode === "all";
  const wantsVideo = settings.media_mode === "video" || settings.media_mode === "all";

  if (wantsImage && shop) {
    const { generatePromoImage } = await import("@/lib/marketing.server");
    const prompt = [
      "Design a premium square retail product advertisement for the shop KnL Home & Style.",
      "Use the attached product photograph as the hero product — keep the product itself exactly as photographed, do not redraw or replace it.",
      "Composition: the product large and centred on a clean studio background, soft natural shadow, generous margins, catalogue quality.",
      "Palette: warm white background with deep black (#111111) text and one bright yellow (#FFD814) accent block.",
      "Typography: bold modern geometric sans-serif, crisp and correctly spelled.",
      `Render the product name exactly: "${shop.productName}".`,
      `Render the price exactly, inside the yellow accent block: "${shop.priceLine}".`,
      shop.giftName ? `Add a small black ribbon reading exactly: "FREE ${shop.giftName.toUpperCase()}".` : "",
      'Add a small call to action strip reading exactly: "ORDER ON KNL HOME & STYLE".',
      "No people, no extra props, no clutter, no watermarks, no gibberish letters, no fake discount badges.",
    ]
      .filter(Boolean)
      .join(" ");
    const image = await generatePromoImage(
      prompt,
      opts.partnerId,
      shop.imageUrl ? [shop.imageUrl] : [],
      { engine: "awareness" },
    );
    if (image.ok && image.url) {
      await patchSpec(contentId, { image_url: image.url });
      notes.push("product flyer made");
    } else if (shop.imageUrl) {
      await patchSpec(contentId, { image_url: shop.imageUrl });
      notes.push("used the product photo");
    } else {
      notes.push(`image failed (${image.error ?? "unknown"})`);
    }
  } else if (wantsImage) {
    const { generatePromoImage } = await import("@/lib/marketing.server");
    const prompt = [
      "Design a square social media advertisement image for the brand KnL.",
      "Style: strict corporate brand template, deliberately very simple.",
      "Background: one flat solid deep navy blue (#0B2545) covering the whole square. No gradient, no texture, no pattern, no photo backdrop.",
      "Typography: pure white (#FFFFFF) bold geometric sans-serif, generous margins, left aligned, large headline.",
      "Accent: a single small amber (#F5A524) element only — a thin underline bar under the headline.",
      "No illustrations, no icons, no shapes, no 3D, no glow, no borders, no stock imagery, no people.",
      `Render this headline text, spelled exactly: "${theme.topic}".`,
      `Include this smaller supporting line, spelled exactly: "${settings.focus === "tech" ? "KnL Technologies" : "KnL Mall"}".`,
      "Text must be crisp, correctly spelled and easy to read. No watermarks, no gibberish letters.",
    ].join(" ");
    const image = await generatePromoImage(prompt, opts.partnerId, [], { engine: "awareness" });
    if (image.ok && image.url) {
      await patchSpec(contentId, { image_url: image.url });
      notes.push("image made");
    } else {
      notes.push(`image failed (${image.error ?? "unknown"})`);
    }
  }

  if (wantsVideo) {
    const { startPromoVideo, pollPromoVideo } = await import("@/lib/marketing.server");
    const prompt = [
      "Create a premium 8 second vertical (9:16) brand awareness video for KnL, in a single continuous shot.",
      "Strict corporate brand template: flat solid deep navy blue (#0B2545) environment, clean white (#FFFFFF) bold geometric sans-serif on-screen text, one small amber (#F5A524) accent element only.",
      "Motion is smooth and minimal — a slow camera drift and clean text reveals.",
      `TEXT ANIMATION: smoothly reveal the line, spelled exactly: "${theme.topic}". Then introduce the line, spelled exactly: "${settings.focus === "tech" ? "KnL Technologies" : "KnL Mall"}". Finish with the KnL brand mark.`,
      "ENDING: the brand name stays on screen briefly.",
      "IMPORTANT: No people. No hands. No products. No busy backgrounds. No excessive transitions. No flashy effects.",
      "Upbeat modern background music. No dialogue. No extra sound effects. No scene cuts.",
    ].join(" ");
    const started = await startPromoVideo(prompt, { seconds: 8, aspect: "9:16", engine: "awareness" });
    if (!started.ok || !started.jobId) {
      notes.push(`video failed (${started.error ?? "unknown"})`);
    } else {
      let url: string | null = null;
      for (let i = 0; i < 16; i++) {
        await new Promise((r) => setTimeout(r, 10_000));
        const polled = await pollPromoVideo(started.jobId, opts.partnerId);
        if (polled.status === "completed" && polled.url) {
          url = polled.url;
          break;
        }
        if (polled.status === "failed") {
          notes.push(`video failed (${polled.error ?? "unknown"})`);
          break;
        }
      }
      if (url) {
        await patchSpec(contentId, { video_url: url, video_job: "" });
        notes.push("video made");
      } else if (!notes.some((n) => n.startsWith("video failed"))) {
        await patchSpec(contentId, { video_job: started.jobId });
        notes.push("video still rendering");
      }
    }
  }

  let published = 0;
  let error: string | null = null;
  if (opts.publish) {
    const { dispatchPost } = await import("@/lib/marketing-dispatch.server");
    // Fall back to whatever media actually exists so a failed clip never blocks the post.
    const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
    const { data: fresh } = await admin.from("content_items").select("spec").eq("id", contentId).maybeSingle();
    const spec = (fresh?.spec ?? {}) as Record<string, string>;
    let media = settings.media_mode;
    if (media === "video" && !spec['video_url']) media = spec['image_url'] ? "image" : "text";
    if (media === "image" && !spec['image_url']) media = "text";

    const outcome = await dispatchPost({
      partnerId: opts.partnerId,
      contentId,
      ownerId: opts.ownerId,
      media,
    });
    published = outcome.sent;
    if (!outcome.ok) error = outcome.error;
    notes.push(outcome.ok ? `posted to ${outcome.sent} page(s)` : `publishing failed (${outcome.error})`);
  }

  const detail = notes.join(", ");
  await recordRun(opts.partnerId, settings, error ? "failed" : "ok", error, detail);
  return { ok: !error, contentId, published, error, detail };
}

async function patchSpec(id: string, patch: Record<string, string>) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("content_items").select("spec").eq("id", id).maybeSingle();
  const spec = { ...((data?.spec ?? {}) as Record<string, string>), ...patch };
  await supabaseAdmin
    .from("content_items")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .update({ spec } as any)
    .eq("id", id);
}

async function recordRun(
  partnerId: string,
  settings: AwarenessSettings,
  status: string,
  error?: string | null,
  detail?: string,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("awareness_settings").upsert(
    {
      partner_id: partnerId,
      enabled: settings.enabled,
      auto_publish: settings.auto_publish,
      media_mode: settings.media_mode,
      frequency_hours: settings.frequency_hours,
      platform: settings.platform,
      focus: settings.focus,
      style: settings.style,
      notes: settings.notes,
      last_run_at: new Date().toISOString(),
      last_status: detail ? `${status}: ${detail}` : status,
      last_error: error ?? null,
      runs: settings.runs + 1,
      updated_at: new Date().toISOString(),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any,
    { onConflict: "partner_id" },
  );
}

/** Run the engine for every account whose schedule is due (cron entry point). */
export async function runDueAwarenessEngines(): Promise<{ ran: number; results: string[] }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("awareness_settings").select("*").eq("enabled", true);
  const rows = (data ?? []) as (Row & { partner_id: string })[];
  const results: string[] = [];
  let ran = 0;

  for (const row of rows) {
    const settings = mapSettings(row);
    const due =
      !settings.last_run_at ||
      Date.now() - new Date(settings.last_run_at).getTime() >= settings.frequency_hours * 3_600_000;
    if (!due) continue;

    const { data: owner } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("partner_id", row.partner_id)
      .limit(1)
      .maybeSingle();
    const ownerId = (owner as { id?: string } | null)?.id;
    if (!ownerId) continue;

    const outcome = await runAwarenessCycle({
      partnerId: row.partner_id,
      ownerId,
      publish: settings.auto_publish,
      settings,
    });
    ran += 1;
    results.push(`${row.partner_id}: ${outcome.ok ? outcome.detail : (outcome.error ?? "failed")}`);
  }

  return { ran, results };
}
