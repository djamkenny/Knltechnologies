import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveCallerScope } from "@/lib/account-scope.server";
import {
  featuresFor,
  limitsFor,
  planOf,
  planPrice,
  type EngineFeature,
  type PlanLimits,
  type PlanUsage,
} from "@/lib/plans";

export interface WorkspaceInvoice {
  id: string;
  label: string;
  amount: number;
  currency: string;
  due_date: string | null;
  status: string;
  method: string | null;
  reference: string | null;
  declared_at: string | null;
  paid_at: string | null;
}

export interface Workspace {
  linked: boolean;
  isAdmin: boolean;
  isInternal: boolean;
  onboarding_stage: string;
  partner: {
    id: string;
    name: string;
    slug: string;
    sector: string | null;
    currency: string;
    plan: string;
    plan_price: number;
    management_mode: string;
    team_size: string | null;
    monthly_leads: string | null;
    website: string | null;
    goals: string[];
    priorities: string[];
  } | null;
  features: EngineFeature[];
  limits: PlanLimits;
  usage: PlanUsage;
  invoices: WorkspaceInvoice[];
}

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "account"
  );
}

/** Everything the engine shell needs about the signed-in user's workspace. */
export const getMyWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Workspace> => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const empty: Workspace = {
      linked: false,
      isAdmin: scope.isAdmin,
      isInternal: scope.isInternal,
      onboarding_stage: "pending",
      partner: null,
      features: scope.isAdmin ? featuresFor(null, true) : [],
      limits: limitsFor(null, scope.isAdmin),
      usage: {},
      invoices: [],
    };
    if (!scope.partnerId) return empty;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("partners")
      .select("*")
      .eq("id", scope.partnerId)
      .maybeSingle();
    if (!row) return empty;

    const p = row as unknown as Record<string, unknown>;
    const internal = Boolean(p["is_internal"]);

    const { usageFor } = await import("@/lib/entitlements.server");
    const usage = await usageFor(scope.partnerId, context.userId);

    const { data: invoices } = await supabaseAdmin
      .from("payment_schedules")
      .select("*")
      .eq("partner_id", scope.partnerId)
      .order("due_date", { ascending: false });

    return {
      linked: true,
      isAdmin: scope.isAdmin,
      isInternal: internal,
      onboarding_stage: String(p["onboarding_stage"] ?? "pending"),
      partner: {
        id: String(p["id"]),
        name: String(p["name"]),
        slug: String(p["slug"]),
        sector: (p["sector"] as string | null) ?? null,
        currency: String(p["currency"] ?? "GHS"),
        plan: String(p["plan"] ?? "engine"),
        plan_price: Number(p["plan_price"] ?? 0),
        management_mode: String(p["management_mode"] ?? "knl_managed"),
        team_size: (p["team_size"] as string | null) ?? null,
        monthly_leads: (p["monthly_leads"] as string | null) ?? null,
        website: (p["website"] as string | null) ?? null,
        goals: ((p["goals"] as string[] | null) ?? []) as string[],
        priorities: ((p["priorities"] as string[] | null) ?? []) as string[],
      },
      features: featuresFor(String(p["plan"] ?? "engine"), internal || scope.isAdmin),
      limits: limitsFor(String(p["plan"] ?? "engine"), internal || scope.isAdmin),
      usage,
      invoices: ((invoices ?? []) as unknown as Record<string, unknown>[]).map((i) => ({
        id: String(i["id"]),
        label: String(i["label"]),
        amount: Number(i["amount"] ?? 0),
        currency: String(i["currency"] ?? "GHS"),
        due_date: (i["due_date"] as string | null) ?? null,
        status: String(i["status"] ?? "scheduled"),
        method: (i["method"] as string | null) ?? null,
        reference: (i["reference"] as string | null) ?? null,
        declared_at: (i["declared_at"] as string | null) ?? null,
        paid_at: (i["paid_at"] as string | null) ?? null,
      })),
    };
  });

const onboardingInput = z.object({
  business_name: z.string().min(2).max(160),
  contact_name: z.string().max(160).nullable().default(null),
  sector: z.string().max(120).nullable().default(null),
  website: z.string().max(240).nullable().default(null),
  team_size: z.string().max(60).nullable().default(null),
  monthly_leads: z.string().max(60).nullable().default(null),
  goals: z.array(z.string().max(80)).max(12).default([]),
  priorities: z.array(z.string().max(80)).max(12).default([]),
  management_mode: z.enum(["knl_managed", "self_managed"]).default("knl_managed"),
  plan: z.enum(["ignite", "engine", "enterprise"]).default("engine"),
  currency: z.enum(["GHS", "USD", "EUR", "GBP", "NGN"]).default("GHS"),
  notes: z.string().max(2000).nullable().default(null),
});

/**
 * First-run onboarding: creates (or updates) the signed-in user's own account
 * from their answers, links their profile to it and raises the first monthly
 * plan invoice so payment can be settled manually.
 */
