/** KnL HR Agency OS: the agency pays this every month to keep its workspace switched on. */
export const HR_PLAN_PRICE = 600;
export const HR_PLAN_CURRENCY = "GHS";
export const HR_PLAN_DAYS = 30;
export const HR_PLAN_LOCKED = "Your agency's monthly plan is not active. The agency owner needs to pay GHS 600 to switch the workspace on.";

type Payment = { status: string; active_until: string | null };
/** The date the agency is paid up to, or null when no confirmed payment is still running. */
export function planActiveUntil(rows: Payment[], now = new Date()): string | null {
  let best: string | null = null;
  for (const r of rows) {
    if (r.status !== "paid" || !r.active_until || new Date(r.active_until) <= now) continue;
    if (!best || new Date(best) < new Date(r.active_until)) best = r.active_until;
  }
  return best;
}
/** Paying early adds 30 days after the current end date; paying late starts 30 days from now. */
export function planRenewedUntil(current: string | null, now = new Date()): string {
  const base = current && new Date(current) > now ? new Date(current) : now;
  return new Date(base.getTime() + HR_PLAN_DAYS * 86400000).toISOString();
}
export type HrPlan = { active: boolean; free: boolean; until: string | null; price: number };
