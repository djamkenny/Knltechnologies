import { paymentMatches, paymentReturnUrl, type PaymentKind } from "@/lib/payment-rules";

const tableFor = (kind: PaymentKind) => kind === "credits" ? "credit_purchases" : kind === "studio" ? "studio_credit_purchases" : "payment_schedules";
const prefixFor = (kind: PaymentKind) => kind === "credits" ? "cr_" : kind === "studio" ? "sc_" : "iv_";
const db = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export async function paymentAvailability() {
  const [{ getStripeSecret }, { getPaystackSecret }] = await Promise.all([import("@/lib/stripe-keys.server"), import("@/lib/paystack-keys.server")]);
  const [stripe, paystack] = await Promise.all([getStripeSecret(), getPaystackSecret()]);
  return { stripe: Boolean(stripe), paystack: Boolean(paystack) };
}

export async function startAccountCheckout(input: { kind: PaymentKind; id: string; method: "stripe" | "paystack"; amount: number; currency: string; email: string; label: string; callback: string; origin: string }) {
  const reference = `${prefixFor(input.kind)}${input.id}`;
  const callback = paymentReturnUrl(input.callback, input.origin);
  const sb = await db();
  const reservation = `checkout_${crypto.randomUUID()}`;
  if (input.kind === "invoice") {
    const { data: current } = await sb.from("payment_schedules").select("reference,method,status").eq("id", input.id).maybeSingle();
    if (!current || !["scheduled", "due"].includes(current.status) || (current.reference && ["stripe", "paystack"].includes(current.method ?? ""))) return { ok: false as const, checkout_url: null, error: "This invoice already has a payment in progress." };
    let reserve = sb.from("payment_schedules").update({ reference: reservation, method: input.method }).eq("id", input.id).eq("status", current.status);
    reserve = current.reference === null ? reserve.is("reference", null) : reserve.eq("reference", current.reference);
    const { data: reserved, error } = await reserve.select("id").maybeSingle();
    if (error || !reserved) return { ok: false as const, checkout_url: null, error: "Another payment is already in progress." };
  }
  let url: string | undefined;
  let providerRef: string | undefined;
  try {
    if (input.method === "stripe") {
      const { getStripeSecret } = await import("@/lib/stripe-keys.server");
      const secret = await getStripeSecret();
      if (!secret) throw new Error("Stripe isn't connected yet. Choose Paystack or manual payment.");
      const params = new URLSearchParams({
        mode: "payment", customer_email: input.email,
        success_url: paymentReturnUrl(callback, input.origin, reference), cancel_url: callback,
        client_reference_id: reference,
        "metadata[kind]": input.kind, "metadata[purchase_id]": input.id,
        "line_items[0][price_data][currency]": input.currency.toLowerCase(),
        "line_items[0][price_data][unit_amount]": String(Math.round(input.amount * 100)),
        "line_items[0][price_data][product_data][name]": input.label,
        "line_items[0][quantity]": "1",
      });
      const res = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": `knl-${reference}` }, body: params });
      const body = await res.json() as { id?: string; url?: string };
      if (!res.ok || !body.id || !body.url) throw new Error("Stripe couldn't open checkout for this currency. Try Paystack or manual payment.");
      url = body.url; providerRef = body.id;
    } else {
      const { getPaystackSecret } = await import("@/lib/paystack-keys.server");
      const secret = await getPaystackSecret();
      if (!secret) throw new Error("Paystack isn't connected yet. Choose Stripe or manual payment.");
      const res = await fetch("https://api.paystack.co/transaction/initialize", { method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" }, body: JSON.stringify({ email: input.email, amount: Math.round(input.amount * 100), currency: input.currency, reference, callback_url: callback, channels: ["mobile_money"], metadata: { kind: input.kind, purchase_id: input.id } }) });
      const body = await res.json() as { status?: boolean; data?: { authorization_url?: string } };
      if (!res.ok || !body.status || !body.data?.authorization_url) throw new Error(`Paystack couldn't open ${input.currency} checkout. Try Stripe or manual payment.`);
      url = body.data.authorization_url; providerRef = reference;
    }
    const { error } = input.kind === "credits"
      ? await sb.from("credit_purchases").update({ payment_ref: providerRef }).eq("id", input.id)
      : input.kind === "studio"
        ? await sb.from("studio_credit_purchases").update({ provider_ref: providerRef }).eq("id", input.id)
        : await sb.from("payment_schedules").update({ reference: providerRef, method: input.method }).eq("id", input.id).eq("reference", reservation);
    if (error) throw new Error("Could not save the payment reference. No payment was collected.");
    return { ok: true as const, checkout_url: url, error: null };
  } catch (error) {
    if (input.kind === "invoice" && !providerRef) await sb.from("payment_schedules").update({ reference: null, method: null }).eq("id", input.id).eq("reference", reservation);
    if (input.kind !== "invoice") await sb.from(tableFor(input.kind)).update({ status: "failed" }).eq("id", input.id).eq("status", "pending");
    return { ok: false as const, checkout_url: null, error: error instanceof Error && !error.message.includes("fetch") ? error.message : "Payment service is unavailable. Please try again." };
  }
}

/** Provider verification always reads the saved purchase; callbacks are not proof of payment. */
export async function verifyAccountPayment(kind: PaymentKind, id: string) {
  const sb = await db();
  const { data: row } = await sb.from(tableFor(kind)).select("*").eq("id", id).maybeSingle();
  if (!row) return false;
  if (row.status === "paid") return true;
  if (row.status === "cancelled" || row.status === "declined" || row.status === "failed") return false;
  const record = row as unknown as { amount: number; currency: string; method: string; payment_ref?: string; provider_ref?: string; reference?: string };
  const ref = kind === "credits" ? record.payment_ref : kind === "studio" ? record.provider_ref : record.reference;
  if (!ref || !["stripe", "paystack"].includes(record.method)) return false;
  let paid = false;
  try {
    if (record.method === "stripe") {
      if (!ref.startsWith("cs_")) return false;
      const { getStripeSecret } = await import("@/lib/stripe-keys.server");
      const secret = await getStripeSecret();
      if (!secret) return false;
      const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(ref)}`, { headers: { Authorization: `Bearer ${secret}` } });
      if (!res.ok) return false;
      const session = await res.json() as { payment_status?: string; amount_total?: number; currency?: string; client_reference_id?: string; metadata?: { kind?: string; purchase_id?: string } };
      paid = session.client_reference_id === `${prefixFor(kind)}${id}` && session.metadata?.kind === kind && session.metadata.purchase_id === id && paymentMatches({ amount: Number(record.amount), currency: record.currency }, { amount: session.amount_total, currency: session.currency, paid: session.payment_status === "paid" });
    } else {
      if (ref !== `${prefixFor(kind)}${id}`) return false;
      const { getPaystackSecret } = await import("@/lib/paystack-keys.server");
      const secret = await getPaystackSecret();
      if (!secret) return false;
      const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`, { headers: { Authorization: `Bearer ${secret}` } });
      if (!res.ok) return false;
      const body = await res.json() as { data?: { status?: string; amount?: number; currency?: string; reference?: string } };
      paid = body.data?.reference === ref && paymentMatches({ amount: Number(record.amount), currency: record.currency }, { ...body.data, paid: body.data?.status === "success" });
    }
  } catch { return false; }
  if (!paid) return false;
  if (kind === "credits") {
    const { completeCreditPurchase } = await import("@/lib/credits.server");
    await completeCreditPurchase(id, ref);
  } else if (kind === "studio") {
    const { error } = await sb.rpc("studio_credits_complete_purchase", { _id: id, _ref: ref });
    if (error) return false;
  } else {
    const { error } = await sb.from("payment_schedules").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", id).eq("reference", ref).eq("method", record.method).in("status", ["scheduled", "due"]);
    if (error) return false;
  }
  const { data: completed } = await sb.from(tableFor(kind)).select("status").eq("id", id).maybeSingle();
  return completed?.status === "paid";
}