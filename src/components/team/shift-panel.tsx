import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { endShift, getMyShift, shiftBeat, startShift } from "@/lib/team-workspace.functions";
import { getMyPayouts } from "@/lib/agency-ops.functions";
import { DAILY_HOURS, DAILY_PAY_GHS, HOURLY_RATE_GHS, payFor, toUsd } from "@/lib/team-pay";
import { cn } from "@/lib/utils";

const lbl = "text-[10px] uppercase tracking-[0.16em] text-muted-foreground";
const money = (g: number) => `GHS ${g.toFixed(2)} · $${toUsd(g).toFixed(2)}`;

export function ShiftPanel() {
  const qc = useQueryClient();
  const get = useServerFn(getMyShift);
  const start = useServerFn(startShift);
  const stop = useServerFn(endShift);
  const beat = useServerFn(shiftBeat);
  const { data } = useQuery({ queryKey: ["my-shift"], queryFn: () => get(), refetchInterval: 60_000 });
  const lastInput = useRef(Date.now());
  const open = !!data?.open;

  useEffect(() => {
    const mark = () => { lastInput.current = Date.now(); };
    const evs = ["mousemove", "keydown", "pointerdown", "scroll", "touchstart"];
    evs.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    return () => evs.forEach((e) => window.removeEventListener(e, mark));
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => {
      const active = document.visibilityState === "visible" && Date.now() - lastInput.current < 2 * 60_000;
      void beat({ data: { active } }).then((r) => {
        if (r.state === "stopped") toast.error("The admin has paused your hours.");
        if (r.state !== "working") void qc.invalidateQueries({ queryKey: ["my-shift"] });
      }).catch(() => {});
    }, 60_000);
    return () => clearInterval(t);
  }, [open, beat, qc]);

  async function act(fn: () => Promise<unknown>, ok: string) {
    try { await fn(); toast.success(ok); await qc.invalidateQueries({ queryKey: ["my-shift"] }); } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong"); }
  }
  if (!data) return null;
  const additions = data.additions ?? [];

  return (
    <section className="mb-6 border border-border">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2">
        <span className={lbl}>Shift & pay · {DAILY_HOURS} hrs a day · GHS {DAILY_PAY_GHS}/day (GHS {HOURLY_RATE_GHS.toFixed(2)}/hr)</span>
        {data.paused ? <span className="text-[11px] text-destructive">Hours paused by admin — contact them</span> : open ? (
          <button onClick={() => void act(() => stop(), "Shift ended")} className="border border-border px-3 py-1 text-[10px] uppercase tracking-[0.14em]">End shift</button>
        ) : (
          <button onClick={() => void act(() => start(), "Shift started — your hours are counting")} disabled={data.today.remaining <= 0} className="border border-foreground bg-foreground px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-background disabled:opacity-50">Start shift</button>
        )}
      </header>
      <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
        {[
          ["Status", open ? "Working" : "Off shift"],
          ["Today", `${data.today.hours.toFixed(2)} / ${DAILY_HOURS} hrs`],
          [`This pay period (${data.period.start} → ${data.period.end})`, `${data.period.hours.toFixed(2)} hrs · ${money(data.period.ghs)}`],
          ["This month", `${data.month.hours.toFixed(2)} hrs · ${money(data.month.ghs)}`],
        ].map(([k, v]) => (
          <div key={k} className="bg-background p-3"><p className={lbl}>{k}</p><p className={cn("tabular mt-1 text-sm font-medium", k === "Status" && open && "text-tier1")}>{v}</p></div>
        ))}
      </div>
      <p className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">Next payday: {data.period.payday}. Only active time counts — if you stop working for 10 minutes the admin is alerted and the clock stops counting.</p>
      <PayoutHistory />
      {!!additions.length && <details className="border-t border-border"><summary className={cn(lbl, "cursor-pointer px-3 py-2")}>Earnings added by admin ({additions.length})</summary><ul className="divide-y divide-border">{additions.map((a) => <li key={a.id} className="flex flex-wrap justify-between gap-2 px-3 py-2 text-sm"><div className="min-w-0"><p>{a.work_date}</p><p className="break-words text-xs text-muted-foreground">{a.reason}</p></div><span className="tabular">+GHS {Number(a.amount_ghs ?? payFor(Number(a.hours))).toFixed(2)}</span></li>)}</ul></details>}
    </section>
  );
}

function PayoutHistory() {
  const get = useServerFn(getMyPayouts);
  const { data } = useQuery({ queryKey: ["my-payouts"], queryFn: () => get() });
  const rows = data ?? [];
  const total = rows.reduce((a, r) => a + Number(r.amount_ghs), 0);
  return (
    <details className="border-t border-border">
      <summary className={cn(lbl, "cursor-pointer px-3 py-2")}>Payments received ({rows.length}) · total GHS {total.toFixed(2)}</summary>
      {rows.length === 0 ? <p className="px-3 pb-3 text-sm text-muted-foreground">No payments yet.</p> : (
        <ul className="divide-y divide-border border-t border-border">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap justify-between gap-2 px-3 py-2 text-sm">
              <span className="tabular">{r.period_start} → {r.period_end} · {Number(r.hours).toFixed(2)} hrs</span>
              <span className="tabular">GHS {Number(r.amount_ghs).toFixed(2)} · {r.method.replace(/_/g, " ")}{r.reference ? ` · ref ${r.reference}` : ""} · paid {r.paid_at.slice(0, 10)}</span>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
