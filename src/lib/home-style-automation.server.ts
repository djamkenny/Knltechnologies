import type { BrandProfile, PostBrief } from "@/lib/social";
import type { HomeStyleAutomationDashboard, HomeStyleAutomationItem, HomeStyleAutomationSettings, HomeStyleQueueStatus } from "@/lib/home-style-automation";

const HOUSE_EMAIL = "beamahnenoch@gmail.com";

type Product = {
  id: string;
  name: string;
  description: string | null;
  aisle: string;
  brand: string | null;
  unit: string | null;
  price: number;
  currency: string;
  image_url: string | null;
  stock: number;
  active: boolean;
  giveaway_product_id: string | null;
  updated_at: string;
};

const fallbackBrand: BrandProfile = {
  partner_id: "", brand_name: "KnL Home & Style", tagline: "Well-presented essentials for the home",
  description: "KnL Home & Style sells practical home, living, fashion and household products through KnL Mall.",
  industry: "Home and lifestyle retail", audience: "People shopping for useful, well-presented home and lifestyle products in Ghana",
  voice: "Trusted, polished and warm", tone: "Professional, clear and engaging", value_props: "Real product photos, clear prices, human order confirmation and free gifts on selected products",
  keywords: "home, style, household, Ghana, KnL Home & Style", hashtags: "#KnLHomeAndStyle #ShopGhana #KnLMall",
  banned_words: "guaranteed, cheapest, best ever", default_cta: "Order on KnL Home & Style", website: "", handles: {}, emoji_use: "sparing", language: "English",
};

function mapSettings(row: Record<string, unknown> | null): HomeStyleAutomationSettings {
  return {
    enabled: Boolean(row?.['enabled']), frequency_hours: Number(row?.['frequency_hours'] ?? 24),
    platform: String(row?.['platform'] ?? "instagram"), style: String(row?.['style'] ?? "promotional"),
    generate_flyer: row?.['generate_flyer'] !== false, notes: String(row?.['notes'] ?? ""),
    cycle: Number(row?.['cycle'] ?? 1), last_run_at: (row?.['last_run_at'] as string | null) ?? null,
    last_status: (row?.['last_status'] as string | null) ?? null, last_error: (row?.['last_error'] as string | null) ?? null,
    paused_reason: (row?.['paused_reason'] as string | null) ?? null, runs: Number(row?.['runs'] ?? 0),
  };
}

async function houseAccount() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("profiles").select("id, partner_id").eq("email", HOUSE_EMAIL).maybeSingle();
  const row = data as { id?: string; partner_id?: string | null } | null;
  return { ownerId: row?.id ?? null, partnerId: row?.partner_id ?? null };
}

export async function syncHomeStyleQueue() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: settingRow }, { data: products }] = await Promise.all([
    supabaseAdmin.from("home_style_automation_settings").select("cycle").eq("id", true).maybeSingle(),
    supabaseAdmin.from("supermarket_products").select("id, updated_at").eq("active", true).order("sort").order("name"),
  ]);
  const cycle = Number(settingRow?.cycle ?? 1);
  const account = await houseAccount();
  if (!account.partnerId) return;
  const rows = (products ?? []).map((p) => ({ partner_id: account.partnerId, product_id: p.id, product_revision: p.updated_at, cycle, status: "waiting" }));
  if (rows.length) await supabaseAdmin.from("home_style_automation_queue").upsert(rows, { onConflict: "product_id,product_revision,cycle", ignoreDuplicates: true });
}

