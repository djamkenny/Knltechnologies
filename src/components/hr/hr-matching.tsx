import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Building2, MapPin, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Rec } from "@/lib/recruit.functions";
import { setAutoScreening } from "@/lib/hr-matching.functions";
import { screenCandidates } from "@/lib/hr-shortlist.functions";
import { groupByLocation, matchCandidates, matchCompanies, type Match } from "@/lib/hr-matching";

const card = "rounded-lg border border-shop-line bg-shop-surface p-3 sm:p-4";
const tag = "inline-block rounded-full border border-shop-line px-2 py-0.5 text-[11px] font-semibold";
export type Screening = { system: boolean; ai: boolean; owner: boolean; agency: boolean };
export const screeningOf = (s: Screening | undefined): Screening => s ?? { system: true, ai: false, owner: false, agency: false };

function Score({ m }: { m: Match }) {
  const tone = m.score >= 75 ? "border-tier1/40 bg-tier1/10 text-tier1" : m.score >= 50 ? "border-tier2/40 bg-tier2/10 text-tier2" : "border-shop-line text-shop-muted";
  return <span className={cn("shrink-0 rounded-md border px-2 py-1 text-sm font-bold tabular-nums", tone)} aria-label={`System fit ${m.score}%`}>{m.score}%</span>;
}
function Reasons({ m }: { m: Match }) {
  const total = m.met.length + m.missing.length;
  return <>
    <div className="mt-1.5 flex flex-wrap gap-1">
      <span className={tag}>{m.applied ? "Applied for this job" : `Job type: ${m.category}`}</span>
      {m.locationMatch !== null && <span className={tag}>{m.locationMatch ? "Location matches" : "Different location"}</span>}
      {total > 0 && <span className={tag}>{m.met.length} of {total} requirements met</span>}
      {m.aiScore !== null && <span className={tag}>AI score {m.aiScore}</span>}
    </div>
    {m.missing.length > 0 && <p className="mt-1 text-xs text-shop-muted">Not shown in the application: {m.missing.join("; ")}</p>}
  </>;
}
const Off = () => <p className="rounded-md border border-dashed border-shop-line p-3 text-sm text-shop-muted">System auto-screening is off, so matches are not shown. The agency owner can turn it on under Candidates.</p>;

/** Shown on a candidate's record: every open vacancy their application falls under. */
export function MatchingCompanies({ candidate, jobs, clients, on }: { candidate: Rec; jobs: Rec[]; clients: Rec[]; on: boolean }) {
  const list = on ? matchCompanies(candidate, jobs, clients) : [];
  return <section aria-label="Matching companies" className="mb-4 rounded-lg border border-shop-line p-3">
    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-shop-muted">Matching companies</p>
    {!on ? <Off /> : !list.length ? <p className="text-sm text-shop-muted">No open vacancy matches this candidate's job type yet. Set their job type, or add a job order in that category.</p>
      : <ul className="space-y-2">{list.map((m) => <li key={m.jobId} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-md border border-shop-line p-2.5">
        <div className="min-w-0"><p className="font-semibold">{m.company}</p><p className="text-xs text-shop-muted">{m.jobTitle}{m.location ? ` · ${m.location}` : ""}</p><Reasons m={m} /></div><Score m={m} /></li>)}</ul>}
  </section>;
}

/** Shown on a company's record: applicants who fit its open vacancies and requirements. */
export function MatchingCandidates({ client, jobs, candidates, on }: { client: Rec; jobs: Rec[]; candidates: Rec[]; on: boolean }) {
  const list = on ? matchCandidates(client, jobs, candidates) : [];
  return <section aria-label="Matching candidates" className="mt-5">
    <h3 className="font-semibold">Matching candidates</h3>
    <p className="mb-2 text-xs text-shop-muted">Applicants whose job type fits this company's open vacancies, checked against its location and requirements.</p>
    {!on ? <Off /> : !list.length ? <p className="text-sm text-shop-muted">No matching applicants yet. Add an open job order with a job category for this company.</p>
      : <ul className="space-y-2">{list.map((m) => <li key={m.candidateId} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-md border border-shop-line p-2.5">
        <div className="min-w-0"><p className="font-semibold">{m.name}</p><p className="text-xs text-shop-muted">For {m.jobTitle}</p><Reasons m={m} /></div><Score m={m} /></li>)}</ul>}
  </section>;
}

