import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";
import { z } from "zod";
import { onboardingTemplate } from "@/lib/knl-business";

export interface ProspectRecord {
  id: string;
  created_at: string;
  company: string | null;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  sector: string | null;
  country: string | null;
  interest_plan: string;
  source: string;
  stage: string;
  owner: string | null;
  next_action: string | null;
  next_action_at: string | null;
  notes: string | null;
  partner_id: string | null;
  business_line: string;
  engagement_type: string;
  service_interest: string | null;
}

export interface OnboardingTask {
  id: string;
  partner_id: string;
  phase: string;
  title: string;
  detail: string | null;
  status: string;
  sort: number;
  due_date: string | null;
}

export interface MilestoneRecord {
  id: string;
  category: string;
  title: string;
  detail: string | null;
  status: string;
  cost: number;
  currency: string;
  provider: string | null;
  due_date: string | null;
  sort: number;
}

/** Every prospect in the KnL acquisition pipeline, newest first. */
export const listProspects = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth]).handler(
  async ({ context }): Promise<ProspectRecord[]> => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("prospects")
      .select("*")
      .order("created_at", { ascending: false });
    return (data ?? []) as unknown as ProspectRecord[];
  },
);

/** Capture a new interested business. Used by KnL staff and the public site. */
export const createProspect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        company: z.string().max(160).nullable().default(null),
        contact_name: z.string().max(160).nullable().default(null),
        email: z.string().email().max(200).nullable().default(null),
        phone: z.string().max(60).nullable().default(null),
        sector: z.string().max(120).nullable().default(null),
        country: z.string().max(80).nullable().default(null),
        interest_plan: z.enum(["ignite", "engine", "enterprise"]).default("engine"),
        source: z.enum(["manual", "landing", "engine", "referral"]).default("manual"),
        business_line: z.enum(["partner", "service"]).default("partner"),
        engagement_type: z
          .enum(["plan", "service"])
          .default("plan"),
        service_interest: z.string().max(80).nullable().default(null),
        owner: z.string().max(80).nullable().default(null),
        notes: z.string().max(1000).nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("prospects").insert({ ...data, stage: "new" });
    if (error) return { ok: false, error: "Could not save this prospect" };
    return { ok: true, error: null };
  });

/** Move a prospect along the pipeline and log the next action. */
export const updateProspect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        stage: z
          .enum(["new", "contacted", "consult", "audit", "trial", "partner", "lost"])
          .optional(),
        business_line: z.enum(["partner", "service"]).optional(),
        owner: z.string().max(80).nullable().optional(),
        next_action: z.string().max(200).nullable().optional(),
        next_action_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
        notes: z.string().max(1000).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id } = data;
    const { error } = await supabaseAdmin
      .from("prospects")
      .update({
        ...(data.stage !== undefined ? { stage: data.stage } : {}),
        ...(data.business_line !== undefined ? { business_line: data.business_line } : {}),
        ...(data.owner !== undefined ? { owner: data.owner } : {}),
        ...(data.next_action !== undefined ? { next_action: data.next_action } : {}),
        ...(data.next_action_at !== undefined ? { next_action_at: data.next_action_at } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      })
      .eq("id", id);
    if (error) return { ok: false, error: "Could not update this prospect" };
    return { ok: true, error: null };
  });

/**
 * Convert a prospect into a partner deployment and lay down the standard
 * onboarding checklist for their monthly plan.
 */
