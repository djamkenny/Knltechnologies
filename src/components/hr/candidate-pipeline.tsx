import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { BookOpen, Copy, Download, Eye, FileText, Lock, Trash2, MessageCircle, Send, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Rec } from "@/lib/recruit.functions";
import { createShortlist, deleteScreeningGuide, deleteShortlist, getCandidateFiles, getScreeningGuide, listShortlists, saveScreeningRules, screenCandidates, setCandidateStage, shortlistTop, uploadScreeningGuide } from "@/lib/hr-shortlist.functions";
import { hrAddon } from "@/lib/hr-addons";
import { profileFacts, shortlistMessage, whatsappLink } from "@/lib/recruit";
import { customerLinkName, employerLink } from "@/lib/hr-client-link";

const inp = "h-10 w-full rounded-md border border-shop-line bg-shop-surface px-3 text-sm";
const card = "rounded-lg border border-shop-line bg-shop-surface p-3 sm:p-4";
const fail = (e: unknown, fallback: string) => toast.error(e instanceof Error ? e.message : fallback);

export type CandidateFile = Awaited<ReturnType<typeof getCandidateFiles>>[number];
/** Private photos and CVs as short-lived links; refreshed before they expire. */
export function useCandidateFiles(on: boolean) {
  const fn = useServerFn(getCandidateFiles);
  return useQuery({ queryKey: ["hr-candidate-files"], queryFn: () => fn(), enabled: on, staleTime: 30 * 60_000, refetchInterval: 45 * 60_000 });
}
export const isPhoto = (f: CandidateFile) => f.category === "Photo" && f.mime_type.startsWith("image/");
export const filesOf = (files: CandidateFile[] | undefined, id: string) => (files ?? []).filter((f) => f.candidate_id === id);

