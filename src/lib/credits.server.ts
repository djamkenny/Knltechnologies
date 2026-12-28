import { creditCosts, creditActionLabel, type CreditAction } from "@/lib/credits";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** KnL's own internal workspace is never charged. */
async function isFree(partnerId: string) {
  const { data } = await (await db()).from("partners").select("is_internal").eq("id", partnerId).maybeSingle();
  return Boolean((data as { is_internal?: boolean } | null)?.is_internal);
}

/** Charges a partner for one action. Returns an error message when the wallet is short. */
export async function chargeCredits(partnerId: string | null, action: CreditAction, ref?: string): Promise<string | null> {
  if (!partnerId || (await isFree(partnerId))) return null;
  const amount = creditCosts[action];
  const { data, error } = await (await db()).rpc("credits_spend" as never, {
    _partner: partnerId, _amount: amount, _reason: creditActionLabel[action], _ref: ref ?? null,
  } as never);
  if (error) return "Could not check your credits. Please try again.";
  return data ? null : `Not enough credits — ${creditActionLabel[action]} costs ${amount}. Buy credits on Plan & billing.`;
}

/** Gives credits back when a charged action fails. */
export async function refundCredits(partnerId: string | null, action: CreditAction, ref?: string) {
  if (!partnerId || (await isFree(partnerId))) return;
  await (await db()).rpc("credits_add" as never, {
    _partner: partnerId, _amount: creditCosts[action], _reason: `Refund: ${creditActionLabel[action]} failed`, _ref: ref ?? null,
  } as never);
}

export async function completeCreditPurchase(id: string, ref: string | null) {
  const { data } = await (await db()).rpc("credits_complete_purchase" as never, { _id: id, _ref: ref } as never);
  return Boolean(data);
}
