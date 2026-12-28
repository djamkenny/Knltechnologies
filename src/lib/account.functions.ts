import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertPartnerAccess, resolveCallerScope } from "@/lib/account-scope.server";

export interface AccountPartner {
  id: string;
  name: string;
  slug: string;
  contact_name: string | null;
  contact_email: string | null;
  sector: string | null;
  currency: string;
  plan: string;
  plan_price: number;
  status: string;
  management_mode: string;
  notes: string | null;
}

export interface ScheduledPayment {
  id: string;
  partner_id: string;
  label: string;
  kind: string;
  amount: number;
  currency: string;
  due_date: string | null;
  cadence: string;
  method: string | null;
  reference: string | null;
  status: string;
  paid_at: string | null;
  notes: string | null;
}

export interface ServiceRequest {
  id: string;
  created_at: string;
  partner_id: string | null;
  requester_name: string | null;
  requester_email: string | null;
  service: string;
  title: string;
  details: string | null;
  budget: number;
  currency: string;
  urgency: string;
  status: string;
  notes: string | null;
}

export interface AccountBundle {
  partner: AccountPartner;
  payments: ScheduledPayment[];
  requests: ServiceRequest[];
}

/**
 * Accounts the signed-in user may see: their own partner account, or every
 * account for KnL admins. Switching to another user's account is not possible.
 */
export const listAccounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AccountBundle[]> => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    if (!scope.isAdmin && !scope.partnerId) return [];

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: partners }, { data: payments }, { data: requests }] =
      await Promise.all([
        scope.isAdmin
          ? supabaseAdmin.from("partners").select("*").order("name")
          : supabaseAdmin.from("partners").select("*").eq("id", scope.partnerId!),
        supabaseAdmin.from("payment_schedules").select("*").order("due_date", { ascending: true }),
        supabaseAdmin.from("service_requests").select("*").order("created_at", { ascending: false }),
      ]);

    return ((partners ?? []) as unknown as AccountPartner[]).map((partner) => ({
      partner,
      payments: ((payments ?? []) as unknown as ScheduledPayment[]).filter(
        (p) => p.partner_id === partner.id,
      ),
      requests: ((requests ?? []) as unknown as ServiceRequest[]).filter(
        (r) => r.partner_id === partner.id,
      ),
    }));
  });

/** Account holders edit their own profile details only. */
export const updateAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        contact_name: z.string().max(160).nullable().optional(),
        contact_email: z.string().max(200).nullable().optional(),
        sector: z.string().max(120).nullable().optional(),
        currency: z.enum(["GHS", "USD", "EUR", "GBP", "NGN"]).optional(),
        management_mode: z.enum(["knl_managed", "self_managed"]).optional(),
        notes: z.string().max(4000).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const denied = assertPartnerAccess(scope, data.id);
    if (denied) return { ok: false, error: denied };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...patch } = data;
    const { error } = await supabaseAdmin
      .from("partners")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update(patch as any)
      .eq("id", id);
    return { ok: !error, error: error?.message ?? null };
  });

export const schedulePayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        partner_id: z.string().uuid(),
        label: z.string().min(2).max(160),
        kind: z.string().max(40).default("plan_fee"),
        amount: z.number().nonnegative().default(0),
        currency: z.string().max(8).default("GHS"),
        due_date: z.string().max(20).nullable().default(null),
        cadence: z.string().max(20).default("one_time"),
        method: z.string().max(40).nullable().default(null),
        notes: z.string().max(2000).nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const denied = assertPartnerAccess(scope, data.partner_id);
    if (denied) return { ok: false, error: denied };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("payment_schedules")
      .insert({ ...data, due_date: data.due_date || null });
    return { ok: !error, error: error?.message ?? null };
  });

export const setPaymentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["scheduled", "due", "paid", "cancelled"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("payment_schedules")
      .select("partner_id,method,reference")
      .eq("id", data.id)
      .maybeSingle();

    const scope = await resolveCallerScope(context.supabase, context.userId);
    const denied = assertPartnerAccess(scope, (row?.partner_id as string | null) ?? null);
    if (denied) return { ok: false, error: denied };

    if (row?.reference && ["stripe", "paystack"].includes(row.method ?? "")) return { ok: false, error: "Use Check payment to verify this online payment." };
    const { error } = await supabaseAdmin
      .from("payment_schedules")
      .update({
        status: data.status,
        paid_at: data.status === "paid" ? new Date().toISOString() : null,
      })
      .eq("id", data.id);
    return { ok: !error, error: error?.message ?? null };
  });

export const deleteScheduledPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("payment_schedules")
      .select("partner_id")
      .eq("id", data.id)
      .maybeSingle();

    const scope = await resolveCallerScope(context.supabase, context.userId);
    const denied = assertPartnerAccess(scope, (row?.partner_id as string | null) ?? null);
    if (denied) return { ok: false, error: denied };

    const { error } = await supabaseAdmin.from("payment_schedules").delete().eq("id", data.id);
    return { ok: !error, error: error?.message ?? null };
  });

/** Account holders request extra work (web build, digital setup, …) on their own account. */
export const requestService = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        partner_id: z.string().uuid(),
        service: z.string().max(40).default("website"),
        title: z.string().min(2).max(200),
        details: z.string().max(4000).nullable().default(null),
        budget: z.number().nonnegative().default(0),
        currency: z.string().max(8).default("GHS"),
        urgency: z.enum(["low", "normal", "high"]).default("normal"),
        requester_name: z.string().max(160).nullable().default(null),
        requester_email: z.string().max(200).nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const denied = assertPartnerAccess(scope, data.partner_id);
    if (denied) return { ok: false, error: denied };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("service_requests").insert(data);
    return { ok: !error, error: error?.message ?? null };
  });

export const setRequestStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum([
          "requested",
          "reviewing",
          "quoted",
          "accepted",
          "in_progress",
          "delivered",
          "declined",
        ]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("service_requests")
      .select("partner_id")
      .eq("id", data.id)
      .maybeSingle();

    const scope = await resolveCallerScope(context.supabase, context.userId);
    const denied = assertPartnerAccess(scope, (row?.partner_id as string | null) ?? null);
    if (denied) return { ok: false, error: denied };

    const { error } = await supabaseAdmin
      .from("service_requests")
      .update({ status: data.status })
      .eq("id", data.id);
    return { ok: !error, error: error?.message ?? null };
  });
