import { chargeCredits, refundCredits } from "./credits.server";
import { storeModuleActive } from "./business-modules.server";
import type { BrandProfile, PostBrief } from "@/lib/social";
import {
  automationKinds,
  currentPeriod,
  defaultStoreAutomation,
  type AutomationKind,
  type StoreAutomation,
  type StoreAutomationView,
} from "@/lib/store-automation";

type Store = {
  id: string; user_id: string; handle: string; display_name: string; tagline: string | null;
  bio: string | null; location: string | null; brand_color: string | null; business_type: string | null;
  whatsapp_number: string | null;
};
type Listing = {
  id: string; title: string; description: string | null; price: number | null; currency: string | null;
  image_url: string | null; images: string[] | null; kind: string | null; category: string | null; stock: number | null;
};

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Load (creating if missing) a store's automation row, resetting usage in a new month. */
export async function ensureStoreAutomation(storefrontId: string): Promise<StoreAutomation> {
  const db = await admin();
  const { data } = await db.from("store_automation").select("*").eq("storefront_id", storefrontId).maybeSingle();
  if (!data) {
    const fresh = defaultStoreAutomation(storefrontId);
    await db.from("store_automation").insert({ storefront_id: storefrontId });
    return fresh;
  }
  const row = data as unknown as StoreAutomation;
  const period = currentPeriod();
  if (row.period !== period) {
    await db.from("store_automation").update({ period, text_used: 0, image_used: 0, video_used: 0 }).eq("storefront_id", storefrontId);
    return { ...row, period, text_used: 0, image_used: 0, video_used: 0 };
  }
  return row;
}

export async function loadStoreAutomationView(storefrontId: string): Promise<StoreAutomationView | null> {
  const db = await admin();
  const { data: store } = await db.from("storefronts").select("id, handle, display_name").eq("id", storefrontId).maybeSingle();
  if (!store) return null;
  await pollVideos(storefrontId);
  const settings = await ensureStoreAutomation(storefrontId);
  const { data: outputs } = await db.from("store_automation_outputs")
    .select("id, kind, listing_title, body, media_url, status, error, post_result, created_at")
    .eq("storefront_id", storefrontId).order("created_at", { ascending: false }).limit(24);
  const channels = await storeChannels(storefrontId);
  return { store, settings, outputs: outputs ?? [], channels };
}

/** The account (partner) that owns a store — its connected social pages are the post targets. */
async function storePartner(storefrontId: string): Promise<{ partnerId: string | null; userId: string | null }> {
  const db = await admin();
  const { data: st } = await db.from("storefronts").select("user_id").eq("id", storefrontId).maybeSingle();
  if (!st?.user_id) return { partnerId: null, userId: null };
  const { data: prof } = await db.from("profiles").select("partner_id").eq("id", st.user_id).maybeSingle();
  return { partnerId: (prof?.partner_id as string | null) ?? null, userId: st.user_id };
}

/** Social pages are private to the store owner's account, including for admin-managed stores. */
async function postingPartnerIds(storefrontId: string): Promise<string[]> {
  const own = await storePartner(storefrontId);
  return own.partnerId ? [own.partnerId] : [];
}

export async function storeChannels(storefrontId: string) {
  const ids = await postingPartnerIds(storefrontId);
  if (!ids.length) return [];
  const db = await admin();
  const { data } = await db.from("social_channels").select("id, platform, account_label, status").in("partner_id", ids);
  return (data ?? []) as { id: string; platform: string; account_label: string; status: string }[];
}

