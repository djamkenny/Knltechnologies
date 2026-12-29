import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { payHrPlan, verifyHrPlan } from "@/lib/hr-plan.functions";
import { HR_PLAN_DAYS, type HrPlan } from "@/lib/hr-plan";

const day = (s: string) => new Date(s).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const daysLeft = (s: string) => Math.max(0, Math.ceil((new Date(s).getTime() - Date.now()) / 86400000));

function usePay() {
  const pay = useServerFn(payHrPlan);
  const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); try { window.location.href = (await pay()).url; } catch (e) { toast.error(e instanceof Error ? e.message : "Could not start payment"); setBusy(false); } };
  return { busy, go };
}

/** Confirms a Mobile Money payment when the owner comes back from checkout. */
export function usePlanReturn(reference: string | undefined) {
  const verify = useServerFn(verifyHrPlan); const qc = useQueryClient();
  const [checking, setChecking] = useState(Boolean(reference?.startsWith("hrp_")));
  useEffect(() => {
    if (!reference?.startsWith("hrp_")) return;
    setChecking(true);
    void verify({ data: { reference } }).then((r) => {
      if (r.paid) { toast.success("Payment confirmed — your workspace is active."); return qc.invalidateQueries(); }
      toast.error("We couldn't confirm that payment yet. If money left your wallet, refresh in a minute.");
      return undefined;
    }, () => toast.error("We couldn't check that payment. Refresh to try again.")).finally(() => setChecking(false));
  }, [reference]); // eslint-disable-line react-hooks/exhaustive-deps
  return checking;
}

/** Shown instead of the workspace while the agency's month is unpaid. */
export function PlanGate({ plan, owner, agency, checking, onSignOut }: { plan: HrPlan; owner: boolean; agency: string; checking?: boolean; onSignOut: () => void }) {
  const { busy, go } = usePay();
  return <main className="grid min-h-screen place-items-center bg-shop-soft p-4 text-foreground">
    <div className="w-full max-w-md rounded-lg border border-shop-line bg-shop-surface p-6 text-center">
      <Lock className="mx-auto size-8 text-shop-muted" />
      <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">{agency || "Your agency"}</p>
      <h1 className="mt-1 font-shop-display text-2xl font-bold">{owner ? "Activate your agency workspace" : "Workspace not active"}</h1>
      {owner ? <>
        <p className="mt-2 text-sm text-shop-muted">Pay the monthly plan to switch on your HR workspace for you and your team.</p>
        <p className="mt-4 text-3xl font-bold tabular-nums">GHS {plan.price}</p>
        <p className="text-[10px] uppercase tracking-[0.12em] text-shop-muted">per month · {HR_PLAN_DAYS} days</p>
        <ul className="mx-auto mt-4 max-w-xs space-y-1 text-left text-sm">{["Candidates, companies, jobs and forms", "Team logins, assignments and progress", "Hiring desk, documents and salary fees"].map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-tier1" />{x}</li>)}</ul>
        <Button className="mt-5 w-full bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90" disabled={busy || checking} onClick={() => void go()}>{checking ? "Checking your payment…" : busy ? "Opening Mobile Money…" : `Pay GHS ${plan.price} with Mobile Money`}</Button>
        <p className="mt-3 text-xs text-shop-muted">Your records are kept safe and open again as soon as the payment is confirmed.</p>
      </> : <p className="mt-2 text-sm text-shop-muted">Your agency's monthly plan has not been paid. Please ask your agency owner to pay so you can continue your work.</p>}
      <button onClick={onSignOut} className="mt-4 text-sm underline">Sign out</button>
    </div>
  </main>;
}

/** Owner's reminder of when the month ends, with early renewal. */
export function PlanStatus({ plan }: { plan: HrPlan }) {
  const { busy, go } = usePay();
  if (plan.free) return <div className="mb-3 rounded-lg border border-shop-line bg-shop-surface px-3 py-2 text-sm"><span className="font-semibold">Free access</span> · Granted by KnL until a KnL admin turns it off.</div>;
  if (!plan.until) return null;
  const left = daysLeft(plan.until);
  if (left > 3650 / 2) return null;
  return <div className={`mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border px-3 py-2 text-sm ${left <= 5 ? "border-tier2 bg-tier2/10" : "border-shop-line bg-shop-surface"}`}>
    <p className="min-w-0"><span className="font-semibold">Monthly plan</span> · active until {day(plan.until)} <span className="text-shop-muted">({left} {left === 1 ? "day" : "days"} left)</span></p>
    <Button size="sm" variant="outline" disabled={busy} onClick={() => void go()}>{busy ? "Opening…" : `Renew · GHS ${plan.price}`}</Button>
  </div>;
}
