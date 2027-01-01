import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Copy, Download, ExternalLink, Plus, Send, Trash2, UserCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { createApplicationUpdate, deleteRecruit, getRecruitData, hireCandidate, saveRecruit, type Rec } from "@/lib/recruit.functions";
import { appointmentWasAttended, candidateLists, candidateRecordGroups, candidateStages, candidateWasSentToInterview, classifyApplicationCandidate, fieldTypes, formKinds, formTemplates, inList, jobStatuses, jobTypes, label, profileFacts, profileFields, whatsappLink, type CandidateList, type CandidateRecordGroup, type FormField } from "@/lib/recruit";
import { getApplicationDocuments } from "@/lib/hr-operations.functions";
import { RecordAssignment, type HrHome } from "@/components/hr/hr-assignments";
import { useHrAddons } from "@/components/hr/hr-addons";
import { jobCategories } from "@/lib/hr-matching";
import { CandidateFollowUp } from "@/components/hr/candidate-follow-up";
import { AutoScreeningPanel, LocationBoard, MatchingCandidates, MatchingCompanies, screeningOf } from "@/components/hr/hr-matching";
import { AiPanel, AiScore, Avatar, FileViewer, MoveButtons, ProfileCard, SendToEmployer, SentShortlists, filesOf, isPhoto, useCandidateFiles, useMoveCandidate, type CandidateFile } from "@/components/hr/candidate-pipeline";

type M = "rclients" | "candidates" | "records" | "workforce" | "forms";
type Data = Awaited<ReturnType<typeof getRecruitData>>;
const inp = "h-10 w-full rounded-md border border-shop-line bg-shop-surface px-3 text-sm";
const ghs = (n: unknown) => (n === null || n === undefined || n === "" ? "—" : `GH₵ ${Number(n).toLocaleString()}`);
const cardCls = "rounded-lg border border-shop-line bg-shop-surface p-3 sm:p-5";

function useRecruit(feature: M) {
  const get = useServerFn(getRecruitData);
  return useQuery({ queryKey: ["recruit", feature], queryFn: () => get({ data: { feature } }) });
}
function useActions() {
  const qc = useQueryClient();
  const save = useServerFn(saveRecruit), del = useServerFn(deleteRecruit);
  const refresh = () => qc.invalidateQueries({ queryKey: ["recruit"] });
  return {
    save: async (entity: string, values: Record<string, unknown>) => { try { await save({ data: { entity: entity as "clients", values } }); toast.success("Saved"); await refresh(); return true; } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save"); return false; } },
    remove: async (entity: string, id: string) => { if (!confirm("Delete this record? This can't be undone.")) return; try { await del({ data: { entity: entity as "clients", id } }); toast.success("Deleted"); await refresh(); } catch (e) { toast.error(e instanceof Error ? e.message : "Could not delete"); } },
    refresh,
  };
}

function Header({ kicker, title, text, action }: { kicker: string; title: string; text: string; action?: React.ReactNode }) {
  return <div className="grid gap-3 sm:flex sm:items-end sm:justify-between"><div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">{kicker}</p><h2 className="mt-1 font-shop-display text-xl font-bold">{title}</h2><p className="mt-1 max-w-2xl text-sm text-shop-muted">{text}</p></div>{action}</div>;
}
function Stats({ items }: { items: [string, string | number][] }) {
  return <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{items.map(([k, v]) => <div key={k} className="rounded-lg border border-shop-line bg-shop-surface p-3"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-shop-muted">{k}</p><p className="mt-1 text-2xl font-bold tabular-nums">{v}</p></div>)}</div>;
}
const AddBtn = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => <Button className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90" onClick={onClick}><Plus className="size-4" />{children}</Button>;

type Field = { k: string; l: string; type?: "text" | "email" | "number" | "date" | "textarea"; opts?: { v: string; l: string }[]; req?: boolean };
function Editor({ title, fields, initial, onClose, onSave }: { title: string; fields: Field[]; initial: Rec | Record<string, unknown>; onClose: () => void; onSave: (v: Record<string, unknown>) => Promise<boolean> }) {
  const [v, setV] = useState<Record<string, unknown>>(initial);
  const [busy, setBusy] = useState(false);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-label={title}>
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-xl border border-shop-line bg-shop-surface p-4 sm:rounded-xl sm:p-6">
        <div className="mb-4 flex items-center justify-between"><h3 className="font-shop-display text-lg font-bold">{title}</h3><button aria-label="Close" onClick={onClose}><X className="size-5" /></button></div>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const clean = Object.fromEntries(Object.entries(v).filter(([k]) => !["created_at", "updated_at", "partner_id", "slug", "response_id"].includes(k))); if (await onSave(clean)) onClose(); setBusy(false); }}>
          {fields.map((f) => (
            <label key={f.k} className={cn("text-xs font-semibold", f.type === "textarea" && "sm:col-span-2")}>{f.l}{f.req && " *"}
              {f.opts ? <select className={cn(inp, "mt-1")} value={String(v[f.k] ?? "")} onChange={(e) => setV({ ...v, [f.k]: e.target.value || null })}>{f.opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select>
                : f.type === "textarea" ? <textarea className="mt-1 min-h-24 w-full rounded-md border border-shop-line bg-shop-surface p-3 text-sm" value={String(v[f.k] ?? "")} onChange={(e) => setV({ ...v, [f.k]: e.target.value })} />
                  : <input required={f.req} type={f.type ?? "text"} className={cn(inp, "mt-1")} value={String(v[f.k] ?? "")} onChange={(e) => setV({ ...v, [f.k]: f.type === "number" ? (e.target.value === "" ? null : e.target.value) : e.target.value })} />}
            </label>
          ))}
          <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy} className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90">{busy ? "Saving…" : "Save"}</Button></div>
        </form>
      </div>
    </div>
  );
}

function Table({ cols, rows, empty, name }: { cols: string[]; rows: React.ReactNode[][]; empty: string; name?: string }) {
  if (!rows.length) return <p className="rounded-lg border border-dashed border-shop-line p-6 text-center text-sm text-shop-muted">{empty}</p>;
  return <div className="overflow-x-auto rounded-lg border border-shop-line"><table aria-label={name} className="w-full min-w-[640px] text-sm"><thead className="bg-shop-soft text-left text-[10px] uppercase tracking-[0.12em] text-shop-muted"><tr>{cols.map((c) => <th key={c} className="px-3 py-2 font-semibold">{c}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i} className="border-t border-shop-line align-top">{r.map((c, j) => <td key={j} className="px-3 py-2">{c}</td>)}</tr>)}</tbody></table></div>;
}
const RowActions = ({ onEdit, onDelete, extra }: { onEdit: () => void; onDelete: () => void; extra?: React.ReactNode }) => <div className="flex justify-end gap-1">{extra}<Button size="sm" variant="outline" onClick={onEdit}>Edit</Button><Button size="sm" variant="ghost" aria-label="Delete" onClick={onDelete}><Trash2 className="size-4" /></Button></div>;
const Pill = ({ children, tone = "muted" }: { children: React.ReactNode; tone?: "good" | "warn" | "muted" }) => <span className={cn("inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold", tone === "good" ? "border-tier1/40 bg-tier1/10 text-tier1" : tone === "warn" ? "border-tier2/40 bg-tier2/10 text-tier2" : "border-shop-line text-shop-muted")}>{children}</span>;

export function RecruitView({ m, hr, onAddons }: { m: M; hr?: HrHome | undefined; onAddons?: (() => void) | undefined }) {
  const q = useRecruit(m);
  if (q.isLoading) return <div className={cardCls}><p className="text-sm text-shop-muted">Loading…</p></div>;
  if (q.error || !q.data) return <div className={cardCls}><p className="text-sm text-destructive">{q.error instanceof Error ? q.error.message : "Could not load."}</p></div>;
  if (m === "rclients") return <ClientsJobs d={q.data} hr={hr} />;
  if (m === "candidates") return <Candidates d={q.data} hr={hr} onAddons={onAddons} />;
  if (m === "records") return <Records d={q.data} />;
  if (m === "workforce") return <Workforce d={q.data} hr={hr} />;
  return <Forms d={q.data} hr={hr} />;
}

