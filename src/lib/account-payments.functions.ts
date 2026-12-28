import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveCallerScope } from "@/lib/account-scope.server";

export const getPaymentOptions = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async () => {
  const { paymentAvailability } = await import("@/lib/account-payments.server");
  return paymentAvailability();
});

export const payAccountInvoice = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), method: z.enum(["stripe", "paystack"]), callback_url: z.string().url().max(500) }).parse(i))
  .handler(async ({ data, context }) => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: invoice } = await supabaseAdmin.from("payment_schedules").select("*").eq("id", data.id).maybeSingle();
    if (!invoice || invoice.partner_id !== scope.partnerId) return { ok: false, error: "You can only pay invoices on your own account.", checkout_url: null };
    if (["paid", "cancelled"].includes(invoice.status) || Number(invoice.amount) <= 0) return { ok: false, error: "This invoice is not payable.", checkout_url: null };
    if (invoice.reference && ["stripe", "paystack"].includes(invoice.method ?? "")) {
      const { verifyAccountPayment } = await import("@/lib/account-payments.server");
      if (await verifyAccountPayment("invoice", data.id)) return { ok: false, error: "This invoice has already been paid. Refresh your account.", checkout_url: null };
      return { ok: false, error: "An online payment is already pending. Check its status before starting another payment.", checkout_url: null };
    }
    const email = typeof context.claims["email"] === "string" ? context.claims["email"] : "";
    if (!email) return { ok: false, error: "Your account needs an email address to pay online.", checkout_url: null };
    const { startAccountCheckout } = await import("@/lib/account-payments.server");
    return startAccountCheckout({ kind: "invoice", id: invoice.id, method: data.method, amount: Number(invoice.amount), currency: invoice.currency, email, label: invoice.label, callback: data.callback_url, origin: new URL(getRequest().url).origin });
  });

export const verifyAccountInvoice = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("payment_schedules").select("partner_id").eq("id", data.id).maybeSingle();
    if (!row || row.partner_id !== scope.partnerId) return { paid: false };
    const { verifyAccountPayment } = await import("@/lib/account-payments.server");
    return { paid: await verifyAccountPayment("invoice", data.id) };
  });