import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";
import type { BrandProfile, PostBrief } from "@/lib/social";
import { platformLabel } from "@/lib/social";
import type {
  MarketingChannel,
  MarketingListing,
  MarketingPost,
  MarketingShop,
} from "@/lib/marketing";

/**
 * Marketing always goes out on one designated house account, so every admin
 * publishes through the same brand kit, connected pages and credentials.
 */
const MARKETING_ACCOUNT_EMAIL = "beamahnenoch@gmail.com";

/** The account whose brand kit and connected pages marketing posts go out on. */
export async function marketingPartner(supabase: unknown, userId: string) {
  const scope = await requireAdminScope(supabase, userId);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("partner_id")
    .eq("email", MARKETING_ACCOUNT_EMAIL)
    .maybeSingle();
  const houseId = (data as { partner_id?: string | null } | null)?.partner_id ?? null;
  const partnerId = houseId ?? scope.partnerId;
  if (!partnerId) throw new Error("Your admin login is not linked to an account yet.");
  return partnerId;
}

/** The user id that owns the marketing account's stored platform tokens. */
export async function marketingOwnerId(): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("email", MARKETING_ACCOUNT_EMAIL)
    .maybeSingle();
  return (data as { id?: string } | null)?.id ?? null;
}



function specOf(row: { spec?: unknown }): Record<string, string> {
  return (row.spec ?? {}) as Record<string, string>;
}

export interface MarketingStudio {
  partner_id: string;
  brand: BrandProfile | null;
  listings: MarketingListing[];
  shops: MarketingShop[];
  posts: MarketingPost[];
  channels: MarketingChannel[];
}

/** Everything the marketing studio renders in one round trip. */
export const getMarketingStudio = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MarketingStudio> => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: brand }, { data: stores }, { data: services }, { data: posts }, { data: channels }] =
      await Promise.all([
        supabaseAdmin.from("brand_profiles").select("*").eq("partner_id", partnerId).maybeSingle(),
        supabaseAdmin.from("storefronts").select("id, handle, display_name, location, avatar_url"),
        supabaseAdmin
          .from("store_services")
          .select("id, store_id, title, description, price, currency, kind, category, image_url, active")
          .eq("active", true)
          .order("title", { ascending: true }),
        supabaseAdmin
          .from("content_items")
          .select("*")
          .eq("partner_id", partnerId)
          .eq("format", "marketing")
          .order("created_at", { ascending: false })
          .limit(60),
        supabaseAdmin
          .from("social_channels")
          .select("id, platform, account_label, status")
          .eq("partner_id", partnerId)
          .order("created_at", { ascending: true }),
      ]);

    const storeRows = (stores ?? []) as {
      id: string;
      handle: string;
      display_name: string;
      location: string | null;
      avatar_url: string | null;
    }[];
    const storeMap = new Map(storeRows.map((s) => [s.id, s]));

    const listings: MarketingListing[] = (
      (services ?? []) as {
        id: string;
        store_id: string;
        title: string;
        description: string | null;
        price: number;
        currency: string;
        kind: string;
        category: string | null;
        image_url: string | null;
      }[]
    ).map((s) => {
      const store = storeMap.get(s.store_id);
      return {
        id: s.id,
        title: s.title,
        description: s.description,
        price: Number(s.price ?? 0),
        currency: s.currency ?? "GHS",
        kind: s.kind ?? "service",
        category: s.category,
        image_url: s.image_url,
        store_id: s.store_id,
        store_handle: store?.handle ?? "",
        store_name: store?.display_name ?? "Unknown shop",
        store_location: store?.location ?? null,
      };
    });

    const shops: MarketingShop[] = storeRows
      .map((s) => {
        const mine = listings.filter((l) => l.store_id === s.id);
        return {
          id: s.id,
          handle: s.handle,
          display_name: s.display_name,
          location: s.location,
          listing_count: mine.length,
          from: mine.length ? Math.min(...mine.map((l) => l.price)) : null,
          currency: mine[0]?.currency ?? "GHS",
          cover: s.avatar_url ?? mine.find((l) => l.image_url)?.image_url ?? null,
        };
      })
      .filter((s) => s.listing_count > 0)
      .sort((a, b) => b.listing_count - a.listing_count);

    const postRows = (posts ?? []) as Record<string, unknown>[];
    const { data: pubRows } = postRows.length
      ? await supabaseAdmin
          .from("social_publications")
          .select("content_id, platform, status, external_url, error, created_at")
          .in("content_id", postRows.map((p) => p['id'] as string))
          .order("created_at", { ascending: true })
      : { data: [] };
    const pubs = (pubRows ?? []) as {
      content_id: string;
      platform: string;
      status: string;
      external_url: string | null;
      error: string | null;
    }[];

    return {
      partner_id: partnerId,
      brand: (brand as unknown as BrandProfile) ?? null,
      listings,
      shops,
      posts: postRows.map((p) => {
        const spec = specOf(p);
        const id = p['id'] as string;
        let published_links: { channel: string; url: string }[] = [];
        try {
          published_links = JSON.parse(spec['published_links'] ?? "[]") as {
            channel: string;
            url: string;
          }[];
        } catch {
          published_links = [];
        }
        const mine = pubs.filter((r) => r.content_id === id);
        // A permalink can arrive later (the automation engine reports it back),
        // so trust the publication rows as well as what publishing returned.
        for (const r of mine) {
          if (r.external_url && !published_links.some((l) => l.url === r.external_url))
            published_links.push({ channel: platformLabel(r.platform), url: r.external_url });
        }
        return {
          id,
          created_at: p['created_at'] as string,
          title: (p['title'] as string) ?? "",
          channel: (p['channel'] as string) ?? "all",
          body: (p['body'] as string | null) ?? null,
          status: (p['status'] as string) ?? "review",
          image_url: spec['image_url'] ?? null,
          video_url: spec['video_url'] ?? null,
          listing_title: spec['listing_title'] ?? null,
          shop_name: spec['shop_name'] ?? null,
          published_links,
          deliveries: mine.map((r) => ({
            channel: platformLabel(r.platform),
            status: r.status,
            url: r.external_url,
            error: r.error,
          })),
        };
      }),
      channels: (channels ?? []) as unknown as MarketingChannel[],
    };
  });