export function Avatar({ name, photo, className }: { name: string; photo?: CandidateFile | undefined; className?: string }) {
  return photo ? <img src={photo.url} alt={`Photo of ${name}`} loading="lazy" className={cn("object-cover", className)} />
    : <span aria-hidden="true" className={cn("grid place-items-center bg-shop-soft font-shop-display text-lg font-bold text-shop-muted", className)}>{name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>;
}

export function AiScore({ c, full }: { c: Rec; full?: boolean }) {
  if (c.ai_score == null) return null;
  const tone = c.ai_score >= 70 ? "border-tier1/40 bg-tier1/10 text-tier1" : c.ai_score >= 45 ? "border-tier2/40 bg-tier2/10 text-tier2" : "border-shop-line text-shop-muted";
  return <div><span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums", tone)}><Sparkles aria-hidden="true" className="size-3" />AI score {c.ai_score}/100</span>{c.ai_reason && <p className={cn("mt-1 text-xs text-shop-muted", !full && "line-clamp-2")}>{c.ai_reason}</p>}</div>;
}

type Stage = "new" | "shortlisted" | "interview" | "rejected";
export function useMoveCandidate() {
  const qc = useQueryClient(); const move = useServerFn(setCandidateStage);
  return async (c: Rec, stage: Stage) => {
    try { await move({ data: { id: c.id, stage } }); toast.success(stage === "new" ? `${c.name} moved back to new applicants` : stage === "rejected" ? `${c.name} moved to Rejected` : `${c.name} moved to ${stage === "shortlisted" ? "Shortlisted" : "In interview"}`); await qc.invalidateQueries({ queryKey: ["recruit"] }); }
    catch (e) { fail(e, "Could not move this candidate."); }
  };
}
/** Explicit list moves; placing someone happens through Hire. */
export function MoveButtons({ c, onMove }: { c: Rec; onMove: (c: Rec, s: Stage) => void }) {
  const st = c.stage || "new";
  if (st === "placed") return null;
  return <div className="flex flex-wrap gap-1.5">
    {(st === "new" || st === "rejected") && <Button size="sm" variant="outline" aria-label={`Shortlist ${c.name}`} onClick={() => onMove(c, "shortlisted")}>Shortlist</Button>}
    {["new", "shortlisted", "screening"].includes(st) && <Button size="sm" variant="outline" aria-label={`Move ${c.name} to interview`} onClick={() => onMove(c, "interview")}>Interview</Button>}
    {st !== "rejected" && <Button size="sm" variant="outline" aria-label={`Reject ${c.name}`} onClick={() => onMove(c, "rejected")}>Reject</Button>}
    {st !== "new" && <Button size="sm" variant="ghost" aria-label={`Move ${c.name} back to new`} onClick={() => onMove(c, "new")}>Back to new</Button>}
  </div>;
}

export function ProfileCard({ c, files, jobName, status, selected, onSelect, onOpen, onView, onMove }: { c: Rec; files: CandidateFile[]; jobName: string; status: React.ReactNode; selected: boolean; onSelect: (on: boolean) => void; onOpen: () => void; onView: (f: CandidateFile) => void; onMove: (c: Rec, s: Stage) => void }) {
  const photo = files.find(isPhoto), cv = files.find((f) => f.category === "CV") ?? files.find((f) => !isPhoto(f));
  const facts = profileFacts(c);
  return <article aria-label={`Profile of ${c.name}`} className={cn("flex flex-col overflow-hidden rounded-lg border bg-shop-surface", selected ? "border-shop-coral ring-2 ring-shop-coral/40" : "border-shop-line")}>
    <div className="relative">
      {photo ? <button className="block w-full" aria-label={`Open photo of ${c.name}`} onClick={() => onView(photo)}><Avatar name={c.name} photo={photo} className="aspect-[4/3] w-full" /></button> : <Avatar name={c.name} className="aspect-[4/3] w-full text-3xl" />}
      <label className="absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-shop-surface/95 px-2 py-1 text-[11px] font-semibold shadow-sm"><input type="checkbox" checked={selected} aria-label={`Select ${c.name} for an employer`} onChange={(e) => onSelect(e.target.checked)} />Select</label>
    </div>
    <div className="flex flex-1 flex-col gap-2 p-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><div className="min-w-0"><p className="truncate font-semibold">{c.name}</p><p className="truncate text-xs text-shop-muted">{jobName}</p></div>{status}</div>
      {facts.length > 0 && <p className="text-xs">{facts.join(" · ")}</p>}
      {c.skills && <p className="line-clamp-2 text-xs text-shop-muted">{c.skills}</p>}
      <AiScore c={c} />
      <div className="mt-auto space-y-2 pt-1">
        <div className="flex flex-wrap gap-1.5">{cv && <Button size="sm" variant="outline" aria-label={`View CV of ${c.name}`} onClick={() => onView(cv)}><FileText className="size-4" />View CV</Button>}<Button size="sm" variant="outline" aria-label={`View record for ${c.name}`} onClick={onOpen}>View record</Button></div>
        <MoveButtons c={c} onMove={onMove} />
      </div>
    </div>
  </article>;
}

/** Opens a photo or PDF inside the workspace; other file types offer a download. */
export function FileViewer({ file, onClose }: { file: CandidateFile; onClose: () => void }) {
  const image = file.mime_type.startsWith("image/"), pdf = file.mime_type === "application/pdf";
  return <div role="dialog" aria-label={`Viewing ${file.name}`} className="fixed inset-0 z-[60] flex flex-col bg-black/80 p-2 sm:p-6">
    <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 rounded-t-lg bg-shop-surface px-3 py-2"><p className="min-w-0 truncate text-sm font-semibold">{file.name}</p><div className="flex shrink-0 items-center gap-2"><a href={file.url} download={file.name} className="inline-flex h-8 items-center gap-1 rounded-md border border-shop-line px-2 text-xs font-semibold"><Download className="size-4" />Download</a><button aria-label="Close viewer" onClick={onClose}><X className="size-5" /></button></div></div>
    <div className="mx-auto grid min-h-0 w-full max-w-4xl flex-1 place-items-center overflow-auto rounded-b-lg bg-shop-soft">
      {image ? <img src={file.url} alt={file.name} className="max-h-full max-w-full object-contain" /> : pdf ? <iframe title={file.name} src={file.url} className="h-full w-full" /> : <p className="p-6 text-center text-sm">This file type can't be shown here. Use Download to open it.</p>}
    </div>
  </div>;
}

/** AI scoring controls; locked until the agency has paid for the add-on. */
export function AiPanel({ candidates, jobId, active, loading, onAddons }: { candidates: Rec[]; jobId: string; active: boolean; loading: boolean; onAddons?: (() => void) | undefined }) {
  const qc = useQueryClient(); const screen = useServerFn(screenCandidates), top = useServerFn(shortlistTop);
  const [progress, setProgress] = useState<null | { done: number; total: number }>(null);
  const [n, setN] = useState(10); const [busy, setBusy] = useState(false);
  const a = hrAddon("ai_screening")!;
  const [guideOpen, setGuideOpen] = useState(false);
  const loadGuide = useServerFn(getScreeningGuide);
  const guide = useQuery({ queryKey: ["hr-screening-guide"], queryFn: () => loadGuide(), enabled: active });
  if (loading) return null;
  if (!active) return <section aria-label="AI screening" className={cn(card, "grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center")}><Lock aria-hidden="true" className="size-6 text-shop-muted" /><div className="min-w-0"><p className="font-semibold">AI Screening is a paid add-on</p><p className="text-sm text-shop-muted">{a.blurb} GHS {a.price} per 30 days.</p></div>{onAddons && <Button onClick={onAddons}>See add-ons</Button>}</section>;
  const waiting = candidates.filter((c) => c.ai_score == null && !["placed", "rejected"].includes(c.stage));
  const scored = candidates.filter((c) => c.ai_score != null && (c.stage || "new") === "new").length;
  const open = candidates.filter((c) => !["placed", "rejected"].includes(c.stage));
  const g = guide.data; const docs = g?.documents.length ?? 0; const trained = !!g && (docs > 0 || !!g.rules.trim());
  const run = async (all = false) => {
    const ids = (all ? open : waiting).map((c) => c.id); let done = 0;
    setProgress({ done, total: ids.length });
    try { for (let i = 0; i < ids.length; i += 6) { const r = await screen({ data: { ids: ids.slice(i, i + 6) } }); done += r.screened; setProgress({ done, total: ids.length }); await qc.invalidateQueries({ queryKey: ["recruit"] }); } toast.success(`AI screened ${done} applicant${done === 1 ? "" : "s"}.`); }
    catch (e) { fail(e, "AI screening could not finish."); await qc.invalidateQueries({ queryKey: ["recruit"] }); }
    setProgress(null);
  };
  const shortlist = async () => { setBusy(true); try { const r = await top({ data: { job_id: jobId || null, top: n } }); toast.success(r.shortlisted ? `${r.shortlisted} top applicant${r.shortlisted === 1 ? "" : "s"} moved to Shortlisted.` : "No scored new applicants to shortlist."); await qc.invalidateQueries({ queryKey: ["recruit"] }); } catch (e) { fail(e, "Could not shortlist."); } setBusy(false); };
  return <section aria-label="AI screening" className={cn(card, "space-y-3")}>
    <div className="grid gap-3 sm:flex sm:items-center sm:justify-between"><div className="min-w-0"><p className="flex items-center gap-2 font-semibold"><Sparkles aria-hidden="true" className="size-4 shrink-0" />AI screening</p><p className="text-sm text-shop-muted">{waiting.length ? `${waiting.length} applicant${waiting.length === 1 ? "" : "s"} in this view not scored yet.` : "Everyone in this view has been scored."} {scored > 0 && `${scored} scored and still in new applicants.`}</p></div>
      <div className="flex flex-wrap items-center gap-2">{trained && open.length > waiting.length && <Button variant="ghost" disabled={!!progress} onClick={() => void run(true)}>Screen everyone again</Button>}<Button disabled={!waiting.length || !!progress} onClick={() => void run()}>{progress ? `Screening ${progress.done} of ${progress.total}…` : `Screen ${waiting.length || ""} with AI`}</Button>
        <label className="flex items-center gap-1 text-xs font-semibold">Top<input type="number" min={1} max={50} aria-label="How many to shortlist" className="h-9 w-16 rounded-md border border-shop-line bg-shop-surface px-2 text-sm" value={n} onChange={(e) => setN(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} /></label>
        <Button variant="outline" disabled={busy || !!progress || !scored} onClick={() => void shortlist()}>Shortlist top {n}</Button></div></div>
    <div className="grid gap-2 rounded-md border border-shop-line p-3 sm:flex sm:items-center sm:justify-between"><p className="flex min-w-0 items-start gap-2 text-sm"><BookOpen aria-hidden="true" className="mt-0.5 size-4 shrink-0" /><span>{guide.isLoading ? "Loading your screening guide…" : trained ? `AI is trained on your screening guide: ${[docs ? `${docs} document${docs === 1 ? "" : "s"}` : "", g!.rules.trim() ? "your written rules" : ""].filter(Boolean).join(" and ")}.` : "No screening guide yet. Add your agency's screening document so AI scores applicants your way."}</span></p>{g && <Button size="sm" variant="outline" className="shrink-0" onClick={() => setGuideOpen(true)}>{g.owner ? (trained ? "Manage screening guide" : "Add screening guide") : "View screening guide"}</Button>}</div>
    <p className="text-xs text-shop-muted">AI scores skills and experience against the job and your screening guide only — never age, family or hometown. Scores are a guide; you make the final decision.</p>
    {guideOpen && g && <ScreeningGuide guide={g} onClose={() => setGuideOpen(false)} />}
  </section>;
}

/** The agency's own screening standard the AI follows: written rules plus up to 5 PDF or text documents. */
function ScreeningGuide({ guide, onClose }: { guide: Awaited<ReturnType<typeof getScreeningGuide>>; onClose: () => void }) {
  const qc = useQueryClient(); const save = useServerFn(saveScreeningRules), upload = useServerFn(uploadScreeningGuide), remove = useServerFn(deleteScreeningGuide);
  const [rules, setRules] = useState(guide.rules); const [busy, setBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["hr-screening-guide"] });
  const act = async (work: () => Promise<unknown>, ok: string, bad: string) => { setBusy(true); try { await work(); toast.success(ok); await refresh(); } catch (e) { fail(e, bad); } setBusy(false); };
  return <div role="dialog" aria-label="Screening guide" className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"><div className="max-h-[92vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-t-xl border border-shop-line bg-shop-surface p-4 sm:rounded-xl sm:p-6">
    <div className="flex items-center justify-between"><h3 className="font-shop-display text-lg font-bold">Screening guide</h3><button aria-label="Close" onClick={onClose}><X className="size-5" /></button></div>
    <p className="text-sm text-shop-muted">AI reads this guide every time it screens applicants and scores them by your agency's standards — your must-haves, red flags and what makes a strong candidate.{!guide.owner && " Only the agency owner can change it."}</p>
    <div><p className="text-xs font-semibold">Screening documents ({guide.documents.length} of 5)</p>
      {guide.documents.length ? <ul className="mt-1 space-y-1.5">{guide.documents.map((d) => <li key={d.id} className="flex items-center justify-between gap-2 rounded-md border border-shop-line px-3 py-2 text-sm"><span className="flex min-w-0 items-center gap-2"><FileText aria-hidden="true" className="size-4 shrink-0" /><span className="truncate">{d.name}</span></span>{guide.owner && <button aria-label={`Remove ${d.name}`} disabled={busy} onClick={() => void act(() => remove({ data: { id: d.id } }), "Document removed.", "Could not remove the document.")}><Trash2 className="size-4" /></button>}</li>)}</ul> : <p className="mt-1 text-sm text-shop-muted">No documents uploaded yet.</p>}
      {guide.owner && guide.documents.length < 5 && <label className="mt-2 block text-xs font-semibold">Upload screening document (PDF or .txt, up to 4 MB)<input type="file" accept="application/pdf,text/plain,.pdf,.txt" disabled={busy} className="mt-1 block w-full text-sm" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; const fd = new FormData(); fd.set("file", file); void act(() => upload({ data: fd }), "Screening document added.", "Document upload failed."); }} /></label>}</div>
    <label className="block text-xs font-semibold">Written screening rules<textarea readOnly={!guide.owner} maxLength={6000} rows={7} className="mt-1 w-full rounded-md border border-shop-line bg-shop-surface p-3 text-sm font-normal" placeholder="Example: Drivers must hold a valid licence and 3+ years of commercial driving. Reject applicants with no verifiable referee. Prefer candidates who have worked in a hotel." value={rules} onChange={(e) => setRules(e.target.value)} /></label>
    <p className="text-xs text-shop-muted">Have a Word document? Paste its text into the rules above. AI ignores any rule about age, gender, family, religion, hometown or appearance.</p>
    <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Close</Button>{guide.owner && <Button disabled={busy || rules === guide.rules} onClick={() => void act(() => save({ data: { rules } }), "Screening rules saved.", "Could not save the screening rules.")}>Save rules</Button>}</div>
  </div></div>;
}

/** Creates a private employer link for the selected candidates and offers it for WhatsApp. */
export function SendToEmployer({ candidates, clients, jobs, jobId, agency, onClose }: { candidates: Rec[]; clients: Rec[]; jobs: Rec[]; jobId: string; agency: string; onClose: () => void }) {
  const qc = useQueryClient(); const create = useServerFn(createShortlist);
  const job = jobs.find((j) => j.id === jobId);
  const [title, setTitle] = useState(job ? String(job.title) : "Shortlisted candidates");
  const [clientId, setClientId] = useState<string>(job?.client_id ?? ""); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false); const [link, setLink] = useState("");
  const client = clients.find((c) => c.id === clientId);
  const [customerName, setCustomerName] = useState(customerLinkName(String(clients.find((c) => c.id === job?.client_id)?.name ?? "")));
  const message = link ? shortlistMessage({ agency, title, contact: client?.contact_name, link, candidates }) : "";
  const submit = async () => { setBusy(true); try { const r = await create({ data: { title, candidate_ids: candidates.map((c) => c.id), client_id: clientId || null, job_id: jobId || null, note, customer_slug: customerLinkName(customerName) || null } }); setLink(employerLink(r.token, customerName)); await qc.invalidateQueries({ queryKey: ["hr-shortlists"] }); } catch (e) { fail(e, "Could not create the employer link."); } setBusy(false); };
  return <div role="dialog" aria-label="Send to employer" className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"><div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-xl border border-shop-line bg-shop-surface p-4 sm:rounded-xl sm:p-6">
    <div className="mb-3 flex items-center justify-between"><h3 className="font-shop-display text-lg font-bold">Send to employer</h3><button aria-label="Close" onClick={onClose}><X className="size-5" /></button></div>
    <p className="text-sm text-shop-muted">{candidates.length} candidate{candidates.length === 1 ? "" : "s"}: {candidates.map((c) => c.name).join(", ")}. The employer sees photos and profiles only — never phone numbers, emails, your notes or documents.</p>
    {!link ? <div className="mt-4 grid gap-3">
      <label className="text-xs font-semibold">Title the employer sees *<input className={cn(inp, "mt-1")} value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="text-xs font-semibold">Hiring company<select className={cn(inp, "mt-1")} value={clientId} onChange={(e) => { setClientId(e.target.value); setCustomerName(customerLinkName(String(clients.find((c) => c.id === e.target.value)?.name ?? ""))); }}><option value="">— Not chosen —</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="text-xs font-semibold">Customer name in link<input className={cn(inp, "mt-1")} value={customerName} maxLength={60} placeholder="e.g. harbour-hotel" onChange={(e) => setCustomerName(e.target.value)} /></label>
      <p className="break-all text-xs text-shop-muted">{employerLink("private-review-code", customerName)}<br />Opening this link redirects the customer to their candidate review. Anyone with the link can open it for 30 days; the private code keeps different reviews separate.</p>
      <label className="text-xs font-semibold">Note to the employer<textarea className="mt-1 min-h-20 w-full rounded-md border border-shop-line bg-shop-surface p-3 text-sm" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy || !title.trim()} className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90" onClick={() => void submit()}>{busy ? "Creating…" : "Create employer link"}</Button></div>
    </div> : <div className="mt-4 space-y-3">
      <label className="block text-xs font-semibold">Private employer link (works for 30 days)<input readOnly aria-label="Employer link" className={cn(inp, "mt-1 font-mono text-xs")} value={link} onFocus={(e) => e.target.select()} /></label>
      <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-shop-line bg-shop-soft p-3 font-sans text-xs">{message}</pre>
      <div className="flex flex-wrap gap-2"><Button asChild className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90"><a href={whatsappLink(client?.phone, message)} target="_blank" rel="noreferrer"><MessageCircle className="size-4" />Send on WhatsApp</a></Button><Button variant="outline" onClick={() => void navigator.clipboard.writeText(link).then(() => toast.success("Link copied"))}><Copy className="size-4" />Copy link</Button><Button variant="outline" onClick={onClose}>Done</Button></div>
      {!client?.phone && <p className="text-xs text-shop-muted">No phone saved for this company, so WhatsApp will ask you to pick the contact.</p>}
    </div>}
  </div></div>;
}

