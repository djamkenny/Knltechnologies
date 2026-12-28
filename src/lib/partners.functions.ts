import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";
import { z } from "zod";

export interface PartnerRecord {
  id: string;
  name: string;
  slug: string;
  contact_name: string | null;
  contact_email: string | null;
  sector: string | null;
  currency: string;
  plan: string;
  plan_price: number;
  deployment_cost: number;
  monthly_infra_cost: number;
  status: string;
  management_mode: string;
  notes: string | null;
  created_at: string | null;
}

export interface PlanInvoice {
  id: string;
  partner_id: string;
  label: string;
  kind: string;
  amount: number;
  currency: string;
  due_date: string | null;
  cadence: string;
  status: string;
  paid_at: string | null;
  notes: string | null;
}

export interface PartnerBundle {
  partner: PartnerRecord;
  invoices: PlanInvoice[];
}

const num = (v: unknown) => Number(v ?? 0);

function toPartner(row: Record<string, unknown>): PartnerRecord {
  return {
    id: String(row['id']),
    name: String(row['name']),
    slug: String(row['slug']),
    contact_name: (row['contact_name'] as string | null) ?? null,
    contact_email: (row['contact_email'] as string | null) ?? null,
    sector: (row['sector'] as string | null) ?? null,
    currency: String(row['currency'] ?? "GHS"),
    plan: String(row['plan'] ?? "engine"),
    plan_price: num(row['plan_price']),
    deployment_cost: num(row['deployment_cost']),
    monthly_infra_cost: num(row['monthly_infra_cost']),
    status: String(row['status'] ?? "active"),
    management_mode: String(row['management_mode'] ?? "knl_managed"),
    notes: (row['notes'] as string | null) ?? null,
    created_at: (row['created_at'] as string | null) ?? null,
  };
}

function toInvoice(row: Record<string, unknown>): PlanInvoice {
  return {
    id: String(row['id']),
    partner_id: String(row['partner_id']),
    label: String(row['label']),
    kind: String(row['kind'] ?? "plan_fee"),
    amount: num(row['amount']),
    currency: String(row['currency'] ?? "GHS"),
    due_date: (row['due_date'] as string | null) ?? null,
    cadence: String(row['cadence'] ?? "monthly"),
    status: String(row['status'] ?? "scheduled"),
    paid_at: (row['paid_at'] as string | null) ?? null,
    notes: (row['notes'] as string | null) ?? null,
  };
}

/** Every plan subscriber plus their billing schedule. */
export const listPartners = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth]).handler(
  async ({ context }): Promise<PartnerBundle[]> => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: partners }, { data: payments }] = await Promise.all([
      supabaseAdmin.from("partners").select("*").order("name"),
      supabaseAdmin.from("payment_schedules").select("*").order("due_date"),
    ]);

    return (partners ?? []).map((p) => {
      const partner = toPartner(p as unknown as Record<string, unknown>);
      return {
        partner,
        invoices: (payments ?? [])
          .filter((r) => (r as unknown as Record<string, unknown>)['partner_id'] === partner.id)
          .map((r) => toInvoice(r as unknown as Record<string, unknown>)),
      };
    });
  },
);

const partnerSchema = z.object({
  name: z.string().min(2).max(120),
  contact_name: z.string().max(120).nullable().default(null),
  contact_email: z.string().email().max(160).nullable().default(null),
  sector: z.string().max(80).nullable().default(null),
  currency: z.enum(["GHS", "USD"]),
  plan: z.enum(["ignite", "engine", "enterprise"]),
  plan_price: z.number().min(0).max(10_000_000),
  management_mode: z.enum(["knl_managed", "self_managed"]).default("knl_managed"),
});

/** Register a client on a monthly plan. */
export const createPartner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => partnerSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const slug = data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 60);

    const { error } = await supabaseAdmin.from("partners").insert({ ...data, slug });
    if (error) {
      return {
        ok: false,
        error: error.message.includes("duplicate")
          ? "That client already exists"
          : "Could not register the client",
      };
    }
    return { ok: true, error: null, slug };
  });

/** Admin: permanently delete a client account and everything linked to it. */
export const deletePartner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ partner_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("partners").delete().eq("id", data.partner_id);
    if (error) throw new Error(error.message.includes("foreign key") ? "Some records still depend on this client, so it could not be deleted." : error.message);
    return { ok: true };
  });

const planSchema = z.object({
  partner_id: z.string().uuid(),
  plan: z.enum(["ignite", "engine", "enterprise"]),
  plan_price: z.number().min(0).max(10_000_000),
  status: z.enum(["onboarding", "active", "paused", "cancelled"]),
  management_mode: z.enum(["knl_managed", "self_managed"]),
});

