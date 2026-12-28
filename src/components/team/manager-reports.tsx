import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getManagerReports, runManagerNow } from "@/lib/team-workspace.functions";

const lbl = "text-[10px] uppercase tracking-[0.16em] text-muted-foreground";

export function ManagerReports() {
  const qc = useQueryClient();
  const get = useServerFn(getManagerReports);
  const run = useServerFn(runManagerNow);
  const q = useQuery({ queryKey: ["manager-reports"], queryFn: () => get() });
  const runNow = () => void run().then(() => {
    toast.success("Manager ran — tasks assigned and report updated");
    void qc.invalidateQueries({ queryKey: ["manager-reports"] });
    void qc.invalidateQueries({ queryKey: ["team-overview"] });
  }, (e) => toast.error(e instanceof Error ? e.message : "Could not run"));
  const reports = q.data ?? [];
  const today = reports[0];
  return (
    <section className="border border-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <div className={lbl}>KnL Manager · daily report</div>
          <p className="text-xs text-muted-foreground">Every morning growth tasks are assigned to each client's team member and this report is written.</p>
        </div>
        <button onClick={runNow} className="border border-border px-3 py-1.5 text-xs uppercase tracking-wider hover:bg-muted">Run now</button>
      </div>
      {q.isLoading ? <p className="text-xs text-muted-foreground">Loading…</p> : !today ? (
        <p className="text-xs text-muted-foreground">No report yet. The first one arrives tomorrow morning, or press Run now.</p>
      ) : (
        <>
          <div className="text-xs text-muted-foreground">{today.report_date}</div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-px bg-border border border-border">
            {([["New tasks", today.data.auto_assigned], ["Open", today.data.open], ["Overdue", today.data.overdue], ["In review", today.data.in_review], ["Done 24h", today.data.done_24h]] as const).map(([k, v]) => (
              <div key={k} className="bg-card p-2"><div className={lbl}>{k}</div><div className="font-mono tabular-nums text-lg">{v}</div></div>
            ))}
          </div>
          {today.data.workers.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead><tr className={lbl}><th className="text-left py-1">Worker</th><th className="text-right">Open</th><th className="text-right">Overdue</th><th className="text-right">Done 24h</th></tr></thead>
                <tbody>{today.data.workers.map((w) => (
                  <tr key={w.name} className="border-t border-border"><td className="py-1">{w.name}</td>
                    <td className="text-right font-mono">{w.open}</td>
                    <td className={`text-right font-mono ${w.overdue ? "text-destructive" : ""}`}>{w.overdue}</td>
                    <td className="text-right font-mono">{w.done_24h}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
          {reports.length > 1 && (
            <details className="text-xs"><summary className="cursor-pointer text-muted-foreground">Earlier reports</summary>
              <ul className="mt-2 space-y-1">{reports.slice(1).map((r) => (
                <li key={r.id} className="font-mono">{r.report_date} · new {r.data.auto_assigned} · open {r.data.open} · overdue {r.data.overdue} · done {r.data.done_24h}</li>
              ))}</ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}
