import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { addWorkerEarnings } from "@/lib/team-workspace.functions";
import { payFor } from "@/lib/team-pay";
import { Button } from "@/components/ui/button";

type Worker = { user_id: string; name: string };
type Entry = { id: string; name: string; work_date: string; hours: number; amount_ghs: number | null; reason: string };
const field = "w-full min-w-0 border border-border bg-background px-3 py-2 text-sm";

export function AddPayHours({ workers, additions }: { workers: Worker[]; additions: Entry[] }) {
  const add = useServerFn(addWorkerEarnings);
  const qc = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ user_id: "", work_date: today, amount_ghs: "", reason: "" });
  const [saving, setSaving] = useState(false);
  const amount_ghs = Number(form.amount_ghs);
  return <section className="min-w-0 border border-border">
    <header className="border-b border-border bg-muted/40 px-3 py-2"><h2 className="text-sm font-medium">Add earnings</h2></header>
    <form className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={async (e) => {
      e.preventDefault();
      if (saving) return;
      setSaving(true);
      try {
        await add({ data: { ...form, amount_ghs } });
        toast.success(`GHS ${amount_ghs.toFixed(2)} earnings added`);
        setForm((f) => ({ ...f, amount_ghs: "", reason: "" }));
        await qc.invalidateQueries({ queryKey: ["team-hours"] });
      } catch (error) { toast.error(error instanceof Error ? error.message : "Could not add earnings"); }
      finally { setSaving(false); }
    }}>
      <label className="space-y-1 text-xs">Worker<select required className={field} value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })}><option value="">Choose worker</option>{workers.map((w) => <option key={w.user_id} value={w.user_id}>{w.name}</option>)}</select></label>
      <label className="space-y-1 text-xs">Work date<input required type="date" max={today} className={field} value={form.work_date} onChange={(e) => setForm({ ...form, work_date: e.target.value })} /></label>
      <label className="space-y-1 text-xs">Amount earned (GHS)<input required type="number" min="0.01" step="0.01" className={field} value={form.amount_ghs} onChange={(e) => setForm({ ...form, amount_ghs: e.target.value })} /></label>
      <label className="space-y-1 text-xs">Reason<input required maxLength={500} className={field} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></label>
      <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2 lg:col-span-4">
        <p className="text-sm tabular text-muted-foreground">Additional pay: GHS {(Number.isFinite(amount_ghs) && amount_ghs > 0 ? amount_ghs : 0).toFixed(2)}</p>
        <Button type="submit" disabled={saving || !workers.length}>{saving ? "Adding…" : "Add earnings"}</Button>
      </div>
    </form>
    {!!additions.length && <details className="border-t border-border"><summary className="cursor-pointer px-3 py-2 text-xs text-muted-foreground">Added earnings ({additions.length})</summary><ul className="max-h-64 divide-y divide-border overflow-auto">{additions.map((a) => <li key={a.id} className="flex flex-wrap justify-between gap-2 px-3 py-2 text-sm"><div className="min-w-0"><p className="font-medium">{a.name} · {a.work_date}</p><p className="break-words text-xs text-muted-foreground">{a.reason}</p></div><span className="tabular">+GHS {Number(a.amount_ghs ?? payFor(Number(a.hours))).toFixed(2)}</span></li>)}</ul></details>}
  </section>;
}