/* ── Copywriting ───────────────────────────────────────────────── */

const copySchema = z.object({
  listing_id: z.string().uuid().nullable().default(null),
  /** Promote a whole shop (its products and services) rather than one listing. */
  store_id: z.string().uuid().nullable().default(null),
  angle: z.string().max(30).default("promo"),
  platform: z.string().max(30).default("instagram"),
  notes: z.string().max(1500).default(""),
  cta: z.string().max(200).default(""),
  link: z.string().max(400).default(""),
});

/** Write one marketing post (optionally promoting a Mall listing). */
export const generateMarketingCopy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => copySchema.parse(input))
  .handler(async ({ data, context }) => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: brandRow } = await supabaseAdmin
      .from("brand_profiles")
      .select("*")
      .eq("partner_id", partnerId)
      .maybeSingle();
    const brand = (brandRow as unknown as BrandProfile) ?? null;
    if (!brand)
      return { ok: false, error: "Set up the brand kit on this account first — posts are written from it." };

    let listing: MarketingListing | null = null;
    if (data.listing_id) {
      const { data: row } = await supabaseAdmin
        .from("store_services")
        .select("id, store_id, title, description, price, currency, kind, category, image_url")
        .eq("id", data.listing_id)
        .maybeSingle();
      if (row) {
        const r = row as Record<string, unknown>;
        const { data: store } = await supabaseAdmin
          .from("storefronts")
          .select("handle, display_name, location")
          .eq("id", r['store_id'] as string)
          .maybeSingle();
        const s = (store ?? {}) as Record<string, unknown>;
        listing = {
          id: r['id'] as string,
          store_id: r['store_id'] as string,
          title: r['title'] as string,
          description: (r['description'] as string | null) ?? null,
          price: Number(r['price'] ?? 0),
          currency: (r['currency'] as string) ?? "GHS",
          kind: (r['kind'] as string) ?? "service",
          category: (r['category'] as string | null) ?? null,
          image_url: (r['image_url'] as string | null) ?? null,
          store_handle: (s['handle'] as string) ?? "",
          store_name: (s['display_name'] as string) ?? "",
          store_location: (s['location'] as string | null) ?? null,
        };
      }
    }

    /* Shop-wide promotion: no single listing, but everything that shop sells. */
    let shop: {
      handle: string;
      display_name: string;
      location: string | null;
      tagline: string | null;
      items: { title: string; kind: string; price: number; currency: string; image_url: string | null }[];
    } | null = null;
    const shopId = data.store_id && !listing ? data.store_id : null;
    if (shopId) {
      const { data: row } = await supabaseAdmin
        .from("storefronts")
        .select("handle, display_name, location, tagline")
        .eq("id", shopId)
        .maybeSingle();
      if (row) {
        const s = row as Record<string, unknown>;
        const { data: items } = await supabaseAdmin
          .from("store_services")
          .select("title, kind, price, currency, image_url")
          .eq("store_id", shopId)
          .eq("active", true)
          .order("sort", { ascending: true })
          .limit(12);
        shop = {
          handle: (s['handle'] as string) ?? "",
          display_name: (s['display_name'] as string) ?? "",
          location: (s['location'] as string | null) ?? null,
          tagline: (s['tagline'] as string | null) ?? null,
          items: (items ?? []) as unknown as {
            title: string;
            kind: string;
            price: number;
            currency: string;
            image_url: string | null;
          }[],
        };
      }
    }

    const { SITE_URL } = await import("@/lib/site");
    const handle = listing?.store_handle || shop?.handle || "";
    const shopLink = handle ? `${SITE_URL}/market/${handle}` : SITE_URL;

    const proof = listing
      ? [
          `${listing.kind === "product" ? "Product" : "Service"}: ${listing.title}`,
          `Price: ${listing.currency} ${listing.price}`,
          listing.category && `Category: ${listing.category}`,
          listing.description && `Details: ${listing.description}`,
          `Sold by ${listing.store_name} on KnL Mall`,
          listing.store_location && `Location: ${listing.store_location}`,
        ]
          .filter(Boolean)
          .join("\n")
      : shop
        ? [
            `Shop: ${shop.display_name} on KnL Mall`,
            shop.tagline && `About: ${shop.tagline}`,
            shop.location && `Location: ${shop.location}`,
            `Shop page: ${shopLink}`,
            "What they sell:",
            ...shop.items.map(
              (i) => `- ${i.title} (${i.kind}) — ${i.currency} ${Number(i.price ?? 0)}`,
            ),
          ]
            .filter(Boolean)
            .join("\n")
        : "KnL Mall is the marketplace where Ghanaian businesses sell products and services with their own branded shop page.";

    const brief: PostBrief = {
      platform: data.platform,
      post_format: "single",
      objective: data.angle === "platform" ? "awareness" : "sales",
      topic: listing
        ? `Promoting ${listing.title} from ${listing.store_name}`
        : shop
          ? `Spotlight on ${shop.display_name} on KnL Mall`
          : "Marketing KnL Mall",
      key_message: data.notes || (listing
        ? `${listing.title} is available on KnL Mall from ${listing.store_name} at ${listing.currency} ${listing.price} — shoppers can order straight from the shop page.`
        : shop
          ? `${shop.display_name} sells ${shop.items.length} products and services on KnL Mall — customers can browse the whole shop and order in a few taps.`
          : "KnL Mall gives every business a branded shop page where customers can order products and book services instantly."),
      audience: brand.audience,
      proof,
      cta: data.cta || brand.default_cta || "Tap the link to see the shop",
      link: data.link || shopLink,
      tone: brand.tone,
      emoji_use: brand.emoji_use,
      language: brand.language,
      hashtags: brand.hashtags,
      avoid: brand.banned_words,
      notes: data.notes,
      scheduled_for: "",
    };

    const { writeSocialPost } = await import("@/lib/social.server");
    const result = await writeSocialPost(brand, brief);
    if (!result.ok || !result.body)
      return { ok: false, error: result.error ?? "The AI writer could not produce this post." };

    const { data: inserted, error } = await supabaseAdmin
      .from("content_items")
      .insert({
        partner_id: partnerId,
        title: listing
          ? listing.title.slice(0, 120)
          : shop
            ? `${shop.display_name} — shop spotlight`.slice(0, 120)
            : "KnL Mall marketing post",
        channel: data.platform,
        format: "marketing",
        topic: brief.topic,
        brief: brief.key_message,
        body: result.body,
        status: "review",
        automation_status: "done",
        spec: {
          ...brief,
          listing_id: listing?.id ?? "",
          listing_title: listing?.title ?? "",
          store_id: shopId ?? "",
          shop_name: shop?.display_name ?? listing?.store_name ?? "",
          image_url: listing?.image_url ?? shop?.items.find((i) => i.image_url)?.image_url ?? "",
          // The real product photo, kept untouched so videos can reference it
          // even after a generated promo image overwrites image_url.
          product_image: listing?.image_url ?? shop?.items.find((i) => i.image_url)?.image_url ?? "",
          seo_title: result.seo?.title ?? "",
          seo_keywords: result.seo?.keywords.join(", ") ?? "",
          alt_text: result.seo?.alt_text ?? "",
        } as unknown as Record<string, string>,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any)
      .select("id")
      .maybeSingle();
    if (error) return { ok: false, error: error.message };

    return { ok: true, error: null, id: (inserted as { id?: string } | null)?.id ?? null, body: result.body };
  });

