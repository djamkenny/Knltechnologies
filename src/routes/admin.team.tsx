import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getTeamHours, getTeamOverview, inviteTeamMember, setWorkerHoursPaused } from "@/lib/team-workspace.functions";
import { cn } from "@/lib/utils";
import { toUsd } from "@/lib/team-pay";
import { PayoutDesk, ReviewQueue } from "@/components/team/admin-review-payouts";
import { WorkerAccountDesk } from "@/components/team/worker-account";
import { AssignWork, RegisterMember } from "@/components/team/assign-work";
import { AddPayHours } from "@/components/team/add-pay-hours";
import { deleteClientTask, deleteTeamPerson, setTeamMemberPassword } from "@/lib/client-projects.functions";
import { TaskFiles } from "@/components/team/task-files";
import { ManagerReports } from "@/components/team/manager-reports";

export const Route = createFileRoute("/admin/team")({
  head: () => ({
    meta: [
      { title: "Team live view — KnL Admin" },
      { name: "description", content: "See what every team member is working on, live." },
      { property: "og:title", content: "Team live view — KnL Admin" },
      { property: "og:description", content: "See what every team member is working on, live." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminTeam,
});

const lbl = "text-[10px] uppercase tracking-[0.16em] text-muted-foreground";
const ago = (iso: string | null) => {
  if (!iso) return "never";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

function AdminTeam() {
  const qc = useQueryClient();
  const get = useServerFn(getTeamOverview);
  const invite = useServerFn(inviteTeamMember);
  const setPw = useServerFn(setTeamMemberPassword);
  const delPerson = useServerFn(deleteTeamPerson);
  const delTask = useServerFn(deleteClientTask);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["team-overview"] });
  const removePerson = (id: string, name: string) => {
    if (!window.confirm(`Remove ${name} from the team? Their tasks stay on the client accounts.`)) return;
    void delPerson({ data: { id } }).then(() => { toast.success(`${name} removed`); refresh(); }, (e) => toast.error(e instanceof Error ? e.message : "Could not remove"));
  };
  const removeTask = (id: string, title: string) => {
    if (!window.confirm(`Delete the task "${title}"?`)) return;
    void delTask({ data: { id } }).then(() => { toast.success("Task deleted"); refresh(); }, (e) => toast.error(e instanceof Error ? e.message : "Could not delete"));
  };
  const changePassword = (id: string, name: string) => {
    const pw = window.prompt(`New password for ${name} (min 8 characters):`);
    if (!pw) return;
    void setPw({ data: { id, password: pw } }).then(() => { toast.success(`Password set for ${name}`); void qc.invalidateQueries({ queryKey: ["team-overview"] }); }, (e) => toast.error(e instanceof Error ? e.message : "Could not set password"));
  };
  const { data, isLoading } = useQuery({ queryKey: ["team-overview"], queryFn: () => get(), refetchInterval: 30_000 });

  useEffect(() => {
    const ch = supabase
      .channel(`team-live-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "team_task_activity" }, () => void qc.invalidateQueries({ queryKey: ["team-overview"] }))
      .on("postgres_changes", { event: "*", schema: "public", table: "client_project_tasks" }, () => void qc.invalidateQueries({ queryKey: ["team-overview"] }))
      .on("postgres_changes", { event: "*", schema: "public", table: "team_shifts" }, () => void qc.invalidateQueries({ queryKey: ["team-hours"] }))
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [qc]);

  const getHours = useServerFn(getTeamHours);
  const pause = useServerFn(setWorkerHoursPaused);
  const hours = useQuery({ queryKey: ["team-hours"], queryFn: () => getHours(), refetchInterval: 30_000 });
  const workers = hours.data?.workers ?? [];
  const idle = workers.filter((w) => w.state === "idle");
  const togglePause = (user_id: string, paused: boolean) => void pause({ data: { user_id, paused } }).then(() => { toast.success(paused ? "Hourly count stopped" : "Hourly count resumed"); void hours.refetch(); }, (e) => toast.error(e instanceof Error ? e.message : "Failed"));
  const team = data?.team ?? [];
  const online = team.filter((m) => m.last_seen_at && Date.now() - new Date(m.last_seen_at).getTime() < 3 * 60_000);

  return (
    <div className="space-y-6">
      <div>
        <p className={lbl}>Team</p>
        <h1 className="text-xl font-semibold">Team live view</h1>
        <p className="text-sm text-muted-foreground">Register your team here, then assign them work on any client's account. They only see the tasks assigned to them.</p>
      </div>

      <RegisterMember />
      <ManagerReports />
      <AssignWork team={team} clients={data?.clients ?? []} />

      <section className="min-w-0 border border-border">
        <header className="border-b border-border bg-muted/40 px-3 py-2"><span className={lbl}>Assigned tasks (open)</span></header>
        <div className="max-h-[360px] overflow-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="border-b border-border text-left">{["Task", "Person", "Client", "Status", "Due", ""].map((h) => <th key={h} className={cn(lbl, "px-3 py-2 font-medium")}>{h}</th>)}</tr></thead>
            <tbody>
              {(data?.tasks ?? []).length === 0 ? <tr><td colSpan={6} className="px-3 py-6 text-muted-foreground">No open assigned tasks.</td></tr> : data?.tasks.map((t) => (
                <tr key={t.id} className="border-b border-border last:border-0">
                  <td className="px-3 py-2 font-medium">{t.title}</td>
                  <td className="px-3 py-2">{t.assignee}</td>
                  <td className="px-3 py-2 text-muted-foreground">{t.client}</td>
                  <td className="px-3 py-2 text-[11px] uppercase tracking-[0.12em]">{t.status.replace(/_/g, " ")}</td>
                  <td className="tabular px-3 py-2 text-xs">{t.due_date ?? "—"}</td>
                  <td className="px-3 py-2 text-right"><button className="border border-destructive px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-destructive hover:bg-destructive/10" onClick={() => removeTask(t.id, t.title)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="min-w-0 border border-border" aria-label="Approved task history">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2">
          <h2 className={lbl}>Approved task history</h2>
          <span className="text-xs tabular-nums text-muted-foreground">{(data?.approvedTasks ?? []).length} approved</span>
        </header>
        <div className="max-h-[480px] overflow-y-auto divide-y divide-border">
          {isLoading ? <p className="p-3 text-sm text-muted-foreground">Loading approved tasks…</p> : (data?.approvedTasks ?? []).length === 0 ? <p className="p-3 text-sm text-muted-foreground">No admin-approved tasks yet.</p> : data?.approvedTasks?.map((t) => (
            <details key={t.id} className="min-w-0 p-3">
              <summary className="cursor-pointer text-sm">
                <span className="break-words font-medium">{t.title}</span>
                <span className="ml-2 text-xs text-tier1">Admin approved</span>
                <span className="mt-1 block break-words text-xs text-muted-foreground">{t.assignee || "Unassigned"} · {t.client} · Approved {new Date(t.updated_at).toLocaleDateString()}</span>
              </summary>
              {t.notes && <p className="mt-3 whitespace-pre-wrap break-words text-sm">{t.notes}</p>}
              {t.review_note && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">{t.review_note}</p>}
              <TaskFiles taskId={t.id} mode="admin" />
            </details>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4">
        {[["Team seats", team.length], ["Online now", online.length], ["Joined", team.filter((m) => m.user_id).length], ["Open tasks", team.reduce((a, m) => a + m.open, 0)]].map(([k, v]) => (
          <div key={k} className="bg-background p-3"><p className={lbl}>{k}</p><p className="tabular mt-1 text-2xl">{v}</p></div>
        ))}
      </div>

      {idle.length > 0 && (
        <div className="border border-destructive bg-destructive/5 p-3 text-sm">
          <p className="font-medium text-destructive">Idle workers ({idle.length})</p>
          {idle.map((w) => (
            <div key={w.user_id} className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span>{w.name} — no activity for {w.idle_minutes} min{w.email ? ` · ${w.email}` : ""}</span>
              <span className="flex gap-2">
                {w.email && <a href={`mailto:${w.email}?subject=Your KnL shift`} className="border border-border px-2 py-1 text-[10px] uppercase tracking-[0.12em]">Warn by email</a>}
                <button onClick={() => togglePause(w.user_id, true)} className="border border-destructive px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-destructive">Stop hourly count</button>
              </span>
            </div>
          ))}
        </div>
      )}

      <section className="min-w-0 border border-border">
        <header className="border-b border-border bg-muted/40 px-3 py-2"><span className={lbl}>Hours & pay · period {hours.data?.period.start ?? "…"} → {hours.data?.period.end ?? "…"} · payday {hours.data?.period.payday ?? "…"}</span></header>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead><tr className="border-b border-border text-left">{["Worker", "Status", "Today", "This period (2 weeks)", "This month", ""].map((h) => <th key={h} className={cn(lbl, "px-3 py-2 font-medium")}>{h}</th>)}</tr></thead>
            <tbody>
              {workers.length === 0 ? <tr><td colSpan={6} className="px-3 py-6 text-muted-foreground">No worker has joined yet.</td></tr> : workers.map((w) => (
                <tr key={w.user_id} className="border-b border-border last:border-0">
                  <td className="px-3 py-2 font-medium">{w.name}</td>
                  <td className={cn("px-3 py-2 text-[11px] uppercase tracking-[0.12em]", w.state === "working" ? "text-tier1" : w.state === "idle" || w.state === "paused" ? "text-destructive" : "text-muted-foreground")}>{w.state === "idle" ? `idle ${w.idle_minutes}m` : w.state}</td>
                  <td className="tabular px-3 py-2">{w.today.hours.toFixed(2)} / 6 hrs</td>
                  <td className="tabular px-3 py-2">{w.period.hours.toFixed(2)} hrs · GHS {w.period.ghs.toFixed(2)} (${toUsd(w.period.ghs).toFixed(2)})</td>
                  <td className="tabular px-3 py-2">{w.month.hours.toFixed(2)} hrs · GHS {w.month.ghs.toFixed(2)}</td>
                  <td className="px-3 py-2 text-right"><button onClick={() => togglePause(w.user_id, w.state !== "paused")} className="border border-border px-2 py-1 text-[10px] uppercase tracking-[0.12em] hover:bg-muted">{w.state === "paused" ? "Resume hours" : "Stop hours"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <AddPayHours workers={workers} additions={hours.data?.additions ?? []} />
      <ReviewQueue />
      <PayoutDesk workers={workers} />
      <WorkerAccountDesk />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="min-w-0 border border-border">
          <header className="border-b border-border bg-muted/40 px-3 py-2"><span className={lbl}>Team members</span></header>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead><tr className="border-b border-border text-left">{["Person", "Client", "Working on", "Open / done", "Last seen", ""].map((h) => <th key={h} className={cn(lbl, "px-3 py-2 font-medium")}>{h}</th>)}</tr></thead>
              <tbody>
                {isLoading ? <tr><td colSpan={6} className="px-3 py-6 text-muted-foreground">Loading…</td></tr> : team.length === 0 ? (
                  <tr><td colSpan={6} className="px-3 py-6 text-muted-foreground">No team members yet.</td></tr>
                ) : team.map((m) => {
                  const isOn = online.includes(m);
                  return (
                    <tr key={m.id} className="border-b border-border last:border-0">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2"><span className={cn("h-2 w-2 shrink-0 rounded-full", isOn ? "bg-tier1" : "bg-muted-foreground/40")} /><span className="font-medium">{m.name}</span></div>
                        <p className="text-xs text-muted-foreground">{m.role.replace(/_/g, " ")} · {m.email ?? "no email"}</p>
                      </td>
                      <td className="px-3 py-2">{m.slug ? <Link to="/admin/partners/$slug" params={{ slug: m.slug }} className="underline-offset-2 hover:underline">{m.client}</Link> : m.client}</td>
                      <td className="px-3 py-2 text-muted-foreground">{m.current ?? "—"}</td>
                      <td className="tabular px-3 py-2">{m.open} / {m.done}</td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">{m.user_id ? ago(m.last_seen_at) : m.invited_at ? `invited ${ago(m.invited_at)}` : "not invited"}</td>
                      <td className="space-x-1 whitespace-nowrap px-3 py-2 text-right">
                        {m.email && <button className="border border-border px-2 py-1 text-[10px] uppercase tracking-[0.12em] hover:bg-muted" onClick={() => changePassword(m.id, m.name)}>Set password</button>}
                        <button className="border border-destructive px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-destructive hover:bg-destructive/10" onClick={() => removePerson(m.id, m.name)}>Delete</button>
                        {!m.user_id && m.email && (
                          <button className="border border-border px-2 py-1 text-[10px] uppercase tracking-[0.12em] hover:bg-muted" onClick={() => void invite({ data: { id: m.id } }).then(() => { toast.success(`Invite sent to ${m.email}`); void qc.invalidateQueries({ queryKey: ["team-overview"] }); }, (e) => toast.error(e instanceof Error ? e.message : "Could not send"))}>
                            {m.invited_at ? "Resend" : "Invite"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="min-w-0 border border-border">
          <header className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-2">
            <span className={lbl}>Live activity</span>
            <span className="flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-tier1"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-tier1" />live</span>
          </header>
          <ul className="max-h-[640px] divide-y divide-border overflow-y-auto">
            {(data?.activity ?? []).length === 0 ? <li className="p-4 text-sm text-muted-foreground">No activity yet.</li> : data?.activity.map((a) => (
              <li key={a.id} className="p-3 text-sm">
                <p><span className="font-medium">{a.actor_name}</span> <span className="text-muted-foreground">{a.action === "note" ? "posted an update" : a.action === "status" ? "moved a task" : "submitted work"}</span></p>
                <p className="mt-0.5 break-words">{a.detail}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{a.client} · {ago(a.created_at)}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
