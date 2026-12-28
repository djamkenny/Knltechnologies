import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type {
  AffiliateBioPage,
  AffiliateConversion,
  AffiliateLink,
  AffiliateProgram,
} from "./affiliate";

const assertAdmin = async (context: { supabase: any; userId: string }) => {
  const { data } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!data) throw new Error("Forbidden");
};

export interface GumtreeListing {
  id: string;
  title: string;
  url: string;
  price: number | null;
  currency: string;
  status: string;
  notes: string;
  created_at: string;
}

export interface AffiliateOverview {
  programs: AffiliateProgram[];
  links: (AffiliateLink & { program_name: string; short_url: string })[];
  bioPages: AffiliateBioPage[];
  conversions: AffiliateConversion[];
  gumtree: GumtreeListing[];
  stats: {
    clicks7: number;
    clicks30: number;
    earnings: number;
    pending: number;
    epc: number;
    byPlatform: { platform: string; clicks: number }[];
    byLink: { link_id: string; label: string; clicks: number; earnings: number }[];
  };
}

/** Everything the affiliate console renders, in one authenticated read. */
export const getAffiliateOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AffiliateOverview> => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { shortUrl } = await import("./affiliate.server");

    const [programs, links, bioPages, conversions, gumtree, clicks] = await Promise.all([
      supabaseAdmin.from("affiliate_programs").select("*").order("name"),
      supabaseAdmin.from("affiliate_links").select("*").order("sort").order("created_at", { ascending: false }),
      supabaseAdmin.from("affiliate_bio_pages").select("*").order("handle"),
      supabaseAdmin.from("affiliate_conversions").select("*").order("occurred_on", { ascending: false }).limit(300),
      supabaseAdmin.from("gumtree_listings").select("*").order("created_at", { ascending: false }).limit(200),
      supabaseAdmin
        .from("affiliate_clicks")
        .select("link_id, platform, created_at, is_bot")
        .gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString())
        .eq("is_bot", false)
        .limit(5000),
    ]);

    const programRows = (programs.data ?? []) as AffiliateProgram[];
    const linkRows = (links.data ?? []) as AffiliateLink[];
    const conversionRows = (conversions.data ?? []) as AffiliateConversion[];
    const clickRows = clicks.data ?? [];

    const since7 = Date.now() - 7 * 864e5;
    const clicks7 = clickRows.filter((c: any) => new Date(c.created_at).getTime() >= since7).length;
    const earnings = conversionRows
      .filter((c) => c.status === "approved" || c.status === "paid")
      .reduce((sum, c) => sum + Number(c.amount || 0), 0);
    const pending = conversionRows
      .filter((c) => c.status === "pending")
      .reduce((sum, c) => sum + Number(c.amount || 0), 0);

    const platformMap = new Map<string, number>();
    const linkMap = new Map<string, number>();
    for (const row of clickRows as any[]) {
      platformMap.set(row.platform, (platformMap.get(row.platform) ?? 0) + 1);
      linkMap.set(row.link_id, (linkMap.get(row.link_id) ?? 0) + 1);
    }
    const earningsByLink = new Map<string, number>();
    for (const c of conversionRows) {
      if (!c.link_id) continue;
      earningsByLink.set(c.link_id, (earningsByLink.get(c.link_id) ?? 0) + Number(c.amount || 0));
    }

    return {
      programs: programRows,
      links: linkRows.map((l) => ({
        ...l,
        program_name: programRows.find((p) => p.id === l.program_id)?.name ?? "—",
        short_url: shortUrl(l.slug),
      })),
      bioPages: (bioPages.data ?? []) as AffiliateBioPage[],
      conversions: conversionRows,
      gumtree: (gumtree.data ?? []) as GumtreeListing[],
      stats: {
        clicks7,
        clicks30: clickRows.length,
        earnings,
        pending,
        epc: clickRows.length ? earnings / clickRows.length : 0,
        byPlatform: [...platformMap.entries()]
          .map(([platform, c]) => ({ platform, clicks: c }))
          .sort((a, b) => b.clicks - a.clicks),
        byLink: linkRows
          .map((l) => ({
            link_id: l.id,
            label: l.label,
            clicks: linkMap.get(l.id) ?? 0,
            earnings: earningsByLink.get(l.id) ?? 0,
          }))
          .sort((a, b) => b.clicks - a.clicks)
          .slice(0, 20),
      },
    };
  });

const programSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120),
  network: z.string().trim().min(2).max(40),
  destination_url: z.string().trim().url().max(600),
  subid_param: z.string().trim().min(1).max(40),
  commission: z.string().trim().max(160).default(""),
  cookie_days: z.coerce.number().int().min(0).max(400).default(30),
  payout_method: z.string().trim().max(120).default(""),
  disclosure: z.string().trim().max(200).default("Affiliate link — we may earn a commission at no extra cost to you."),
  status: z.enum(["active", "paused"]).default("active"),
  notes: z.string().trim().max(600).default(""),
});