/** Current public contact details for captions, including the seller's registration phone when available. */
async function storeContactLines(storefrontId: string, whatsappNumber?: string | null) {
  const db = await admin();
  const { data: application } = await db.from("seller_applications")
    .select("phone")
    .eq("store_id", storefrontId)
    .eq("status", "approved")
    .order("reviewed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const phone = application?.phone?.trim() ?? "";
  const whatsapp = whatsappNumber?.trim() ?? "";
  if (phone && whatsapp && phone !== whatsapp) return [`Phone: ${phone}`, `WhatsApp: ${whatsapp}`];
  const shared = whatsapp || phone;
  return shared ? [`Phone / WhatsApp: ${shared}`] : [];
}

function appendContactLines(caption: string, contacts: string[]) {
  if (!contacts.length) return caption;
  return `${caption.trim()}\n\n${contacts.join("\n")}`;
}

/** Publish one finished output to the store's selected social pages. Pass force for a manual repost (ignores the auto_post switch). */
async function autoPostOutput(outputId: string, force = false) {
  const db = await admin();
  const { data: out } = await db.from("store_automation_outputs").select("*").eq("id", outputId).maybeSingle();
  if (!out || (out.status !== "ready" && !(force && out.status === "posted"))) return;
  if (!(await storeModuleActive(out.storefront_id))) return;
  const s = await ensureStoreAutomation(out.storefront_id);
  const ids = s.post_channel_ids ?? [];
  if ((!s.auto_post && !force) || ids.length === 0) return;
  const partnerIds = await postingPartnerIds(out.storefront_id);
  if (!partnerIds.length) {
    await db.from("store_automation_outputs").update({ post_result: "No social pages are connected to this store's account." }).eq("id", outputId);
    return;
  }
  const { data: chs } = await db.from("social_channels").select("*").in("partner_id", partnerIds).in("id", ids);
  const rows = (chs ?? []) as unknown as { id: string; platform: string; account_label: string; target_ref: string | null; publish_mode: string; webhook_url: string | null; status: string }[];
  if (!rows.length) return;
  const { data: secretRows } = await db.from("social_channel_secrets").select("channel_id, credentials").in("channel_id", rows.map((r) => r.id));
  const secrets = new Map(((secretRows ?? []) as { channel_id: string; credentials: Record<string, unknown> }[]).map((x) => [x.channel_id, x.credentials ?? {}]));
  const { data: store } = await db.from("storefronts").select("handle, display_name, whatsapp_number").eq("id", out.storefront_id).maybeSingle();
  const { data: listing } = out.listing_id ? await db.from("store_services").select("price, currency").eq("id", out.listing_id).maybeSingle() : { data: null };
  const { SITE_URL } = await import("@/lib/site");
  const link = store && out.listing_id ? `${SITE_URL}/market/${store.handle}/listing/${out.listing_id}` : SITE_URL;
  const price = listing && Number(listing.price) > 0 ? `${listing.currency || "GHS"} ${Number(listing.price).toFixed(2)}` : "";
  const contacts = await storeContactLines(out.storefront_id, store?.whatsapp_number);
  const caption = appendContactLines(
    out.body || [`${out.listing_title}${price ? ` — ${price}` : ""}`, `From ${store?.display_name ?? "KnL Mall"}. Order here: ${link}`, `#KnLMall`].join("\n\n"),
    contacts,
  );
  const isVideo = out.kind === "video";
  const { publishToChannel } = await import("@/lib/social-publish.server");
  const results: string[] = [];
  let okCount = 0;
  for (const ch of rows) {
    if (ch.status === "disabled") { results.push(`${ch.account_label}: paused`); continue; }
    const short = await chargeCredits(partnerIds[0] ?? null, "post", out.id);
    if (short) { results.push(`${ch.account_label}: ${short}`); break; }
    const r = await publishToChannel(
      { channelId: ch.id, platform: ch.platform, accountLabel: ch.account_label, targetRef: ch.target_ref, publishMode: ch.publish_mode, webhookUrl: ch.webhook_url,
        credentials: { ...(secrets.get(ch.id) ?? {}), ...(isVideo && out.media_url ? { video_url: out.media_url } : {}) } },
      { id: out.id, title: out.listing_title ?? "", body: caption, link, hashtags: "#KnLMall", imageUrl: isVideo ? null : out.media_url, videoUrl: isVideo ? out.media_url : null, scheduledFor: null, partnerId: (ch as { partner_id?: string }).partner_id ?? "", userId: null },
    );
    if (r.ok) okCount++; else await refundCredits(partnerIds[0] ?? null, "post", out.id);
    results.push(`${ch.account_label}: ${r.ok ? "posted" : r.detail}`);
  }
  await db.from("store_automation_outputs").update({ status: okCount ? "posted" : "ready", post_result: results.join(" · ") }).eq("id", outputId);
  return results.join(" · ");
}

/** Manual repost of a finished output to the store's ticked pages, even when auto-post is off. */
export async function repostStoreOutput(outputId: string, storefrontId: string) {
  const db = await admin();
  const { data: out } = await db.from("store_automation_outputs").select("status").eq("id", outputId).eq("storefront_id", storefrontId).maybeSingle();
  if (!out) return { ok: false, detail: "Content not found." };
  if (out.status !== "ready" && out.status !== "posted") return { ok: false, detail: "This item is not finished yet — nothing to repost." };
  const result = await autoPostOutput(outputId, true);
  if (!result) return { ok: false, detail: "No pages are ticked for this store — tick at least one page and save first." };
  return { ok: true, detail: result };
}

function priceLine(l: Listing) {
  const p = Number(l.price ?? 0);
  return p > 0 ? `${l.currency || "GHS"} ${p.toFixed(2)}` : "Price on request";
}

function storeBrand(store: Store, s: StoreAutomation): BrandProfile {
  return {
    partner_id: "", brand_name: store.display_name, tagline: store.tagline ?? "",
    description: store.bio ?? `${store.display_name} sells on KnL Mall.`,
    industry: store.business_type ?? "Retail", audience: `Shoppers in ${store.location || "Ghana"}`,
    voice: s.style || "Friendly, trustworthy and clear", tone: s.style || "Warm and professional",
    value_props: "Real product photos, clear prices, order directly from the store",
    keywords: `${store.display_name}, ${store.location ?? "Ghana"}, KnL Mall`,
    hashtags: `#KnLMall #${store.handle.replace(/[^a-z0-9]/gi, "")}`,
    banned_words: "guaranteed, cheapest, best ever", default_cta: "Order now on KnL Mall",
    website: "", handles: {}, emoji_use: "sparing", language: "English",
  };
}

function lookLine(store: Store, s: StoreAutomation) {
  return [
    s.style && `Visual style: ${s.style}.`,
    (s.colors || store.brand_color) && `Brand colours: ${s.colors || store.brand_color}.`,
    s.notes && `Store instructions: ${s.notes}.`,
  ].filter(Boolean).join(" ");
}

function imagePeopleDirection(value: string) {
  const directions: Record<string, string> = {
    product_only: "No people, hands, shoppers, customers, cashiers or checkout activity. The product is the sole hero.",
    model_holding: "Show one believable person naturally holding the product. Keep the product unobstructed and accurate; do not depict ordering or checkout.",
    model_using: "Show one believable person naturally using the product as intended. Keep the product recognizable; do not depict ordering or checkout.",
    staff: "Show a professional store staff member presenting the product. Do not show a customer transaction, order handoff, checkout or delivery scene.",
    custom: "Follow the people direction in the store's custom prompt. Never depict a customer order, checkout, delivery handoff or marketplace transaction unless explicitly requested there.",
  };
  return directions[value] ?? directions["product_only"];
}

function exactImageText(s: StoreAutomation) {
  const entries = [
    s.image_headline_enabled && s.image_headline.trim() && `Headline: "${s.image_headline.trim()}"`,
    s.image_offer_enabled && s.image_offer.trim() && `Offer or price: "${s.image_offer.trim()}"`,
    s.image_cta_enabled && s.image_cta.trim() && `Call to action: "${s.image_cta.trim()}"`,
  ].filter(Boolean);
  return entries.length
    ? `Render only this exact supplied text, once each, with no extra words: ${entries.join("; ")}.`
    : "Do not add any headline, price, offer, call to action, marketplace wording or other text to the image.";
}

async function generateOne(kind: AutomationKind, store: Store, s: StoreAutomation, listing: Listing) {
  const db = await admin();
  const { SITE_URL } = await import("@/lib/site");
  const link = `${SITE_URL}/market/${store.handle}/listing/${listing.id}`;
  const photo = listing.image_url || listing.images?.[0] || "";
  const price = priceLine(listing);
  const base = { storefront_id: store.id, kind, listing_id: listing.id, listing_title: listing.title };
  const contacts = await storeContactLines(store.id, store.whatsapp_number);
  const fallbackCaption = appendContactLines(
    [`${listing.title} — ${price}`, `From ${store.display_name}. Order here: ${link}`, storeBrand(store, s).hashtags].join("\n\n"),
    contacts,
  );

  if (kind === "text") {
    const proof = [
      `${listing.kind === "service" ? "Service" : "Product"}: ${listing.title}`,
      listing.description && `Description: ${listing.description}`,
      listing.category && `Category: ${listing.category}`, `Price: ${price}`,
      `Sold by ${store.display_name}${store.location ? ` in ${store.location}` : ""}`, `Link: ${link}`,
      ...contacts,
    ].filter(Boolean).join("\n");
    const brand = storeBrand(store, s);
    const brief: PostBrief = {
      platform: "instagram", post_format: "single", objective: "sales", topic: listing.title,
      key_message: `Present ${listing.title} from ${store.display_name} as a trusted purchase.`,
      audience: brand.audience, proof, cta: "Order on KnL Mall", link, tone: brand.tone,
      emoji_use: "sparing", language: "English", hashtags: brand.hashtags, avoid: brand.banned_words,
      notes: [lookLine(store, s), "Include the supplied phone and WhatsApp contact lines exactly. Use the exact price and link. Never invent discounts, reviews, guarantees or specifications."].filter(Boolean).join(" "),
      scheduled_for: "",
    };
    const { writeSocialPost } = await import("@/lib/social.server");
    const res = await writeSocialPost(brand, brief, { premium: true });
    if (!res.ok || !res.body) throw new Error(res.error ?? "The writer failed.");
    const body = appendContactLines(res.body, contacts.filter((contact) => !res.body?.includes(contact)));
    const { data: row } = await db.from("store_automation_outputs").insert({ ...base, body, media_url: photo || null, status: "ready" }).select("id").single();
    if (row) await autoPostOutput(row.id);
    return;
  }

  const refs = [s.ref_start, s.ref_middle, s.ref_end].filter(Boolean);
  if (kind === "image") {
    const { generatePromoImage } = await import("@/lib/marketing.server");
    const customBrief = s.image_brief_enabled ? [
      s.image_scene_enabled && s.image_scene.trim() ? `Required scene and setting: ${s.image_scene.trim()}` : "Use an elegant, contextually relevant product set with clean depth, tactile materials and disciplined negative space.",
      s.image_people_enabled ? imagePeopleDirection(s.image_people) : "",
      s.image_custom_prompt_enabled && s.image_custom_prompt.trim() ? `Store's custom creative instruction: ${s.image_custom_prompt.trim()}` : "",
      exactImageText(s),
    ] : [
      "Use the original premium product campaign design: an elegant, contextually relevant product set with clean depth, tactile materials and disciplined negative space.",
      "Choose people treatment and composition naturally for the product while keeping the product as the clear hero.",
      "Do not add any headline, price, offer, call to action, marketplace wording or other text to the image.",
    ];
    const prompt = [
      `Create a world-class square product campaign for the store "${store.display_name}"—premium, modern, refined and product-focused. This is an advertising image, not a customer order on KnL Mall.`,
      photo ? "REFERENCE 1 is the exact hero product. Reproduce it faithfully and make it the largest, sharpest, most visually important element." : `Create an accurate, believable hero presentation of ${listing.title}.`,
      refs.length ? "References after the product photo guide only the approved brand atmosphere, palette and composition; they must never change the product itself." : "",
      lookLine(store, s),
      ...customBrief,
      "Use realistic contact shadows and premium studio lighting with a large soft key, controlled highlights and subtle rim separation. Keep the composition uncluttered and avoid generic templates.",
      "When text is supplied, use sophisticated retail typography with strong hierarchy and generous spacing. Keep every supplied word fully legible and safely inside the square canvas.",
      "Never show an online order screen, shopping cart, checkout, payment, parcel delivery, customer collecting an order, or a generic KnL Mall ordering scene. No fake discounts, reviews, claims, specifications, watermarks, extra logos, random symbols, gibberish text, duplicated products or altered packaging.",
    ].filter(Boolean).join(" ");
    const res = await generatePromoImage(prompt, store.id, [photo, ...refs].filter(Boolean), { engine: "marketing" });
    if (!res.ok || !res.url) throw new Error(res.error ?? "Image generation failed.");
    const { data: row } = await db.from("store_automation_outputs").insert({ ...base, body: fallbackCaption, media_url: res.url, status: "ready" }).select("id").single();
    if (row) await autoPostOutput(row.id);
    return;
  }

  const { startPromoVideo } = await import("@/lib/marketing.server");
  const prompt = [
    `A short vertical product video for ${store.display_name} showing ${listing.title} (${price}).`,
    "Show the exact product from the photo in a clean, believable setting with smooth, subtle camera motion. Keep every product detail accurate.",
    lookLine(store, s), "Soft upbeat background music, no narration.",
  ].filter(Boolean).join(" ");
  const res = await startPromoVideo(prompt, {
    seconds: 8, aspect: "9:16", imageUrl: photo || null, engine: "marketing",
    refs: { start: s.ref_start, middle: s.ref_middle, end: s.ref_end },
  });
  if (!res.ok || !res.jobId) throw new Error(res.error ?? "Video could not start.");
  await db.from("store_automation_outputs").insert({ ...base, body: fallbackCaption, job_id: res.jobId, status: "rendering" });
}

/** Check videos still rendering for one store. */
async function pollVideos(storefrontId: string) {
  const db = await admin();
  const { data } = await db.from("store_automation_outputs").select("id, job_id")
    .eq("storefront_id", storefrontId).eq("status", "rendering").limit(5);
  if (!data?.length) return;
  const { pollPromoVideo } = await import("@/lib/marketing.server");
  for (const row of data) {
    if (!row.job_id) continue;
    const r = await pollPromoVideo(row.job_id, storefrontId);
    if (r.status === "completed" && r.url) await db.from("store_automation_outputs").update({ status: "ready", media_url: r.url }).eq("id", row.id).then(() => autoPostOutput(row.id as string));
    else if (r.status === "failed") await db.from("store_automation_outputs").update({ status: "failed", error: r.error ?? "Video failed" }).eq("id", row.id);
  }
}

/**
 * Run one store. Each content type is checked separately against its own
 * switch, monthly limit (never above the admin cap) and schedule.
 */
export async function runStoreAutomation(storefrontId: string, opts: { force?: AutomationKind } = {}) {
  const db = await admin();
  if (!(await storeModuleActive(storefrontId))) return { ok: false, detail: "Store module is disabled or unavailable." };
  await pollVideos(storefrontId);
  const s = await ensureStoreAutomation(storefrontId);
  if (s.admin_paused && !opts.force) return { ok: true, detail: "Paused by admin." };
  const { data: storeRow } = await db.from("storefronts")
    .select("id, user_id, handle, display_name, tagline, bio, location, brand_color, business_type, whatsapp_number").eq("id", storefrontId).maybeSingle();
  const store = storeRow as Store | null;
  if (!store) return { ok: false, detail: "Store not found." };

  const done: string[] = [];
  const errors: string[] = [];
  let cursor = s.cursor ?? 0;
  const patch: Record<string, unknown> = {};

  for (const { id: kind } of automationKinds) {
    const enabled = s[`${kind}_enabled`];
    const limit = Math.min(s[`${kind}_limit`], s[`${kind}_cap`]);
    const used = s[`${kind}_used`];
    const last = s[`last_${kind}_at`];
    const due = !last || Date.now() - new Date(last).getTime() >= s[`${kind}_hours`] * 3_600_000;
    if (opts.force ? opts.force !== kind : !(enabled && due)) continue;
    if (used >= limit) { if (opts.force) errors.push(`${kind}: monthly limit reached`); continue; }

    const { data: listings } = await db.from("store_services")
      .select("id, title, description, price, currency, image_url, images, kind, category, stock")
      .eq("store_id", store.id).eq("active", true).order("sort").order("created_at");
    if (!listings?.length) { errors.push("No active listings to promote."); break; }
    const listing = listings[cursor % listings.length] as Listing;
    cursor += 1;
    const payer = (await storePartner(store.id)).partnerId;
    const short = await chargeCredits(payer, kind, store.id);
    if (short) { errors.push(`${kind}: ${short}`); continue; }
    try {
      await generateOne(kind, store, s, listing);
      patch[`${kind}_used`] = used + 1;
      patch[`last_${kind}_at`] = new Date().toISOString();
      done.push(`${kind} for ${listing.title}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Generation failed";
      await refundCredits(payer, kind, store.id);
      patch[`last_${kind}_at`] = new Date().toISOString();
      errors.push(`${kind}: ${msg}`);
      await db.from("store_automation_outputs").insert({ storefront_id: store.id, kind, listing_id: listing.id, listing_title: listing.title, status: "failed", error: msg });
    }
  }

  if (done.length || errors.length) {
    await db.from("store_automation").update({
      ...patch, cursor,
      last_status: done.length ? `Made ${done.join(", ")}` : "Nothing made",
      last_error: errors.length ? errors.join(" · ") : null,
    }).eq("storefront_id", store.id);
  }
  return { ok: errors.length === 0, detail: [...done, ...errors].join(" · ") || "Nothing due." };
}

/** Cron entry: every store with at least one type switched on. */
export async function runDueStoreAutomations() {
  const db = await admin();
  const { data } = await db.from("store_automation").select("storefront_id")
    .eq("admin_paused", false).or("text_enabled.eq.true,image_enabled.eq.true,video_enabled.eq.true");
  const results: { store: string; detail: string }[] = [];
  for (const row of data ?? []) {
    const r = await runStoreAutomation(row.storefront_id);
    results.push({ store: row.storefront_id, detail: r.detail });
  }
  return { stores: results.length, results };
}

/** Post one of the store's own listings to every active social page on the store owner's account. */
export async function postListingToPages(storefrontId: string, listingId: string) {
  const db = await admin();
  if (!(await storeModuleActive(storefrontId))) return { ok: false, detail: "Your store tool is not active." };
  const { data: listing } = await db.from("store_services")
    .select("id, title, description, price, currency, image_url, images")
    .eq("id", listingId).eq("store_id", storefrontId).maybeSingle();
  if (!listing) return { ok: false, detail: "Listing not found in your store." };
  const partnerIds = await postingPartnerIds(storefrontId);
  if (!partnerIds.length) return { ok: false, detail: "Connect a social page to your account first." };
  const { data: chs } = await db.from("social_channels").select("*").in("partner_id", partnerIds);
  const rows = ((chs ?? []) as unknown as { id: string; platform: string; account_label: string; target_ref: string | null; publish_mode: string; webhook_url: string | null; status: string }[])
    .filter((c) => c.status !== "disabled" && c.platform !== "tiktok");
  if (!rows.length) return { ok: false, detail: "No active social pages are connected yet." };
  const { data: secretRows } = await db.from("social_channel_secrets").select("channel_id, credentials").in("channel_id", rows.map((r) => r.id));
  const secrets = new Map(((secretRows ?? []) as { channel_id: string; credentials: Record<string, unknown> }[]).map((x) => [x.channel_id, x.credentials ?? {}]));
  const { data: store } = await db.from("storefronts").select("handle, display_name, whatsapp_number").eq("id", storefrontId).maybeSingle();
  const { SITE_URL } = await import("@/lib/site");
  const link = store ? `${SITE_URL}/market/${store.handle}/listing/${listing.id}` : SITE_URL;
  const price = Number(listing.price) > 0 ? `${listing.currency || "GHS"} ${Number(listing.price).toFixed(2)}` : "";
  const contacts = await storeContactLines(storefrontId, store?.whatsapp_number);
  const caption = appendContactLines([
    `${listing.title}${price ? ` — ${price}` : ""}`,
    listing.description?.trim() ?? "",
    `From ${store?.display_name ?? "KnL Mall"}. Order here: ${link}`,
    "#KnLMall",
  ].filter(Boolean).join("\n\n"), contacts);
  const image = listing.image_url || (listing.images as string[] | null)?.[0] || null;
  const imageUrl = image && image.startsWith("/") ? `${SITE_URL}${image}` : image;
  const { publishToChannel } = await import("@/lib/social-publish.server");
  const results: string[] = [];
  let okCount = 0;
  for (const ch of rows) {
    const short = await chargeCredits(partnerIds[0] ?? null, "post", listing.id);
    if (short) { results.push(`${ch.account_label}: ${short}`); break; }
    const r = await publishToChannel(
      { channelId: ch.id, platform: ch.platform, accountLabel: ch.account_label, targetRef: ch.target_ref, publishMode: ch.publish_mode, webhookUrl: ch.webhook_url, credentials: secrets.get(ch.id) ?? {} },
      { id: listing.id, title: listing.title, body: caption, link, hashtags: "#KnLMall", imageUrl, videoUrl: null, scheduledFor: null, partnerId: partnerIds[0] ?? "", userId: null },
    );
    if (r.ok) okCount++; else await refundCredits(partnerIds[0] ?? null, "post", listing.id);
    results.push(`${ch.account_label}: ${r.ok ? "posted" : r.detail}`);
  }
  return { ok: okCount > 0, detail: results.join(" · ") };
}