const decisionLabel: Record<string, string> = { interview: "Wants an interview", approve: "Approved — hired", decline: "Declined" };
/** What was sent to employers and what they answered. */
export function SentShortlists({ candidates, clients }: { candidates: Rec[]; clients: Rec[] }) {
  const qc = useQueryClient(); const list = useServerFn(listShortlists), del = useServerFn(deleteShortlist);
  const q = useQuery({ queryKey: ["hr-shortlists"], queryFn: () => list() });
  if (!q.data?.length) return null;
  const name = (id: string) => candidates.find((c) => c.id === id)?.name ?? "Removed candidate";
  return <section aria-label="Sent to employers" className={cn(card, "space-y-3")}>
    <p className="flex items-center gap-2 font-semibold"><Send aria-hidden="true" className="size-4" />Sent to employers</p>
    {q.data.map((l) => { const url = employerLink(l.token, l.customer_slug ?? String(clients.find((c) => c.id === l.client_id)?.name ?? "")); const expired = new Date(l.expires_at).getTime() < Date.now(); return <div key={l.id} className="border-t border-shop-line pt-3">
      <div className="grid gap-2 sm:flex sm:items-start sm:justify-between"><div className="min-w-0"><p className="truncate text-sm font-semibold">{l.title}</p><p className="text-xs text-shop-muted">{clients.find((c) => c.id === l.client_id)?.name ?? "No company chosen"} · {l.candidate_ids.length} candidate{l.candidate_ids.length === 1 ? "" : "s"} · sent {new Date(l.created_at).toLocaleDateString()}{expired ? " · link expired" : ""}</p></div>
        <div className="flex shrink-0 gap-1.5"><Button size="sm" variant="outline" asChild><a href={url} target="_blank" rel="noreferrer"><Eye className="size-4" />Preview</a></Button><Button size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(url).then(() => toast.success("Link copied"))}><Copy className="size-4" />Copy</Button><Button size="sm" variant="ghost" onClick={() => { if (confirm("Stop sharing this link? The employer will no longer be able to open it.")) void del({ data: { id: l.id } }).then(() => qc.invalidateQueries({ queryKey: ["hr-shortlists"] }), (e) => fail(e, "Could not stop sharing.")); }}>Stop sharing</Button></div></div>
      <ul className="mt-2 space-y-1 text-xs">{l.candidate_ids.map((id: string) => { const d = l.decisions.find((x) => x.candidate_id === id); return <li key={id}><span className="font-semibold">{name(id)}</span> — {d ? <span className={d.decision === "decline" ? "text-shop-muted" : "text-tier1"}>{decisionLabel[d.decision] ?? d.decision}{d.note ? `: “${d.note}”` : ""}</span> : <span className="text-shop-muted">No answer yet</span>}</li>; })}</ul>
    </div>; })}
  </section>;
}