/** Save manual edits to a marketing post. */
export const saveMarketingPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), body: z.string().max(20000) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("content_items")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update({ body: data.body } as any)
      .eq("id", data.id)
      .eq("partner_id", partnerId);
    return { ok: !error, error: error?.message ?? null };
  });

export const deleteMarketingPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("content_items")
      .delete()
      .eq("id", data.id)
      .eq("partner_id", partnerId);
    return { ok: !error, error: error?.message ?? null };
  });

/* ── Media ─────────────────────────────────────────────────────── */

async function loadPost(partnerId: string, id: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("content_items")
    .select("id, partner_id, title, body, spec, channel")
    .eq("id", id)
    .eq("partner_id", partnerId)
    .maybeSingle();
  return data as Record<string, unknown> | null;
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

/** Generate a branded promo image, with the headline text rendered on it. */
export const generateMarketingImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        headline: z.string().min(2).max(80),
        subtext: z.string().max(120).default(""),
        style: z.string().max(30).default("bold"),
        extra: z.string().max(600).default(""),
        /** Uploaded product photos the flyer must use unchanged. */
        photos: z.array(z.string().max(600)).max(4).default([]),
        /** Price badge text, e.g. "GHS 250". */
        price: z.string().max(60).default(""),
        /** Call to action bar text. */
        cta: z.string().max(80).default(""),
        /** Lock every image to the fixed KnL look. */
        brand: z.boolean().default(true),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const post = await loadPost(partnerId, data.id);
    if (!post) return { ok: false, error: "Post not found" };
    const spec = specOf(post as { spec?: unknown });

    const styleLine =
      {
        bold: "bold advertising poster, huge condensed headline, high contrast, strong brand colours",
        clean: "clean minimal product card, generous white space, soft shadow, modern sans-serif type",
        luxury: "premium dark background with gold accents, elegant serif headline, luxurious lighting",
        street: "vibrant urban street style, energetic colour blocking, youthful poster design",
        flyer: "sales flyer layout with a large circular price badge and a clear call-to-action bar",
      }[data.style] ?? "bold advertising poster";

    const brandLines = [
      "Format: a tall portrait marketing poster built as one continuous premium retail campaign layout, exactly in this fixed template.",
      "Top-left brand lockup: the brand name alone as a pure text wordmark in heavy uppercase letters, spelled exactly \"KNLMALL\", with the small tagline underneath spelled exactly \"Shop. Save. Live Better.\". Absolutely no logo symbol, icon, circle, ring, monogram, letter mark or emblem of any kind next to or around the wordmark — text only. The wordmark must always read KNLMALL — never any other brand name.",
      "Upper block, left column: a small wide-letter-spaced kicker word, then a very large bold headline, then two or three lines of calm supporting copy in a lighter weight.",
      "Under that copy: a single row of four thin line icons separated by hairline vertical dividers, each with a short two-word label beneath it.",
      "Below the icons: one solid pill-shaped call-to-action button with an arrow, in the brand yellow (#FFD814) with black text.",
      "Upper block, right column: a realistic modern smartphone mockup standing upright, angled slightly, showing a clean shopping app screen with the plain KNLMALL text wordmark in its header.",
      "Along the bottom of the upper block: a tidy product still-life group photographed on a bright surface, including a branded shopping bag carrying the plain KNLMALL text wordmark.",
      "Middle band on a soft ivory background: a bold section heading, one short sentence under it, then a row of five rounded category photo tiles, each with a dark caption bar and a small arrow at its bottom edge.",
      "Bottom band: a full-width solid deep ink black (#111111) footer holding the plain KNLMALL text wordmark on the left, three small icon-and-label trust items in the middle, an outlined pill button on the right, and the web address spelled exactly \"knlmall.knltechnologies.com\" beneath it.",
      "Palette: ivory (#F5F3EE) and white backgrounds, deep ink black (#111111) panels and type, brand yellow (#FFD814) for the main call to action only.",
      "Typography: modern geometric sans-serif, heavy weights for headings, comfortable margins, everything left aligned in its column.",
      "Photography must look like real professional product and lifestyle photography, brightly and evenly lit.",
      "Never show any other company's name, logo or brand mark anywhere in the poster.",
      "The composition must be laid out identically every time so the brand is instantly recognisable.",
    ];

    const photos = data.photos.filter(Boolean);
    const photoLines = photos.length
      ? [
          `${photos.length} product photo${photos.length > 1 ? "s are" : " is"} attached as reference.`,
          "Use the attached product(s) exactly as shown — same shape, colours, branding and details. Do not redesign, replace or invent products.",
          "Cut the product(s) out of their original background cleanly and lay them out on the flyer as the visual hero.",
        ]
      : [];

    const prompt = [
      data.brand
        ? `Design a tall portrait KNLMALL marketing poster${photos.length ? " using the attached product photo(s)" : ""}.`
        : photos.length
          ? "Design a simple, clean square promotional flyer for social media using the attached product photo(s)."
          : "Design a square social media advertisement image.",
      ...(data.brand ? brandLines : [`Style: ${styleLine}.`]),
      ...photoLines,
      data.brand
        ? `Set the main headline, spelled exactly: "${data.headline}".`
        : `Render this headline text on the image, spelled exactly: "${data.headline}".`,
      data.subtext && `Include this smaller supporting line, spelled exactly: "${data.subtext}".`,
      data.price &&
        `Show the price in a clear price badge, spelled exactly: "${data.price}". It must be one of the most visible elements.`,
      data.cta &&
        (data.brand
          ? `The main call-to-action button text is spelled exactly: "${data.cta}".`
          : `Place a call-to-action bar near the bottom with this text, spelled exactly: "${data.cta}".`),
      spec['listing_title']
        ? `The advert promotes: ${spec['listing_title']}.`
        : spec['shop_name'] && `The advert promotes the shop ${spec['shop_name']} on KnL Mall.`,
      data.extra && `Additional direction: ${data.extra}.`,
      !data.brand && "Keep the layout simple and uncluttered: hero product, headline, price, call to action.",
      "Text must be crisp, correctly spelled and easy to read. No watermarks, no lorem ipsum, no gibberish letters.",
    ]
      .filter(Boolean)
      .join(" ");


    const { generatePromoImage } = await import("@/lib/marketing.server");
    const result = await generatePromoImage(prompt, partnerId, photos);
    if (!result.ok || !result.url) return { ok: false, error: result.error ?? "Image generation failed." };

    await patchSpec(data.id, { image_url: result.url });
    return { ok: true, error: null, url: result.url };
  });

