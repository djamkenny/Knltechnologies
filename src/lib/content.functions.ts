import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertPartnerAccess, resolveCallerScope } from "@/lib/account-scope.server";
import type { ContentEvent, ContentSpec } from "@/lib/content-brief";

export interface ContentItem {
  id: string;
  created_at: string;
  partner_id: string | null;
  title: string;
  channel: string;
  format: string;
  topic: string | null;
  brief: string | null;
  body: string | null;
  status: string;
  owner: string | null;
  scheduled_for: string | null;
  published_at: string | null;
  spec: ContentSpec;
  automation_status: string;
  dispatched_at: string | null;
  automation_error: string | null;
  automation_run_id: string | null;
  approved_at: string | null;
}

export interface ContentAccount {
  id: string;
  name: string;
  slug: string;
}

export interface ContentBoard {
  accounts: ContentAccount[];
  items: ContentItem[];
}


/**
 * Content the signed-in user may see: their own account's board, or every
 * account for KnL admins.
 */
export const listContent = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ContentBoard> => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "content");
    const scope = await resolveCallerScope(context.supabase, context.userId);
    if (!scope.isAdmin && !scope.partnerId) return { accounts: [], items: [] };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: items }, { data: accounts }] = await Promise.all([
      scope.isAdmin
        ? supabaseAdmin.from("content_items").select("*").order("created_at", { ascending: false })
        : supabaseAdmin
            .from("content_items")
            .select("*")
            .eq("partner_id", scope.partnerId ?? "00000000-0000-0000-0000-000000000000")
            .order("created_at", { ascending: false }),
      scope.isAdmin
        ? supabaseAdmin.from("partners").select("id, name, slug").order("name")
        : supabaseAdmin.from("partners").select("id, name, slug").eq("id", scope.partnerId ?? "00000000-0000-0000-0000-000000000000"),
    ]);
    return {
      items: (items ?? []) as unknown as ContentItem[],
      accounts: (accounts ?? []) as unknown as ContentAccount[],
    };
  });

const statusEnum = z.enum(["idea", "drafting", "review", "scheduled", "published"]);

const specSchema = z
  .object({
    audience: z.string().max(400).default(""),
    goal: z.string().max(60).default(""),
    tone: z.string().max(60).default(""),
    length: z.string().max(60).default(""),
    language: z.string().max(60).default(""),
    keywords: z.string().max(600).default(""),
    cta: z.string().max(400).default(""),
    references: z.string().max(2000).default(""),
    must_include: z.string().max(2000).default(""),
    avoid: z.string().max(1000).default(""),
    notes: z.string().max(2000).default(""),
  })
  .partial()
  .default({});

export const createContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        partner_id: z.string().uuid().nullable().default(null),
        title: z.string().min(2).max(200),
        channel: z.string().max(40).default("blog"),
        format: z.string().max(40).default("post"),
        topic: z.string().max(160).nullable().default(null),
        brief: z.string().max(4000).nullable().default(null),
        owner: z.string().max(120).nullable().default(null),
        scheduled_for: z.string().max(20).nullable().default(null),
        status: statusEnum.default("idea"),
        spec: specSchema,
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "content");
    const scope = await resolveCallerScope(context.supabase, context.userId);
    // Non-admins always create against their own account.
    const partnerId = scope.isAdmin ? data.partner_id : scope.partnerId;
    const denied = assertPartnerAccess(scope, partnerId);
    if (denied) return { ok: false, error: denied };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Monthly content allowance for the account's plan.
    if (partnerId) {
      const { planContextFor, assertWithinLimit, monthStartIso, PlanLimitError } = await import(
        "@/lib/entitlements.server"
      );
      const ctx = await planContextFor(scope);
      const { count } = await supabaseAdmin
        .from("content_items")
        .select("id", { count: "exact", head: true })
        .eq("partner_id", partnerId)
        .gte("created_at", monthStartIso());
      try {
        assertWithinLimit(ctx, "content_per_month", Number(count ?? 0), "content items each month");
      } catch (e) {
        if (e instanceof PlanLimitError) return { ok: false, error: e.message };
        throw e;
      }
    }

    const { error } = await supabaseAdmin.from("content_items").insert({
      ...data,
      partner_id: partnerId,
      scheduled_for: data.scheduled_for || null,
      // Every piece starts as an idea and is only dispatched on submit.
      status: "idea",
      automation_status: "not_sent",
    });
    return { ok: !error, error: error?.message ?? null };

  });

export const updateContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().min(2).max(200).optional(),
        channel: z.string().max(40).optional(),
        format: z.string().max(40).optional(),
        topic: z.string().max(160).nullable().optional(),
        brief: z.string().max(4000).nullable().optional(),
        body: z.string().max(20000).nullable().optional(),
        owner: z.string().max(120).nullable().optional(),
        scheduled_for: z.string().max(20).nullable().optional(),
        status: statusEnum.optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "content");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("content_items")
      .select("partner_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!existing) return { ok: false, error: "Content not found" };

    const scope = await resolveCallerScope(context.supabase, context.userId);
    const denied = assertPartnerAccess(scope, (existing.partner_id as string | null) ?? null);
    if (denied) return { ok: false, error: denied };

    const { id, ...rest } = data;
    const patch: Record<string, unknown> = { ...rest };
    if (rest.scheduled_for === "") patch['scheduled_for'] = null;
    if (rest.status === "published") patch['published_at'] = new Date().toISOString();
    const { error } = await supabaseAdmin
      .from("content_items")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update(patch as any)
      .eq("id", id);
    return { ok: !error, error: error?.message ?? null };
  });