export const convertProspect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        plan: z.enum(["ignite", "engine", "enterprise"]),
        plan_price: z.number().min(0).max(10_000_000),
        currency: z.enum(["GHS", "USD"]),
        management_mode: z.enum(["knl_managed", "self_managed"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prospect } = await supabaseAdmin
      .from("prospects")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (!prospect) return { ok: false, error: "Prospect not found", slug: null };
    if (prospect.partner_id) return { ok: false, error: "Already converted", slug: null };

    const name = prospect.company ?? prospect.contact_name ?? "Unnamed partner";
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 60);

    const { data: partner, error } = await supabaseAdmin
      .from("partners")
      .insert({
        name,
        slug,
        contact_name: prospect.contact_name,
        contact_email: prospect.email,
        sector: prospect.sector,
        currency: data.currency,
        plan: data.plan,
        plan_price: data.plan_price,
        management_mode: data.management_mode,
        status: "onboarding",
      })
      .select("id, slug")
      .single();

    if (error || !partner) {
      return {
        ok: false,
        error: error?.message.includes("duplicate")
          ? "A partner with that name already exists"
          : "Could not create the partner",
        slug: null,
      };
    }

    await supabaseAdmin.from("onboarding_tasks").insert(
      onboardingTemplate.map((t) => ({
        partner_id: partner.id,
        phase: t.phase,
        title: t.title,
        detail: t.detail,
        sort: t.sort,
      })),
    );

    await supabaseAdmin
      .from("prospects")
      .update({ stage: "partner", partner_id: partner.id })
      .eq("id", data.id);

    return { ok: true, error: null, slug: partner.slug };
  });

/** Onboarding checklists for every partner. */
export const listOnboarding = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth]).handler(
  async ({ context }): Promise<OnboardingTask[]> => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("onboarding_tasks")
      .select("*")
      .order("sort");
    return (data ?? []) as unknown as OnboardingTask[];
  },
);

/** Tick an onboarding step forward. */
export const setTaskStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["pending", "in_progress", "done", "blocked"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("onboarding_tasks")
      .update({
        status: data.status,
        completed_at: data.status === "done" ? new Date().toISOString() : null,
      })
      .eq("id", data.id);
    if (error) return { ok: false, error: "Could not update this step" };
    return { ok: true, error: null };
  });

/** Who operates the engine for a given partner. */
export const setManagementMode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        partner_id: z.string().uuid(),
        management_mode: z.enum(["knl_managed", "self_managed"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("partners")
      .update({ management_mode: data.management_mode })
      .eq("id", data.partner_id);
    if (error) return { ok: false, error: "Could not update management mode" };
    return { ok: true, error: null };
  });

/** KnL's own company set-up milestones. */
export const listMilestones = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth]).handler(
  async ({ context }): Promise<MilestoneRecord[]> => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("business_milestones").select("*").order("sort");
    return (data ?? []).map((m) => ({
      ...(m as unknown as MilestoneRecord),
      cost: Number((m as unknown as Record<string, unknown>)['cost'] ?? 0),
    }));
  },
);

/** Add a company set-up milestone. */
export const createMilestone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        category: z.enum(["legal", "finance", "brand", "digital", "content", "ops"]),
        title: z.string().min(2).max(160),
        detail: z.string().max(600).nullable().default(null),
        cost: z.number().min(0).max(10_000_000).default(0),
        currency: z.enum(["GHS", "USD"]).default("GHS"),
        provider: z.string().max(120).nullable().default(null),
        due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("business_milestones")
      .insert({ ...data, sort: 500 });
    if (error) return { ok: false, error: "Could not add this milestone" };
    return { ok: true, error: null };
  });

/** Advance a company set-up milestone. */
export const setMilestoneStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["pending", "in_progress", "done", "blocked"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("business_milestones")
      .update({
        status: data.status,
        completed_at: data.status === "done" ? new Date().toISOString() : null,
      })
      .eq("id", data.id);
    if (error) return { ok: false, error: "Could not update this milestone" };
    return { ok: true, error: null };
  });

/** Public Business OS landing-page enquiry — no sign-in required. */
export const createBusinessOsLead = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        contact_name: z.string().max(160).nullable().default(null),
        company: z.string().max(160).nullable().default(null),
        phone: z.string().max(60),
        business_type: z.string().max(120).nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("prospects").insert({
      contact_name: data.contact_name,
      company: data.company,
      phone: data.phone,
      sector: data.business_type,
      country: "Ghana",
      interest_plan: "ignite",
      business_line: "partner",
      engagement_type: "plan",
      source: "landing",
      stage: "new",
      notes: "Business OS landing enquiry",
    });
    if (error) return { ok: false, error: "Could not save your details. Please try again." };
    return { ok: true, error: null };
  });