/** Kick off a short promo video. Returns a job id the page polls. */
export const startMarketingVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        headline: z.string().min(2).max(80),
        scene: z.string().max(600).default(""),
        aspect: z.enum(["9:16", "16:9"]).default("9:16"),
        /** Optional product reference photo the model must copy exactly. */
        reference: z.string().max(600).default(""),
        /** Lock every video to the fixed KnL look. */
        brand: z.boolean().default(true),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const post = await loadPost(partnerId, data.id);
    if (!post) return { ok: false, error: "Post not found" };
    const spec = specOf(post as { spec?: unknown });

    const brandLines = [
      "Strict corporate brand template, deliberately very simple.",
      "Visuals: flat solid deep navy blue (#0B2545) environment, clean white (#FFFFFF) bold geometric sans-serif on-screen text, one small amber (#F5A524) accent element only.",
      "No gradient backgrounds, no textures, no patterns, no stock footage, no busy scenes, no multiple locations, no live actors unless essential.",
      "Motion must be smooth, minimal and repeatable — subtle camera drift or a single product reveal, nothing chaotic.",
      "No extra colours, no icons, no confetti, no glow, no borders, no heavy shadows.",
    ];

    const merchant = spec['shop_name'] || "the merchant";
    const productRef = data.reference || spec['product_image'] || spec['image_url'] || "";

    const productLines = productRef
      ? [
          "PRODUCT: The attached image <IMAGE_REF_0> is the exact product reference. Keep the product completely accurate to it — do not redesign, distort, replace, or invent any part of it. Preserve its original shape, proportions, colours, details, branding and texture.",
          "BACKGROUND: Remove the original background completely and isolate the product. Place it on a clean, premium KnL-branded deep navy background with subtle depth and lighting, kept simple so the product stays the main focus.",
          "ANIMATION: Start with the product appearing smoothly in the centre. Use subtle professional movement — a gentle rotation, a slow camera push-in, or a slight floating motion. Realistic and elegant, no excessive effects.",
        ]
      : [];

    const prompt = [
      `Create a premium 8-10 second vertical (9:16) promotional product video for KnL Mall, in a single continuous shot. High-quality commercial product photography, smooth motion, sharp product details.`,
      ...(data.brand ? brandLines : ["Cinematic lighting, energetic motion, varied scenery."]),
      ...productLines,
      spec['listing_title'] && !productRef ? `The video advertises: ${spec['listing_title']}.` : "",
      `TEXT ANIMATION: After the product appears, smoothly slide in from the side the merchant name, spelled exactly: "${merchant}". Then introduce the line, spelled exactly: "Available on KnL Mall". Follow with the KnL Mall brand mark. Clean modern typography, highly readable, smooth professional animation.`,
      data.headline && `Feature this headline on screen, spelled exactly: "${data.headline}".`,
      data.scene && `Additional direction: ${data.scene}.`,
      "ENDING: The product remains visible while the KnL Mall branding and merchant name stay on screen briefly.",
      "IMPORTANT: No people. No hands. No extra products. No fake features. No unnecessary objects. No busy backgrounds. No excessive transitions. No flashy effects. Do not change the product.",
      "Upbeat modern background music. No dialogue. No extra sound effects. No scene cuts.",
      "Optimized for Facebook Reels, Instagram Reels, TikTok and WhatsApp Status. Consider micro-detail, expression and timing.",
    ]
      .filter(Boolean)
      .join(" ");

    const { startPromoVideo } = await import("@/lib/marketing.server");
    const { SITE_URL } = await import("@/lib/site");
    const imageUrl = productRef
      ? productRef.startsWith("http")
        ? productRef
        : `${SITE_URL}${productRef}`
      : null;
    const result = await startPromoVideo(prompt, {
      seconds: 8,
      aspect: data.aspect,
      imageUrl,
    });
    if (!result.ok || !result.jobId) return { ok: false, error: result.error ?? "Could not start the video." };

    await patchSpec(data.id, {
      video_job: result.jobId,
      ...(data.reference ? { product_image: data.reference } : {}),
    });
    return { ok: true, error: null, job_id: result.jobId };
  });

