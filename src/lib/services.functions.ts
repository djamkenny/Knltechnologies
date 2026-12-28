import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";
import { z } from "zod";

export interface ServicePayment {
  id: string;
  engagement_id: string;
  label: string;
  amount: number;
  due_date: string | null;
  paid: boolean;
  paid_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface ServiceEngagement {
  id: string;
  created_at: string;
  prospect_id: string | null;
  client_name: string;
  contact_name: string | null;
  contact_email: string | null;
  service: string;
  billing_model: string;
  currency: string;
  contract_value: number;
  recurring_amount: number;
  start_date: string | null;
  end_date: string | null;
  status: string;
  owner: string | null;
  notes: string | null;
}

export interface EngagementBundle {
  engagement: ServiceEngagement;
  payments: ServicePayment[];
}

/** The whole services book: engagements with their payment schedule. */
export const listEngagements = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth]).handler(
  async ({ context }): Promise<EngagementBundle[]> => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: engagements }, { data: payments }] = await Promise.all([
      supabaseAdmin
        .from("service_engagements")
        .select("*")
        .order("created_at", { ascending: false }),
      supabaseAdmin
        .from("service_payments")
        .select("*")
        .order("due_date", { ascending: true }),
    ]);

    const rows = (engagements ?? []) as unknown as ServiceEngagement[];
    const pays = (payments ?? []) as unknown as ServicePayment[];
    return rows.map((engagement) => ({
      engagement,
      payments: pays.filter((p) => p.engagement_id === engagement.id),
    }));
  },
);

/** Open a new paid engagement (one-time, contract or retainer). */
export const createEngagement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        client_name: z.string().min(1).max(160),
        contact_name: z.string().max(160).nullable().default(null),
        contact_email: z.string().email().max(200).nullable().default(null),
        service: z.string().max(60).default("custom"),
        billing_model: z.enum(["one_time", "contract", "retainer"]).default("one_time"),
        currency: z.enum(["GHS", "USD"]).default("GHS"),
        contract_value: z.number().min(0).default(0),
        recurring_amount: z.number().min(0).default(0),
        start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
        end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
        owner: z.string().max(80).nullable().default(null),
        notes: z.string().max(1000).nullable().default(null),
        prospect_id: z.string().uuid().nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("service_engagements")
      .insert({ ...data, status: "proposed" });
    if (error) return { ok: false, error: "Could not save this engagement" };
    return { ok: true, error: null };
  });

/** Move an engagement through its lifecycle or correct its commercials. */
export const updateEngagement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z
          .enum(["proposed", "signed", "in_progress", "delivered", "closed", "cancelled"])
          .optional(),
        contract_value: z.number().min(0).optional(),
        recurring_amount: z.number().min(0).optional(),
        owner: z.string().max(80).nullable().optional(),
        notes: z.string().max(1000).nullable().optional(),
        end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("service_engagements")
      .update({
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.contract_value !== undefined ? { contract_value: data.contract_value } : {}),
        ...(data.recurring_amount !== undefined
          ? { recurring_amount: data.recurring_amount }
          : {}),
        ...(data.owner !== undefined ? { owner: data.owner } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.end_date !== undefined ? { end_date: data.end_date } : {}),
      })
      .eq("id", data.id);
    if (error) return { ok: false, error: "Could not update this engagement" };
    return { ok: true, error: null };
  });

/** Add an invoice / instalment to an engagement's schedule. */
export const addPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        engagement_id: z.string().uuid(),
        label: z.string().min(1).max(120).default("Invoice"),
        amount: z.number().min(0),
        due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
        notes: z.string().max(500).nullable().default(null),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("service_payments").insert(data);
    if (error) return { ok: false, error: "Could not add this payment" };
    return { ok: true, error: null };
  });

/** Mark an invoice paid or unpaid. */
export const setPaymentPaid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), paid: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("service_payments")
      .update({ paid: data.paid, paid_at: data.paid ? new Date().toISOString() : null })
      .eq("id", data.id);
    if (error) return { ok: false, error: "Could not update this payment" };
    return { ok: true, error: null };
  });

/** Remove an engagement and its payment schedule. */
export const deleteEngagement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("service_engagements")
      .delete()
      .eq("id", data.id);
    if (error) return { ok: false, error: "Could not delete this engagement" };
    return { ok: true, error: null };
  });
