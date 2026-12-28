import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Check, Copy, Lock, Mail, MessageCircle, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buyHrAddon, getHrAddons, verifyHrAddon } from "@/lib/hr-addons.functions";
import { getRecruitData } from "@/lib/recruit.functions";
import { candidateStages } from "@/lib/recruit";
import { hrAddon, hrAddons, type HrAddonKey } from "@/lib/hr-addons";

const card = "rounded-lg border border-shop-line bg-shop-surface p-3 sm:p-5";
const inp = "h-10 w-full rounded-md border border-shop-line bg-shop-surface px-3 text-sm";
const day = (s: string) => new Date(s).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const csv = (name: string, rows: Record<string, unknown>[]) => {
  if (!rows.length) { toast.error("Nothing to export yet."); return; }
  const keys = Object.keys(rows[0]!); const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const blob = new Blob([[keys.join(","), ...rows.map((r) => keys.map((k) => esc(r[k])).join(","))].join("\n")], { type: "text/csv" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${name}.csv`; a.click(); URL.revokeObjectURL(a.href);
};

export function useHrAddons() { const fn = useServerFn(getHrAddons); return useQuery({ queryKey: ["hr-addons"], queryFn: () => fn() }); }

export function AddonStore({ reference }: { reference?: string | undefined }) {
  const q = useHrAddons(); const qc = useQueryClient();
  const buy = useServerFn(buyHrAddon), verify = useServerFn(verifyHrAddon);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { if (!reference) return; void verify({ data: { reference } }).then((r) => { if (r.paid) { toast.success("Payment confirmed — add-on activated."); void qc.invalidateQueries({ queryKey: ["hr-addons"] }); } else toast.error("We couldn't confirm that payment yet. If money left your wallet, refresh in a minute."); }); }, [reference]); // eslint-disable-line react-hooks/exhaustive-deps
  const pay = async (k: HrAddonKey) => { setBusy(k); try { const r = await buy({ data: { addon: k, callback_url: `${window.location.origin}/hr?v=addons` } }); window.location.href = r.url; } catch (e) { toast.error(e instanceof Error ? e.message : "Could not start payment"); setBusy(null); } };
  const act = q.data?.active ?? {};
  return <div>
    <div className="mb-4"><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">Add-ons</p><h1 className="mt-1 font-shop-display text-2xl font-bold">Grow your agency</h1><p className="mt-1 max-w-2xl text-sm text-shop-muted">Switch on extra tools when you need them. Each add-on is paid by Mobile Money and stays active for 30 days. Renewing early adds another 30 days.</p></div>
    <div className="grid gap-3 md:grid-cols-2">{hrAddons.map((a) => { const until = act[a.key]; return <div key={a.key} className={card}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><div className="min-w-0"><p className="font-shop-display text-lg font-bold">{a.name}</p><p className="text-sm text-shop-muted">{a.blurb}</p></div><div className="text-right"><p className="text-xl font-bold tabular-nums">GHS {a.price}</p><p className="text-[10px] uppercase tracking-[0.12em] text-shop-muted">per 30 days</p></div></div>
      <ul className="mt-3 space-y-1 text-sm">{a.perks.map((p) => <li key={p} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-tier1" />{p}</li>)}</ul>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <p className="text-xs">{until ? <span className="font-semibold text-tier1">Active until {day(until)}</span> : <span className="text-shop-muted">Not active</span>}</p>
        {q.data?.owner ? <Button size="sm" disabled={busy !== null} onClick={() => void pay(a.key)}>{busy === a.key ? "Opening…" : until ? "Renew" : "Activate"}</Button> : <span className="text-xs text-shop-muted">Owner buys</span>}
      </div></div>; })}</div>
  </div>;
}

function Locked({ k, onOpen }: { k: HrAddonKey; onOpen: () => void }) {
  const a = hrAddon(k)!;
  return <div className={`${card} mx-auto max-w-lg text-center`}><Lock className="mx-auto size-8 text-shop-muted" /><h1 className="mt-2 font-shop-display text-xl font-bold">{a.name} is locked</h1><p className="mt-1 text-sm text-shop-muted">{a.blurb} Activate it for GHS {a.price} per 30 days.</p><Button className="mt-4" onClick={onOpen}>See add-ons</Button></div>;
}

export function AddonTool({ k, onOpen }: { k: HrAddonKey; onOpen: () => void }) {
  const q = useHrAddons();
  const rd = useServerFn(getRecruitData); const r = useQuery({ queryKey: ["recruit"], queryFn: () => rd() });
  if (q.isLoading || r.isLoading) return <p className="text-sm text-shop-muted">Loading…</p>;
  if (!q.data?.active[k]) return <Locked k={k} onOpen={onOpen} />;
  if (!r.data) return <p className="text-sm text-shop-muted">Could not load your records.</p>;
  const d = r.data;
  return <div><div className="mb-4"><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">Add-on · active until {day(q.data.active[k]!)}</p><h1 className="mt-1 font-shop-display text-2xl font-bold">{hrAddon(k)!.name}</h1></div>
    {k === "marketing" && <Marketing d={d} />}{k === "reports" && <Reports d={d} />}{k === "messaging" && <Messaging d={d} />}{k === "payroll" && <Payroll d={d} />}</div>;
}
type D = NonNullable<Awaited<ReturnType<typeof getRecruitData>>>;

function Marketing({ d }: { d: D }) {
  const open = d.jobs.filter((j) => j.status === "open");
  const [job, setJob] = useState(open[0]?.id ?? ""); const [style, setStyle] = useState<"whatsapp" | "facebook" | "linkedin">("whatsapp");
  const j = d.jobs.find((x) => x.id === job); const form = d.forms.find((f) => f.active && f.job_id === job) ?? d.forms.find((f) => f.active && f.kind === "application");
  const link = form ? `${typeof window !== "undefined" ? window.location.origin : ""}/f/${form.slug}` : "";
  const text = useMemo(() => {
    if (!j) return "";
    const lines = [`${j.title}${j.location ? ` — ${j.location}` : ""}`, `${j.openings > 1 ? `${j.openings} openings` : "1 opening"} · ${String(j.job_type).replace("_", " ")}${j.salary ? ` · ${j.salary}` : ""}`, j.description ? String(j.description) : "", link ? `Apply here: ${link}` : "Send us your CV to apply."];
    if (style === "whatsapp") return `*WE'RE HIRING* 📢\n\n*${lines[0]}*\n${lines[1]}\n\n${lines[2]}\n\n👉 ${lines[3]}\n\nPlease share with someone who fits.`.replace(/\n{3,}/g, "\n\n");
    if (style === "facebook") return `🚀 We're hiring: ${lines[0]}\n\n${lines[1]}\n\n${lines[2]}\n\n${lines[3]}\n\nTag a friend who'd be perfect for this! #hiring #jobs #Ghana`.replace(/\n{3,}/g, "\n\n");
    return `We're hiring a ${j.title}.\n\n${lines[1]}${j.location ? `\nLocation: ${j.location}` : ""}\n\n${lines[2]}\n\n${lines[3]}\n\n#Hiring #Recruitment`.replace(/\n{3,}/g, "\n\n");
  }, [j, style, link]);
  if (!open.length) return <p className={card}>Add an open job order first, then come back to make its advert.</p>;
  return <div className="grid gap-3 lg:grid-cols-[320px_minmax(0,1fr)]">
    <div className={`${card} space-y-3`}><label className="block text-sm">Job<select className={inp} value={job} onChange={(e) => setJob(e.target.value)}>{open.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
      <div className="grid grid-cols-3 gap-1">{(["whatsapp", "facebook", "linkedin"] as const).map((s) => <Button key={s} size="sm" variant={style === s ? "default" : "outline"} onClick={() => setStyle(s)} className="capitalize">{s}</Button>)}</div>
      {!form && <p className="text-xs text-shop-muted">Tip: create an application form so adverts include an apply link.</p>}</div>
    <div className={card}><pre className="whitespace-pre-wrap break-words font-sans text-sm">{text}</pre>
      <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(text).then(() => toast.success("Copied"))}><Copy className="size-4" />Copy</Button>
        <Button size="sm" variant="outline" asChild><a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"><MessageCircle className="size-4" />WhatsApp</a></Button>
        {link && <Button size="sm" variant="outline" asChild><a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`} target="_blank" rel="noreferrer"><Share2 className="size-4" />Facebook</a></Button>}
        {link && <Button size="sm" variant="outline" asChild><a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`} target="_blank" rel="noreferrer"><Share2 className="size-4" />LinkedIn</a></Button>}</div></div>
  </div>;
}