export const saveAffiliateProgram = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => programSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...rest } = data;
    const query = id
      ? supabaseAdmin.from("affiliate_programs").update(rest).eq("id", id)
      : supabaseAdmin.from("affiliate_programs").insert(rest);
    const { error } = await query;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const linkSchema = z.object({
  id: z.string().uuid().optional(),
  program_id: z.string().uuid(),
  slug: z.string().trim().regex(/^[a-z0-9-]{2,40}$/, "Use lowercase letters, numbers and dashes."),
  label: z.string().trim().min(2).max(120),
  destination_override: z.string().trim().url().max(600).optional().or(z.literal("")),
  campaign: z.string().trim().max(80).default(""),
  blurb: z.string().trim().max(300).default(""),
  show_on_bio: z.boolean().default(true),
  sort: z.coerce.number().int().min(0).max(999).default(0),
  active: z.boolean().default(true),
});

export const saveAffiliateLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => linkSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, destination_override, ...rest } = data;
    const payload = { ...rest, destination_override: destination_override || null };
    const query = id
      ? supabaseAdmin.from("affiliate_links").update(payload).eq("id", id)
      : supabaseAdmin.from("affiliate_links").insert(payload);
    const { error } = await query;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteAffiliateLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("affiliate_links").delete().eq("id", data.id);
    return { ok: true };
  });

const bioSchema = z.object({
  id: z.string().uuid().optional(),
  handle: z.string().trim().regex(/^[a-z0-9-]{2,40}$/, "Use lowercase letters, numbers and dashes."),
  title: z.string().trim().min(2).max(120),
  intro: z.string().trim().max(400).default(""),
  platform: z.string().trim().max(40).default(""),
  published: z.boolean().default(true),
});

export const saveBioPage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => bioSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...rest } = data;
    const query = id
      ? supabaseAdmin.from("affiliate_bio_pages").update(rest).eq("id", id)
      : supabaseAdmin.from("affiliate_bio_pages").insert(rest);
    const { error } = await query;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Paste a CSV export from a network: date,program,subid,amount,currency,status */
export const importConversions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ csv: z.string().min(5).max(200_000) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: links } = await supabaseAdmin.from("affiliate_links").select("id, slug");
    const { data: programs } = await supabaseAdmin.from("affiliate_programs").select("id, name");

    const rows = data.csv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .filter((l) => !/^date\s*,/i.test(l));

    const inserts = rows.map((line) => {
      const [date, program, subid, amount, currency, status] = line.split(",").map((c) => c?.trim() ?? "");
      const slug = (subid ?? "").split("~")[0] ?? "";
      const platform = (subid ?? "").split("~")[1] ?? "";
      return {
        occurred_on: /^\d{4}-\d{2}-\d{2}$/.test(date ?? "") ? date : new Date().toISOString().slice(0, 10),
        program_id: programs?.find((p: any) => p.name.toLowerCase() === (program ?? "").toLowerCase())?.id ?? null,
        link_id: links?.find((l: any) => l.slug === slug)?.id ?? null,
        subid: subid ?? "",
        platform,
        amount: Number(amount ?? 0) || 0,
        currency: (currency || "USD").toUpperCase().slice(0, 6),
        status: ["pending", "approved", "paid", "rejected"].includes((status ?? "").toLowerCase())
          ? (status ?? "").toLowerCase()
          : "pending",
      };
    });

    if (!inserts.length) return { ok: false, imported: 0 };
    const { error } = await supabaseAdmin.from("affiliate_conversions").insert(inserts);
    if (error) throw new Error(error.message);
    return { ok: true, imported: inserts.length };
  });

/**
 * One-step setup for simple referral programs (Lovable, Amazon, AliExpress …):
 * saves the program from the built-in catalogue and creates a branded
 * tracking link pointing at the referral URL you pasted.
 */
export const addEasyProgram = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        easyId: z.string().trim().min(2).max(40),
        url: z.string().trim().url().max(600),
        slug: z.string().trim().max(40).optional(),
        blurb: z.string().trim().max(300).default(""),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { easyProgramById } = await import("./affiliate-easy");
    const { slugify } = await import("./affiliate");

    const preset = easyProgramById(data.easyId);
    if (!preset) throw new Error("Unknown program.");

    const { data: existing } = await supabaseAdmin
      .from("affiliate_programs")
      .select("id")
      .eq("name", preset.name)
      .maybeSingle();

    const payload = {
      name: preset.name,
      network: preset.network,
      destination_url: data.url,
      subid_param: preset.subidParam,
      commission: preset.commission,
      cookie_days: preset.cookieDays,
      payout_method: preset.payout,
      category: preset.category,
      disclosure: "Affiliate link — we may earn a commission at no extra cost to you.",
      status: "active",
      notes: preset.how,
    };

    let programId = existing?.id as string | undefined;
    if (programId) {
      const { error } = await supabaseAdmin.from("affiliate_programs").update(payload).eq("id", programId);
      if (error) throw new Error(error.message);
    } else {
      const { data: inserted, error } = await supabaseAdmin
        .from("affiliate_programs")
        .insert(payload)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      programId = inserted.id as string;
    }

    const base = slugify(data.slug || preset.name) || preset.id;
    const { data: taken } = await supabaseAdmin.from("affiliate_links").select("slug, program_id").eq("slug", base).maybeSingle();

    if (taken && taken.program_id === programId) {
      await supabaseAdmin
        .from("affiliate_links")
        .update({ destination_override: data.url, active: true, blurb: data.blurb })
        .eq("slug", base);
      return { ok: true, slug: base };
    }

    const slug = taken ? `${base}-${Math.random().toString(36).slice(2, 6)}`.slice(0, 40) : base;
    const { error: linkError } = await supabaseAdmin.from("affiliate_links").insert({
      program_id: programId,
      slug,
      label: preset.name,
      destination_override: data.url,
      campaign: "easy",
      blurb: data.blurb,
      show_on_bio: true,
      sort: 0,
      active: true,
    });
    if (linkError) throw new Error(linkError.message);
    return { ok: true, slug };
  });

const gumtreeSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(160),
  url: z.string().trim().url().max(600),
  price: z.coerce.number().min(0).max(1_000_000).nullable().optional(),
  currency: z.string().trim().max(6).default("GHS"),
  status: z.enum(["listed", "sold", "paused"]).default("listed"),
  notes: z.string().trim().max(600).default(""),
});

export const saveGumtreeListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => gumtreeSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...rest } = data;
    const payload = { ...rest, price: rest.price ?? null, updated_at: new Date().toISOString() };
    const query = id
      ? supabaseAdmin.from("gumtree_listings").update(payload).eq("id", id)
      : supabaseAdmin.from("gumtree_listings").insert(payload);
    const { error } = await query;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteGumtreeListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("gumtree_listings").delete().eq("id", data.id);
    return { ok: true };
  });

/**
 * Product round-up writer: paste 2–5 products (one per line, "Name | product URL"),
 * and the engine creates a tracked short link per product under the chosen program
 * and writes one platform-native post pointing at the top pick.
 */
export const generateRoundup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        program_id: z.string().uuid(),
        platform: z.string().trim().min(2).max(30),
        products: z.string().trim().min(5).max(4000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { shortUrl } = await import("./affiliate.server");
    const { ruleFor, slugify } = await import("./affiliate");

    const { data: program } = await supabaseAdmin
      .from("affiliate_programs")
      .select("id, name, disclosure")
      .eq("id", data.program_id)
      .maybeSingle();
    if (!program) throw new Error("Program not found.");

    const lines = data.products
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 5);
    const products: { name: string; url: string; short: string }[] = [];
    for (const line of lines) {
      const [name, url] = line.split("|").map((c) => c?.trim() ?? "");
      if (!name || !url || !/^https?:\/\//i.test(url)) continue;
      const base = slugify(name) || `item-${products.length + 1}`;
      const slug = `${base}-${Math.random().toString(36).slice(2, 6)}`.slice(0, 40);
      const { error } = await supabaseAdmin.from("affiliate_links").insert({
        program_id: program.id,
        slug,
        label: name.slice(0, 120),
        destination_override: url,
        campaign: "roundup",
        blurb: "",
        show_on_bio: true,
        sort: 0,
        active: true,
      });
      if (!error) products.push({ name, url, short: `${shortUrl(slug)}?p=${data.platform}` });
    }
    if (products.length < 2) throw new Error("Add at least two valid lines: Product name | https://product-url");

    const rule = ruleFor(data.platform);
    const { writeSocialPost } = await import("@/lib/social.server");
    const brand = {
      partner_id: "",
      brand_name: "KnL Picks",
      tagline: "Honest product picks",
      description: "We share products worth buying, with honest trade-offs.",
      industry: "Product recommendations",
      audience: "Everyday buyers comparing options",
      voice: "Practical, specific, no hype",
      tone: "Helpful friend, not a salesperson",
      value_props: "Honest picks, clear recommendation",
      keywords: "",
      hashtags: "",
      banned_words: "revolutionary, game-changer, unlock, supercharge",
      default_cta: "See the top pick",
      website: "",
      handles: {},
      emoji_use: "sparing",
      language: "English",
    };
    const written = await writeSocialPost(brand as any, {
      platform: data.platform,
      post_format: "single",
      objective: "conversion",
      topic: `Best picks: ${products.map((p) => p.name).join(", ")}`,
      key_message: `A round-up of these products: ${products.map((p) => p.name).join("; ")}.`,
      audience: brand.audience,
      proof: "One honest line per product on who it suits. Never invent prices, ratings or specs.",
      cta: "See the top pick",
      link: products[0]!.short,
      tone: brand.tone,
      emoji_use: "sparing",
      language: "English",
      hashtags: "",
      avoid: brand.banned_words,
      notes: `Write natively for ${rule.label}. Include the link once, at the end. End with this disclosure: ${rule.disclosure}. No hype words.`,
      scheduled_for: "",
    } as any);
    if (!written.ok || !written.body) throw new Error("The writer failed — try again.");

    return {
      ok: true,
      body: written.body,
      links: products.map((p) => ({ name: p.name, short: p.short })),
    };
  });