/** Companies and the candidates who want to work there, location by location. */
export function LocationBoard({ clients, jobs, candidates, on, onCompany }: { clients: Rec[]; jobs: Rec[]; candidates: Rec[]; on: boolean; onCompany: (c: Rec) => void }) {
  if (!on) return <Off />;
  const groups = groupByLocation(clients, jobs, candidates);
  if (!groups.length) return <p className="rounded-lg border border-dashed border-shop-line p-6 text-center text-sm text-shop-muted">Add a location to your companies, and a preferred work location to candidates, to see them grouped here.</p>;
  return <div className="space-y-3">{groups.map((g) => <section key={g.location} aria-label={`Location ${g.location}`} className={card}>
    <h3 className="flex items-center gap-2 font-shop-display text-lg font-bold"><MapPin aria-hidden="true" className="size-4 shrink-0" />{g.location}</h3>
    <div className="mt-3 grid gap-4 lg:grid-cols-2">
      <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-shop-muted">Companies ({g.companies.length})</p>
        {g.companies.length ? <ul className="mt-2 space-y-2">{g.companies.map(({ client, categories, openJobs }) => <li key={client.id} className="rounded-md border border-shop-line p-2.5">
          <button className="flex items-center gap-2 text-left font-semibold underline decoration-shop-line underline-offset-4" onClick={() => onCompany(client as Rec)}><Building2 aria-hidden="true" className="size-4 shrink-0" />{client.name}</button>
          <p className="mt-1 text-xs text-shop-muted">{openJobs ? `${openJobs} open job order${openJobs === 1 ? "" : "s"}` : "No open job orders"}{categories.length ? ` · needs ${categories.join(", ")}` : ""}</p></li>)}</ul>
          : <p className="mt-2 text-sm text-shop-muted">No company here yet.</p>}</div>
      <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-shop-muted">Candidates by job type ({g.byCategory.reduce((n, x) => n + x.candidates.length, 0)})</p>
        {g.byCategory.length ? <ul className="mt-2 space-y-2">{g.byCategory.map((x) => <li key={x.category} aria-label={`${x.category} in ${g.location}`} className="rounded-md border border-shop-line p-2.5">
          <p className="text-sm font-semibold">{x.category} <span className="tabular-nums text-shop-muted">({x.candidates.length})</span></p><p className="mt-1 text-sm text-shop-muted">{x.candidates.map((c) => c.name).join(", ")}</p></li>)}</ul>
          : <p className="mt-2 text-sm text-shop-muted">No candidate prefers this location yet.</p>}</div>
    </div>
  </section>)}</div>;
}

/** Two switches: free system screening and paid AI screening of new applicants. */
export function AutoScreeningPanel({ screening, aiActive, candidates }: { screening: Screening; aiActive: boolean; candidates: Rec[] }) {
  const qc = useQueryClient();
  const save = useServerFn(setAutoScreening), screen = useServerFn(screenCandidates);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const ran = useRef(false);
  const aiOn = screening.ai && aiActive;
  const waiting = candidates.filter((c) => c.ai_score == null && (c.stage || "new") === "new").map((c) => c.id as string).slice(0, 30);
  const key = waiting.join(",");
  useEffect(() => {
    if (!aiOn || ran.current || !key) return;
    ran.current = true;
    const ids = key.split(",");
    void (async () => {
      let done = 0;
      try { for (let i = 0; i < ids.length; i += 6) { setProgress(`AI is screening new applicants: ${done} of ${ids.length}…`); done += (await screen({ data: { ids: ids.slice(i, i + 6) } })).screened; await qc.invalidateQueries({ queryKey: ["recruit"] }); } if (done) toast.success(`AI auto-screened ${done} new applicant${done === 1 ? "" : "s"}.`); }
      catch (e) { toast.error(e instanceof Error ? e.message : "AI auto-screening could not finish."); }
      setProgress(null);
    })();
  }, [aiOn, key, qc, screen]);
  if (!screening.agency) return null;
  const set = async (patch: { system?: boolean; ai?: boolean }) => { setBusy(true); try { await save({ data: patch }); await qc.invalidateQueries({ queryKey: ["recruit"] }); toast.success("Screening setting saved"); } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save"); } setBusy(false); };
  const row = (name: string, text: string, checked: boolean, disabled: boolean, onChange: (v: boolean) => void) => <label className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-shop-line p-3">
    <span className="min-w-0"><span className="block text-sm font-semibold">{name}</span><span className="block text-xs text-shop-muted">{text}</span></span>
    <input type="checkbox" role="switch" aria-label={name} className="size-5 shrink-0" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /></label>;
  return <section aria-label="Automatic screening" className={cn(card, "space-y-2")}>
    <p className="flex items-center gap-2 font-semibold"><SlidersHorizontal aria-hidden="true" className="size-4 shrink-0" />Automatic screening</p>
    <div className="grid gap-2 md:grid-cols-2">
      {row("System auto-screening", "Free. Groups every applicant by job type and preferred location, and checks each company's requirements.", screening.system, busy || !screening.owner, (v) => void set({ system: v }))}
      {row("AI auto-screening", aiActive ? "AI reads each new application and CV and scores it as soon as it arrives." : "Needs the AI Screening add-on.", aiOn, busy || !screening.owner || !aiActive, (v) => void set({ ai: v }))}
    </div>
    {!screening.owner && <p className="text-xs text-shop-muted">Only the agency owner can change these switches.</p>}
    {progress && <p role="status" className="text-xs text-shop-muted">{progress}</p>}
  </section>;
}
