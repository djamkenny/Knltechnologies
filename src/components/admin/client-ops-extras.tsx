import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { applyCampaignTemplate, getClientReport } from "@/lib/agency-ops.functions";
import { CAMPAIGN_TEMPLATES } from "@/lib/campaign-templates";
import { cn } from "@/lib/utils";

const lbl = "text-[10px] uppercase tracking-[0.16em] text-muted-foreground";
const field = "min-w-0 border border-border bg-background px-2 py-1.5 text-sm";
const day = (d: Date) => d.toISOString().slice(0, 10);

export function TemplateLoader({ partnerId, team, onDone }: { partnerId: string; team: { id: string; name: string }[]; onDone: () => void }) {
  const apply = useServerFn(applyCampaignTemplate);
  const [tpl, setTpl] = useState(CAMPAIGN_TEMPLATES[0]!.id);
  const [who, setWho] = useState("");
  const [start, setStart] = useState(day(new Date()));
  const chosen = CAMPAIGN_TEMPLATES.find((t) => t.id === tpl)!;
  return (
    <div className="mb-4 border border-border bg-muted/20 p-3">
      <p className={lbl}>Load campaign template</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
        <select className={field} value={tpl} onChange={(e) => setTpl(e.target.value)}>{CAMPAIGN_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.tasks.length} tasks)</option>)}</select>
        <select className={field} value={who} onChange={(e) => setWho(e.target.value)}><option value="">Unassigned</option>{team.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}</select>
        <input type="date" className={field} value={start} onChange={(e) => setStart(e.target.value)} />
        <button className="border border-foreground bg-foreground px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] text-background" onClick={() => void apply({ data: { partner_id: partnerId, template: tpl, start, assignee: who || null } }).then((r) => { toast.success(`${r.count} tasks added`); onDone(); }, (e) => toast.error(e instanceof Error ? e.message : "Failed"))}>Load</button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{chosen.summary}</p>
    </div>
  );
}

export function ClientReport({ partnerId }: { partnerId: string }) {
  const get = useServerFn(getClientReport);
  const [range, setRange] = useState({ from: day(new Date(Date.now() - 6 * 86_400_000)), to: day(new Date()) });
  const { data, isLoading } = useQuery({ queryKey: ["client-report", partnerId, range], queryFn: () => get({ data: { partner_id: partnerId, ...range } }) });
  return (
    <div className="p-4">
      <div className="mb-4 flex flex-wrap items-end gap-2 print:hidden">
        <label><span className={lbl}>From</span><input type="date" className={cn(field, "mt-1 block")} value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></label>
        <label><span className={lbl}>To</span><input type="date" className={cn(field, "mt-1 block")} value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></label>
        <button className="border border-foreground bg-foreground px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] text-background" onClick={() => window.print()}>Print / save PDF</button>
      </div>
      {isLoading || !data ? <p className="text-sm text-muted-foreground">Building report…</p> : (
        <article id="client-report" className="border border-border p-5">
          <p className={lbl}>KnL Technologies · Progress report</p>
          <h3 className="mt-1 text-lg font-semibold">{data.client}</h3>
          <p className="tabular text-xs text-muted-foreground">{data.from} → {data.to}</p>
          <div className="mt-4 grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4">
            {[["Delivered", data.delivered.length], ["In progress", data.inProgress], ["Client calls made", data.calls], ["Work screenshots", data.screenshots]].map(([k, v]) => (
              <div key={k} className="bg-background p-3"><p className={lbl}>{k}</p><p className="tabular mt-1 text-2xl">{v}</p></div>
            ))}
          </div>
          <p className={cn(lbl, "mt-5")}>Completed work</p>
          {data.delivered.length === 0 ? <p className="mt-1 text-sm text-muted-foreground">Nothing signed off in this period.</p> : (
            <ul className="mt-1 divide-y divide-border border border-border">
              {data.delivered.map((t, i) => <li key={i} className="flex justify-between gap-2 px-3 py-2 text-sm"><span>{t.title}</span><span className="tabular shrink-0 text-muted-foreground">{t.category.replace(/_/g, " ")} · {t.date}</span></li>)}
            </ul>
          )}
          {data.links.length > 0 && (<>
            <p className={cn(lbl, "mt-5")}>Live posts & links</p>
            <ul className="mt-1 space-y-1 text-sm">{data.links.map((l, i) => <li key={i} className="break-all"><a href={l} target="_blank" rel="noreferrer" className="underline">{l}</a></li>)}</ul>
          </>)}
        </article>
      )}
    </div>
  );
}