export function RecruitRecords({ hr }: { hr?: HrHome | undefined }) {
  return <RecruitView m="records" hr={hr} />;
}

function ClientsJobs({ d, hr }: { d: Data; hr?: HrHome | undefined }) {
  const a = useActions();
  const [tab, setTab] = useState<"jobs" | "clients" | "locations">("jobs");
  const [profile, setProfile] = useState<Rec | null>(null);
  const [edit, setEdit] = useState<null | { e: "clients" | "jobs"; r: Record<string, unknown> }>(null);
  const clientName = (id: string | null) => d.clients.find((c) => c.id === id)?.name ?? "—";
  const sys = screeningOf(d.screening).system;
  const catOpts = [{ v: "", l: "Not set" }, ...jobCategories.map((c) => ({ v: c, l: c }))];
  const clientOpts = [{ v: "", l: "— No client —" }, ...d.clients.map((c) => ({ v: c.id, l: String(c.name) }))];
  return <section className="space-y-4">
    <Header kicker="Recruitment" title="Clients & Job Orders" text="The companies you recruit for and the vacancies they've asked you to fill." action={<AddBtn onClick={() => setEdit(tab !== "clients" ? { e: "jobs", r: { job_type: "full_time", status: "open", openings: 1 } } : { e: "clients", r: { status: "active" } })}>{tab !== "clients" ? "New job order" : "New client"}</AddBtn>} />
    <Stats items={[["Clients", d.clients.filter((c) => c.status === "active").length], ["Client leads", d.clients.filter((c) => c.status === "lead").length], ["Open jobs", d.jobs.filter((j) => j.status === "open").length], ["Open positions", d.jobs.filter((j) => j.status === "open").reduce((s, j) => s + Number(j.openings || 0), 0)]]} />
    <div className="flex gap-1">{(["jobs", "clients", "locations"] as const).map((t) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)} className={cn("rounded-full border px-3 py-1 text-xs font-semibold", tab === t ? "border-shop-coral bg-shop-coral/15" : "border-shop-line")}>{t === "jobs" ? "Job orders" : t === "clients" ? "Clients" : "By location"}</button>)}</div>
    {tab === "locations" ? <LocationBoard clients={d.clients} jobs={d.jobs} candidates={d.candidates} on={sys} onCompany={setProfile} /> : tab === "jobs" ? <Table empty="No job orders yet. Add the first vacancy a client needs filled." cols={["Job", "Client", "Type", "Openings", "Candidates", "Status", "Assigned work", ""]} rows={d.jobs.map((j) => [<div key="t"><p className="font-semibold">{j.title}</p><p className="text-xs text-shop-muted">{[j.category, j.location, j.salary].filter(Boolean).join(" · ")}</p></div>, clientName(j.client_id), label(j.job_type), j.openings, d.candidates.filter((c) => c.job_id === j.id).length, <Pill key="s" tone={j.status === "open" ? "good" : j.status === "on_hold" ? "warn" : "muted"}>{label(j.status)}</Pill>, <RecordAssignment key="assignment" home={hr} entityType="jobs" entityId={j.id} recordLabel={j.title} />, <RowActions key="a" onEdit={() => setEdit({ e: "jobs", r: j })} onDelete={() => a.remove("jobs", j.id)} />])} />
      : <Table empty="No clients yet. Add a company you recruit for, or share a client request form." cols={["Company", "Contact", "Phone / Email", "Jobs", "Placed staff", "Status", "Assigned work", ""]} rows={d.clients.map((c) => [<div key="n"><button className="font-semibold underline decoration-shop-line underline-offset-4" onClick={() => setProfile(c)}>{c.name}</button><p className="text-xs text-shop-muted">{[c.industry, c.location].filter(Boolean).join(" · ")}</p></div>, c.contact_name ?? "—", <div key="p" className="text-xs">{c.phone ?? ""}<br />{c.email ?? ""}</div>, d.jobs.filter((j) => j.client_id === c.id).length, d.employees.filter((e) => e.client_id === c.id && e.status !== "ended").length, <Pill key="s" tone={c.status === "active" ? "good" : c.status === "lead" ? "warn" : "muted"}>{label(c.status)}</Pill>, <RecordAssignment key="assignment" home={hr} entityType="clients" entityId={c.id} recordLabel={c.name} />, <RowActions key="a" onEdit={() => setEdit({ e: "clients", r: c })} onDelete={() => a.remove("clients", c.id)} />])} />}
    {profile && <div role="dialog" aria-label="Hiring company record" className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-3"><div className={cn(cardCls,"max-h-[90vh] w-full max-w-3xl overflow-y-auto")}><div className="flex items-center justify-between"><h2 className="text-xl font-bold">{profile.name}</h2><Button variant="ghost" onClick={()=>setProfile(null)}>Close</Button></div><p className="mt-2 text-sm text-shop-muted">{profile.contact_name} · {profile.phone} · {profile.email}</p><dl className="mt-3 grid gap-3 rounded-lg border border-shop-line bg-shop-soft p-3 sm:grid-cols-2"><div><dt className="text-xs font-semibold text-shop-muted">Location</dt><dd className="mt-1 text-sm">{profile.location || "Not recorded"}</dd></div><div><dt className="text-xs font-semibold text-shop-muted">Company requirements</dt><dd className="mt-1 whitespace-pre-wrap text-sm">{profile.requirements || "Not recorded"}</dd></div></dl><p className="mt-3 whitespace-pre-wrap text-sm">{profile.notes || "No company notes yet."}</p><MatchingCandidates client={profile} jobs={d.jobs} candidates={d.candidates} on={sys} /><h3 className="mt-5 font-semibold">Job orders and candidates sent for interview</h3>{d.jobs.filter(j=>j.client_id===profile.id).map(j=><div key={j.id} className="mt-2 rounded-md border border-shop-line p-3"><p className="font-semibold">{j.title} · {j.openings} positions</p><p className="mt-1 text-sm text-shop-muted">{d.candidates.filter(c=>c.job_id===j.id&&["interview","offer","placed"].includes(c.stage)).map(c=>`${c.name} (${label(c.stage)})`).join(", ") || "No shortlisted candidates yet."}</p></div>)}<h3 className="mt-5 font-semibold">Employees placed here</h3>{d.employees.filter(e=>e.client_id===profile.id).map(e=><p key={e.id} className="mt-2 border-t border-shop-line pt-2 text-sm">{e.name} · {e.role || "Employee"} · {label(e.status)}</p>)}<p className="mt-5 text-xs text-shop-muted">Keep this company’s agreements and supporting files in Documents. Schedule interviews in the Hiring desk.</p></div></div>}
    {edit?.e === "clients" && <Editor title={edit.r["id"] ? "Edit client" : "New client"} initial={edit.r} onClose={() => setEdit(null)} onSave={(v) => a.save("clients", v)} fields={[{ k: "name", l: "Company name", req: true }, { k: "industry", l: "Industry" }, { k: "location", l: "Location (town or area)" }, { k: "contact_name", l: "Contact person" }, { k: "phone", l: "Phone" }, { k: "email", l: "Email", type: "email" }, { k: "status", l: "Status", opts: [{ v: "active", l: "Active" }, { v: "lead", l: "Lead" }, { v: "inactive", l: "Inactive" }] }, { k: "requirements", l: "Company requirements (one per line)", type: "textarea" }, { k: "notes", l: "Notes", type: "textarea" }]} />}
    {edit?.e === "jobs" && <Editor title={edit.r["id"] ? "Edit job order" : "New job order"} initial={edit.r} onClose={() => setEdit(null)} onSave={(v) => a.save("jobs", v)} fields={[{ k: "title", l: "Job title", req: true }, { k: "client_id", l: "Client", opts: clientOpts }, { k: "category", l: "Job category", opts: catOpts }, { k: "location", l: "Location" }, { k: "job_type", l: "Type", opts: jobTypes.map((x) => ({ v: x, l: label(x) })) }, { k: "openings", l: "Openings", type: "number" }, { k: "salary", l: "Salary / pay" }, { k: "status", l: "Status", opts: jobStatuses.map((x) => ({ v: x, l: label(x) })) }, { k: "description", l: "Job description & requirements", type: "textarea" }]} />}
  </section>;
}