export const submitOnboarding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => onboardingInput.parse(input))
  .handler(async ({ data, context }) => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const price = planPrice(data.plan);
    const patch = {
      name: data.business_name,
      contact_name: data.contact_name,
      contact_email: (context.claims["email"] as string | undefined) ?? null,
      sector: data.sector,
      website: data.website,
      team_size: data.team_size,
      monthly_leads: data.monthly_leads,
      goals: data.goals,
      priorities: data.priorities,
      management_mode: data.management_mode,
      plan: data.plan,
      plan_price: price,
      currency: data.currency,
      notes: data.notes,
      status: "active",
      onboarding_stage: "complete",
      onboarded_at: new Date().toISOString(),
    };

    let partnerId = scope.partnerId;

    if (partnerId) {
      const { error } = await supabaseAdmin
        .from("partners")
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .update(patch as any)
        .eq("id", partnerId);
      if (error) return { ok: false, error: error.message, partnerId: null };
    } else {
      let slug = slugify(data.business_name);
      const { data: clash } = await supabaseAdmin
        .from("partners")
        .select("id")
        .eq("slug", slug)
        .maybeSingle();
      if (clash) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;

      const { data: created, error } = await supabaseAdmin
        .from("partners")
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .insert({ ...patch, slug } as any)
        .select("id")
        .maybeSingle();
      if (error || !created) return { ok: false, error: error?.message ?? "Could not create account", partnerId: null };
      partnerId = String((created as { id: string }).id);

      await supabaseAdmin.from("profiles").update({ partner_id: partnerId }).eq("id", context.userId);
    }

    // Raise the first month's plan invoice if none exists yet.
    const { data: existing } = await supabaseAdmin
      .from("payment_schedules")
      .select("id")
      .eq("partner_id", partnerId)
      .eq("kind", "plan_fee")
      .limit(1);

    if (!existing || existing.length === 0) {
      const now = new Date();
      const due = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      await supabaseAdmin.from("payment_schedules").insert({
        partner_id: partnerId,
        label: `${planOf(data.plan).name} plan — ${due.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}`,
        kind: "plan_fee",
        amount: price,
        currency: data.currency,
        due_date: due.toISOString().slice(0, 10),
        cadence: "monthly",
        status: "due",
      });
    }

    return { ok: true, error: null, partnerId };
  });

/** Switch the signed-in workspace onto another monthly plan. */
export const changeMyPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        plan: z.enum(["ignite", "engine", "enterprise"]),
        confirm: z.boolean().default(false),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    if (!scope.partnerId)
      return { ok: false, error: "No account linked to your login yet.", conflicts: [] };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { usageFor, downgradeConflicts } = await import("@/lib/entitlements.server");

    // Upgrades unlock paid features, so only KnL admins may apply them (after
    // payment is confirmed). Members may move down or stay on their tier.
    if (!scope.isAdmin) {
      const rank: Record<string, number> = { ignite: 0, engine: 1, enterprise: 2 };
      const { data: current } = await supabaseAdmin
        .from("partners")
        .select("plan,plan_price")
        .eq("id", scope.partnerId)
        .maybeSingle();
      if (!current || Number(current.plan_price) <= 0) return { ok:false,error:"Subscriptions are activated by KnL after approval and payment.",conflicts:[] };
      const currentRank = rank[(current?.plan as string) ?? "ignite"] ?? 0;
      if ((rank[data.plan] ?? 0) > currentRank)
        return {
          ok: false,
          error: "Upgrades are activated by KnL once payment is confirmed. Please contact us or pay your invoice.",
          conflicts: [],
        };
    }

    // Downgrades are refused (never destructive) while usage is over the new ceiling.
    if (!data.confirm) {
      const usage = await usageFor(scope.partnerId, context.userId);
      const conflicts = downgradeConflicts(usage, limitsFor(data.plan));
      if (conflicts.length > 0)
        return {
          ok: false,
          error: `The ${planOf(data.plan).name} plan is below your current usage.`,
          conflicts,
        };
    }

    const { error } = await supabaseAdmin
      .from("partners")
      .update({ plan: data.plan, plan_price: planPrice(data.plan) })
      .eq("id", scope.partnerId);
    return { ok: !error, error: error?.message ?? null, conflicts: [] };
  });

/**
 * Manual payment declaration: the member states how and when they paid, and the
 * invoice waits for a KnL admin to confirm it before it counts as settled.
 */
export const declarePayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        method: z.enum(["mobile_money", "bank_transfer", "cash", "other"]).default("mobile_money"),
        reference: z.string().max(120).nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: row } = await supabaseAdmin
      .from("payment_schedules")
      .select("partner_id,method,reference,status")
      .eq("id", data.id)
      .maybeSingle();
    const owner = (row?.partner_id as string | null) ?? null;
    if (!scope.isAdmin && (!owner || owner !== scope.partnerId))
      return { ok: false, error: "You can only settle invoices on your own account." };
    if (!row || !["scheduled", "due"].includes(row.status) || (row.reference && ["stripe", "paystack"].includes(row.method ?? ""))) return { ok: false, error: "This invoice already has a payment in progress or is settled." };

    let update = supabaseAdmin
      .from("payment_schedules")
      .update({
        status: "awaiting_confirmation",
        method: data.method,
        reference: data.reference,
        declared_at: new Date().toISOString(),
      })
      .eq("id", data.id).eq("status", row.status);
    update = row.reference === null ? update.is("reference", null) : update.eq("reference", row.reference);
    const { data: changed, error } = await update.select("id").maybeSingle();
    return { ok: !error && Boolean(changed), error: error?.message ?? (!changed ? "Another payment is in progress." : null) };
  });
