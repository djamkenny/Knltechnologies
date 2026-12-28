import { Fragment, useEffect, useMemo, useState } from "react";
import { TaskFiles } from "@/components/team/task-files";
import { ClientReport, TemplateLoader } from "@/components/admin/client-ops-extras";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  addClientTask, addTeamMember, CATEGORIES, deleteClientTask, getClientProject, PRIORITIES,
  removeTeamMember, saveClientBrief, STAGES, TASK_STATUSES, TEAM_ROLES, updateClientTask,
} from "@/lib/client-projects.functions";
import { cn } from "@/lib/utils";
import { inviteTeamMember } from "@/lib/team-workspace.functions";

const lbl = "text-[10px] uppercase tracking-[0.16em] text-muted-foreground";
const field = "w-full min-w-0 border border-border bg-background px-2 py-1.5 text-sm";
const nice = (s: string) => s.replace(/_/g, " ");
const prioTone: Record<string, string> = { urgent: "text-destructive", high: "text-tier2", medium: "text-foreground", low: "text-muted-foreground" };

export function ClientProjectDesk({ partnerId }: { partnerId: string }) {
  const qc = useQueryClient();
  const get = useServerFn(getClientProject);
  const key = ["client-project", partnerId];
  const { data, isLoading } = useQuery({ queryKey: key, queryFn: () => get({ data: { partner_id: partnerId } }) });
  const refresh = () => qc.invalidateQueries({ queryKey: key });

  const saveBrief = useServerFn(saveClientBrief);
  const addTask = useServerFn(addClientTask);
  const updTask = useServerFn(updateClientTask);
  const delTask = useServerFn(deleteClientTask);
  const addMember = useServerFn(addTeamMember);
  const rmMember = useServerFn(removeTeamMember);
  const invite = useServerFn(inviteTeamMember);

  const [brief, setBrief] = useState<{ stage: string; goals: string; audience: string; kpis: string; assets_link: string; notes: string } | null>(null);
  useEffect(() => { if (data && !brief) setBrief({ stage: data.brief.stage, goals: data.brief.goals, audience: data.brief.audience, kpis: data.brief.kpis, assets_link: data.brief.assets_link, notes: data.brief.notes }); }, [data, brief]);

  const [filesFor, setFilesFor] = useState<string | null>(null);
  const [tab, setTab] = useState<"tasks" | "team" | "brief" | "report">("tasks");
  const [who, setWho] = useState("all");
  const [cat, setCat] = useState("all");
  const blank = { title: "", category: "content", priority: "medium", assignee: "", due_date: "", notes: "" };
  const [t, setT] = useState(blank);
  const [m, setM] = useState({ name: "", email: "", role: "account_lead" });

  const tasks = data?.tasks ?? [];
  const team = data?.team ?? [];
  const shown = useMemo(() => tasks.filter((x) => (who === "all" || (x.assignee ?? "") === who) && (cat === "all" || x.category === cat)), [tasks, who, cat]);
  const today = new Date().toISOString().slice(0, 10);
  const stats = {
    open: tasks.filter((x) => x.status !== "done").length,
    done: tasks.filter((x) => x.status === "done").length,
    overdue: tasks.filter((x) => x.status !== "done" && x.due_date && x.due_date < today).length,
    approval: tasks.filter((x) => x.status === "client_approval").length,
  };

  async function act(fn: () => Promise<unknown>, ok?: string) {
    try { await fn(); if (ok) toast.success(ok); await refresh(); } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong"); }
  }

  if (isLoading || !brief) return <section className="mt-6 border border-border p-6 text-sm text-muted-foreground">Loading project desk…</section>;
  const stageIdx = STAGES.findIndex((s) => s.id === brief.stage);

  const setStage = (stage: string) => {
    const next = { ...brief, stage };
    setBrief(next);
    void act(() => saveBrief({ data: { partner_id: partnerId, ...next } }), "Stage updated");
  };

  return (
    <section className="mt-6 border border-border">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2">
        <span className={lbl}>Project management</span>
        <div className="flex gap-px border border-border bg-border">
          {(["tasks", "team", "brief", "report"] as const).map((k) => (
            <button key={k} onClick={() => setTab(k)} className={cn("px-3 py-1 text-[10px] uppercase tracking-[0.14em]", tab === k ? "bg-foreground text-background" : "bg-background text-muted-foreground")}>
              {k === "tasks" ? "Tasks" : k === "team" ? `Team (${team.length})` : k === "brief" ? "Brief & assets" : "Client report"}
            </button>
          ))}
        </div>
      </header>

      {/* Stage progression */}
      <div className="grid grid-cols-1 gap-px border-b border-border bg-border sm:grid-cols-5">
        {STAGES.map((s, i) => (
          <button key={s.id} onClick={() => setStage(s.id)} className={cn("bg-background px-3 py-2 text-left", i === stageIdx && "bg-foreground text-background")}>
            <span className="tabular text-[10px] opacity-70">{i < stageIdx ? "✓" : i + 1}</span>
            <span className="ml-2 text-xs">{s.label}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-px border-b border-border bg-border sm:grid-cols-4">
        {[["Open", stats.open], ["Overdue", stats.overdue], ["Awaiting client", stats.approval], ["Completed", stats.done]].map(([k, v]) => (
          <div key={k} className="bg-background px-4 py-2">
            <p className={lbl}>{k}</p>
            <p className={cn("tabular text-lg font-semibold", k === "Overdue" && Number(v) > 0 && "text-destructive")}>{v}</p>
          </div>
        ))}
      </div>

      {tab === "report" && <ClientReport partnerId={partnerId} />}

      {tab === "tasks" && (
        <div className="p-4">
          <TemplateLoader partnerId={partnerId} team={team} onDone={() => void refresh()} />
          <form
            className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              if (!t.title.trim()) return;
              void act(() => addTask({ data: { partner_id: partnerId, title: t.title, category: t.category as never, status: "backlog", priority: t.priority as never, assignee: t.assignee || null, due_date: t.due_date || null, notes: t.notes || null } }), "Task added").then(() => setT(blank));
            }}
          >
            <input className={field} placeholder="New deliverable / task" value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })} />
            <select className={field} value={t.category} onChange={(e) => setT({ ...t, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c} value={c}>{nice(c)}</option>)}</select>
            <select className={field} value={t.assignee} onChange={(e) => setT({ ...t, assignee: e.target.value })}>
              <option value="">Unassigned</option>{team.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
            </select>
            <select className={field} value={t.priority} onChange={(e) => setT({ ...t, priority: e.target.value })}>{PRIORITIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            <input type="date" className={field} value={t.due_date} onChange={(e) => setT({ ...t, due_date: e.target.value })} />
            <button className="border border-foreground bg-foreground px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] text-background">Add</button>
          </form>
          {team.length === 0 && <p className="mt-2 text-xs text-muted-foreground">Add team members under the Team tab to assign tasks.</p>}

          <div className="mt-4 flex flex-wrap gap-2">
            <select className={cn(field, "w-auto")} value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="all">Everyone</option><option value="">Unassigned</option>{team.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
            </select>
            <select className={cn(field, "w-auto")} value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="all">All categories</option>{CATEGORIES.map((c) => <option key={c} value={c}>{nice(c)}</option>)}
            </select>
          </div>

          <div className="mt-3 overflow-x-auto border border-border">
            <table className="w-full min-w-[760px] text-sm">
              <thead><tr className="border-b border-border text-left">{["Task", "Category", "Assignee", "Priority", "Due", "Status", ""].map((h) => <th key={h} className={cn(lbl, "px-3 py-2 font-medium")}>{h}</th>)}</tr></thead>
              <tbody>
                {shown.length === 0 ? (
                  <tr><td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">No tasks yet.</td></tr>
                ) : shown.map((x) => {
                  const late = x.status !== "done" && x.due_date && x.due_date < today;
                  return (
                    <Fragment key={x.id}>
                    <tr className={cn("border-b border-border last:border-0", x.status === "done" && "opacity-60")}>
                      <td className="px-3 py-2">{x.title}</td>
                      <td className="px-3 py-2 text-muted-foreground">{nice(x.category)}</td>
                      <td className="px-3 py-2">
                        <select className={cn(field, "py-1")} value={x.assignee ?? ""} onChange={(e) => void act(() => updTask({ data: { id: x.id, assignee: e.target.value || null } }))}>
                          <option value="">Unassigned</option>{team.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                          {x.assignee && !team.some((p) => p.name === x.assignee) && <option value={x.assignee}>{x.assignee}</option>}
                        </select>
                      </td>
                      <td className={cn("px-3 py-2 text-[11px] uppercase tracking-[0.12em]", prioTone[x.priority])}>{x.priority}</td>
                      <td className={cn("tabular px-3 py-2", late ? "text-destructive" : "text-muted-foreground")}>{x.due_date ?? "—"}</td>
                      <td className="px-3 py-2">
                        <select className={cn(field, "py-1")} value={x.status} onChange={(e) => void act(() => updTask({ data: { id: x.id, status: e.target.value as never } }))}>
                          {TASK_STATUSES.map((s) => <option key={s} value={s}>{nice(s)}</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <button className="mr-3 text-[10px] uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground" onClick={() => setFilesFor(filesFor === x.id ? null : x.id)}>{filesFor === x.id ? "Close" : "Files & work"}</button>
                        <button className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground hover:text-destructive" onClick={() => { if (confirm("Delete this task?")) void act(() => delTask({ data: { id: x.id } })); }}>Delete</button>
                      </td>
                    </tr>
                    {filesFor === x.id && <tr className="border-b border-border"><td colSpan={7} className="bg-muted/20 px-3 pb-3"><TaskFiles taskId={x.id} mode="admin" /></td></tr>}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "team" && (
        <div className="p-4">
          <form className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]" onSubmit={(e) => {
            e.preventDefault();
            if (!m.name.trim()) return;
            void act(() => addMember({ data: { partner_id: partnerId, name: m.name, email: m.email || null, role: m.role as never } }), "Team member assigned").then(() => setM({ name: "", email: "", role: "account_lead" }));
          }}>
            <input className={field} placeholder="Team member name" value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} />
            <input className={field} placeholder="Email (for invite)" value={m.email} onChange={(e) => setM({ ...m, email: e.target.value })} />
            <select className={field} value={m.role} onChange={(e) => setM({ ...m, role: e.target.value })}>{TEAM_ROLES.map((r) => <option key={r} value={r}>{nice(r)}</option>)}</select>
            <button className="border border-foreground bg-foreground px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] text-background">Assign</button>
          </form>
          <div className="mt-4 grid gap-px border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {team.length === 0 ? <p className="bg-background p-6 text-sm text-muted-foreground sm:col-span-3">No team assigned to this client yet.</p> : team.map((p) => {
              const open = tasks.filter((x) => x.assignee === p.name && x.status !== "done").length;
              return (
                <div key={p.id} className="bg-background p-3">
                  <p className={lbl}>{nice(p.role)}</p>
                  <p className="mt-1 font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.email ?? "—"}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="tabular text-xs">{open} open tasks · {p.user_id ? "joined" : p.invited_at ? "invited" : "not invited"}</span>
                    {!p.user_id && p.email && <button className="text-[10px] uppercase tracking-[0.14em] text-foreground hover:underline" onClick={() => void act(() => invite({ data: { id: p.id } }), `Invite emailed to ${p.email}`)}>{p.invited_at ? "Resend invite" : "Email invite"}</button>}
                    <button className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground hover:text-destructive" onClick={() => void act(() => rmMember({ data: { id: p.id } }))}>Remove</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "brief" && (
        <form className="grid gap-3 p-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void act(() => saveBrief({ data: { partner_id: partnerId, ...brief } }), "Brief saved"); }}>
          {([["goals", "Goals"], ["audience", "Target audience"], ["kpis", "KPIs / targets"], ["notes", "Campaign notes & WhatsApp playbook"]] as const).map(([k, l]) => (
            <label key={k} className="block"><span className={lbl}>{l}</span>
              <textarea rows={4} className={cn(field, "mt-1")} value={brief[k]} onChange={(e) => setBrief({ ...brief, [k]: e.target.value })} />
            </label>
          ))}
          <label className="block sm:col-span-2"><span className={lbl}>Brand assets folder link</span>
            <div className="mt-1 flex gap-2">
              <input className={field} placeholder="https://drive.google.com/…" value={brief.assets_link} onChange={(e) => setBrief({ ...brief, assets_link: e.target.value })} />
              {/^https?:\/\//.test(brief.assets_link) && <a href={brief.assets_link} target="_blank" rel="noreferrer" className="border border-border px-3 py-1.5 text-[11px] uppercase tracking-[0.14em]">Open</a>}
            </div>
          </label>
          <div className="sm:col-span-2"><button className="border border-foreground bg-foreground px-4 py-1.5 text-[11px] uppercase tracking-[0.14em] text-background">Save brief</button></div>
        </form>
      )}
    </section>
  );
}