function Candidates({ d, hr, onAddons }: { d: Data; hr?: HrHome | undefined; onAddons?: (() => void) | undefined }) {
  const a = useActions();
  const hire = useServerFn(hireCandidate);
  const addons = useHrAddons();
  const files = useCandidateFiles(true);
  const move = useMoveCandidate();
  const [edit, setEdit] = useState<Record<string, unknown> | null>(null);
  const [hiring, setHiring] = useState<Rec | null>(null);
  const [recordId, setRecordId] = useState<string | null>(null);
  const [job, setJob] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<CandidateList | "scheduled" | "needs_update">("all");
  const [cards, setCards] = useState(false);
  const [best, setBest] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [viewing, setViewing] = useState<CandidateFile | null>(null);
  const [sending, setSending] = useState(false);
  const jobName = (id: string | null) => d.jobs.find((j) => j.id === id)?.title ?? "General pool";
  const scheduledByCandidate = new Map<string, Data["appointments"][number]>();
  for (const appointment of d.appointments) {
    if (appointment.outcome === "scheduled" && !scheduledByCandidate.has(appointment.candidate_id)) {
      scheduledByCandidate.set(appointment.candidate_id, appointment);
    }
  }
  const updateNeededByCandidate = new Map<string, Data["applicationUpdates"][number]>();
  for (const request of d.applicationUpdates) {
    if (request.status === "pending" && !updateNeededByCandidate.has(request.candidate_id)) {
      updateNeededByCandidate.set(request.candidate_id, request);
    }
  }
  const scoped = d.candidates.filter((c) => (!job || c.job_id === job) && (!search || `${c.name} ${c.skills ?? ""} ${c.email ?? ""} ${c.hometown ?? ""}`.toLowerCase().includes(search.toLowerCase())));
  const shown = scoped.filter((c) => tab === "scheduled"
    ? scheduledByCandidate.has(c.id)
    : tab === "needs_update"
      ? updateNeededByCandidate.has(c.id)
      : inList(tab, c.stage));
  const list = best ? [...shown].sort((x, y) => Number(y.ai_score ?? -1) - Number(x.ai_score ?? -1)) : shown;
  const record = d.candidates.find((c) => c.id === recordId);
  const response = d.responses.find((r) => r.id === record?.response_id);
  const submittedForm = d.forms.find((f) => f.id === response?.form_id);
  const chosen = d.candidates.filter((c) => picked.includes(c.id));
  const pick = (id: string, on: boolean) => { if (on && picked.length >= 20 && !picked.includes(id)) { toast.error("Send up to 20 candidates at a time."); return; } setPicked(on ? [...new Set([...picked, id])] : picked.filter((x) => x !== id)); };
  const cvOf = (id: string) => { const f = filesOf(files.data, id); return f.find((x) => x.category === "CV") ?? f.find((x) => !isPhoto(x)); };
  const count = (k: CandidateList) => d.candidates.filter((c) => inList(k, c.stage)).length;
  const scheduledCount = d.candidates.filter((c) => scheduledByCandidate.has(c.id)).length;
  const updateNeededCount = d.candidates.filter((c) => updateNeededByCandidate.has(c.id)).length;
  const pill = (on: boolean) => cn("rounded-full border px-3 py-1 text-xs font-semibold", on ? "border-shop-coral bg-shop-coral/15" : "border-shop-line");
  return <section className="space-y-4">
    <Header kicker="Recruitment" title="Candidate records" text="Every applicant with their photo, profile and CV. Sort them into lists, shortlist the best and send them to employers." action={<AddBtn onClick={() => setEdit({ stage: "new", job_id: job || null })}>Add candidate</AddBtn>} />
    <Stats items={[["Applicants", d.candidates.length], ["Shortlisted", count("shortlisted")], ["In interview", count("interview")], ["Hired", count("selected")]]} />
    <AutoScreeningPanel screening={screeningOf(d.screening)} aiActive={!!addons.data?.active.ai_screening} candidates={d.candidates} />
    <AiPanel candidates={scoped} jobId={job} active={!!addons.data?.active.ai_screening} loading={addons.isLoading} onAddons={onAddons} />
    <div className="grid gap-2 sm:grid-cols-2"><input className={inp} placeholder="Search name, skills, hometown or email" value={search} onChange={(e) => setSearch(e.target.value)} /><select aria-label="Filter by job" className={inp} value={job} onChange={(e) => setJob(e.target.value)}><option value="">All jobs</option>{d.jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</select></div>
    <div className="grid gap-2 lg:flex lg:items-center lg:justify-between">
      <div className="flex flex-wrap gap-1" aria-label="Candidate lists">{candidateLists.map((l) => <button key={l.key} aria-pressed={tab === l.key} onClick={() => setTab(l.key)} className={pill(tab === l.key)}>{l.label} ({count(l.key)})</button>)}<button aria-pressed={tab === "scheduled"} onClick={() => setTab("scheduled")} className={pill(tab === "scheduled")}>Scheduled ({scheduledCount})</button><button aria-pressed={tab === "needs_update"} onClick={() => setTab("needs_update")} className={pill(tab === "needs_update")}>Needs update ({updateNeededCount})</button></div>
      <div className="flex flex-wrap items-center gap-1"><button aria-pressed={!cards} onClick={() => setCards(false)} className={pill(!cards)}>Register</button><button aria-pressed={cards} onClick={() => setCards(true)} className={pill(cards)}>Profile cards</button><label className="ml-1 flex items-center gap-1.5 text-xs font-semibold"><input type="checkbox" checked={best} onChange={(e) => setBest(e.target.checked)} />Best AI score first</label></div>
    </div>
    {picked.length > 0 && <div className="sticky top-2 z-10 grid gap-2 rounded-lg border border-shop-coral bg-shop-surface p-3 shadow-sm sm:flex sm:items-center sm:justify-between"><p className="min-w-0 truncate text-sm"><span className="font-semibold">{picked.length} selected:</span> {chosen.map((c) => c.name).join(", ")}</p><div className="flex shrink-0 gap-2"><Button variant="outline" size="sm" onClick={() => setPicked([])}>Clear</Button><Button size="sm" className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90" onClick={() => setSending(true)}><Send className="size-4" />Send {picked.length} to employer</Button></div></div>}
    {cards ? (list.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{list.map((c) => <ProfileCard key={c.id} c={c} files={filesOf(files.data, c.id)} jobName={jobName(c.job_id)} status={<div className="space-y-1"><CandidateStatus stage={c.stage} /><ScheduledBadge appointment={scheduledByCandidate.get(c.id)} /><UpdateNeededBadge request={updateNeededByCandidate.get(c.id)} /></div>} selected={picked.includes(c.id)} onSelect={(on) => pick(c.id, on)} onOpen={() => setRecordId(c.id)} onView={setViewing} onMove={(x, s) => void move(x, s)} />)}</div> : <p className="rounded-lg border border-dashed border-shop-line p-6 text-center text-sm text-shop-muted">No candidates in this list yet.</p>)
      : <Table name="Candidate register" empty="No candidates in this list. Add a candidate or share an application form." cols={["Candidate", "Job / company", "Contact", "Registered", "Current status", "Assigned work", ""]} rows={list.map((c) => {
        const vacancy = d.jobs.find((j) => j.id === c.job_id);
        const company = d.clients.find((x) => x.id === vacancy?.client_id);
        const cv = cvOf(c.id), facts = profileFacts(c);
        return [<div key="name" className="flex min-w-44 items-start gap-2"><input type="checkbox" className="mt-1 shrink-0" checked={picked.includes(c.id)} aria-label={`Select ${c.name} for an employer`} onChange={(e) => pick(c.id, e.target.checked)} /><Avatar name={c.name} photo={filesOf(files.data, c.id).find(isPhoto)} className="size-10 shrink-0 rounded-full text-xs" /><div className="min-w-0"><p className="font-semibold">{c.name}</p><p className="mt-0.5 text-xs text-shop-muted">{facts.length ? facts.join(" · ") : c.source || "Agency registration"}</p></div></div>, <div key="job">{jobName(c.job_id)}<p className="text-xs text-shop-muted">{company?.name || "No hiring company assigned"}</p></div>, <div key="contact" className="text-xs">{c.phone || "—"}<br />{c.email || "—"}</div>, <span key="date" className="whitespace-nowrap text-xs">{c.created_at ? new Date(c.created_at).toLocaleDateString() : "—"}</span>, <div key="status" className="max-w-56 space-y-1.5"><CandidateStatus stage={c.stage} /><ScheduledBadge appointment={scheduledByCandidate.get(c.id)} /><UpdateNeededBadge request={updateNeededByCandidate.get(c.id)} /><AiScore c={c} /></div>, <RecordAssignment key="assignment" home={hr} entityType="candidates" entityId={c.id} recordLabel={c.name} />, <div key="view" className="space-y-1.5"><div className="flex flex-wrap gap-1.5"><Button size="sm" variant="outline" aria-label={`View record for ${c.name}`} onClick={() => setRecordId(c.id)}>View record</Button>{cv && <Button size="sm" variant="outline" aria-label={`View CV of ${c.name}`} onClick={() => setViewing(cv)}>View CV</Button>}</div><MoveButtons c={c} onMove={(x, s) => void move(x, s)} /></div>];
      })} />}
    <SentShortlists candidates={d.candidates} clients={d.clients} />
    {record && <div role="dialog" aria-label={`Candidate record for ${record.name}`} className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"><div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-xl border border-shop-line bg-shop-surface p-4 sm:rounded-xl sm:p-6">
      <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><Avatar name={record.name} photo={filesOf(files.data, record.id).find(isPhoto)} className="size-16 shrink-0 rounded-lg" /><div className="min-w-0"><p className="text-xs uppercase tracking-widest text-shop-muted">Candidate record</p><h3 className="mt-1 text-2xl font-bold">{record.name}</h3><p className="mt-1 text-sm text-shop-muted">{jobName(record.job_id)}</p></div></div><Button variant="ghost" onClick={() => setRecordId(null)}>Close</Button></div>
      <div className="my-4 flex flex-wrap items-center gap-3"><CandidateStatus stage={record.stage} /><span className="text-xs text-shop-muted">Status reflects your hiring activity; this record stays in the register.</span></div>
      <div className="mb-4"><MoveButtons c={record} onMove={(x, s) => void move(x, s)} /></div>
      {record.ai_score != null && <div className="mb-4 rounded-lg border border-shop-line p-3"><AiScore c={record} full /></div>}
      {filesOf(files.data, record.id).length > 0 && <div className="mb-4 flex flex-wrap gap-2">{filesOf(files.data, record.id).map((f) => <Button key={f.id} size="sm" variant="outline" onClick={() => setViewing(f)}>View {isPhoto(f) ? "photo" : f.category === "CV" ? "CV" : f.name}</Button>)}</div>}
      <div className="mb-4 rounded-lg border border-shop-line p-3"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-shop-muted">Assigned work</p><RecordAssignment home={hr} entityType="candidates" entityId={record.id} recordLabel={record.name} /></div>
      <MatchingCompanies candidate={record} jobs={d.jobs} clients={d.clients} on={screeningOf(d.screening).system} />
      <dl className="grid gap-3 rounded-lg border border-shop-line bg-shop-soft p-4 sm:grid-cols-2">{[["Email", record.email], ["Phone", record.phone], ["Job type wanted", record.job_category], ["Preferred work location", record.preferred_location], ["Profile", profileFacts(record).join(" · ")], ["Source", record.source], ["Skills", record.skills], ["Experience", record.experience], ["Agency notes", record.notes]].map(([k,v]) => <div key={k}><dt className="text-xs font-semibold text-shop-muted">{k}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm">{v || "Not recorded"}</dd></div>)}</dl>
      <div className="my-4 flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => { setEdit(strip(record)); setRecordId(null); }}>Edit agency record</Button>{!["placed", "rejected"].includes(record.stage) && <Button variant="outline" size="sm" onClick={() => {setHiring(record);setRecordId(null);}}><UserCheck className="size-4" />Hire candidate</Button>}</div>
      <CandidateFollowUp candidate={record} agency={hr?.me.agency ?? "our recruitment team"} clients={d.clients} jobs={d.jobs} />
      <SubmittedApplication
        response={response}
        form={submittedForm}
        candidateId={record.id}
        candidateName={String(record.name)}
        candidatePhone={record.phone}
        updateRequests={d.applicationUpdates.filter((request) => request.candidate_id === record.id)}
      />
    </div></div>}
    {viewing && <FileViewer file={viewing} onClose={() => setViewing(null)} />}
    {sending && chosen.length > 0 && <SendToEmployer candidates={chosen} clients={d.clients} jobs={d.jobs} jobId={job} agency={hr?.me.agency ?? "our agency"} onClose={() => { setSending(false); setPicked([]); }} />}
    {edit && <Editor title={edit["id"] ? "Candidate" : "Add candidate"} initial={edit} onClose={() => setEdit(null)} onSave={(v) => a.save("candidates", v)} fields={[{ k: "name", l: "Full name", req: true }, { k: "job_id", l: "Applying for", opts: [{ v: "", l: "General pool" }, ...d.jobs.map((j) => ({ v: j.id, l: String(j.title) }))] }, { k: "job_category", l: "Job type wanted", opts: [{ v: "", l: "Not set" }, ...jobCategories.map((x) => ({ v: x, l: x }))] }, { k: "preferred_location", l: "Preferred work location" }, { k: "phone", l: "Phone" }, { k: "email", l: "Email", type: "email" }, { k: "age", l: "Age", type: "number" }, { k: "hometown", l: "Hometown" }, { k: "marital_status", l: "Marital status", opts: ["", "Single", "Married", "Divorced", "Widowed"].map((v) => ({ v, l: v || "Not recorded" })) }, { k: "children", l: "Number of children", type: "number" }, { k: "years_experience", l: "Years of experience", type: "number" }, { k: "accommodation", l: "Live-in or live-out", opts: ["", "Live-in", "Live-out", "Either"].map((v) => ({ v, l: v || "Not recorded" })) }, { k: "source", l: "Source (referral, walk-in, Facebook…)" }, { k: "skills", l: "Skills", type: "textarea" }, { k: "experience", l: "Experience", type: "textarea" }, { k: "notes", l: "Interview notes", type: "textarea" }]} />}
    {hiring && <Editor title={`Hire ${hiring.name}`} initial={{ start_date: new Date().toISOString().slice(0, 10) }} onClose={() => setHiring(null)} onSave={async (v) => { try { await hire({ data: { id: hiring.id, ...(v["start_date"] ? { start_date: String(v["start_date"]) } : {}), ...(v["pay_rate"] ? { pay_rate: Number(v["pay_rate"]) } : {}), ...(v["bill_rate"] ? { bill_rate: Number(v["bill_rate"]) } : {}) } }); toast.success(`${hiring.name} is now an employee`); await a.refresh(); return true; } catch (e) { toast.error(e instanceof Error ? e.message : "Could not hire"); return false; } }} fields={[{ k: "start_date", l: "Start date", type: "date" }, { k: "pay_rate", l: "Pay to employee (GH₵ / month)", type: "number" }, { k: "bill_rate", l: "Charge to client (GH₵ / month)", type: "number" }]} />}
  </section>;
}

function Records({ d }: { d: Data }) {
  const [tab, setTab] = useState<CandidateRecordGroup>("all");
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("");
  const [recordId, setRecordId] = useState<string | null>(null);
  const records = d.candidates.map((candidate) => {
    const response = d.responses.find((item) => item.id === candidate.response_id);
    const job = d.jobs.find((item) => item.id === candidate.job_id);
    const events = d.appointments.filter((item) => item.candidate_id === candidate.id);
    return {
      candidate,
      response,
      job,
      events,
      form: d.forms.find((item) => item.id === response?.form_id),
      classification: classifyApplicationCandidate({
        candidateCategory: candidate.job_category,
        applicationCategory: response?.answers?.["job_category"],
        jobCategory: job?.category,
        jobTitle: job?.title,
      }),
    };
  });
  const byGroup = (group: CandidateRecordGroup, entry: (typeof records)[number]) => {
    if (group === "all") return true;
    if (group === "walk_ins") return entry.events.some((event) => appointmentWasAttended(event.outcome));
    if (group === "interviews") return candidateWasSentToInterview(entry.candidate.stage, entry.events.map((event) => event.kind));
    return entry.classification === group;
  };
  const count = (group: CandidateRecordGroup) => records.filter((entry) => byGroup(group, entry)).length;
  const shown = records.filter((entry) => {
    if (!byGroup(tab, entry) || (stage && (entry.candidate.stage || "new") !== stage)) return false;
    if (!search) return true;
    const haystack = [
      entry.candidate.name,
      entry.candidate.email,
      entry.candidate.phone,
      entry.candidate.source,
      entry.candidate.job_category,
      entry.job?.title,
      entry.job?.category,
      ...Object.values(entry.response?.answers ?? {}),
    ].filter(Boolean).join(" ").toLowerCase();
    return haystack.includes(search.toLowerCase());
  });
  const selected = records.find((entry) => entry.candidate.id === recordId);
  const stageLabel = (value: string | null | undefined) =>
    candidateStages.find((item) => item.key === value)?.label ?? label(value || "new");
  const tabClass = (active: boolean) =>
    cn("whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold", active ? "border-shop-coral bg-shop-coral/15" : "border-shop-line");
  const groups: { key: CandidateRecordGroup; label: string }[] = [
    { key: "all", label: "All applications" },
    { key: "walk_ins", label: "Walk-ins" },
    { key: "domestic", label: "Domestic" },
    { key: "professional", label: "Professional" },
    { key: "unclassified", label: "Unclassified" },
    { key: "interviews", label: "Sent to interview" },
  ];
  return <section className="space-y-4">
    <Header kicker="Recruitment" title="Recruitment records" text="One register of applications, their current stage, appointment attendance and interview history. Candidate type is assigned from the application or linked job category; unclear categories stay unclassified." />
    <Stats items={[
      ["Applications", d.candidates.length],
      ["Walk-ins attended", count("walk_ins")],
      ["Domestic", count("domestic")],
      ["Professional", count("professional")],
    ]} />
    <div role="tablist" aria-label="Recruitment record sections" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
      {groups.map((group) => <button
        key={group.key}
        type="button"
        role="tab"
        aria-selected={tab === group.key}
        onClick={() => setTab(group.key)}
        className={tabClass(tab === group.key)}
      >{group.label} ({count(group.key)})</button>)}
    </div>
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px]">
      <input className={inp} aria-label="Search recruitment records" placeholder="Search name, contact, job or application" value={search} onChange={(event) => setSearch(event.target.value)} />
      <select aria-label="Filter by application stage" className={inp} value={stage} onChange={(event) => setStage(event.target.value)}>
        <option value="">All stages</option>
        {candidateStages.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
      </select>
    </div>
    <Table
      name="Recruitment records"
      empty="No applications match this section and filter."
      cols={["Applicant", "Application / job", "Candidate type", "Current stage", "Appointment", ""]}
      rows={shown.map((entry) => {
        const attended = entry.events.find((event) => appointmentWasAttended(event.outcome));
        const upcoming = entry.events.find((event) => event.outcome === "scheduled");
        const appointment = attended
          ? `Attended · ${new Date(attended.scheduled_at).toLocaleDateString()}`
          : upcoming
            ? `Scheduled · ${new Date(upcoming.scheduled_at).toLocaleDateString()}`
            : "No appointment recorded";
        const typeLabel = entry.classification === "unclassified"
          ? "Unclassified"
          : label(entry.classification);
        return [
          <div key="applicant">
            <p className="font-semibold">{entry.candidate.name}</p>
            <p className="mt-0.5 text-xs text-shop-muted">{entry.candidate.phone || entry.candidate.email || entry.candidate.source || "Contact not recorded"}</p>
          </div>,
          <div key="application">
            <p>{entry.form?.title || "Application record"}</p>
            <p className="mt-0.5 text-xs text-shop-muted">{entry.job?.title || "General application"}</p>
          </div>,
          <Pill key="type" tone={entry.classification === "unclassified" ? "muted" : "warn"}>{typeLabel}</Pill>,
          <Pill key="stage" tone={["offer", "placed"].includes(entry.candidate.stage) ? "good" : "muted"}>{stageLabel(entry.candidate.stage)}</Pill>,
          <span key="appointment" className="text-xs">{appointment}</span>,
          <Button key="view" size="sm" variant="outline" onClick={() => setRecordId(entry.candidate.id)}>View record</Button>,
        ];
      })}
    />
    {selected && <div role="dialog" aria-label={`Recruitment record for ${selected.candidate.name}`} className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-xl border border-shop-line bg-shop-surface p-4 sm:rounded-xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-xs uppercase tracking-widest text-shop-muted">Application record</p><h2 className="mt-1 font-shop-display text-2xl font-bold">{selected.candidate.name}</h2><p className="mt-1 text-sm text-shop-muted">{selected.form?.title || "Application record"} · {selected.job?.title || "General application"}</p></div>
          <Button variant="ghost" onClick={() => setRecordId(null)}>Close</Button>
        </div>
        <div className="my-4 flex flex-wrap gap-2">
          <Pill>{label(selected.classification)}</Pill>
          <Pill tone={["offer", "placed"].includes(selected.candidate.stage) ? "good" : "muted"}>{stageLabel(selected.candidate.stage)}</Pill>
          <Pill>{selected.response?.created_at ? `Registered · ${new Date(selected.response.created_at).toLocaleString()}` : `Added · ${selected.candidate.created_at ? new Date(selected.candidate.created_at).toLocaleString() : "date unavailable"}`}</Pill>
        </div>
        <dl className="grid gap-3 rounded-lg border border-shop-line bg-shop-soft p-4 sm:grid-cols-2">
          {[
            ["Email", selected.candidate.email],
            ["Phone", selected.candidate.phone],
            ["Job category", selected.candidate.job_category || selected.response?.answers?.["job_category"] || selected.job?.category],
            ["Source", selected.candidate.source],
            ["Preferred location", selected.candidate.preferred_location],
            ["Skills", selected.candidate.skills],
          ].map(([key, value]) => <div key={key}><dt className="text-xs font-semibold text-shop-muted">{key}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm">{value || "Not recorded"}</dd></div>)}
        </dl>
        {selected.response && <div className="mt-4">
          <h3 className="font-semibold">Submitted application</h3>
          <dl className="mt-2 grid gap-2 rounded-lg border border-shop-line p-3 sm:grid-cols-2">
            {Object.entries(selected.response.answers ?? {}).map(([key, value]) => {
              const field = (selected.form?.fields as FormField[] | undefined)?.find((item) => item.id === key);
              return <div key={key}><dt className="text-xs font-semibold text-shop-muted">{field?.label || label(key)}</dt><dd className="mt-1 break-words text-sm">{value || "Not answered"}</dd></div>;
            })}
          </dl>
        </div>}
        <div className="mt-4">
          <h3 className="font-semibold">Appointments and interviews</h3>
          {selected.events.length ? <ol className="mt-2 space-y-2">{selected.events.map((event) => <li key={event.id} className="rounded-lg border border-shop-line p-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{label(event.kind)} · {label(event.outcome)}</p><p className="text-xs text-shop-muted">{new Date(event.scheduled_at).toLocaleString()}</p></div>
            {event.location && <p className="mt-1 text-xs text-shop-muted">{event.location}</p>}
            {event.notes && <p className="mt-2 whitespace-pre-wrap text-sm">{event.notes}</p>}
          </li>)}</ol> : <p className="mt-2 rounded-lg border border-dashed border-shop-line p-3 text-sm text-shop-muted">No appointments or interviews recorded.</p>}
        </div>
      </div>
    </div>}
  </section>;
}

function CandidateStatus({ stage }: { stage: string }) {
  const text = candidateStages.find((s) => s.key === stage)?.label ?? label(stage || "new");
  return <Pill tone={stage === "placed" ? "good" : ["shortlisted", "screening", "interview", "offer"].includes(stage) ? "warn" : "muted"}><span aria-hidden="true" className="mr-1.5 inline-block size-1.5 rounded-full bg-current" />{text}</Pill>;
}
function ScheduledBadge({ appointment }: { appointment: Data["appointments"][number] | undefined }) {
  if (!appointment) return null;
  return <Pill tone="warn">Scheduled · {new Date(appointment.scheduled_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</Pill>;
}
function UpdateNeededBadge({ request }: { request: Data["applicationUpdates"][number] | undefined }) {
  if (!request) return null;
  return <Pill tone="warn">Update requested</Pill>;
}
function SubmittedApplication({
  response,
  form,
  feature = "candidates",
  candidateId,
  candidateName,
  candidatePhone,
  updateRequests = [],
}: {
  response: Data["responses"][number] | undefined;
  form: Rec | undefined;
  feature?: "candidates" | "forms";
  candidateId?: string;
  candidateName?: string;
  candidatePhone?: string | null;
  updateRequests?: Data["applicationUpdates"];
}) {
  const getFiles = useServerFn(getApplicationDocuments);
  const createUpdate = useServerFn(createApplicationUpdate);
  const queryClient = useQueryClient();
  const hasFiles = Object.values(response?.answers ?? {}).some(v => v.startsWith("File: "));
  const files = useQuery({ queryKey: ["hr-application-files", response?.id, feature], queryFn: () => getFiles({ data: { response_id: response!.id, feature } }), enabled: !!response && hasFiles, staleTime: 240_000, refetchInterval: 240_000 });
  const fields = (form?.fields ?? []) as FormField[];
  const keys = [...new Set([...fields.map((f) => f.id), ...Object.keys(response?.answers ?? {})])];
  const [requesting, setRequesting] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [requestedFields, setRequestedFields] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [share, setShare] = useState<{ url: string; instructions: string; expires_at: string } | null>(null);
  const history = [...updateRequests].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const startRequest = () => {
    setInstructions("");
    setRequestedFields([]);
    setShare(null);
    setRequesting(true);
  };
  const submitRequest = async () => {
    if (!candidateId || !requestedFields.length || instructions.trim().length < 5) {
      toast.error("Choose at least one question and describe what the applicant should correct.");
      return;
    }
    setCreating(true);
    try {
      const result = await createUpdate({
        data: { candidate_id: candidateId, field_ids: requestedFields, instructions },
      });
      setShare({
        url: `${window.location.origin}/application-update/${result.token}`,
        instructions,
        expires_at: result.expires_at,
      });
      setRequesting(false);
      await queryClient.invalidateQueries({ queryKey: ["recruit", "candidates"] });
      toast.success("Application update link created. Share it with the applicant.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the update link.");
    } finally {
      setCreating(false);
    }
  };
  return <section aria-label="Submitted application" className="rounded-lg border border-shop-line p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">Submitted application</h4><Pill>Current response</Pill></div>
    {response ? <><p className="mt-2 text-xs text-shop-muted">{form?.title || "Application"} · Submitted {new Date(response.created_at).toLocaleString()}</p><p className="mt-1 text-xs text-shop-muted">Applicant answers stay separate from agency notes. Request a tracked correction below instead of editing answers here.</p><dl className="mt-4 space-y-4">{keys.map((key) => {
      const answer = response.answers[key];
      const fileNames = answer?.startsWith("File: ") ? answer.slice(6).split(", ").filter(Boolean) : [];
      const matchingFiles = files.data?.filter((file) => fileNames.includes(file.name)) ?? [];
      return <div key={key} className="border-t border-shop-line pt-3"><dt className="text-xs font-semibold text-shop-muted">{fields.find((f) => f.id === key)?.label || label(key)}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm">{matchingFiles.length ? <div className="flex flex-col gap-1">{matchingFiles.map((file) => <a key={file.name} href={file.url} download={file.name} aria-label={`Download ${file.name}`} className="inline-flex max-w-full items-center gap-2 font-semibold text-shop-coral underline underline-offset-4"><Download aria-hidden="true" className="size-4 shrink-0" /><span className="break-all">{file.name}</span></a>)}</div> : answer || "Not provided"}{fileNames.length > 0 && !matchingFiles.length && <p className="mt-1 text-xs text-shop-muted">{files.isLoading ? "Preparing download…" : files.isError ? "Could not load this download." : "The uploaded file is not available."}{files.isError && <button className="ml-2 underline" onClick={() => void files.refetch()}>Try again</button>}</p>}</dd></div>;
    })}</dl></> : <p className="mt-3 text-sm text-shop-muted">No linked application is available for this candidate. Agency registrations may not have a submitted form.</p>}
    {candidateId && response && form?.kind === "application" && <div className="mt-5 border-t border-shop-line pt-4">
      <div className="flex flex-wrap items-start justify-between gap-2"><div><h5 className="font-semibold">Application corrections</h5><p className="mt-1 text-xs text-shop-muted">Ask the applicant to update selected answers. Links expire after 14 days and only work once.</p></div><Button size="sm" variant="outline" onClick={startRequest}>{history.length ? "Request another update" : "Request update"}</Button></div>
      {history.length > 0 && <ul aria-label="Application update history" className="mt-3 space-y-2">{history.map((item) => {
        const expired = item.status === "pending" && new Date(item.expires_at).getTime() <= Date.now();
        const status = item.status === "completed" ? "Applicant updated" : item.status === "cancelled" ? "Replaced or cancelled" : expired ? "Link expired" : "Waiting for applicant";
        const requestedLabels = item.requested_fields.map((id) => fields.find((field) => field.id === id)?.label ?? label(id)).join(", ");
        return <li key={item.id} className="rounded-md border border-shop-line bg-shop-soft p-3 text-xs"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{status}</span><span className="text-shop-muted">{item.completed_at ? new Date(item.completed_at).toLocaleString() : new Date(item.created_at).toLocaleString()}</span></div><p className="mt-1">{item.instructions}</p><p className="mt-1 text-shop-muted">Requested: {requestedLabels}</p>{item.status === "pending" && !expired && <p className="mt-1 text-shop-muted">Expires {new Date(item.expires_at).toLocaleString()}</p>}</li>;
      })}</ul>}
      {share && <div role="region" aria-label="Applicant update link" className="mt-3 rounded-md border border-tier2/40 bg-tier2/10 p-3">
        <p className="text-xs font-semibold">Share this correction link with {candidateName || "the applicant"}</p>
        <p className="mt-1 break-all font-mono text-xs">{share.url}</p>
        <p className="mt-1 text-xs text-shop-muted">Expires {new Date(share.expires_at).toLocaleString()}. Creating another request will revoke this link.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(share.url).then(() => toast.success("Update link copied")).catch(() => toast.error("Could not copy the link.")); }}><Copy className="size-4" />Copy link</Button>
          <a className="inline-flex h-8 items-center rounded-md border border-shop-line px-3 text-xs font-semibold" href={whatsappLink(candidatePhone, `Hello ${candidateName || "there"}, please update your application. ${share.instructions}\n\nUse this secure link before it expires:\n${share.url}`)} target="_blank" rel="noreferrer">Share on WhatsApp</a>
        </div>
      </div>}
      {requesting && <div role="dialog" aria-label="Request application correction" className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center">
        <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-xl border border-shop-line bg-shop-surface p-4 sm:rounded-xl sm:p-6">
          <h5 className="font-shop-display text-lg font-bold">Request application correction</h5>
          <p className="mt-1 text-sm text-shop-muted">Select the questions the applicant should update and explain exactly what needs fixing.</p>
          <fieldset className="mt-4 space-y-2">
            <legend className="text-xs font-semibold">Questions to update *</legend>
            {fields.map((field) => <label key={field.id} className="flex items-start gap-2 rounded-md border border-shop-line p-2 text-sm"><input type="checkbox" checked={requestedFields.includes(field.id)} onChange={(event) => setRequestedFields((current) => event.target.checked ? [...current, field.id] : current.filter((id) => id !== field.id))} /><span>{field.label}{field.required && <span className="ml-1 text-destructive">Required</span>}{field.type === "file" && <span className="ml-1 text-xs text-shop-muted">(replacement upload)</span>}</span></label>)}
          </fieldset>
          <label className="mt-4 block text-xs font-semibold">Instructions for the applicant *<textarea aria-label="Instructions for the applicant" required minLength={5} maxLength={2000} className="mt-1 min-h-24 w-full rounded-md border border-shop-line bg-shop-surface p-3 text-sm font-normal" placeholder="For example: Please upload a clearer CV and add the dates for your last two jobs." value={instructions} onChange={(event) => setInstructions(event.target.value)} /></label>
          <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => setRequesting(false)}>Cancel</Button><Button disabled={creating || !requestedFields.length || instructions.trim().length < 5} onClick={() => void submitRequest()} className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90">{creating ? "Creating link…" : "Create update link"}</Button></div>
        </div>
      </div>}
    </div>}
  </section>;
}
const strip = (r: Rec) => Object.fromEntries(Object.entries(r).filter(([k]) => !["created_at", "updated_at", "partner_id", "slug", "response_id"].includes(k)));

function Workforce({ d, hr }: { d: Data; hr?: HrHome | undefined }) {
  const a = useActions();
  const [edit, setEdit] = useState<Record<string, unknown> | null>(null);
  const [status, setStatus] = useState("active");
  const active = d.employees.filter((e) => e.status !== "ended");
  const margin = active.reduce((s, e) => s + (Number(e.bill_rate || 0) - Number(e.pay_rate || 0)), 0);
  const soon = active.filter((e) => e.end_date && new Date(e.end_date).getTime() - Date.now() < 30 * 864e5).length;
  const rows = d.employees.filter((e) => !status || e.status === status);
  const name = (list: Rec[], id: string | null) => list.find((x) => x.id === id)?.name ?? "—";
  return <section className="space-y-4">
    <Header kicker="Recruitment" title="Employees & Placements" text="Everyone you've employed or placed with a client — their role, dates, pay and what you charge." action={<AddBtn onClick={() => setEdit({ status: "active" })}>Add employee</AddBtn>} />
    <Stats items={[["Active staff", active.length], ["Monthly payroll", ghs(active.reduce((s, e) => s + Number(e.pay_rate || 0), 0))], ["Monthly margin", ghs(margin)], ["Contracts ending ≤30 days", soon]]} />
    <div className="flex gap-1">{[["active", "Active"], ["on_leave", "On leave"], ["ended", "Ended"], ["", "All"]].map(([k, l]) => <button key={k} onClick={() => setStatus(k!)} className={cn("rounded-full border px-3 py-1 text-xs font-semibold", status === k ? "border-shop-coral bg-shop-coral/15" : "border-shop-line")}>{l}</button>)}</div>
    <Table empty="No employees here yet. Hire a candidate from the pipeline or add one directly." cols={["Employee", "Role", "Client", "Start → End", "Pay", "Charge", "Status", "Assigned work", ""]} rows={rows.map((e) => [<div key="n"><p className="font-semibold">{e.name}</p><p className="text-xs text-shop-muted">{e.phone ?? e.email ?? ""}</p></div>, e.role ?? "—", name(d.clients, e.client_id), <span key="d" className="tabular-nums text-xs">{e.start_date ?? "—"} → {e.end_date ?? "ongoing"}</span>, <span key="p" className="tabular-nums">{ghs(e.pay_rate)}</span>, <span key="b" className="tabular-nums">{ghs(e.bill_rate)}</span>, <Pill key="s" tone={e.status === "active" ? "good" : e.status === "on_leave" ? "warn" : "muted"}>{label(e.status)}</Pill>, <RecordAssignment key="assignment" home={hr} entityType="employees" entityId={e.id} recordLabel={e.name} />, <RowActions key="a" onEdit={() => setEdit(e)} onDelete={() => a.remove("employees", e.id)} />])} />
    {edit && <Editor title={edit["id"] ? "Edit employee" : "Add employee"} initial={edit} onClose={() => setEdit(null)} onSave={(v) => a.save("employees", v)} fields={[{ k: "name", l: "Full name", req: true }, { k: "role", l: "Role / position" }, { k: "client_id", l: "Placed with client", opts: [{ v: "", l: "— Our own staff —" }, ...d.clients.map((c) => ({ v: c.id, l: String(c.name) }))] }, { k: "job_id", l: "Job order", opts: [{ v: "", l: "—" }, ...d.jobs.map((j) => ({ v: j.id, l: String(j.title) }))] }, { k: "phone", l: "Phone" }, { k: "email", l: "Email", type: "email" }, { k: "start_date", l: "Start date", type: "date" }, { k: "end_date", l: "Contract end date", type: "date" }, { k: "pay_rate", l: "Pay to employee (GH₵ / month)", type: "number" }, { k: "bill_rate", l: "Charge to client (GH₵ / month)", type: "number" }, { k: "status", l: "Status", opts: [{ v: "active", l: "Active" }, { v: "on_leave", l: "On leave" }, { v: "ended", l: "Ended" }] }, { k: "notes", l: "Notes", type: "textarea" }]} />}
  </section>;
}

function Forms({ d, hr }: { d: Data; hr?: HrHome | undefined }) {
  const a = useActions();
  const [edit, setEdit] = useState<Rec | Record<string, unknown> | null>(null);
  const [view, setView] = useState<string | null>(null);
  const link = (slug: string) => `${typeof window !== "undefined" ? window.location.origin : ""}/f/${slug}`;
  const viewing = d.forms.find((f) => f.id === view);
  return <section className="space-y-4">
    <Header kicker="Recruitment" title="Forms & Sharing" text="Build job applications, client staff requests and other forms, then share the link on WhatsApp or social media." action={<AddBtn onClick={() => setEdit({ kind: "application", active: true, fields: formTemplates["application"] })}>New form</AddBtn>} />
    <Stats items={[["Forms", d.forms.length], ["Live", d.forms.filter((f) => f.active).length], ["Responses", d.responses.length], ["This week", d.responses.filter((r) => Date.now() - new Date(r.created_at).getTime() < 7 * 864e5).length]]} />
    {!d.forms.length && <p className="rounded-lg border border-dashed border-shop-line p-6 text-center text-sm text-shop-muted">No forms yet. Create a job application form and share it with applicants.</p>}
    <div className="grid min-w-0 gap-3 md:grid-cols-2">{d.forms.map((f) => { const n = d.responses.filter((r) => r.form_id === f.id).length; return (
      <div key={f.id} className={cn(cardCls, "min-w-0")}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><div className="min-w-0"><p className="truncate font-semibold">{f.title}</p><p className="text-xs text-shop-muted">{formKinds.find((k) => k.key === f.kind)?.label} · {n} response{n === 1 ? "" : "s"}</p></div><Pill tone={f.active ? "good" : "muted"}>{f.active ? "Live" : "Closed"}</Pill></div>
        <div className="mt-3 flex min-w-0 items-center gap-2 rounded-md border border-shop-line bg-shop-soft px-2 py-1.5 text-xs"><span className="min-w-0 flex-1 truncate font-mono">{link(f.slug)}</span><button className="shrink-0" aria-label="Copy link" onClick={() => { void navigator.clipboard.writeText(link(f.slug)); toast.success("Link copied"); }}><Copy className="size-4" /></button><a className="shrink-0" aria-label="Open form" href={`/f/${f.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="size-4" /></a></div>
        <div className="mt-3 border-t border-shop-line pt-3"><RecordAssignment home={hr} entityType="forms" entityId={f.id} recordLabel={f.title} /></div>
        <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setView(f.id)}>Responses ({n})</Button><Button size="sm" variant="outline" onClick={() => setEdit(f)}>Edit</Button><a className="inline-flex h-8 items-center rounded-md border border-shop-line px-3 text-xs font-semibold" href={`https://wa.me/?text=${encodeURIComponent(`${f.title}: ${link(f.slug)}`)}`} target="_blank" rel="noreferrer">Share on WhatsApp</a><Button size="sm" variant="ghost" aria-label="Delete form" onClick={() => a.remove("forms", f.id)}><Trash2 className="size-4" /></Button></div>
      </div>); })}</div>
    {viewing && <Responses form={viewing} d={d} onClose={() => setView(null)} />}
    {edit && <FormBuilder initial={edit} jobs={d.jobs} onClose={() => setEdit(null)} onSave={(v) => a.save("forms", v)} />}
  </section>;
}

function Responses({ form, d, onClose }: { form: Rec; d: Data; onClose: () => void }) {
  const [selected, setSelected] = useState<string | null>(null);
  const fields = (form.fields ?? []) as FormField[];
  const rows = d.responses.filter((r) => r.form_id === form.id);
  const csv = () => { const esc = (s: string) => `"${s.replace(/"/g, '""')}"`; const out = [["Submitted", ...fields.map((f) => f.label)].map(esc).join(","), ...rows.map((r) => [r.created_at, ...fields.map((f) => r.answers[f.id] ?? "")].map(esc).join(","))].join("\n"); const u = URL.createObjectURL(new Blob([out], { type: "text/csv" })); const el = document.createElement("a"); el.href = u; el.download = `${form.title}.csv`; el.click(); URL.revokeObjectURL(u); };
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4" role="dialog" aria-label="Responses"><div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-xl border border-shop-line bg-shop-surface p-4 sm:rounded-xl sm:p-6">
    <div className="mb-4 flex items-center justify-between gap-2"><h3 className="min-w-0 truncate font-shop-display text-lg font-bold">{form.title} — responses</h3><div className="flex gap-2"><Button size="sm" variant="outline" disabled={!rows.length} onClick={csv}>Download CSV</Button><button aria-label="Close" onClick={onClose}><X className="size-5" /></button></div></div>
    {form.kind !== "general" && <p className="mb-3 text-xs text-shop-muted">{form.kind === "application" ? "Each application is saved in Candidate records. Original answers are read-only." : "Each request was also added to Clients as a lead."}</p>}
    <Table empty="No responses yet. Share the link to start collecting." cols={["Submitted", ...fields.slice(0, 5).map((f) => f.label), ""]} rows={rows.map((r) => [<span key="d" className="whitespace-nowrap text-xs tabular-nums">{new Date(r.created_at).toLocaleString()}</span>, ...fields.slice(0, 5).map((f) => <span key={f.id} className="line-clamp-3">{r.answers[f.id] ?? "—"}</span>), <Button key="x" size="sm" variant="outline" onClick={() => setSelected(r.id)}>View application</Button>])} />
    {selected && <div className="mt-4"><SubmittedApplication response={rows.find((r) => r.id === selected)} form={form} feature="forms" /></div>}
  </div></div>;
}

function FormBuilder({ initial, jobs, onClose, onSave }: { initial: Record<string, unknown>; jobs: Rec[]; onClose: () => void; onSave: (v: Record<string, unknown>) => Promise<boolean> }) {
  const [f, setF] = useState({ id: initial["id"] as string | undefined, title: String(initial["title"] ?? ""), description: String(initial["description"] ?? ""), kind: String(initial["kind"] ?? "application"), job_id: (initial["job_id"] as string | null) ?? "", active: initial["active"] !== false, fields: [...((initial["fields"] ?? []) as FormField[])] });
  const [busy, setBusy] = useState(false);
  const upd = (i: number, p: Partial<FormField>) => setF({ ...f, fields: f.fields.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const locked = useMemo(() => (f.kind === "application" ? ["name", "email", "phone"] : f.kind === "client" ? ["company", "name"] : []), [f.kind]);
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4" role="dialog" aria-label="Form builder"><div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-xl border border-shop-line bg-shop-surface p-4 sm:rounded-xl sm:p-6">
    <div className="mb-4 flex items-center justify-between"><h3 className="font-shop-display text-lg font-bold">{f.id ? "Edit form" : "New form"}</h3><button aria-label="Close" onClick={onClose}><X className="size-5" /></button></div>
    <div className="grid gap-3">
      {!f.id && <div className="grid gap-2 sm:grid-cols-3">{formKinds.map((k) => <button key={k.key} onClick={() => setF({ ...f, kind: k.key, fields: [...(formTemplates[k.key] ?? [])] })} className={cn("rounded-lg border p-3 text-left", f.kind === k.key ? "border-shop-coral bg-shop-coral/10" : "border-shop-line")}><p className="text-sm font-semibold">{k.label}</p><p className="text-xs text-shop-muted">{k.hint}</p></button>)}</div>}
      <label className="text-xs font-semibold">Form title *<input className={cn(inp, "mt-1")} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Apply: Warehouse Assistant" /></label>
      <label className="text-xs font-semibold">Intro text<textarea className="mt-1 min-h-20 w-full rounded-md border border-shop-line bg-shop-surface p-3 text-sm" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
      {f.kind === "application" && <label className="text-xs font-semibold">Linked job (shows job details on the form)<select className={cn(inp, "mt-1")} value={f.job_id} onChange={(e) => setF({ ...f, job_id: e.target.value })}><option value="">General application</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</select></label>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />Accepting responses</label>
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">Questions</p>
      {f.fields.map((x, i) => <div key={i} className="grid gap-2 rounded-md border border-shop-line p-2 sm:grid-cols-[minmax(0,1fr)_130px_auto_auto]">
        <input aria-label="Question" className={inp} value={x.label} onChange={(e) => upd(i, { label: e.target.value })} />
        <select aria-label="Answer type" className={inp} value={x.type} disabled={locked.includes(x.id)} onChange={(e) => upd(i, { type: e.target.value as FormField["type"] })}>{fieldTypes.map((t) => <option key={t} value={t}>{t === "textarea" ? "Long text" : t === "select" ? "Choice list" : t === "file" ? "File upload (CV or photo)" : label(t)}</option>)}</select>
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={x.required} onChange={(e) => upd(i, { required: e.target.checked })} />Required</label>
        <button aria-label="Remove question" disabled={locked.includes(x.id)} className="disabled:opacity-30" onClick={() => setF({ ...f, fields: f.fields.filter((_, j) => j !== i) })}><Trash2 className="size-4" /></button>
        {x.type === "select" && <input className={cn(inp, "sm:col-span-4")} placeholder="Choices, separated by commas" value={(x.options ?? []).join(", ")} onChange={(e) => upd(i, { options: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} />}
      </div>)}
      {f.kind === "application" && profileFields.some((p) => !f.fields.some((x) => x.id === p.id)) && <div className="grid gap-2 rounded-md border border-dashed border-shop-line p-3 sm:flex sm:items-center sm:justify-between"><p className="min-w-0 text-xs text-shop-muted">Add photo, age, hometown, marital status, children, years of experience, live-in/live-out, job type and preferred work location. Answers fill each candidate's profile card.</p><Button variant="outline" size="sm" className="shrink-0" onClick={() => setF({ ...f, fields: [...f.fields, ...profileFields.filter((p) => !f.fields.some((x) => x.id === p.id))] })}><Plus className="size-4" />Add profile questions</Button></div>}
      <Button variant="outline" onClick={() => setF({ ...f, fields: [...f.fields, { id: `q${Date.now().toString(36)}`, label: "New question", type: "text", required: false }] })}><Plus className="size-4" />Add question</Button>
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy} className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90" onClick={async () => { if (!f.title.trim()) { toast.error("Add a form title"); return; } setBusy(true); if (await onSave({ ...(f.id ? { id: f.id } : {}), title: f.title, description: f.description, kind: f.kind, job_id: f.job_id || null, active: f.active, fields: f.fields })) onClose(); setBusy(false); }}>{busy ? "Saving…" : "Save form"}</Button></div>
    </div>
  </div></div>;
}
