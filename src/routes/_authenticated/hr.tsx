import { useState, type CSSProperties } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Award, BadgeCheck, Building2, ClipboardList, Home as HomeIcon, ListChecks, LogOut, Menu, Plus, Trash2, UserSearch, Users, X, Megaphone, BarChart3, MessageCircle, Wallet, Sparkles, Palette, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { HiringDesk, AgencyDocuments, SalaryFees } from "@/components/hr/hr-operations";
import { AssignmentDialog, TeamActivity } from "@/components/hr/hr-assignments";
import { AddonStore, AddonTool, useHrAddons } from "@/components/hr/hr-addons";
import { PlanGate, PlanStatus, usePlanReturn } from "@/components/hr/hr-plan";
import { RecruitRecords, RecruitView } from "@/components/business/recruit-views";
import { actOnHrTask, createHrMember, getHrHome, saveHrBrand, updateHrMember } from "@/lib/hr.functions";
import { getRecruitData } from "@/lib/recruit.functions";
import { hrStatus, hrMemberFeatures, memberFeatures, type HrRole, type HrFeature } from "@/lib/hr";
import { NotificationBell, useSignOut } from "@/components/oasis/account-actions";

type V = "home" | "team" | "tasks" | "work" | "records" | "rclients" | "candidates" | "workforce" | "forms" | "placement" | "addons" | "marketing" | "reports" | "messaging" | "payroll" | "brand" | "hiring" | "documents" | "fees";
const views: V[] = ["home", "team", "tasks", "work", "records", "rclients", "candidates", "workforce", "forms", "placement", "addons", "marketing", "reports", "messaging", "payroll", "brand", "hiring", "documents", "fees"];

