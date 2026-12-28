import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope, resolveCallerScope } from "@/lib/account-scope.server";
import { creditPacks } from "@/lib/credits";

export interface CreditPurchase {
  id: string; partner_id: string; pack_id: string; credits: number; amount: number; currency: string;
  method: string; status: string; payment_ref: string | null; note: string | null; created_at: string; paid_at: string | null;
  partner_name?: string;
}
export interface CreditLedgerRow { id: string; delta: number; reason: string; created_at: string }

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const getMyCredits = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    if (!scope.partnerId) return { linked: false, unlimited: scope.isAdmin, plan: 0, bought: 0, ledger: [] as CreditLedgerRow[], purchases: [] as CreditPurchase[] };
    const db = await admin();
    const { data: w } = await db.rpc("credits_refresh" as never, { _partner: scope.partnerId } as never);
    const wallet = (w ?? {}) as { plan_balance?: number; bought_balance?: number };
    const [{ data: ledger }, { data: purchases }, { data: partner }] = await Promise.all([
      db.from("credit_ledger").select("id, delta, reason, created_at").eq("partner_id", scope.partnerId).order("created_at", { ascending: false }).limit(30),
      db.from("credit_purchases").select("*").eq("partner_id", scope.partnerId).order("created_at", { ascending: false }).limit(20),
      db.from("partners").select("is_internal").eq("id", scope.partnerId).maybeSingle(),
    ]);
    return {
      linked: true,
      unlimited: Boolean((partner as { is_internal?: boolean } | null)?.is_internal),
      plan: Number(wallet.plan_balance ?? 0),
      bought: Number(wallet.bought_balance ?? 0),
      ledger: (ledger ?? []) as CreditLedgerRow[],
      purchases: (purchases ?? []) as unknown as CreditPurchase[],
    };
  });

/** Starts a purchase: Paystack checkout, or a manual MoMo/bank declaration the admin confirms. */
export const buyCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    pack_id: z.enum(["starter", "growth", "pro"]),
    method: z.enum(["paystack", "stripe", "manual"]),
    note: z.string().trim().max(400).default(""),
    callback_url: z.string().url().max(500).optional(),
  }).parse(i))
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string; checkout_url?: string; manual?: boolean }> => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    if (!scope.partnerId) return { ok: false, error: "Your login is not linked to a business account." };
    const pack = creditPacks.find((p) => p.id === data.pack_id);
    if (!pack) return { ok: false, error: "Unknown credit pack." };
    if (data.method === "manual" && data.note.length < 4)
      return { ok: false, error: "Add your MoMo or bank transaction reference so we can confirm it." };
    const db = await admin();
    const { data: row, error } = await db.from("credit_purchases").insert({
      partner_id: scope.partnerId, requested_by: context.userId, pack_id: pack.id, credits: pack.credits,
      amount: pack.price, currency: "GHS", method: data.method, note: data.note || null,
    }).select("id").single();
    if (error || !row) return { ok: false, error: "Could not start this purchase." };
    if (data.method === "manual") return { ok: true, manual: true };

    const email = typeof context.claims["email"] === "string" ? context.claims["email"] : "";
    if (!email) {
      await db.from("credit_purchases").update({ status: "failed" }).eq("id", row.id);
      return { ok: false, error: "Your account needs an email address to pay online." };
    }
    const { startAccountCheckout } = await import("@/lib/account-payments.server");
    const origin = new URL(getRequest().url).origin;
    const result = await startAccountCheckout({ kind: "credits", id: row.id, method: data.method, amount: pack.price, currency: "GHS", email, label: `KnL Mall · ${pack.credits} credits`, callback: data.callback_url ?? `${origin}/billing`, origin });
    return result.ok ? { ok: true, checkout_url: result.checkout_url } : { ok: false, error: result.error };
  });

/** Called when the client returns from Paystack — verifies the charge directly with Paystack. */
export const verifyCreditPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ reference: z.string().regex(/^cr_[0-9a-f-]{36}$/) }).parse(i))
  .handler(async ({ data, context }) => {
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const id = data.reference.slice(3);
    const db = await admin();
    const { data: p } = await db.from("credit_purchases").select("partner_id, amount, status").eq("id", id).maybeSingle();
    if (!p || (p.partner_id !== scope.partnerId && !scope.isAdmin)) return { ok: false, credited: false };
    if (p.status === "paid") return { ok: true, credited: true };
    const { verifyAccountPayment } = await import("@/lib/account-payments.server");
    return { ok: true, credited: await verifyAccountPayment("credits", id) };
  });

/* ------------------------------------------------------------ admin */

export const listCreditPurchases = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const db = await admin();
    const [{ data: rows }, { data: partners }, { data: wallets }] = await Promise.all([
      db.from("credit_purchases").select("*").order("created_at", { ascending: false }).limit(200),
      db.from("partners").select("id, name").order("name"),
      db.from("credit_wallets").select("partner_id, plan_balance, bought_balance"),
    ]);
    const names = new Map(((partners ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name]));
    const wal = new Map(((wallets ?? []) as { partner_id: string; plan_balance: number; bought_balance: number }[]).map((w) => [w.partner_id, w]));
    return {
      purchases: ((rows ?? []) as unknown as CreditPurchase[]).map((r) => ({ ...r, partner_name: names.get(r.partner_id) ?? "Unknown" })),
      accounts: ((partners ?? []) as { id: string; name: string }[]).map((p) => ({
        id: p.id, name: p.name, plan: wal.get(p.id)?.plan_balance ?? 0, bought: wal.get(p.id)?.bought_balance ?? 0,
      })),
    };
  });

export const reviewCreditPurchase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), approve: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    if (data.approve) {
      const { completeCreditPurchase } = await import("@/lib/credits.server");
      const ok = await completeCreditPurchase(data.id, null);
      return { ok, error: ok ? null : "This purchase was already handled." };
    }
    const db = await admin();
    const { data: row } = await db.from("credit_purchases").update({ status: "declined" }).eq("id", data.id).eq("status", "pending").select("partner_id").maybeSingle();
    if (row) await db.rpc("notify_partner" as never, { _partner: row.partner_id, _title: "Credit payment not confirmed", _body: "We could not confirm your payment. Contact KnL on WhatsApp 0507134930.", _link: "/billing" } as never);
    return { ok: Boolean(row), error: row ? null : "This purchase was already handled." };
  });

export const adjustCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ partner_id: z.string().uuid(), amount: z.number().int().min(-100000).max(100000).refine((n) => n !== 0), reason: z.string().trim().min(2).max(160) }).parse(i))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const db = await admin();
    if (data.amount > 0) {
      const { error } = await db.rpc("credits_add" as never, { _partner: data.partner_id, _amount: data.amount, _reason: data.reason, _ref: "admin" } as never);
      return { ok: !error, error: error ? "Could not add credits." : null };
    }
    const { data: ok } = await db.rpc("credits_spend" as never, { _partner: data.partner_id, _amount: -data.amount, _reason: data.reason, _ref: "admin" } as never);
    return { ok: Boolean(ok), error: ok ? null : "The account does not have that many credits." };
  });