export async function loadHomeStyleDashboard(): Promise<HomeStyleAutomationDashboard> {
  await syncHomeStyleQueue();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: settingRow }, { data: queueRows }, { data: products }, { data: contents }] = await Promise.all([
    supabaseAdmin.from("home_style_automation_settings").select("*").eq("id", true).maybeSingle(),
    supabaseAdmin.from("home_style_automation_queue").select("*").order("created_at", { ascending: false }).limit(300),
    supabaseAdmin.from("supermarket_products").select("id,name,image_url,price,currency,active").order("sort").order("name"),
    supabaseAdmin.from("content_items").select("id,body,spec").eq("format", "marketing").limit(300),
  ]);
  const settings = mapSettings((settingRow ?? null) as Record<string, unknown> | null);
  const productMap = new Map((products ?? []).map((p) => [p.id, p]));
  const contentMap = new Map((contents ?? []).map((c) => [c.id, c]));
  const current: HomeStyleAutomationItem[] = (queueRows ?? []).filter((q) => q.cycle === settings.cycle).map((q) => {
    const p = productMap.get(q.product_id);
    const c = q.content_id ? contentMap.get(q.content_id) : null;
    const spec = (c?.spec ?? {}) as Record<string, string>;
    return {
      id: q.id, product_id: q.product_id, product_revision: q.product_revision, cycle: q.cycle,
      status: q.status as HomeStyleQueueStatus, content_id: q.content_id, attempt_count: q.attempt_count,
      last_error: q.last_error, started_at: q.started_at, completed_at: q.completed_at,
      product_name: p?.name ?? "Removed product", product_image: p?.image_url ?? null,
      product_price: Number(p?.price ?? 0), product_currency: p?.currency ?? "GHS", product_active: Boolean(p?.active),
      draft_body: c?.body ?? null, flyer_url: spec['image_url'] || null, video_url: spec['video_url'] || null,
    };
  });
  const counts = {
    eligible: (products ?? []).filter((p) => p.active).length,
    waiting: current.filter((q) => q.status === "waiting" || q.status === "processing").length,
    review: current.filter((q) => q.status === "review").length,
    failed: current.filter((q) => q.status === "failed").length,
    skipped: current.filter((q) => q.status === "skipped").length,
  };
  return { settings, items: current, counts, next: current.filter((q) => q.status === "waiting").at(-1) ?? null };
}

function priceLine(product: Product) {
  const price = Number(product.price ?? 0);
  return price > 0 ? `${product.currency || "GHS"} ${price.toFixed(2)} (about $${Math.round(price / 12)})` : "Price on request";
}

function styleDirection(style: string) {
  const lines: Record<string, string> = {
    promotional: "Lead with the strongest practical buying reason and make a confident, direct offer.",
    lifestyle: "Open with a vivid, believable home or everyday-use moment, then connect it naturally to the product.",
    benefit: "Lead with the concrete customer benefit, then support it using only the product facts supplied.",
    educational: "Teach one useful buying or usage insight before presenting the product as the practical next step.",
    gift: "Lead with the genuine free gift when one is included, while keeping the main product and exact price clear.",
  };
  return lines[style] ?? lines['promotional'];
}

function pauseReason(status: number | undefined, error: string) {
  if (status === 402 || status === 403) return error;
  if (/credit|blocked|policy|denied/i.test(error)) return error;
  return null;
}

