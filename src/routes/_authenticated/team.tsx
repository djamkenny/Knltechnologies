import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getMyClients, getMyTeamWork, revealTaskLogin, teamPing, updateMyTask, WORKER_STATUSES } from "@/lib/team-workspace.functions";
import { cn } from "@/lib/utils";
import { ShiftPanel } from "@/components/team/shift-panel";
import { TaskFiles } from "@/components/team/task-files";
import { WorkerAccount } from "@/components/team/worker-account";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/team")({
  head: () => ({
    meta: [
      { title: "Team workspace — KnL Technologies" },
      { name: "description", content: "Your assigned client tasks at KnL Technologies." },
      { property: "og:title", content: "Team workspace — KnL Technologies" },
      { property: "og:description", content: "Your assigned client tasks at KnL Technologies." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TeamWorkspace,
});

const lbl = "text-[10px] uppercase tracking-[0.16em] text-muted-foreground";
const nice = (s: string) => s.replace(/_/g, " ");
const COLUMNS = [...WORKER_STATUSES, "client_approval", "done"] as const;

function ClientLogin({ taskId }: { taskId: string }) {
  const reveal = useServerFn(revealTaskLogin);
  const [login, setLogin] = useState<{ username: string; password: string } | null>(null);
  const show = async () => {
    try { setLogin(await reveal({ data: { id: taskId } })); } catch (e) { toast.error(e instanceof Error ? e.message : "Could not load login"); }
  };
  return (
    <div className="mt-2 border border-border bg-muted/30 p-2 text-sm">
      <p className={lbl}>Client account login</p>
      {login ? (
        <div className="mt-1 space-y-0.5 font-mono text-xs">
          {login.username && <p>User: {login.username}</p>}
          {login.password && <p>Password: {login.password}</p>}
          <button onClick={() => setLogin(null)} className="mt-1 text-[10px] uppercase tracking-[0.12em] text-muted-foreground underline">Hide</button>
        </div>
      ) : <button onClick={() => void show()} className="mt-1 border border-border px-2 py-1 text-[10px] uppercase tracking-[0.12em] hover:bg-muted">Show login</button>}
    </div>
  );
}

function MyClients({ tasks, onOpenTasks }: { tasks: { client: string; status: string }[]; onOpenTasks: (c: string) => void }) {
  const get = useServerFn(getMyClients);
  const { data, isLoading } = useQuery({ queryKey: ["my-clients"], queryFn: () => get() });
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading your clients…</p>;
  if (!data?.length) return <p className="text-sm text-muted-foreground">You haven't been given a client account yet.</p>;
  return (
    <div className="grid gap-px border border-border bg-border md:grid-cols-2">
      {data.map((c) => {
        const open = tasks.filter((t) => t.client === c.name && t.status !== "done").length;
        return (
          <article key={c.id} className="min-w-0 bg-background p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><p className="truncate font-medium">{c.name}</p><p className="text-xs text-muted-foreground">{[c.sector, c.role && `you: ${c.role}`].filter(Boolean).join(" · ")}</p></div>
              <div className="shrink-0 text-right"><p className={lbl}>Open tasks</p><p className="tabular text-xl">{open}</p></div>
            </div>
            {(c.contact_name || c.contact_email) && <p className="mt-2 text-xs text-muted-foreground">Contact: {[c.contact_name, c.contact_email].filter(Boolean).join(" · ")}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => onOpenTasks(c.name)}>Work on tasks</Button>
              {c.stores.map((s) => (
                <Button key={s.handle} size="sm" variant="outline" asChild><a href={`/market/${s.handle}`} target="_blank" rel="noreferrer">Open store: {s.display_name}</a></Button>
              ))}
              {c.website && <Button size="sm" variant="outline" asChild><a href={c.website.startsWith("http") ? c.website : `https://${c.website}`} target="_blank" rel="noreferrer">Open website</a></Button>}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">Need to sign in to their account? Use "Show login" on the task the admin gave you.</p>
          </article>
        );
      })}
    </div>
  );
}

function TeamWorkspace() {
  const qc = useQueryClient();
  const get = useServerFn(getMyTeamWork);
  const ping = useServerFn(teamPing);
  const upd = useServerFn(updateMyTask);
  const { data, isLoading } = useQuery({ queryKey: ["my-team-work"], queryFn: () => get(), refetchInterval: 60_000 });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [view, setView] = useState<"work" | "clients" | "account">("work");
  const [clientFilter, setClientFilter] = useState("");

  useEffect(() => {
    const t = setInterval(() => void ping().catch(() => {}), 60_000);
    return () => clearInterval(t);
  }, [ping]);

  async function act(id: string, patch: { status?: (typeof WORKER_STATUSES)[number]; note?: string }, ok: string) {
    try {
      await upd({ data: { id, ...patch } });
      toast.success(ok);
      if (patch.note) setNotes((n) => ({ ...n, [id]: "" }));
      await qc.invalidateQueries({ queryKey: ["my-team-work"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong"); }
  }

  const today = new Date().toISOString().slice(0, 10);
  const allTasks = data?.tasks ?? [];
  const tasks = clientFilter ? allTasks.filter((t) => t.client === clientFilter) : allTasks;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <div>
          <p className={lbl}>KnL Technologies</p>
          <p className="font-medium">Team workspace{data?.name ? ` · ${data.name}` : ""}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void supabase.auth.signOut().then(() => (window.location.href = "/auth"))}>Log out</Button>
      </header>

      <main className="mx-auto max-w-6xl p-4">
        {isLoading ? <p className="text-sm text-muted-foreground">Loading your work…</p> : !data?.member ? (
          <div className="border border-border p-6 text-sm">
            <p className="font-medium">You're not on a project team yet.</p>
            <p className="mt-1 text-muted-foreground">Sign in with the same email your invite was sent to. <Link to="/auth" className="underline">Switch account</Link></p>
          </div>
        ) : (
          <>
            <nav aria-label="Worker workspace" className="mb-4 flex gap-2 border-b border-border pb-3">
              <Button variant={view === "work" ? "default" : "ghost"} onClick={() => setView("work")}>My work</Button>
              <Button variant={view === "clients" ? "default" : "ghost"} onClick={() => setView("clients")}>My clients</Button>
              <Button variant={view === "account" ? "default" : "ghost"} onClick={() => setView("account")}>My account</Button>
            </nav>
            {view === "account" ? <WorkerAccount name={data.name} /> : view === "clients" ? <MyClients tasks={allTasks} onOpenTasks={(c) => { setClientFilter(c); setView("work"); }} /> : <>
            <ShiftPanel />
            {clientFilter && <div className="my-3 flex items-center justify-between border border-border p-2 text-sm"><span>Showing tasks for <b>{clientFilter}</b></span><button className="text-[10px] uppercase tracking-[0.12em] underline" onClick={() => setClientFilter("")}>Show all</button></div>}
            <div className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4">
              {[["Open", tasks.filter((t) => t.status !== "done").length], ["In progress", tasks.filter((t) => t.status === "in_progress").length], ["Overdue", tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date < today).length], ["Done", tasks.filter((t) => t.status === "done").length]].map(([k, v]) => (
                <div key={k} className="bg-background p-3"><p className={lbl}>{k}</p><p className="tabular mt-1 text-2xl">{v}</p></div>
              ))}
            </div>

            {COLUMNS.map((col) => {
              const list = tasks.filter((t) => t.status === col);
              if (list.length === 0) return null;
              return (
                <section key={col} className="mt-6">
                  <p className={lbl}>{nice(col)} ({list.length})</p>
                  <div className="mt-2 grid gap-px border border-border bg-border md:grid-cols-2">
                    {list.map((t) => {
                      const late = t.status !== "done" && t.due_date && t.due_date < today;
                      const locked = t.status === "done" || t.status === "client_approval";
                      return (
                        <article key={t.id} className="min-w-0 bg-background p-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-medium">{t.title}</p>
                            <span className="shrink-0 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{t.priority}</span>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">{t.client} · {nice(t.category)} · <span className={cn("tabular", late && "text-destructive")}>{t.due_date ? `due ${t.due_date}` : "no due date"}</span></p>
                          {t.notes && <p className="mt-2 whitespace-pre-wrap text-sm">{t.notes}</p>}
                          {t.has_login && <ClientLogin taskId={t.id} />}
                          {t.review_note && t.status === "in_progress" && <p className="mt-2 border border-destructive bg-destructive/5 p-2 text-sm"><span className="text-[10px] uppercase tracking-[0.14em] text-destructive">Revisions requested</span><br />{t.review_note}</p>}
                          {t.status === "internal_review" && <p className="mt-2 text-xs text-muted-foreground">Submitted — waiting for the admin to check your proof.</p>}
                          {locked ? <p className="mt-3 text-xs text-muted-foreground">{t.status === "done" ? "Signed off." : "Waiting for client approval."}</p> : (
                            <>
                              <div className="mt-3 flex flex-wrap gap-1">
                                {WORKER_STATUSES.filter((s) => s !== t.status).map((s) => (
                                  <button key={s} onClick={() => void act(t.id, { status: s }, s === "internal_review" ? "Submitted for review" : `Moved to ${nice(s)}`)} className={cn("border px-2 py-1 text-[10px] uppercase tracking-[0.12em] hover:bg-muted", s === "internal_review" ? "border-foreground" : "border-border")}>{s === "internal_review" ? "Submit for review" : `→ ${nice(s)}`}</button>
                                ))}
                              </div>
                              <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = (notes[t.id] ?? "").trim(); if (n) void act(t.id, { note: n }, "Update sent"); }}>
                                <input className="w-full min-w-0 border border-border bg-background px-2 py-1 text-sm" placeholder="Post an update…" value={notes[t.id] ?? ""} onChange={(e) => setNotes((x) => ({ ...x, [t.id]: e.target.value }))} />
                                <button className="border border-foreground bg-foreground px-3 text-[10px] uppercase tracking-[0.12em] text-background">Send</button>
                              </form>
                            </>
                          )}
                          <details className="mt-2"><summary className="cursor-pointer text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Materials & submit work</summary><TaskFiles taskId={t.id} mode="worker" /></details>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
            {tasks.length === 0 && <p className="mt-6 text-sm text-muted-foreground">No tasks assigned to you yet.</p>}
            <div className="mt-6 border-t border-border pt-4"><Button variant="outline" onClick={() => setView("account")}>Set up contact & payment details</Button></div>
            </>}
          </>
        )}
      </main>
    </div>
  );
}