function Reports({ d }: { d: D }) {
  const total = d.candidates.length || 1;
  const byClient = d.clients.map((c) => ({ name: String(c.name), placed: d.employees.filter((e) => e.client_id === c.id).length, jobs: d.jobs.filter((j) => j.client_id === c.id).length }));
  return <div className="space-y-3">
    <div className={card}><p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-shop-muted">Pipeline conversion</p>
      {candidateStages.map((s) => { const n = d.candidates.filter((c) => c.stage === s.key).length; return <div key={s.key} className="mb-2 grid grid-cols-[110px_minmax(0,1fr)_60px] items-center gap-2 text-sm"><span>{s.label}</span><div className="h-2 rounded bg-shop-line/50"><div className="h-2 rounded bg-shop-coral" style={{ width: `${(n / total) * 100}%` }} /></div><span className="text-right tabular-nums">{n} · {Math.round((n / total) * 100)}%</span></div>; })}</div>
    <div className="overflow-x-auto rounded-lg border border-shop-line bg-shop-surface"><table className="w-full min-w-[420px] text-sm"><thead className="bg-shop-soft text-left text-[10px] uppercase tracking-[0.12em] text-shop-muted"><tr><th className="px-3 py-2">Client</th><th className="px-3 py-2">Job orders</th><th className="px-3 py-2">Placed</th></tr></thead><tbody>{byClient.map((c) => <tr key={c.name} className="border-t border-shop-line"><td className="px-3 py-2">{c.name}</td><td className="px-3 py-2 tabular-nums">{c.jobs}</td><td className="px-3 py-2 tabular-nums">{c.placed}</td></tr>)}</tbody></table></div>
    <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => csv("candidates", d.candidates.map((c) => ({ name: c.name, phone: c.phone, email: c.email, stage: c.stage, job: d.jobs.find((j) => j.id === c.job_id)?.title ?? "", source: c.source, created: String(c.created_at).slice(0, 10) })))}>Download candidates</Button>
      <Button variant="outline" onClick={() => csv("employees", d.employees.map((e) => ({ name: e.name, role: e.role, client: d.clients.find((c) => c.id === e.client_id)?.name ?? "", start: e.start_date, end: e.end_date, status: e.status, phone: e.phone, email: e.email })))}>Download employees</Button></div>
  </div>;
}