export async function runHomeStyleAutomation(opts: { force?: boolean } = {}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await syncHomeStyleQueue();
  const { data: rawSettings } = await supabaseAdmin.from("home_style_automation_settings").select("*").eq("id", true).maybeSingle();
  const settings = mapSettings((rawSettings ?? null) as Record<string, unknown> | null);
  if (!opts.force && (!settings.enabled || settings.paused_reason)) return { ok: true, idle: true, detail: settings.paused_reason ? "Automation is paused." : "Automation is off." };
  if (!opts.force && settings.last_run_at && Date.now() - new Date(settings.last_run_at).getTime() < settings.frequency_hours * 3_600_000) return { ok: true, idle: true, detail: "Not due yet." };

  const lease = crypto.randomUUID();
  const { data: claimed } = await supabaseAdmin.rpc("claim_home_style_automation", { _lease_token: lease });
  if (!claimed) return { ok: true, idle: true, detail: "Another run is already working." };
  let queueId: string | null = null;
  try {
    const account = await houseAccount();
    if (!account.partnerId) throw new Error("The Home & Style marketing account is not connected.");
    const { data: queue } = await supabaseAdmin.from("home_style_automation_queue").select("*").eq("cycle", settings.cycle).eq("status", "waiting").order("created_at").limit(1).maybeSingle();
    if (!queue) {
      await supabaseAdmin.from("home_style_automation_settings").update({ last_run_at: new Date().toISOString(), last_status: "Catalogue complete — waiting for a new or changed product.", last_error: null }).eq("id", true);
      return { ok: true, idle: true, detail: "Catalogue complete." };
    }
    queueId = queue.id;
    await supabaseAdmin.from("home_style_automation_queue").update({ status: "processing", started_at: new Date().toISOString(), attempt_count: queue.attempt_count + 1, last_error: null }).eq("id", queue.id);
    const { data: productRow } = await supabaseAdmin.from("supermarket_products").select("id,name,description,aisle,brand,unit,price,currency,image_url,stock,active,giveaway_product_id,updated_at").eq("id", queue.product_id).maybeSingle();
    const product = productRow as Product | null;
    if (!product?.active) {
      await supabaseAdmin.from("home_style_automation_queue").update({ status: "skipped", completed_at: new Date().toISOString(), last_error: "Product is no longer active." }).eq("id", queue.id);
      return { ok: true, idle: false, detail: "Inactive product skipped." };
    }
    let giftName: string | null = null;
    if (product.giveaway_product_id) {
      const { data: gift } = await supabaseAdmin.from("supermarket_products").select("name,active,stock").eq("id", product.giveaway_product_id).maybeSingle();
      if (gift?.active && Number(gift.stock) > 0) giftName = gift.name;
    }
    const [{ data: brandRow }] = await Promise.all([supabaseAdmin.from("brand_profiles").select("*").eq("partner_id", account.partnerId).maybeSingle()]);
    const brand = (brandRow as unknown as BrandProfile | null) ?? fallbackBrand;
    const { SITE_URL } = await import("@/lib/site");
    const link = `${SITE_URL}/supermarket/product/${product.id}`;
    const price = priceLine(product);
    const proof = [
      `Product: ${product.name}`, product.description && `Description: ${product.description}`,
      product.brand && `Brand: ${product.brand}`, `Category: ${product.aisle}`, `Price: ${price}${product.unit ? ` per ${product.unit}` : ""}`,
      product.stock > 0 ? "This product is currently in stock." : "This product is currently out of stock.",
      giftName && `Every purchase includes one free ${giftName}.`, `Product page: ${link}`,
      "Orders are confirmed by a person and delivery is arranged after ordering.",
    ].filter(Boolean).join("\n");
    const brief: PostBrief = {
      platform: settings.platform, post_format: "single", objective: "sales", topic: product.name,
      key_message: `Present ${product.name} as a trusted, useful purchase from KnL Home & Style.`,
      audience: brand.audience || fallbackBrand.audience, proof,
      cta: "View the product and order on KnL Home & Style", link,
      tone: brand.tone || fallbackBrand.tone, emoji_use: brand.emoji_use, language: brand.language || "English",
      hashtags: brand.hashtags || fallbackBrand.hashtags, avoid: brand.banned_words,
      notes: [styleDirection(settings.style), settings.notes,
        "Write premium retail copy that feels specific, polished and trustworthy. Use the exact price and direct product link.",
        giftName ? `Make the genuine free ${giftName} offer clearly visible.` : "Do not imply that a free gift exists.",
        "Never invent discounts, old prices, reviews, ratings, guarantees, delivery times, product specifications or stock quantities."].filter(Boolean).join(" "),
      scheduled_for: "",
    };
    const { writeSocialPost } = await import("@/lib/social.server");
    const written = await writeSocialPost(brand, brief, { premium: true });
    if (!written.ok || !written.body) {
      const reason = written.error ?? "The AI writer failed.";
      const paused = pauseReason(written.status, reason);
      await supabaseAdmin.from("home_style_automation_queue").update({ status: "failed", last_error: reason, completed_at: new Date().toISOString() }).eq("id", queue.id);
      await supabaseAdmin.from("home_style_automation_settings").update({ last_run_at: new Date().toISOString(), last_status: "Failed while writing product content.", last_error: reason, paused_reason: paused }).eq("id", true);
      return { ok: false, idle: false, error: reason, detail: reason };
    }
    const { data: content, error: contentError } = await supabaseAdmin.from("content_items").insert({
      partner_id: account.partnerId, title: product.name.slice(0, 120), channel: settings.platform, format: "marketing",
      topic: `Home & Style product: ${product.name}`, brief: proof, body: written.body, status: "review", automation_status: "done",
      spec: { ...brief, home_style_automation: "1", home_style_queue_id: queue.id, product_id: product.id, listing_title: product.name, shop_name: "KnL Home & Style", product_image: product.image_url ?? "", image_url: product.image_url ?? "", product_link: link, gift_name: giftName ?? "", price_line: price },
    }).select("id").maybeSingle();
    if (contentError || !content?.id) throw new Error(contentError?.message ?? "The draft could not be saved.");
    let flyerNote = "product photo attached";
    if (settings.generate_flyer && product.image_url) {
      const { generatePromoImage } = await import("@/lib/marketing.server");
      const prompt = [
        "Design a premium square retail flyer for KnL Home & Style using the attached product photograph as the exact hero product.",
        "Keep the product shape, colours, branding and details unchanged. Remove only its original background where helpful.",
        "Use a warm white studio background, deep black typography and one bright yellow accent. Clean catalogue composition, generous spacing, highly legible text.",
        `Render the product name exactly: "${product.name}".`, `Render the price exactly: "${price}".`,
        giftName ? `Add a clear ribbon reading exactly: "FREE ${giftName.toUpperCase()}".` : "Do not add a discount or free-gift badge.",
        'Add a call-to-action strip reading exactly: "ORDER ON KNL HOME & STYLE".',
        "No people, extra products, fake reviews, fake discounts, watermarks or gibberish text.",
      ].join(" ");
      const flyer = await generatePromoImage(prompt, account.partnerId, [product.image_url], { engine: "home_style" });
      if (flyer.ok && flyer.url) {
        const { data: saved } = await supabaseAdmin.from("content_items").select("spec").eq("id", content.id).maybeSingle();
        await supabaseAdmin.from("content_items").update({ spec: { ...((saved?.spec ?? {}) as Record<string, string>), image_url: flyer.url } }).eq("id", content.id);
        flyerNote = "flyer ready";
      } else {
        flyerNote = `flyer unavailable; product photo retained (${flyer.error ?? "generation failed"})`;
      }
    }
    const now = new Date().toISOString();
    await supabaseAdmin.from("home_style_automation_queue").update({ status: "review", content_id: content.id, completed_at: now, last_error: null }).eq("id", queue.id);
    await supabaseAdmin.from("home_style_automation_settings").update({ partner_id: account.partnerId, last_run_at: now, last_status: `${product.name}: text ready, ${flyerNote}`, last_error: null, runs: settings.runs + 1 }).eq("id", true);
    return { ok: true, idle: false, contentId: content.id, detail: `${product.name}: text ready, ${flyerNote}` };
  } catch (error) {
    const message = error instanceof Error ? error.message : "The automation run failed.";
    if (queueId) await supabaseAdmin.from("home_style_automation_queue").update({ status: "failed", last_error: message, completed_at: new Date().toISOString() }).eq("id", queueId);
    await supabaseAdmin.from("home_style_automation_settings").update({ last_run_at: new Date().toISOString(), last_status: "Run failed", last_error: message }).eq("id", true);
    return { ok: false, idle: false, error: message, detail: message };
  } finally {
    await supabaseAdmin.rpc("release_home_style_automation", { _lease_token: lease });
  }
}

export async function runDueHomeStyleAutomation() {
  return runHomeStyleAutomation({ force: false });
}