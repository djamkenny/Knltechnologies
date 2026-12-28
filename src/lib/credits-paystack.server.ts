/** Confirms a credit charge with Paystack (amount + currency must match) before crediting. */
export async function verifyPaystackCredit(reference: string): Promise<boolean> {
  const { getPaystackSecret } = await import("@/lib/paystack-keys.server");
  const secret = await getPaystackSecret();
  if (!secret || !reference.startsWith("cr_")) return false;
  const id = reference.slice(3);
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secret}` },
  }).catch(() => null);
  if (!res?.ok) return false;
  const body = (await res.json().catch(() => null)) as { data?: { status?: string; amount?: number; currency?: string } } | null;
  const tx = body?.data;
  if (tx?.status !== "success") return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: p } = await supabaseAdmin.from("credit_purchases").select("amount, currency, method").eq("id", id).maybeSingle();
  if (!p || p.method !== "paystack" || Math.round(Number(p.amount) * 100) !== tx.amount || p.currency !== tx.currency) return false;
  const { completeCreditPurchase } = await import("@/lib/credits.server");
  await completeCreditPurchase(id, reference);
  return true;
}

/** Same check for USD KNL Studio credit purchases (reference prefix sc_). */
export async function verifyPaystackStudio(reference: string): Promise<boolean> {
  const { getPaystackSecret } = await import("@/lib/paystack-keys.server");
  const secret = await getPaystackSecret();
  if (!secret || !reference.startsWith("sc_")) return false;
  const id = reference.slice(3);
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secret}` },
  }).catch(() => null);
  if (!res?.ok) return false;
  const body = (await res.json().catch(() => null)) as { data?: { status?: string; amount?: number; currency?: string } } | null;
  const tx = body?.data;
  if (tx?.status !== "success") return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: p } = await supabaseAdmin.from("studio_credit_purchases").select("amount, currency, method").eq("id", id).maybeSingle();
  if (!p || p.method !== "paystack" || Math.round(Number(p.amount) * 100) !== tx.amount || p.currency !== tx.currency) return false;
  const { data } = await supabaseAdmin.rpc("studio_credits_complete_purchase", { _id: id, _ref: reference });
  return Boolean(data);
}
