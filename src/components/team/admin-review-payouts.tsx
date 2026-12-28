import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { listPayouts, listReviewQueue, PAY_METHODS, recordPayout, reviewTask } from "@/lib/agency-ops.functions";
import { TaskFiles } from "@/components/team/task-files";
import { payPeriod } from "@/lib/team-pay";
import { cn } from "@/lib/utils";
import { listWorkerProfiles } from "@/lib/worker-profile.functions";
import { PAYMENT_LABELS } from "@/lib/worker-profile";

const lbl = "text-[10px] uppercase tracking-[0.16em] text-muted-foreground";
const field = "min-w-0 border border-border bg-background px-2 py-1 text-sm";
const btn = "border px-2 py-1 text-[10px] uppercase tracking-[0.12em]";

export function ReviewQueue() {
  const qc = useQueryClient();
  const get = useServerFn(listReviewQueue);
  const review = useServerFn(reviewTask);
  const { data } = useQuery({ queryKey: ["review-queue"], queryFn: () => get(), refetchInterval: 30_000 });
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState<Record<string, string>>({});
  const rows = data ?? [];
  const decide = (id: string, decision: "approve" | "revise") =>
    void review({ data: { id, decision, note: note[id] || undefined } }).then(() => {
      toast.success(decision === "approve" ? "Approved" : "Sent back for revisions");
      void qc.invalidateQueries({ queryKey: ["review-queue"] });
      void qc.invalidateQueries({ queryKey: ["team-overview"] });
    }, (e) => toast.error(e instanceof Error ? e.message : "Failed"));

  return (
    <section className="min-w-0 border border-border">
      <header className="border-b border-border bg-muted/40 px-3 py-2"><span className={lbl}>Work to review ({rows.length})</span></header>
      {rows.length === 0 ? <p className="p-4 text-sm text-muted-foreground">Nothing waiting. When a worker submits a task with proof it appears here.</p> : (
        <ul className="divide-y divide-border">
          {rows.map((t) => (
            <li key={t.id} className="p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium">{t.title}</p>
                  <p className="text-xs text-muted-foreground">{t.assignee ?? "Unassigned"} · {t.slug ? <Link to="/admin/partners/$slug" params={{ slug: t.slug }} className="hover:underline">{t.client}</Link> : t.client} · submitted {t.updated_at.slice(0, 16).replace("T", " ")}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className={cn(btn, "border-border")} onClick={() => setOpen(open === t.id ? null : t.id)}>{open === t.id ? "Hide proof" : "Check proof"}</button>
                  <button className={cn(btn, "border-foreground bg-foreground text-background")} onClick={() => decide(t.id, "approve")}>Approve</button>
                </div>
              </div>
              <div className="mt-2 flex gap-2">
                <input className={cn(field, "w-full")} placeholder="What needs fixing? (for revisions)" value={note[t.id] ?? ""} onChange={(e) => setNote((n) => ({ ...n, [t.id]: e.target.value }))} />
                <button className={cn(btn, "shrink-0 border-destructive text-destructive")} onClick={() => decide(t.id, "revise")}>Request revisions</button>
              </div>
              {open === t.id && <div className="mt-2"><TaskFiles taskId={t.id} mode="admin" /></div>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type Worker = { user_id: string; name: string; period: { hours: number; ghs: number } };

export function PayoutDesk({ workers }: { workers: Worker[] }) {
  const qc = useQueryClient();
  const get = useServerFn(listPayouts);
  const record = useServerFn(recordPayout);
  const getProfiles = useServerFn(listWorkerProfiles);
  const profiles = useQuery({ queryKey: ["worker-profiles"], queryFn: () => getProfiles(), refetchInterval: 30_000 });
  const { data } = useQuery({ queryKey: ["team-payouts"], queryFn: () => get() });
  const cur = payPeriod();
  const prev = payPeriod(new Date(Date.parse(`${cur.start}T12:00:00Z`) - 86_400_000));
  const [form, setForm] = useState({ user_id: "", period_start: prev.start, method: "mtn_momo", reference: "" });
  const rows = data ?? [];
  const paid = (uid: string, start: string) => rows.some((r) => r.user_id === uid && r.period_start === start);

  return (
    <section className="min-w-0 border border-border">
      <header className="border-b border-border bg-muted/40 px-3 py-2"><span className={lbl}>Payouts · mark a two-week period as paid</span></header>
      <form className="grid gap-2 p-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]" onSubmit={(e) => {
        e.preventDefault();
        if (!form.user_id) { toast.error("Pick a worker."); return; }
        void record({ data: { ...form, method: form.method as (typeof PAY_METHODS)[number], reference: form.reference || undefined } }).then((r) => {
          toast.success(`Recorded GHS ${r.ghs.toFixed(2)} for ${r.hours.toFixed(2)} hrs`);
          setForm((f) => ({ ...f, reference: "" }));
          void qc.invalidateQueries({ queryKey: ["team-payouts"] });
        }, (er) => toast.error(er instanceof Error ? er.message : "Failed"));
      }}>
        <select aria-label="Worker to pay" className={field} value={form.user_id} onChange={(e) => {
          const profile = profiles.data?.find((w) => w.user_id === e.target.value)?.profile;
          setForm({ ...form, user_id: e.target.value, method: profile?.payment_method ?? "mtn_momo" });
        }}>
          <option value="">Worker…</option>{workers.map((w) => <option key={w.user_id} value={w.user_id}>{w.name}</option>)}
        </select>
        <select className={field} value={form.period_start} onChange={(e) => setForm({ ...form, period_start: e.target.value })}>
          <option value={prev.start}>Last period {prev.start} → {prev.end}</option>
          <option value={cur.start}>Current {cur.start} → {cur.end}</option>
        </select>
        <select className={field} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>{PAY_METHODS.map((m) => <option key={m} value={m}>{m.replace(/_/g, " ")}</option>)}</select>
        <input className={field} placeholder="Transaction ref" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
        <button className={cn(btn, "border-foreground bg-foreground text-background")}>Mark paid</button>
      </form>
      {form.user_id && (() => {
        const p = profiles.data?.find((w) => w.user_id === form.user_id)?.profile;
        return <p className="px-3 pb-3 text-sm">{p ? <>Saved preference: {PAYMENT_LABELS[p.payment_method as (typeof PAY_METHODS)[number]]} · {p.account_name || "Cash"} {p.account_number} {p.bank_name}</> : "Payment setup pending — ask this worker to complete My account."}</p>;
      })()}
      {workers.length > 0 && (
        <p className="px-3 pb-2 text-xs text-muted-foreground">Last period unpaid: {workers.filter((w) => !paid(w.user_id, prev.start)).map((w) => w.name).join(", ") || "none"}</p>
      )}
      <div className="overflow-x-auto border-t border-border">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="border-b border-border text-left">{["Worker", "Period", "Hours", "Amount", "Method / ref", "Paid"].map((h) => <th key={h} className={cn(lbl, "px-3 py-2 font-medium")}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={6} className="px-3 py-4 text-muted-foreground">No payouts recorded yet.</td></tr> : rows.map((r) => (
              <tr key={r.id} className="border-b border-border last:border-0">
                <td className="px-3 py-2">{r.worker_name}</td>
                <td className="tabular px-3 py-2">{r.period_start} → {r.period_end}</td>
                <td className="tabular px-3 py-2">{Number(r.hours).toFixed(2)}</td>
                <td className="tabular px-3 py-2">GHS {Number(r.amount_ghs).toFixed(2)}</td>
                <td className="px-3 py-2 text-muted-foreground">{r.method.replace(/_/g, " ")}{r.reference ? ` · ${r.reference}` : ""}</td>
                <td className="tabular px-3 py-2 text-muted-foreground">{r.paid_at.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