export const Route = createFileRoute("/_authenticated/hr")({
  validateSearch: (s: Record<string, unknown>): { v?: V; reference?: string } => ({ ...(views.includes(s["v"] as V) ? { v: s["v"] as V } : {}), ...(typeof s["reference"] === "string" ? { reference: s["reference"] } : {}) }),
  head: () => ({ meta: [
    { title: "CareerEdu Personnel — Recruitment agency workspace" }, { name: "description", content: "Manage clients, job orders, candidates, employees, recruiters and their delivered work." },
    { property: "og:title", content: "CareerEdu Personnel" }, { property: "og:description", content: "Recruitment agency workspace." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: HrApp,
});

type Home = Awaited<ReturnType<typeof getHrHome>>;
type Task = Home["tasks"][number];
const nav: Record<HrRole, { v: V; l: string; i: LucideIcon }[]> = {
  owner: [{ v: "hiring", l: "Hiring desk", i: UserSearch }, { v: "records", l: "Recruitment records", i: ClipboardList }, { v: "documents", l: "Documents", i: ClipboardList }, { v: "fees", l: "Salary fees", i: Wallet }, { v: "home", l: "Overview", i: HomeIcon }, { v: "team", l: "Team & Logins", i: Users }, { v: "tasks", l: "Assign & Review", i: ListChecks }, { v: "work", l: "Work Delivered", i: Award }, { v: "rclients", l: "Clients & Job Orders", i: Building2 }, { v: "candidates", l: "Candidates", i: UserSearch }, { v: "workforce", l: "Employees", i: BadgeCheck }, { v: "forms", l: "Forms", i: ClipboardList }, { v: "marketing", l: "Marketing Kit", i: Megaphone }, { v: "reports", l: "Reports", i: BarChart3 }, { v: "messaging", l: "Messaging", i: MessageCircle }, { v: "payroll", l: "Payroll", i: Wallet }, { v: "addons", l: "Add-ons store", i: Sparkles }, { v: "brand", l: "Branding", i: Palette }],
  recruiter: [{ v: "home", l: "My tasks", i: ListChecks }, { v: "work", l: "My delivered work", i: Award }, { v: "records", l: "Recruitment records", i: ClipboardList }, { v: "candidates", l: "Candidates", i: UserSearch }, { v: "rclients", l: "Clients & Job Orders", i: Building2 }, { v: "forms", l: "Forms", i: ClipboardList }, { v: "marketing", l: "Marketing Kit", i: Megaphone }, { v: "messaging", l: "Messaging", i: MessageCircle }],
  employee: [{ v: "home", l: "My tasks", i: ListChecks }, { v: "work", l: "My delivered work", i: Award }, { v: "placement", l: "My placement", i: BadgeCheck }],
};
const allPages = [...nav.owner, { v: "placement" as V, l: "My placement", i: BadgeCheck }].filter((x) => hrMemberFeatures.some((f) => f.key === x.v));
const ownerNavGroups: { label: string; views: V[] }[] = [
  { label: "Customer Service", views: ["records", "candidates", "hiring", "forms", "messaging"] },
  { label: "Recruitment Operations", views: ["rclients", "workforce", "documents", "fees"] },
  { label: "Team & Oversight", views: ["home", "team", "tasks", "work", "reports", "payroll"] },
  { label: "Business Tools", views: ["marketing", "addons", "brand"] },
];
const inp = "h-10 w-full rounded-md border border-shop-line bg-shop-surface px-3 text-sm";
const card = "rounded-lg border border-shop-line bg-shop-surface p-3 sm:p-5";

function useHr() { const fn = useServerFn(getHrHome); return useQuery({ queryKey: ["hr-home"], queryFn: () => fn() }); }

function HrApp() {
  const { v = "home", reference } = Route.useSearch();
  const nav2 = Route.useNavigate();
  const ad = useHrAddons();
  const q = useHr();
  const [open, setOpen] = useState(false);
  const signOut = useSignOut();
  const checkingPayment = usePlanReturn(reference);
  if (q.isLoading) return <main className="grid min-h-screen place-items-center bg-shop-soft text-sm text-shop-muted">Loading your HR workspace…</main>;
  if (q.error || !q.data) return <main className="grid min-h-screen place-items-center bg-shop-soft p-6 text-center"><div><p className="text-sm">{q.error instanceof Error ? q.error.message : "Could not load."}</p><button onClick={() => void signOut()} className="mt-3 inline-block text-sm underline">Sign out</button></div></main>;
  if (!q.data.plan.active) return <PlanGate plan={q.data.plan} owner={q.data.me.role === "owner"} agency={q.data.brand.name ?? q.data.me.agency} checking={checkingPayment} onSignOut={() => void signOut()} />;
  const h = q.data, role = h.me.role, items = role === "owner" ? nav.owner : [...nav[role].filter((x) => x.v === "home" || x.v === "work"), ...allPages.filter((x) => h.me.features?.includes(x.v as HrFeature))];
  const cur = items.some((x) => x.v === v) ? v : "home";
  const navItem = (x: (typeof nav.owner)[number]) => {
    const locked = (["marketing", "reports", "messaging", "payroll"] as V[]).includes(x.v) && !ad.data?.active[x.v as "marketing"];
    if (locked && role !== "owner") return null;
    return <Link key={x.v} to="/hr" search={{ v: x.v }} onClick={() => setOpen(false)} className={cn("flex items-center gap-2 rounded-md px-3 py-2 text-sm", cur === x.v ? "bg-shop-coral text-shop-on-coral" : "hover:bg-shop-line/40")}><x.i className="size-4 shrink-0" />{x.l}{locked && <span className="ml-auto text-[10px] uppercase opacity-70">Locked</span>}</Link>;
  };
  const side = <nav aria-label="Agency navigation" className={role === "owner" ? "space-y-4" : "space-y-1"}>
    {role === "owner"
      ? ownerNavGroups.map((group) => <section key={group.label} aria-label={group.label}>
        <h2 className="mb-1 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">{group.label}</h2>
        <div className="space-y-1">{group.views.map((key) => { const item = items.find((x) => x.v === key); return item ? navItem(item) : null; })}</div>
      </section>)
      : items.map(navItem)}
    <button onClick={() => void signOut()} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-shop-line/40"><LogOut className="size-4" />Sign out</button></nav>;
  return <div style={h.brand.color ? ({ "--shop-coral": h.brand.color, "--shop-on-coral": onColor(h.brand.color) } as CSSProperties) : undefined} className="min-h-screen bg-shop-soft text-foreground lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
    <aside className="hidden border-r border-shop-line bg-shop-surface p-4 lg:block"><Brand h={h} />{side}</aside>
    <header className="flex items-center justify-between border-b border-shop-line bg-shop-surface px-4 py-3 lg:hidden"><Brand h={h} /><div className="flex items-center gap-2"><NotificationBell /><button aria-label="Menu" onClick={() => setOpen(true)}><Menu className="size-5" /></button></div></header>
    {open && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setOpen(false)}><aside className="h-full w-72 bg-shop-surface p-4" onClick={(e) => e.stopPropagation()}><div className="flex justify-between"><Brand h={h} /><button aria-label="Close menu" onClick={() => setOpen(false)}><X className="size-5" /></button></div>{side}</aside></div>}
    <main className="min-w-0 p-3 sm:p-6">
      <div className="mb-3 hidden items-center justify-end lg:flex"><NotificationBell /></div>
      {role === "owner" && cur === "home" && <PlanStatus plan={h.plan} />}
      <TeamActivity home={h} />
      {cur === "home" && (role === "owner" ? <Overview h={h} /> : <MyTasks h={h} />)}
      {cur === "hiring" && <HiringDesk />}
      {cur === "documents" && <AgencyDocuments owner={role === "owner"} home={h} />}
      {cur === "fees" && <SalaryFees />}
      {cur === "team" && <Team h={h} />}
      {cur === "brand" && <BrandSettings h={h} />}
      {cur === "tasks" && <Assign h={h} />}
      {cur === "work" && <Work h={h} />}
      {cur === "placement" && <Placement h={h} />}
      {cur === "records" && <RecruitRecords hr={h} />}
      {cur === "addons" && <AddonStore reference={reference} />}
      {(cur === "marketing" || cur === "reports" || cur === "messaging" || cur === "payroll") && <AddonTool k={cur} onOpen={() => void nav2({ to: "/hr", search: { v: "addons" } })} />}
      {(cur === "rclients" || cur === "candidates" || cur === "workforce" || cur === "forms") && <RecruitView m={cur} hr={h} onAddons={role === "owner" ? () => void nav2({ to: "/hr", search: { v: "addons" } }) : undefined} />}
    </main>
  </div>;
}
function onColor(hex: string) { const n = parseInt(hex.slice(1), 16); const l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; return l > 0.6 ? "#111111" : "#ffffff"; }
function Brand({ h }: { h: Home }) { return <div className="mb-5 flex min-w-0 items-center gap-3">{h.brand.logo && <img src={h.brand.logo} alt="" className="size-10 shrink-0 rounded-md border border-shop-line bg-white object-contain" />}<div className="min-w-0"><p className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-shop-muted">{h.brand.tagline || `${h.me.role === "owner" ? "Agency owner" : h.me.role}`}</p><p className="truncate font-shop-display text-lg font-bold">{h.brand.name || h.me.agency || "Your agency"}</p></div></div>; }
function BrandSettings({ h }: { h: Home }) {
  const qc = useQueryClient(); const save = useServerFn(saveHrBrand);
  const [name, setName] = useState(h.brand.name ?? h.me.agency); const [tagline, setTagline] = useState(h.brand.tagline ?? "");
  const [color, setColor] = useState(h.brand.color ?? "#d4a72c"); const [logo, setLogo] = useState<string | null>(h.brand.logo); const [busy, setBusy] = useState(false);
  const pick = (f: File | undefined) => { if (!f) return; if (f.size > 250_000) { toast.error("Logo must be under 250 KB."); return; } const r = new FileReader(); r.onload = () => setLogo(String(r.result)); r.readAsDataURL(f); };
  const submit = async (reset = false) => { setBusy(true); try { await save({ data: reset ? { name: null, tagline: null, color: null, logo: null } : { name: name.trim() || null, tagline: tagline.trim() || null, color, logo } }); await qc.invalidateQueries({ queryKey: ["hr-home"] }); toast.success(reset ? "Branding reset." : "Branding saved."); } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save."); } finally { setBusy(false); } };
  return <div className="max-w-2xl space-y-4"><div><h1 className="font-shop-display text-2xl font-bold">Branding</h1><p className="text-sm text-shop-muted">Your company name, logo and colour appear on your workspace for you and your whole team.</p></div>
    <div className={cn(card, "space-y-4")}>
      <label className="block text-sm font-medium">Company name<input className={cn(inp, "mt-1")} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
      <label className="block text-sm font-medium">Tagline<input className={cn(inp, "mt-1")} value={tagline} maxLength={140} placeholder="e.g. Placing great people since 2015" onChange={(e) => setTagline(e.target.value)} /></label>
      <div className="text-sm font-medium">Logo<div className="mt-1 flex items-center gap-3">{logo ? <img src={logo} alt="Logo preview" className="size-16 rounded-md border border-shop-line bg-white object-contain" /> : <div className="grid size-16 place-items-center rounded-md border border-dashed border-shop-line text-xs text-shop-muted">None</div>}<label className="cursor-pointer rounded-md border border-shop-line px-3 py-2 text-sm">Upload logo<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} /></label>{logo && <button className="text-sm underline" onClick={() => setLogo(null)}>Remove</button>}</div><p className="mt-1 text-xs text-shop-muted">PNG, JPG, WEBP or SVG, under 250 KB.</p></div>
      <label className="flex items-center gap-3 text-sm font-medium">Brand colour<input type="color" aria-label="Brand colour" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-16 cursor-pointer rounded border border-shop-line" /><span className="font-mono text-xs">{color}</span><span className="rounded-md px-3 py-1.5 text-xs" style={{ background: color, color: onColor(color) }}>Preview</span></label>
      <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void submit()}>Save branding</Button><Button variant="outline" disabled={busy} onClick={() => void submit(true)}>Reset to default</Button></div>
    </div></div>;
}
function Title({ k, t, d, a }: { k: string; t: string; d: string; a?: React.ReactNode }) { return <div className="mb-4 grid gap-3 sm:flex sm:items-end sm:justify-between"><div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">{k}</p><h1 className="mt-1 font-shop-display text-2xl font-bold">{t}</h1><p className="mt-1 max-w-2xl text-sm text-shop-muted">{d}</p></div>{a}</div>; }
function Stat({ k, v }: { k: string; v: string | number }) { return <div className="rounded-lg border border-shop-line bg-shop-surface p-3"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-shop-muted">{k}</p><p className="mt-1 text-2xl font-bold tabular-nums">{v}</p></div>; }
const Pill = ({ s }: { s: string }) => <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-semibold", s === "approved" ? "border-tier1/40 bg-tier1/10 text-tier1" : s === "submitted" || s === "in_progress" ? "border-tier2/40 bg-tier2/10 text-tier2" : s === "returned" ? "border-destructive/40 text-destructive" : "border-shop-line text-shop-muted")}>{hrStatus[s] ?? s}</span>;
function useRefresh() { const qc = useQueryClient(); return () => qc.invalidateQueries({ queryKey: ["hr-home"] }); }
async function run(p: Promise<unknown>, ok: string, after: () => unknown) { try { await p; toast.success(ok); await after(); return true; } catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong"); return false; } }

function Overview({ h }: { h: Home }) {
  const rd = useServerFn(getRecruitData); const r = useQuery({ queryKey: ["recruit"], queryFn: () => rd() });
  const t = h.tasks;
  return <section>
    <Title k="Overview" t="Your agency at a glance" d="Recruiters, employees, open work and placements in one place." />
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><Stat k="Recruiters" v={h.members.filter((m) => m.role === "recruiter" && m.active).length} /><Stat k="Employee logins" v={h.members.filter((m) => m.role === "employee" && m.active).length} /><Stat k="Waiting your review" v={t.filter((x) => x.status === "submitted").length} /><Stat k="Work delivered" v={t.filter((x) => x.status === "approved").length} />
      <Stat k="Open jobs" v={r.data?.jobs.filter((j) => j.status === "open").length ?? "…"} /><Stat k="Candidates" v={r.data?.candidates.length ?? "…"} /><Stat k="Active employees" v={r.data?.employees.filter((e) => e.status === "active").length ?? "…"} /><Stat k="Clients" v={r.data?.clients.filter((c) => c.status === "active").length ?? "…"} /></div>
    <div className={cn(card, "mt-4")}><p className="mb-2 text-sm font-semibold">Needs your review</p>{t.filter((x) => x.status === "submitted").slice(0, 6).map((x) => <p key={x.id} className="border-t border-shop-line py-2 text-sm">{x.title} · <span className="text-shop-muted">{h.members.find((m) => m.id === x.member_id)?.name}</span></p>)}{!t.some((x) => x.status === "submitted") && <p className="text-sm text-shop-muted">Nothing waiting. <Link to="/hr" search={{ v: "tasks" }} className="underline">Assign a task</Link>.</p>}</div>
  </section>;
}

function Team({ h }: { h: Home }) {
  const refresh = useRefresh(); const create = useServerFn(createHrMember), upd = useServerFn(updateHrMember);
  const rd = useServerFn(getRecruitData); const r = useQuery({ queryKey: ["recruit"], queryFn: () => rd() });
  const [f, setF] = useState<null | { name: string; email: string; password: string; role: "recruiter" | "employee"; employee_id: string }>(null);
  const [feat, setFeat] = useState<null | { id: string; name: string; role: "recruiter" | "employee"; on: HrFeature[] }>(null);
  return <section>
    <Title k="Team & Logins" t="Your recruiters and employees" d="Create a login for each recruiter or placed employee. They sign in on the normal sign-in page and only see their own HR workspace." a={<Button className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90" onClick={() => setF({ name: "", email: "", password: "", role: "recruiter", employee_id: "" })}><Plus className="size-4" />Add person</Button>} />
    <div className="overflow-x-auto rounded-lg border border-shop-line bg-shop-surface"><table className="w-full min-w-[900px] text-sm"><thead className="bg-shop-soft text-left text-[10px] uppercase tracking-[0.12em] text-shop-muted"><tr><th className="px-3 py-2">Name</th><th className="px-3 py-2">Role</th><th className="px-3 py-2">Open / done</th><th className="px-3 py-2">Pages</th><th className="px-3 py-2">Access</th><th /></tr></thead><tbody>
      {h.members.map((m) => <tr key={m.id} className="border-t border-shop-line"><td className="px-3 py-2"><p className="font-semibold">{m.name}</p><p className="text-xs text-shop-muted">{m.email}</p></td><td className="px-3 py-2 capitalize">{m.role}</td><td className="px-3 py-2 tabular-nums">{h.tasks.filter((t) => t.member_id === m.id && t.status !== "approved").length} / {h.tasks.filter((t) => t.member_id === m.id && t.status === "approved").length}</td><td className="px-3 py-2 text-xs text-shop-muted">{memberFeatures(m.role, m.features).map((k) => hrMemberFeatures.find((x) => x.key === k)?.label).join(", ") || "Tasks only"}</td><td className="px-3 py-2">{m.active ? "Active" : "Paused"}</td>
        <td className="px-3 py-2"><div className="flex justify-end gap-1"><Button size="sm" variant="outline" onClick={() => { const url = `${window.location.origin}/hr-login?email=${encodeURIComponent(m.email)}`; void navigator.clipboard.writeText(url).then(() => toast.success(`Login link for ${m.name} copied`), () => prompt("Copy this login link", url)); }}>Copy login link</Button><Button size="sm" variant="outline" onClick={() => setFeat({ id: m.id, name: m.name, role: m.role, on: memberFeatures(m.role, m.features) })}>Features</Button><Button size="sm" variant="outline" onClick={() => { const p = prompt(`New password for ${m.name} (min 8 characters)`); if (p) void run(upd({ data: { id: m.id, password: p } }), "Password updated", refresh); }}>Set password</Button><Button size="sm" variant="outline" onClick={() => void run(upd({ data: { id: m.id, active: !m.active } }), m.active ? "Access paused" : "Access restored", refresh)}>{m.active ? "Pause" : "Restore"}</Button><Button size="sm" variant="ghost" aria-label="Remove" onClick={() => { if (confirm(`Remove ${m.name} and delete their login?`)) void run(upd({ data: { id: m.id, remove: true } }), "Removed", refresh); }}><Trash2 className="size-4" /></Button></div></td></tr>)}
    </tbody></table>{!h.members.length && <p className="p-6 text-center text-sm text-shop-muted">No team yet. Add your first recruiter.</p>}</div>
    {feat && <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-label="Choose features"><form className={cn(card, "grid w-full max-w-md gap-3")} onSubmit={async (e) => { e.preventDefault(); if (await run(upd({ data: { id: feat.id, features: feat.on } }), `Pages updated for ${feat.name}`, refresh)) setFeat(null); }}>
      <h2 className="font-shop-display text-lg font-bold">Pages for {feat.name}</h2>
      <p className="text-xs text-shop-muted">"My tasks" and "Delivered work" are always on. Tick what else this {feat.role} should see. Paid tools stay locked until the add-on is active.</p>
      <div className="grid gap-1">{hrMemberFeatures.map((x) => <label key={x.key} className="flex items-center gap-2 rounded-md border border-shop-line px-3 py-2 text-sm"><input type="checkbox" checked={feat.on.includes(x.key)} onChange={(e) => setFeat({ ...feat, on: e.target.checked ? [...feat.on, x.key] : feat.on.filter((k) => k !== x.key) })} />{x.label}</label>)}</div>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setFeat(null)}>Cancel</Button><Button type="submit" className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90">Save pages</Button></div>
    </form></div>}
    {f && <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-label="Add person"><form className={cn(card, "grid w-full max-w-md gap-3")} onSubmit={async (e) => { e.preventDefault(); if (await run(create({ data: { ...f, employee_id: f.employee_id || null } }), `Login created for ${f.name}`, refresh)) setF(null); }}>
      <h2 className="font-shop-display text-lg font-bold">Add person</h2>
      <div className="grid grid-cols-2 gap-2">{(["recruiter", "employee"] as const).map((x) => <button type="button" key={x} onClick={() => setF({ ...f, role: x })} className={cn("rounded-md border p-2 text-sm font-semibold capitalize", f.role === x ? "border-shop-coral bg-shop-coral/10" : "border-shop-line")}>{x}</button>)}</div>
      <label className="text-xs font-semibold">Full name<input required className={inp} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="text-xs font-semibold">Email (used to sign in)<input required type="email" className={inp} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
      <label className="text-xs font-semibold">Password (min 8 characters)<input required minLength={8} className={inp} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
      {f.role === "employee" && <label className="text-xs font-semibold">Link to employee record (optional)<select className={inp} value={f.employee_id} onChange={(e) => setF({ ...f, employee_id: e.target.value })}><option value="">—</option>{r.data?.employees.map((x) => <option key={x.id} value={x.id}>{x.name}{x.role ? ` · ${x.role}` : ""}</option>)}</select></label>}
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setF(null)}>Cancel</Button><Button type="submit" className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90">Create login</Button></div>
    </form></div>}
  </section>;
}

function Assign({ h }: { h: Home }) {
  const refresh = useRefresh(); const act = useServerFn(actOnHrTask);
  const [assign, setAssign] = useState(false);
  return <section>
    <Title k="Assign & Review" t="Give work, follow progress" d="Send a candidate, company, job, employee, form, document or general task with clear instructions. Staff see only their own assignments." a={<Button disabled={!h.members.some((m) => m.active)} className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90" onClick={() => setAssign(true)}><Plus className="size-4" />Assign work</Button>} />
    <TaskList tasks={h.tasks.filter((t) => t.status !== "approved")} h={h} owner onAct={(id, action, note) => run(act({ data: { id, action, ...(note ? { note } : {}) } }), action === "approve" ? "Approved" : action === "return" ? "Sent back" : "Deleted", refresh)} />
    {assign && <AssignmentDialog home={h} onClose={() => setAssign(false)} />}
  </section>;
}

function TaskList({ tasks, h, owner, onAct }: { tasks: Task[]; h: Home; owner?: boolean; onAct: (id: string, action: "start" | "progress" | "submit" | "approve" | "return" | "delete", note?: string, link?: string) => Promise<boolean> }) {
  const [sub, setSub] = useState<Record<string, { note: string; link: string }>>({});
  const [progress, setProgress] = useState<Record<string, string>>({});
  if (!tasks.length) return <p className={cn(card, "text-center text-sm text-shop-muted")}>No open tasks.</p>;
  return <div className="space-y-3">{tasks.map((t) => { const s = sub[t.id] ?? { note: t.submission_note ?? "", link: t.submission_link ?? "" }; return (
    <div key={t.id} className={card}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><div className="min-w-0"><p className="font-semibold">{t.title}</p><p className="text-xs text-shop-muted">{owner ? `${h.members.find((m) => m.id === t.member_id)?.name ?? "—"} · ` : ""}{t.due_date ? `Due ${t.due_date}` : "No due date"} · {t.priority} priority</p></div><Pill s={t.status} /></div>
      {t.record_label && <p className="mt-2 text-xs font-semibold text-shop-coral">Linked record: {t.record_label}</p>}
      {t.instructions && <p className="mt-2 whitespace-pre-line rounded-md bg-shop-soft p-2 text-sm">{t.instructions}</p>}
      {t.progress_note && <div className="mt-2 rounded-md border border-shop-line p-2 text-sm"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-shop-muted">Latest progress{t.progress_at ? ` · ${new Date(t.progress_at).toLocaleString()}` : ""}</p><p className="mt-1 whitespace-pre-line">{t.progress_note}</p></div>}
      {t.review_note && t.status === "returned" && <p className="mt-2 text-sm text-destructive">Owner's note: {t.review_note}</p>}
      {owner ? <>
        {t.submission_note && <div className="mt-2 border-t border-shop-line pt-2 text-sm"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-shop-muted">Submitted work</p><p className="whitespace-pre-line">{t.submission_note}</p>{t.submission_link && <a className="text-xs underline" href={t.submission_link} target="_blank" rel="noreferrer">{t.submission_link}</a>}</div>}
        <div className="mt-3 flex flex-wrap justify-end gap-2">{t.status === "submitted" && <><Button size="sm" variant="outline" onClick={() => { const n = prompt("What should be changed?"); if (n) void onAct(t.id, "return", n); }}>Send back</Button><Button size="sm" className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90" onClick={() => void onAct(t.id, "approve")}>Approve</Button></>}<Button size="sm" variant="ghost" aria-label="Delete task" onClick={() => { if (confirm("Delete this task?")) void onAct(t.id, "delete"); }}><Trash2 className="size-4" /></Button></div>
      </> : <div className="mt-3 grid gap-2">
        {(t.status === "todo" || t.status === "returned") && <div><Button size="sm" variant="outline" onClick={() => void onAct(t.id, "start")}>Start work</Button></div>}
        {t.status === "in_progress" && <div className="grid gap-2 rounded-md border border-shop-line p-3"><label className="text-xs font-semibold">Progress update<textarea aria-label={`Progress update for ${t.title}`} placeholder="What are you working on now?" className="mt-1 min-h-20 w-full rounded-md border border-shop-line bg-shop-surface p-2 text-sm" value={progress[t.id] ?? ""} onChange={(e) => setProgress({ ...progress, [t.id]: e.target.value })} /></label><div><Button size="sm" variant="outline" onClick={() => void onAct(t.id, "progress", progress[t.id])}>Post progress update</Button></div></div>}
        <textarea aria-label="Describe your work" placeholder="Describe what you did" className="min-h-20 w-full rounded-md border border-shop-line bg-shop-surface p-2 text-sm" value={s.note} onChange={(e) => setSub({ ...sub, [t.id]: { ...s, note: e.target.value } })} />
        <input aria-label="Proof link" placeholder="Link to proof (optional, https://…)" className={inp} value={s.link} onChange={(e) => setSub({ ...sub, [t.id]: { ...s, link: e.target.value } })} />
        <div className="flex justify-end"><Button size="sm" className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90" onClick={() => void onAct(t.id, "submit", s.note, s.link)}>{t.status === "submitted" ? "Update submission" : "Submit work"}</Button></div>
      </div>}
    </div>); })}</div>;
}

function MyTasks({ h }: { h: Home }) {
  const refresh = useRefresh(); const act = useServerFn(actOnHrTask);
  const open = h.tasks.filter((t) => t.status !== "approved");
  return <section><Title k={`Hi ${h.me.name.split(" ")[0]}`} t="My tasks" d="Follow the instructions, then submit what you did. Your agency reviews and approves it." />
    <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4"><Stat k="To do" v={open.filter((t) => t.status === "todo" || t.status === "returned").length} /><Stat k="In progress" v={open.filter((t) => t.status === "in_progress").length} /><Stat k="Waiting review" v={open.filter((t) => t.status === "submitted").length} /><Stat k="Approved" v={h.tasks.length - open.length} /></div>
    <TaskList tasks={open} h={h} onAct={(id, action, note, link) => run(act({ data: { id, action, ...(note ? { note } : {}), ...(link ? { link } : {}) } }), action === "start" ? "Work started" : action === "progress" ? "Progress shared with your agency" : "Work submitted", refresh)} /></section>;
}

function Work({ h }: { h: Home }) {
  const done = h.tasks.filter((t) => t.status === "approved");
  const [who, setWho] = useState("");
  const list = done.filter((t) => !who || t.member_id === who);
  return <section><Title k="Work Delivered" t={h.me.role === "owner" ? "Work your team delivered" : "My delivered work"} d="Every task approved by the agency, with what was done and the proof." />
    {h.me.role === "owner" && <select aria-label="Filter by person" className={cn(inp, "mb-4 max-w-xs")} value={who} onChange={(e) => setWho(e.target.value)}><option value="">Everyone</option>{h.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>}
    {!list.length && <p className={cn(card, "text-center text-sm text-shop-muted")}>No approved work yet.</p>}
    <ol className="space-y-3 border-l border-shop-line pl-4">{list.map((t) => <li key={t.id} className={cn(card, "relative")}><span className="absolute -left-[22px] top-5 size-3 rounded-full bg-tier1" />
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><p className="font-semibold">{t.title}</p><span className="text-xs tabular-nums text-shop-muted">{t.approved_at?.slice(0, 10)}</span></div>
      {h.me.role === "owner" && <p className="text-xs text-shop-muted">{h.members.find((m) => m.id === t.member_id)?.name ?? "Former member"}</p>}
      {t.submission_note && <p className="mt-2 whitespace-pre-line text-sm">{t.submission_note}</p>}
      {t.submission_link && <a className="mt-1 inline-block text-xs underline" href={t.submission_link} target="_blank" rel="noreferrer">View proof</a>}
      {t.review_note && <p className="mt-2 text-xs text-shop-muted">Owner: {t.review_note}</p>}</li>)}</ol></section>;
}

function Placement({ h }: { h: Home }) {
  const p = h.placement;
  return <section><Title k="My placement" t={p?.role ?? "Your placement"} d="Your current job details from the agency." />
    {!p ? <p className={cn(card, "text-sm text-shop-muted")}>Your agency hasn't linked your placement yet.</p> : <div className={cn(card, "grid gap-3 sm:grid-cols-2")}>{([["Name", p.name], ["Role", p.role ?? "—"], ["Placed with", p.client ?? "Agency staff"], ["Status", p.status], ["Start date", p.start_date ?? "—"], ["Contract end", p.end_date ?? "Ongoing"]] as const).map(([k, v]) => <div key={k}><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-shop-muted">{k}</p><p className="font-semibold capitalize">{v}</p></div>)}</div>}</section>;
}
