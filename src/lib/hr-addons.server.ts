import { activeAddons, hrAddon, renewedUntil } from "@/lib/hr-addons";
const db = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export async function hrScope(userId: string) {
  const { planScope, assertAgencyPlan } = await import("@/lib/hr-plan.server");
  const me = await planScope(userId);
  await assertAgencyPlan(me.partnerId);
  return me;
}
export async function agencyAddons(partnerId: string) {
  const { data } = await (await db()).from("hr_addon_purchases").select("addon,status,active_until").eq("partner_id", partnerId).eq("status", "paid");
  return activeAddons(data ?? []);
}
export async function startAddonCheckout(partnerId: string, userId: string, addon: string, email: string, callback: string) {
  const a = hrAddon(addon); if (!a) throw new Error("Unknown add-on.");
  const { getPaystackSecret } = await import("@/lib/paystack-keys.server");
  const secret = await getPaystackSecret();
  if (!secret) throw new Error("Mobile Money payments aren't set up yet. Contact KnL.");
  const d = await db();
  const ins = await d.from("hr_addon_purchases").insert({ partner_id: partnerId, addon: a.key, amount: a.price, currency: "GHS", created_by: userId }).select("id").single();
  if (ins.error) throw new Error("Could not start the purchase.");
  const reference = `hra_${ins.data.id}`;
  const res = await fetch("https://api.paystack.co/transaction/initialize", { method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" }, body: JSON.stringify({ email, amount: Math.round(a.price * 100), currency: "GHS", reference, callback_url: callback, channels: ["mobile_money"], metadata: { kind: "hr_addon", purchase_id: ins.data.id, addon: a.key } }) }).catch(() => null);
  const body = (await res?.json().catch(() => null)) as { status?: boolean; data?: { authorization_url?: string } } | null;
  if (!res?.ok || !body?.status || !body.data?.authorization_url) { await d.from("hr_addon_purchases").update({ status: "failed" }).eq("id", ins.data.id); throw new Error("Payment service couldn't open checkout. Try again."); }
  await d.from("hr_addon_purchases").update({ reference }).eq("id", ins.data.id);
  return body.data.authorization_url;
}
/** Paystack's own record must show success with the saved amount and currency before activating. */
export async function verifyAddon(partnerId: string, reference: string) {
  if (!/^hra_[0-9a-f-]{36}$/.test(reference)) return false;
  const d = await db();
  const p = await d.from("hr_addon_purchases").select("*").eq("id", reference.slice(4)).eq("partner_id", partnerId).maybeSingle();
  if (!p.data || p.data.reference !== reference) return false;
  if (p.data.status === "paid") return true;
  const { getPaystackSecret } = await import("@/lib/paystack-keys.server");
  const secret = await getPaystackSecret(); if (!secret) return false;
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${secret}` } }).catch(() => null);
  const tx = ((await res?.json().catch(() => null)) as { data?: { status?: string; amount?: number; currency?: string } } | null)?.data;
  if (tx?.status !== "success" || tx.amount !== Math.round(Number(p.data.amount) * 100) || tx.currency !== p.data.currency) return false;
  const current = (await agencyAddons(partnerId))[p.data.addon as keyof Awaited<ReturnType<typeof agencyAddons>>];
  const u = await d.from("hr_addon_purchases").update({ status: "paid", paid_at: new Date().toISOString(), active_until: renewedUntil(current) }).eq("id", p.data.id).eq("status", "pending").select("id");
  return !u.error;
}