export const deleteContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "content");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("content_items")
      .select("partner_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!existing) return { ok: false, error: "Content not found" };

    const scope = await resolveCallerScope(context.supabase, context.userId);
    const denied = assertPartnerAccess(scope, (existing.partner_id as string | null) ?? null);
    if (denied) return { ok: false, error: denied };

    const { error } = await supabaseAdmin.from("content_items").delete().eq("id", data.id);
    return { ok: !error, error: error?.message ?? null };
  });

/**
 * Submit a content idea to the automated content pipeline. The brief payload
 * is POSTed to the content automation webhook; the piece then moves from
 * "idea" to "drafting" so the board reflects that production has started.
 */
export const submitContentBrief = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "content");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: item } = await supabaseAdmin
      .from("content_items")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (!item) return { ok: false, error: "Content not found" };

    const scope = await resolveCallerScope(context.supabase, context.userId);
    const denied = assertPartnerAccess(scope, (item.partner_id as string | null) ?? null);
    if (denied) return { ok: false, error: denied };

    // Automated generation is an Engine-tier capability; Ignite drafts manually.
    {
      const { planContextFor, assertFeature, PlanLimitError } = await import(
        "@/lib/entitlements.server"
      );
      try {
        assertFeature(await planContextFor(scope), "ai_content", "Automated content generation");
      } catch (e) {
        if (e instanceof PlanLimitError) return { ok: false, error: e.message };
        throw e;
      }
    }

    let account: { id: string; name: string; slug: string } | null = null;
    if (item.partner_id) {
      const { data: partner } = await supabaseAdmin
        .from("partners")
        .select("id, name, slug")
        .eq("id", item.partner_id as string)
        .maybeSingle();
      account = (partner as typeof account) ?? null;
    }

    const { sendContentBrief, logContentEvent } = await import("@/lib/content.server");
    const attempt = (item.dispatched_at ? "retry" : "first");
    const runId = `run_${Date.now().toString(36)}_${item.id.slice(0, 8)}`;
    await logContentEvent(item.id, "submitted", attempt === "retry" ? "Re-submitted to the automated pipeline" : "Submitted to the automated pipeline", { detail: { run_id: runId, by: context.userId } });
    const result = await sendContentBrief({
      event: "content.brief.submitted",
      submitted_at: new Date().toISOString(),
      submitted_by: context.userId,
      content: {
        id: item.id,
        title: item.title,
        channel: item.channel,
        format: item.format,
        topic: item.topic,
        brief: item.brief,
        owner: item.owner,
        scheduled_for: item.scheduled_for,
        status: item.status,
        spec: (item.spec as Record<string, unknown>) ?? {},
      },
      account,
      run_id: runId,
      callback_url: `${process.env["PUBLIC_SITE_URL"] ?? ""}/api/public/engine/content-result`,
    });

    if (!result.ok) {
      await supabaseAdmin
        .from("content_items")
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .update({
          automation_status: "failed",
          automation_error: result.configured
            ? (result.detail ?? "Pipeline rejected the brief")
            : "Content pipeline endpoint is not configured yet",
          automation_run_id: runId,
        } as any)
        .eq("id", item.id);
      await logContentEvent(item.id, "failed", result.detail ?? "Pipeline endpoint unavailable", {
        level: "error",
        detail: { configured: result.configured, status: result.status ?? null },
      });
      return {
        ok: false,
        error: result.configured
          ? (result.detail ?? "Pipeline rejected the brief")
          : "Content pipeline endpoint is not configured yet",
      };
    }

    await supabaseAdmin
      .from("content_items")
      .update({
        automation_status: "queued",
        automation_error: null,
        automation_run_id: runId,
        dispatched_at: new Date().toISOString(),
        status: "drafting",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any)
      .eq("id", item.id);

    await logContentEvent(item.id, "drafting", "Pipeline accepted the brief", {
      detail: { run_id: runId, status: result.status ?? null },
    });

    return { ok: true, error: null, run_id: runId };
  });

/** Automation timeline for a single content piece. */
export const listContentEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<ContentEvent[]> => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "content");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: item } = await supabaseAdmin
      .from("content_items")
      .select("partner_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!item) return [];
    const scope = await resolveCallerScope(context.supabase, context.userId);
    if (assertPartnerAccess(scope, (item.partner_id as string | null) ?? null)) return [];

    const { data: events } = await supabaseAdmin
      .from("content_events")
      .select("*")
      .eq("content_id", data.id)
      .order("created_at", { ascending: true });
    return (events ?? []) as unknown as ContentEvent[];
  });

/** Save edits to a returned draft, and optionally approve it as final. */
export const reviewDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        body: z.string().max(50000),
        approve: z.boolean().default(false),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "content");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: item } = await supabaseAdmin
      .from("content_items")
      .select("partner_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!item) return { ok: false, error: "Content not found" };
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const denied = assertPartnerAccess(scope, (item.partner_id as string | null) ?? null);
    if (denied) return { ok: false, error: denied };

    const patch: Record<string, unknown> = { body: data.body };
    if (data.approve) {
      patch['approved_at'] = new Date().toISOString();
      patch['automation_status'] = "approved";
      patch['status'] = "scheduled";
    }
    const { error } = await supabaseAdmin
      .from("content_items")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update(patch as any)
      .eq("id", data.id);
    if (error) return { ok: false, error: error.message };

    const { logContentEvent } = await import("@/lib/content.server");
    await logContentEvent(
      data.id,
      data.approve ? "completed" : "drafting",
      data.approve ? "Draft approved as final" : "Draft edited",
      { detail: { by: context.userId, chars: data.body.length } },
    );
    return { ok: true, error: null };
  });
