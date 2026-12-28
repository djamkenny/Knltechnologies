import { useState, type CSSProperties } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { respondSharedShortlist, type getSharedShortlist } from "@/lib/hr-shortlist.functions";
import { profileFacts } from "@/lib/recruit";

export type SharedShortlistData = NonNullable<Awaited<ReturnType<typeof getSharedShortlist>>>;
type Decision = "interview" | "approve" | "decline";
const choices: { key: Decision; label: string; done: string }[] = [
  { key: "interview", label: "Interview", done: "You asked to interview" }, { key: "approve", label: "Approve & hire", done: "You approved and hired" }, { key: "decline", label: "Decline", done: "You declined" },
];
function onColor(hex: string) { const n = parseInt(hex.slice(1), 16); const l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; return l > 0.6 ? "#111111" : "#ffffff"; }

/** The employer's page: profiles only, and one answer per candidate that can be changed. */
export function SharedShortlist({ token, data }: { token: string; data: SharedShortlistData }) {
  const respond = useServerFn(respondSharedShortlist);
  const [answers, setAnswers] = useState<Record<string, { decision: Decision; note: string }>>(() => Object.fromEntries(data.decisions.map((d) => [d.candidate_id, { decision: d.decision, note: d.note ?? "" }])));
  const [notes, setNotes] = useState<Record<string, string>>(() => Object.fromEntries(data.decisions.map((d) => [d.candidate_id, d.note ?? ""])));
  const [busy, setBusy] = useState<string | null>(null); const [error, setError] = useState("");
  const answer = async (id: string, decision: Decision) => {
    setBusy(id); setError("");
    try { const note = notes[id] ?? ""; const r = await respond({ data: { token, candidate_id: id, decision, note } }); if (r.ok) setAnswers((a) => ({ ...a, [id]: { decision, note } })); else setError(r.error); }
    catch { setError("Could not send your answer. Please check your connection and try again."); }
    setBusy(null);
  };
  const color = data.agency.color && /^#[0-9a-f]{6}$/i.test(data.agency.color) ? data.agency.color : null;
  return <main style={color ? ({ "--shop-coral": color, "--shop-on-coral": onColor(color) } as CSSProperties) : undefined} className="min-h-screen bg-shop-soft px-3 py-6 text-foreground sm:px-6">
    <div className="mx-auto max-w-5xl">
      <header className="flex items-center gap-3">{data.agency.logo && <img src={data.agency.logo} alt="" className="size-12 shrink-0 rounded-md border border-shop-line bg-white object-contain" />}<div className="min-w-0"><p className="truncate font-shop-display text-lg font-bold">{data.agency.name}</p>{data.agency.tagline && <p className="truncate text-xs text-shop-muted">{data.agency.tagline}</p>}</div></header>
      <h1 className="mt-6 font-shop-display text-2xl font-bold sm:text-3xl">{data.title}</h1>
      <p className="mt-1 text-sm text-shop-muted">{data.candidates.length} shortlisted candidate{data.candidates.length === 1 ? "" : "s"}{data.job ? ` for ${data.job}` : ""}. Tell us who you would like to interview, hire or decline.</p>
      {data.note && <p className="mt-3 whitespace-pre-wrap rounded-lg border border-shop-line bg-shop-surface p-3 text-sm">{data.note}</p>}
      {error && <p role="alert" className="mt-3 rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p>}
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.candidates.map((c) => { const mine = answers[c.id]; const facts = profileFacts(c); return <article key={c.id} aria-label={`Profile of ${c.name}`} className="flex flex-col overflow-hidden rounded-lg border border-shop-line bg-shop-surface">
        {c.photo ? <img src={c.photo} alt={`Photo of ${c.name}`} loading="lazy" className="aspect-[4/3] w-full object-cover" /> : <span aria-hidden="true" className="grid aspect-[4/3] w-full place-items-center bg-shop-soft font-shop-display text-3xl font-bold text-shop-muted">{c.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>}
        <div className="flex flex-1 flex-col gap-2 p-4">
          <h2 className="font-shop-display text-lg font-bold">{c.name}</h2>
          {facts.length > 0 && <p className="text-sm">{facts.join(" · ")}</p>}
          {c.skills && <div><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-shop-muted">Skills</p><p className="whitespace-pre-wrap text-sm">{c.skills}</p></div>}
          {c.experience && <div><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-shop-muted">Experience</p><p className="whitespace-pre-wrap text-sm">{c.experience}</p></div>}
          <div className="mt-auto space-y-2 pt-2">
            {mine && <p className="flex items-center gap-1.5 text-sm font-semibold"><Check aria-hidden="true" className="size-4" />{choices.find((x) => x.key === mine.decision)?.done} {c.name}</p>}
            <input aria-label={`Note about ${c.name}`} placeholder="Add a note (optional)" maxLength={500} className="h-10 w-full rounded-md border border-shop-line bg-shop-surface px-3 text-sm" value={notes[c.id] ?? ""} onChange={(e) => setNotes({ ...notes, [c.id]: e.target.value })} />
            <div className="grid grid-cols-3 gap-1.5">{choices.map((x) => <Button key={x.key} size="sm" disabled={busy === c.id || (mine?.decision === "approve" && x.key !== "approve")} aria-label={`${x.label} ${c.name}`} aria-pressed={mine?.decision === x.key} variant={mine?.decision === x.key ? "default" : "outline"} className={cn(mine?.decision === x.key && "bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90")} onClick={() => void answer(c.id, x.key)}>{x.label}</Button>)}</div>
          </div>
        </div>
      </article>; })}</div>
      <p className="mt-6 text-center text-xs text-shop-muted">Your answers go straight to {data.agency.name}. You can change an answer while this link is open. Once a candidate is hired, contact the agency to change that decision.</p>
    </div>
  </main>;
}
