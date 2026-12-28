export type PaymentMethod = "paystack" | "stripe" | "manual";
export type PaymentKind = "credits" | "studio" | "invoice";

export function paymentMatches(expected: { amount: number; currency: string }, received: { amount?: number | undefined; currency?: string | undefined; paid: boolean }) {
  return received.paid && Math.round(expected.amount * 100) === received.amount && expected.currency.toLowerCase() === received.currency?.toLowerCase();
}

export function paymentReturnUrl(callback: string, origin: string, reference?: string) {
  const url = new URL(callback);
  if (url.origin !== origin || !["http:", "https:"].includes(url.protocol)) throw new Error("Invalid payment return address.");
  for (const key of ["reference", "trxref", "payment_cancelled"]) url.searchParams.delete(key);
  if (reference) url.searchParams.set("reference", reference);
  return url.toString();
}