function Messaging({ d }: { d: D }) {
  const [stage, setStage] = useState("all"); const [job, setJob] = useState("all");
  const [msg, setMsg] = useState("Hello {name}, thank you for applying. We'd like to speak with you about the next step. Please reply to this message.");
  const list = d.candidates.filter((c) => (stage === "all" || c.stage === stage) && (job === "all" || c.job_id === job));
  const wa = (p: string) => p.replace(/\D/g, "").replace(/^0/, "233");
  const emails = list.map((c) => c.email).filter(Boolean).join(",");
  return <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <div className={`${card} space-y-3`}><div className="grid grid-cols-2 gap-2"><label className="text-sm">Stage<select className={inp} value={stage} onChange={(e) => setStage(e.target.value)}><option value="all">All stages</option>{candidateStages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
      <label className="text-sm">Job<select className={inp} value={job} onChange={(e) => setJob(e.target.value)}><option value="all">All jobs</option>{d.jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</select></label></div>
      <label className="block text-sm">Message (use {"{name}"})<textarea className="mt-1 min-h-32 w-full rounded-md border border-shop-line bg-shop-surface p-3 text-sm" value={msg} onChange={(e) => setMsg(e.target.value)} /></label>
      {emails && <Button variant="outline" asChild><a href={`mailto:?bcc=${encodeURIComponent(emails)}&body=${encodeURIComponent(msg.replace(/\{name\}/g, "there"))}`}><Mail className="size-4" />Email all ({list.filter((c) => c.email).length})</a></Button>}</div>
    <div className={card}><p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-shop-muted">{list.length} candidates</p>
      <ul className="max-h-96 space-y-1 overflow-y-auto">{list.map((c) => <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-shop-line py-1.5 text-sm"><span className="truncate">{c.name}</span>{c.phone ? <Button size="sm" variant="outline" asChild><a href={`https://wa.me/${wa(String(c.phone))}?text=${encodeURIComponent(msg.replace(/\{name\}/g, String(c.name).split(" ")[0] ?? ""))}`} target="_blank" rel="noreferrer"><MessageCircle className="size-4" />Send</a></Button> : <span className="text-xs text-shop-muted">No phone</span>}</li>)}</ul></div>
  </div>;
}

function Payroll({ d }: { d: D }) {
  const act = d.employees.filter((e) => e.status === "active");
  const rows = act.map((e) => ({ name: String(e.name), client: d.clients.find((c) => c.id === e.client_id)?.name ?? "", pay: Number(e.pay_rate ?? 0), bill: Number(e.bill_rate ?? 0) }));
  const pay = rows.reduce((s, r) => s + r.pay, 0), bill = rows.reduce((s, r) => s + r.bill, 0);
  return <div className="space-y-3">
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[["Active staff", rows.length], ["Monthly pay", `GHS ${pay.toLocaleString()}`], ["Billed to clients", `GHS ${bill.toLocaleString()}`], ["Agency margin", `GHS ${(bill - pay).toLocaleString()}`]].map(([k, v]) => <div key={k} className="rounded-lg border border-shop-line bg-shop-surface p-3"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-shop-muted">{k}</p><p className="mt-1 text-xl font-bold tabular-nums">{v}</p></div>)}</div>
    <div className="overflow-x-auto rounded-lg border border-shop-line bg-shop-surface"><table className="w-full min-w-[520px] text-sm"><thead className="bg-shop-soft text-left text-[10px] uppercase tracking-[0.12em] text-shop-muted"><tr><th className="px-3 py-2">Employee</th><th className="px-3 py-2">Client</th><th className="px-3 py-2">Pay</th><th className="px-3 py-2">Bill</th><th className="px-3 py-2">Margin</th></tr></thead><tbody>{rows.map((r) => <tr key={r.name} className="border-t border-shop-line tabular-nums"><td className="px-3 py-2">{r.name}</td><td className="px-3 py-2">{r.client}</td><td className="px-3 py-2">{r.pay}</td><td className="px-3 py-2">{r.bill}</td><td className="px-3 py-2">{r.bill - r.pay}</td></tr>)}</tbody></table>{!rows.length && <p className="p-6 text-center text-sm text-shop-muted">Add pay and bill rates to your active employees to see payroll.</p>}</div>
    <Button variant="outline" onClick={() => csv("payroll", rows.map((r) => ({ ...r, margin: r.bill - r.pay })))}>Download payroll sheet</Button>
    <p className="text-xs text-shop-muted">Uses each employee's pay and bill rates as monthly amounts.</p>
  </div>;
}
