import { HR_PLAN_CURRENCY, HR_PLAN_LOCKED, HR_PLAN_PRICE, planActiveUntil, planRenewedUntil, type HrPlan } from "@/lib/hr-plan";
const db = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export async function agencyPlanUntil(partnerId: string): Promise<string | null> {
  const { data, error } = await (await db()).from("hr_plan_payments").select("status,active_until").eq("partner_id", partnerId).eq("status", "paid");
  if (error) throw new Error("Could not check your agency's monthly plan. Try again.");
  return planActiveUntil(data ?? []);
}
export async function agencyFreeAccess(partnerId: string): Promise<boolean> {
  const { data, error } = await (await db()).from("hr_agencies").select("free_access").eq("partner_id", partnerId).maybeSingle();
  if (error || !data) throw new Error("Could not check your agency's free access. Try again.");
  return data.free_access;
}
export async function agencyPlanActive(partnerId: string): Promise<boolean> {
  if (await agencyFreeAccess(partnerId)) return true;
  return Boolean(await agencyPlanUntil(partnerId));
}
export async function agencyPlan(partnerId: string): Promise<HrPlan> {
  const [until, free] = await Promise.all([agencyPlanUntil(partnerId), agencyFreeAccess(partnerId)]);
  return { active: free || Boolean(until), free, until, price: HR_PLAN_PRICE };
}
/** Every agency tool calls this: nothing works until the month is paid. */
export async function assertAgencyPlan(partnerId: string) {
  if (!(await agencyPlanActive(partnerId))) throw new Error(HR_PLAN_LOCKED);
}
/** Who is asking, without requiring a paid plan (used to show and pay the plan itself). */
export async function planScope(userId: string) {
  const d = await db();
  const seat = await d.from("hr_members").select("partner_id,active").eq("user_id", userId).maybeSingle();
  if (seat.data) { if (!seat.data.active) throw new Error("Your access is paused."); return { partnerId: seat.data.partner_id as string, owner: false }; }
  const ag = await d.from("hr_agencies").select("partner_id,active").eq("owner_user_id", userId).maybeSingle();
  if (!ag.data || !ag.data.active) throw new Error("The HR dashboard is only for agencies registered by KnL.");
  return { partnerId: ag.data.partner_id as string, owner: true };
}
export async function startPlanCheckout(partnerId: string, userId: string, email: string, callback: string) {
  if (await agencyFreeAccess(partnerId)) throw new Error("Your agency has free access from KnL. No payment is due.");
  const { getPaystackSecret } = await import("@/lib/paystack-keys.server");
  const secret = await getPaystackSecret();
  if (!secret) throw new Error("Mobile Money payments aren't set up yet. Contact KnL.");
  const d = await db();
  const ins = await d.from("hr_plan_payments").insert({ partner_id: partnerId, amount: HR_PLAN_PRICE, currency: HR_PLAN_CURRENCY, created_by: userId }).select("id").single();
  if (ins.error) throw new Error("Could not start the payment.");
  const reference = `hrp_${ins.data.id}`;
  const res = await fetch("https://api.paystack.co/transaction/initialize", { method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" }, body: JSON.stringify({ email, amount: Math.round(HR_PLAN_PRICE * 100), currency: HR_PLAN_CURRENCY, reference, callback_url: callback, channels: ["mobile_money"], metadata: { kind: "hr_plan", payment_id: ins.data.id } }) }).catch(() => null);
  const body = (await res?.json().catch(() => null)) as { status?: boolean; data?: { authorization_url?: string } } | null;
  if (!res?.ok || !body?.status || !body.data?.authorization_url) { await d.from("hr_plan_payments").update({ status: "failed" }).eq("id", ins.data.id); throw new Error("Payment service couldn't open checkout. Try again."); }
  await d.from("hr_plan_payments").update({ reference }).eq("id", ins.data.id);
  return body.data.authorization_url;
}
/** Paystack's own record must show success with the saved amount and currency before the workspace switches on. */
export async function verifyPlanPayment(partnerId: string, reference: string) {
  if (!/^hrp_[0-9a-f-]{36}$/.test(reference)) return false;
  const d = await db();
  const p = await d.from("hr_plan_payments").select("*").eq("id", reference.slice(4)).eq("partner_id", partnerId).maybeSingle();
  if (!p.data || p.data.reference !== reference) return false;
  if (p.data.status === "paid") return true;
  if (p.data.status !== "pending") return false;
  const { getPaystackSecret } = await import("@/lib/paystack-keys.server");
  const secret = await getPaystackSecret(); if (!secret) return false;
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${secret}` } }).catch(() => null);
  const tx = ((await res?.json().catch(() => null)) as { data?: { status?: string; amount?: number; currency?: string } } | null)?.data;
  if (tx?.status !== "success" || tx.amount !== Math.round(Number(p.data.amount) * 100) || tx.currency !== p.data.currency) return false;
  const until = planRenewedUntil(await agencyPlanUntil(partnerId));
  const u = await d.from("hr_plan_payments").update({ status: "paid", paid_at: new Date().toISOString(), active_until: until }).eq("id", p.data.id).eq("status", "pending").select("id");
  return !u.error;
}
/** KnL admin records a month paid outside the app (cash, direct transfer) or given free. */
export async function recordManualMonth(partnerId: string, adminId: string, note: string) {
  const d = await db();
  const until = planRenewedUntil(await agencyPlanUntil(partnerId));
  const r = await d.from("hr_plan_payments").insert({ partner_id: partnerId, amount: HR_PLAN_PRICE, currency: HR_PLAN_CURRENCY, status: "paid", method: "manual", note: note || null, paid_at: new Date().toISOString(), active_until: until, created_by: adminId });
  if (r.error) throw new Error("Could not record the payment.");
  return until;
}