/** Poll a running video job; stores the clip when it finishes. */
export const checkMarketingVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), job_id: z.string().max(120) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const post = await loadPost(partnerId, data.id);
    if (!post) return { ok: false, status: "failed", error: "Post not found" };

    const { pollPromoVideo } = await import("@/lib/marketing.server");
    const result = await pollPromoVideo(data.job_id, partnerId);
    if (result.status === "completed" && result.url) {
      await patchSpec(data.id, { video_url: result.url, video_job: "" });
    }
    return {
      ok: result.ok,
      status: result.status,
      url: result.url ?? null,
      error: result.error ?? null,
    };
  });

/**
 * Custom video: the admin writes the whole direction themselves. The prompt is
 * sent to the model as written (no brand template, no auto scene), so the
 * result is exactly what was described.
 */
export const createCustomVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        title: z.string().min(2).max(120),
        prompt: z.string().min(10).max(3000),
        caption: z.string().max(4000).default(""),
        aspect: z.enum(["9:16", "16:9"]).default("9:16"),
        seconds: z.number().int().min(3).max(10).default(8),
        /** Optional photo the clip must animate from / keep exact. */
        reference: z.string().max(600).default(""),
        /** Optional start / middle / end reference frames. */
        refs: z
          .object({ start: z.string().max(600).default(""), middle: z.string().max(600).default(""), end: z.string().max(600).default("") })
          .default({ start: "", middle: "", end: "" }),
        platform: z.string().max(30).default("instagram"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: inserted, error } = await supabaseAdmin
      .from("content_items")
      .insert({
        partner_id: partnerId,
        title: data.title.slice(0, 120),
        channel: data.platform,
        format: "marketing",
        topic: data.title,
        brief: data.prompt.slice(0, 500),
        body: data.caption,
        status: "review",
        automation_status: "done",
        spec: {
          custom_video: "1",
          video_prompt: data.prompt,
          ...(data.reference ? { product_image: data.reference, image_url: data.reference } : {}),
        } as unknown as Record<string, string>,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any)
      .select("id")
      .maybeSingle();
    if (error) return { ok: false, error: error.message, id: null, job_id: null };
    const id = (inserted as { id?: string } | null)?.id ?? null;
    if (!id) return { ok: false, error: "The video post could not be saved.", id: null, job_id: null };

    const { startPromoVideo } = await import("@/lib/marketing.server");
    const { SITE_URL } = await import("@/lib/site");
    const ref = data.reference.trim();
    const imageUrl = ref ? (ref.startsWith("http") ? ref : `${SITE_URL}${ref}`) : null;

    const abs = (u: string) => (u ? (u.startsWith("http") ? u : `${SITE_URL}${u}`) : "");
    const result = await startPromoVideo(data.prompt, {
      seconds: data.seconds,
      aspect: data.aspect,
      imageUrl,
      engine: "custom_video",
      refs: { start: abs(data.refs.start), middle: abs(data.refs.middle), end: abs(data.refs.end) },
    });
    if (!result.ok || !result.jobId)
      return { ok: false, error: result.error ?? "Could not start the video.", id, job_id: null };

    await patchSpec(id, { video_job: result.jobId });
    return { ok: true, error: null, id, job_id: result.jobId };
  });


/* ── Publishing ────────────────────────────────────────────────── */

/** Send a marketing post to every connected page on the marketing account. */
export const publishMarketingPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        channel_ids: z.array(z.string().uuid()).max(20).default([]),
        media: z.enum(["text", "image", "video", "all"]).default("all"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const partnerId = await marketingPartner(context.supabase, context.userId);
    const ownerId = (await marketingOwnerId()) ?? context.userId;
    const { dispatchPost } = await import("@/lib/marketing-dispatch.server");
    return dispatchPost({
      partnerId,
      contentId: data.id,
      ownerId,
      media: data.media,
      channelIds: data.channel_ids,
    });
  });

