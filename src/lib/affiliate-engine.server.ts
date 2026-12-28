/**
 * Server-only affiliate content engine.
 *
 * It writes platform-native posts for the SaaS programs we promote, attaches a
 * tracking link that credits the exact post/account, spaces the posts out so no
 * account looks automated, and enforces each platform's own link and volume
 * rules before anything is published.
 */
import type { BrandProfile, PostBrief } from "@/lib/social";
import { affiliateFormats, ruleFor, slugify } from "@/lib/affiliate";

export interface EngineSettings {
  partner_id: string;
  enabled: boolean;
  auto_publish: boolean;
  posts_per_run: number;
  frequency_hours: number;
  media_mode: "text" | "image" | "video" | "all";
  programs: string[];
  channels: string[];
  formats: string[];
  notes: string;
  last_run_at: string | null;
  last_status: string | null;
  last_error: string | null;
  runs: number;
}

export const defaultEngine = (partnerId: string): EngineSettings => ({
  partner_id: partnerId,
  enabled: false,
  auto_publish: false,
  posts_per_run: 3,
  frequency_hours: 6,
  media_mode: "image",
  programs: [],
  channels: [],
  formats: [],
  notes: "",
  last_run_at: null,
  last_status: null,
  last_error: null,
  runs: 0,
});

export function mapEngine(row: Record<string, unknown> | null, partnerId: string): EngineSettings {
  if (!row) return defaultEngine(partnerId);
  return {
    partner_id: partnerId,
    enabled: Boolean(row['enabled']),
    auto_publish: Boolean(row['auto_publish']),
    posts_per_run: Number(row['posts_per_run'] ?? 3),
    frequency_hours: Number(row['frequency_hours'] ?? 6),
    media_mode: (row['media_mode'] as EngineSettings["media_mode"]) ?? "image",
    programs: (row['programs'] as string[] | null) ?? [],
    channels: (row['channels'] as string[] | null) ?? [],
    formats: (row['formats'] as string[] | null) ?? [],
    notes: (row['notes'] as string) ?? "",
    last_run_at: (row['last_run_at'] as string) ?? null,
    last_status: (row['last_status'] as string) ?? null,
    last_error: (row['last_error'] as string) ?? null,
    runs: Number(row['runs'] ?? 0),
  };
}

export async function loadEngine(partnerId: string): Promise<EngineSettings> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("affiliate_engine")
    .select("*")
    .eq("partner_id", partnerId)
    .maybeSingle();
  return mapEngine((data ?? null) as Record<string, unknown> | null, partnerId);
}

const affiliateBrand: BrandProfile = {
  partner_id: "",
  brand_name: "KnL",
  tagline: "Software picks that actually save teams time",
  description:
    "We test business software and share what works for small teams — CRM, marketing, automation and AI tools — with honest trade-offs, never hype.",
  industry: "B2B software reviews",
  audience: "Founders, marketers and operators at small and growing businesses",
  voice: "Practical, specific, no hype",
  tone: "Helpful peer, not a salesperson",
  value_props: "Real trade-offs, one clear recommendation, no filler",
  keywords: "SaaS tools, CRM, automation, marketing software",
  hashtags: "",
  banned_words: "revolutionary, game-changer, unlock, supercharge",
  default_cta: "See if it fits your team",
  website: "",
  handles: {},
  emoji_use: "sparing",
  language: "English",
};

/** Ensure a program has a short link we can attribute clicks to. */
async function ensureLink(program: { id: string; name: string }, partnerId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: existing } = await supabaseAdmin
    .from("affiliate_links")
    .select("id, slug")
    .eq("program_id", program.id)
    .eq("active", true)
    .limit(1)
    .maybeSingle();
  if (existing) return existing as { id: string; slug: string };

  const slug = slugify(program.name) || `p-${program.id.slice(0, 6)}`;
  const { data: created } = await supabaseAdmin
    .from("affiliate_links")
    .insert({
      program_id: program.id,
      partner_id: partnerId,
      slug,
      label: program.name,
      blurb: "",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any)
    .select("id, slug")
    .maybeSingle();
  return (created ?? null) as { id: string; slug: string } | null;
}