/** Change a subscriber's plan tier, monthly price or subscription status. */
export const updatePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => planSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { partner_id, ...patch } = data;
    const { error } = await supabaseAdmin.from("partners").update(patch).eq("id", partner_id);
    if (error) return { ok: false, error: "Could not update the plan" };
    return { ok: true, error: null };
  });

const invoiceSchema = z.object({
  partner_id: z.string().uuid(),
  label: z.string().min(2).max(160),
  amount: z.number().min(0).max(10_000_000),
  currency: z.string().max(8).default("GHS"),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  cadence: z.enum(["monthly", "one_time"]).default("monthly"),
  notes: z.string().max(400).nullable().default(null),
});

/** Schedule a monthly plan charge (or a one-off) for a subscriber. */
export const scheduleInvoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => invoiceSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("payment_schedules").insert({
      ...data,
      kind: "plan_fee",
      status: "scheduled",
    });
    if (error) return { ok: false, error: "Could not schedule the charge" };
    return { ok: true, error: null };
  });

const paidSchema = z.object({ id: z.string().uuid(), paid: z.boolean() });

/** Mark a scheduled plan charge paid / unpaid. */
export const setInvoicePaid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => paidSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("payment_schedules")
      .update({
        status: data.paid ? "paid" : "scheduled",
        paid_at: data.paid ? new Date().toISOString() : null,
      })
      .eq("id", data.id);
    if (error) return { ok: false, error: "Could not update the charge" };
    return { ok: true, error: null };
  });

export interface PartnerPerson {
  id: string;
  email: string | null;
  full_name: string | null;
  job_title: string | null;
  created_at: string | null;
  role: string | null;
  access_status: string | null;
  invited_at: string | null;
  activated_at: string | null;
  last_sign_in_at: string | null;
}

/** Everyone attached to one client account: profiles plus issued engine logins. */
export const listPartnerPeople = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ partner_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<PartnerPerson[]> => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: profiles }, { data: access }, { data: roles }] = await Promise.all([
      supabaseAdmin
        .from("profiles")
        .select("id, email, full_name, job_title, created_at")
        .eq("partner_id", data.partner_id),
      supabaseAdmin
        .from("engine_access")
        .select("email, contact_name, role, status, invited_at, activated_at, auth_user_id")
        .eq("partner_id", data.partner_id),
      supabaseAdmin.from("user_roles").select("user_id, role"),
    ]);

    const accessRows = (access ?? []) as unknown as Array<Record<string, unknown>>;
    const roleFor = (userId: string) =>
      ((roles ?? []) as unknown as Array<Record<string, unknown>>).find(
        (r) => String(r['user_id']) === userId,
      )?.['role'] as string | undefined;

    const people = new Map<string, PartnerPerson>();

    for (const p of (profiles ?? []) as unknown as Array<Record<string, unknown>>) {
      const id = String(p['id']);
      const email = (p['email'] as string | null) ?? null;
      let lastSignIn: string | null = null;
      try {
        const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(id);
        lastSignIn = (authUser?.user?.last_sign_in_at as string | null) ?? null;
      } catch {
        lastSignIn = null;
      }
      people.set((email ?? id).toLowerCase(), {
        id,
        email,
        full_name: (p['full_name'] as string | null) ?? null,
        job_title: (p['job_title'] as string | null) ?? null,
        created_at: (p['created_at'] as string | null) ?? null,
        role: roleFor(id) ?? null,
        access_status: null,
        invited_at: null,
        activated_at: null,
        last_sign_in_at: lastSignIn,
      });
    }

    for (const a of accessRows) {
      const email = String(a['email'] ?? "").toLowerCase();
      const existing = people.get(email);
      if (existing) {
        existing.access_status = (a['status'] as string | null) ?? null;
        existing.invited_at = (a['invited_at'] as string | null) ?? null;
        existing.activated_at = (a['activated_at'] as string | null) ?? null;
        existing.role = existing.role ?? ((a['role'] as string | null) ?? null);
        existing.full_name = existing.full_name ?? ((a['contact_name'] as string | null) ?? null);
      } else {
        people.set(email, {
          id: String(a['auth_user_id'] ?? email),
          email: (a['email'] as string | null) ?? null,
          full_name: (a['contact_name'] as string | null) ?? null,
          job_title: null,
          created_at: (a['invited_at'] as string | null) ?? null,
          role: (a['role'] as string | null) ?? null,
          access_status: (a['status'] as string | null) ?? null,
          invited_at: (a['invited_at'] as string | null) ?? null,
          activated_at: (a['activated_at'] as string | null) ?? null,
          last_sign_in_at: null,
        });
      }
    }

    return Array.from(people.values()).sort((x, y) =>
      (x.full_name ?? x.email ?? "").localeCompare(y.full_name ?? y.email ?? ""),
    );
  });