export interface AffiliateCycleResult {
  ok: boolean;
  created: number;
  error: string | null;
  detail: string;
}

/** Plan one round of affiliate posts for an account. */
export async function runAffiliateCycle(opts: {
  partnerId: string;
  ownerId: string;
  settings?: EngineSettings;
}): Promise<AffiliateCycleResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { shortUrl, bioUrl } = await import("./affiliate.server");
  const settings = opts.settings ?? (await loadEngine(opts.partnerId));

  const { data: programRows } = await supabaseAdmin
    .from("affiliate_programs")
    .select("id, name, commission, destination_url, disclosure, notes, status")
    .eq("status", "active");
  let programs = (programRows ?? []) as {
    id: string;
    name: string;
    commission: string;
    disclosure: string;
    notes: string;
  }[];
  if (settings.programs.length) programs = programs.filter((p) => settings.programs.includes(p.id));
  if (!programs.length) return finish(settings, 0, "No active programs selected.");

  const { data: channelRows } = await supabaseAdmin
    .from("social_channels")
    .select("id, platform, account_label, status")
    .eq("partner_id", opts.partnerId);
  let channels = (channelRows ?? []) as {
    id: string;
    platform: string;
    account_label: string;
    status: string;
  }[];
  channels = channels.filter((c) => c.status !== "disabled");
  if (settings.channels.length) channels = channels.filter((c) => settings.channels.includes(c.id));
  if (!channels.length) return finish(settings, 0, "No connected pages selected.");

  const { data: bioRows } = await supabaseAdmin
    .from("affiliate_bio_pages")
    .select("handle, platform, published")
    .eq("published", true);
  const bioPages = (bioRows ?? []) as { handle: string; platform: string }[];

  const { writeSocialPost } = await import("@/lib/social.server");
  const formats = settings.formats.length
    ? affiliateFormats.filter((f) => settings.formats.includes(f.id))
    : [...affiliateFormats];

  const count = Math.max(1, Math.min(12, settings.posts_per_run));
  let created = 0;
  const notes: string[] = [];
  let offset = 0;

  for (let i = 0; i < count; i++) {
    const program = programs[(settings.runs + i) % programs.length]!;
    const channel = channels[(settings.runs + i) % channels.length]!;
    const format = formats[(settings.runs + i) % formats.length]!;
    const rule = ruleFor(channel.platform);

    const link = await ensureLink(program, opts.partnerId);
    if (!link) {
      notes.push(`${program.name}: no tracking link`);
      continue;
    }

    const account = slugify(channel.account_label) || channel.platform;
    const tracking = `${shortUrl(link.slug)}?p=${channel.platform}&a=${encodeURIComponent(account)}`;
    const bio = bioPages.find((b) => b.platform === channel.platform) ?? bioPages[0];
    const linkForPost = rule.links === "inline" ? tracking : bio ? bioUrl(bio.handle) : "";

    const brief: PostBrief = {
      platform: channel.platform,
      post_format: "single",
      objective: "conversion",
      topic: `${program.name} — ${format.label}`,
      key_message: `${program.name}. ${program.notes}`.trim(),
      audience: affiliateBrand.audience,
      proof: [
        `Program: ${program.name}`,
        program.commission ? `Our commission: ${program.commission} (never mention this in the post).` : "",
        format.direction,
      ]
        .filter(Boolean)
        .join("\n"),
      cta:
        rule.links === "inline"
          ? "Read more and try it"
          : "Link on our profile page",
      link: linkForPost,
      tone: affiliateBrand.tone,
      emoji_use: affiliateBrand.emoji_use,
      language: affiliateBrand.language,
      hashtags: "",
      avoid: affiliateBrand.banned_words,
      notes: [
        format.direction,
        `Write natively for ${rule.label}. ${rule.links === "inline" ? "Include the link once, at the end." : "Do NOT write any URL — point readers to the link on the profile."}`,
        `End with this disclosure: ${rule.disclosure}`,
        "Never claim numbers, prices or results that were not provided. No hype words.",
        `This must not read like any other post — vary the opening line, length and structure. Variation seed ${settings.runs}-${i}.`,
        settings.notes,
      ]
        .filter(Boolean)
        .join(" "),
      scheduled_for: "",
    };

    const written = await writeSocialPost(affiliateBrand, brief);
    if (!written.ok || !written.body) {
      notes.push(`${program.name}: writer failed`);
      continue;
    }

    const { data: content } = await supabaseAdmin
      .from("content_items")
      .insert({
        partner_id: opts.partnerId,
        title: `${program.name} — ${format.label}`.slice(0, 120),
        channel: channel.platform,
        format: "affiliate",
        topic: program.name,
        brief: format.label,
        body: written.body,
        status: "review",
        automation_status: "done",
        spec: {
          ...brief,
          affiliate: "1",
          program_id: program.id,
          link_id: link.id,
          tracking_url: tracking,
          link: linkForPost,
          image_url: "",
        } as unknown as Record<string, string>,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any)
      .select("id")
      .maybeSingle();
    const contentId = (content as { id?: string } | null)?.id ?? null;
    if (!contentId) {
      notes.push(`${program.name}: could not be saved`);
      continue;
    }

    if (settings.media_mode === "image" || settings.media_mode === "all") {
      const { generatePromoImage } = await import("@/lib/marketing.server");
      const prompt = [
        "Design a clean square social graphic for a software recommendation post.",
        "Style: flat solid deep navy (#0B2545) background, white bold geometric sans-serif headline, one thin amber (#F5A524) underline accent.",
        "No logos of other companies, no icons, no people, no 3D, no stock photos.",
        `Headline text, spelled exactly: "${format.label}: ${program.name}".`,
        "Text must be crisp and correctly spelled.",
      ].join(" ");
      const image = await generatePromoImage(prompt, opts.partnerId, [], { engine: "affiliate" });
      if (image.ok && image.url) {
        const { data: row } = await supabaseAdmin
          .from("content_items")
          .select("spec")
          .eq("id", contentId)
          .maybeSingle();
        const spec = { ...((row?.spec ?? {}) as Record<string, string>), image_url: image.url };
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await supabaseAdmin.from("content_items").update({ spec } as any).eq("id", contentId);
      }
    }

    // Space posts out: never on the hour, never two on one account back to back.
    offset += rule.minGapMinutes + Math.floor(Math.random() * 25);
    const scheduledAt = new Date(Date.now() + offset * 60_000).toISOString();

    await supabaseAdmin.from("affiliate_queue").insert({
      partner_id: opts.partnerId,
      program_id: program.id,
      link_id: link.id,
      channel_id: channel.id,
      content_id: contentId,
      platform: channel.platform,
      account_ref: account,
      format: format.id,
      body: written.body,
      tracking_url: tracking,
      status: settings.auto_publish ? "scheduled" : "review",
      scheduled_at: scheduledAt,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);
    created += 1;
  }

  return finish(settings, created, notes.join(", "));
}

async function finish(
  settings: EngineSettings,
  created: number,
  detail: string,
): Promise<AffiliateCycleResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("affiliate_engine").upsert(
    {
      partner_id: settings.partner_id,
      enabled: settings.enabled,
      auto_publish: settings.auto_publish,
      posts_per_run: settings.posts_per_run,
      frequency_hours: settings.frequency_hours,
      media_mode: settings.media_mode,
      programs: settings.programs,
      channels: settings.channels,
      formats: settings.formats,
      notes: settings.notes,
      last_run_at: new Date().toISOString(),
      last_status: created ? `queued ${created} post(s)${detail ? ` — ${detail}` : ""}` : detail || "nothing queued",
      last_error: created ? null : detail || null,
      runs: settings.runs + 1,
      updated_at: new Date().toISOString(),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any,
    { onConflict: "partner_id" },
  );
  return { ok: created > 0, created, error: created ? null : detail || null, detail };
}

/** Publish every queued post whose time has come, respecting per-platform caps. */
export async function runDueAffiliatePosts(): Promise<{ posted: number; skipped: number }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { dispatchPost } = await import("@/lib/marketing-dispatch.server");

  const { data: due } = await supabaseAdmin
    .from("affiliate_queue")
    .select("*")
    .eq("status", "scheduled")
    .lte("scheduled_at", new Date().toISOString())
    .order("scheduled_at")
    .limit(20);

  const rows = (due ?? []) as Record<string, unknown>[];
  let posted = 0;
  let skipped = 0;

  for (const row of rows) {
    const platform = String(row['platform'] ?? "");
    const channelId = row['channel_id'] as string | null;
    const partnerId = row['partner_id'] as string | null;
    const contentId = row['content_id'] as string | null;
    if (!channelId || !partnerId || !contentId) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await supabaseAdmin.from("affiliate_queue").update({ status: "failed", error: "Missing page or post." } as any).eq("id", row['id'] as string);
      continue;
    }

    const rule = ruleFor(platform);
    const since = new Date(Date.now() - 864e5).toISOString();
    const { count } = await supabaseAdmin
      .from("affiliate_queue")
      .select("id", { count: "exact", head: true })
      .eq("channel_id", channelId)
      .eq("status", "posted")
      .gte("posted_at", since);
    if ((count ?? 0) >= rule.dailyCap) {
      await supabaseAdmin
        .from("affiliate_queue")
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .update({ scheduled_at: new Date(Date.now() + 6 * 3600_000).toISOString() } as any)
        .eq("id", row['id'] as string);
      skipped += 1;
      continue;
    }

    const { data: partner } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("partner_id", partnerId)
      .limit(1)
      .maybeSingle();

    const { data: contentRow } = await supabaseAdmin
      .from("content_items")
      .select("spec")
      .eq("id", contentId)
      .maybeSingle();
    const spec = (contentRow?.spec ?? {}) as Record<string, string>;
    const media = spec['image_url'] ? "image" : "text";

    const outcome = await dispatchPost({
      partnerId,
      contentId,
      ownerId: (partner as { id?: string } | null)?.id ?? "",
      media,
      channelIds: [channelId],
    });

    await supabaseAdmin
      .from("affiliate_queue")
      .update({
        status: outcome.ok ? "posted" : "failed",
        posted_at: outcome.ok ? new Date().toISOString() : null,
        external_url: outcome.results.find((r) => r.url)?.url ?? null,
        error: outcome.ok ? null : outcome.error,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any)
      .eq("id", row['id'] as string);

    if (outcome.ok) posted += 1;
    else skipped += 1;
  }

  return { posted, skipped };
}

/** Cron entry point: plan for accounts that are due, then publish what is ready. */
export async function runDueAffiliateEngines(): Promise<{
  ran: number;
  created: number;
  posted: number;
  skipped: number;
}> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("affiliate_engine").select("*").eq("enabled", true);
  const rows = (data ?? []) as Record<string, unknown>[];

  let ran = 0;
  let created = 0;
  for (const row of rows) {
    const partnerId = row['partner_id'] as string;
    const settings = mapEngine(row, partnerId);
    const dueAt = settings.last_run_at
      ? new Date(settings.last_run_at).getTime() + settings.frequency_hours * 3600_000
      : 0;
    if (Date.now() < dueAt) continue;

    const { data: owner } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("partner_id", partnerId)
      .limit(1)
      .maybeSingle();

    const result = await runAffiliateCycle({
      partnerId,
      ownerId: (owner as { id?: string } | null)?.id ?? "",
      settings,
    });
    ran += 1;
    created += result.created;
  }

  const publishOutcome = await runDueAffiliatePosts();
  return { ran, created, ...publishOutcome };
}
