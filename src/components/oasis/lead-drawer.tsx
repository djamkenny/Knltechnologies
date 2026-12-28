import { useState } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { TierBadge } from "./tier-badge";
import { advanceLead } from "@/lib/engine.functions";
import type { LeadView } from "@/lib/oasis-live";
import { cn } from "@/lib/utils";

const accentBar = { 1: "bg-tier1", 2: "bg-tier2", 3: "bg-tier3" } as const;

const stages = ["captured", "scored", "routed", "delivered"] as const;

function ScoreRail({
  label,
  value,
  max,
  tone,
}: {
  label: string;
  value: number;
  max: number;
  tone: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
        <span className="tabular text-sm text-foreground">
          {value}
          <span className="text-muted-foreground"> / {max}</span>
        </span>
      </div>
      <div className="h-[3px] w-full bg-accent">
        <div className={cn("h-full transition-all", tone)} style={{ width: `${(value / max) * 100}%` }} />
      </div>
    </div>
  );
}

export function LeadDrawer({
  lead,
  open,
  onOpenChange,
}: {
  lead: LeadView | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [running, setRunning] = useState(false);
  const advance = useServerFn(advanceLead);
  if (!lead) return null;

  const stageIndex = stages.indexOf(lead.status as (typeof stages)[number]);

  const step = async () => {
    setRunning(true);
    try {
      const res = await advance({ data: { lead_id: lead.id } });
      toast.success(`${lead.ref} · ${res.status}`, {
        description: res.done
          ? "Lead has reached the end of the pipeline"
          : "Advanced one stage through the engine",
      });
    } catch (err) {
      toast.error("Could not advance lead", { description: (err as Error).message });
    } finally {
      setRunning(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 border-l border-border bg-surface p-0 sm:max-w-xl"
      >
        <SheetHeader className="space-y-0 border-b border-border p-6 text-left">
          <div className="flex items-center gap-3">
            <span className="tabular text-[11px] tracking-[0.14em] text-muted-foreground">
              {lead.ref}
            </span>
            <TierBadge tier={lead.tier} />
          </div>
          <SheetTitle className="mt-3 text-xl font-semibold tracking-tight">{lead.name}</SheetTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            {lead.company} · {lead.channel}
          </p>
          <p className="tabular mt-0.5 text-xs text-muted-foreground/70">{lead.email}</p>
        </SheetHeader>

        <div className="flex-1 space-y-8 overflow-y-auto p-6">
          <div className="flex items-end justify-between border-b border-border pb-6">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                Total score
              </p>
              <p className="tabular mt-2 text-4xl font-semibold leading-none tracking-tight">
                {lead.status === "captured" ? "—" : lead.score}
                <span className="text-lg font-normal text-muted-foreground"> / 100</span>
              </p>
            </div>
            <dl className="space-y-1 text-right text-xs text-muted-foreground">
              <div>
                <dt className="inline">Source · </dt>
                <dd className="inline text-foreground">{lead.source}</dd>
              </div>
              <div>
                <dt className="inline">Routed to · </dt>
                <dd className="inline text-foreground">{lead.routedTo ?? "pending"}</dd>
              </div>
              <div>
                <dt className="inline">Speed-to-lead · </dt>
                <dd className="tabular inline text-foreground">
                  {lead.speedMs !== null ? `${(lead.speedMs / 1000).toFixed(1)}s` : "in flight"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <ScoreRail
              label="Intent score"
              value={lead.status === "captured" ? 0 : lead.score}
              max={100}
              tone={accentBar[lead.tier]}
            />
            <div className="space-y-2">
              <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                Pipeline stage
              </span>
              <div className="flex gap-1">
                {stages.map((s, i) => (
                  <span
                    key={s}
                    title={s}
                    className={cn(
                      "h-[3px] flex-1",
                      i <= stageIndex ? accentBar[lead.tier] : "bg-accent",
                    )}
                  />
                ))}
              </div>
              <p className="tabular text-[11px] text-muted-foreground">{lead.status}</p>
            </div>
          </div>

          <div className="border border-border bg-card/60 p-5">
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              Scoring reasoning
            </p>
            {lead.reasoning.length ? (
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-foreground/90">
                {lead.reasoning.map((r) => (
                  <li key={r} className="flex gap-2">
                    <span className="text-muted-foreground">·</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                Not scored yet — reasoning appears once the engine evaluates this lead.
              </p>
            )}
            <div className="tabular mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-border pt-3 text-[11px] text-muted-foreground">
              <span>tier {lead.tier}</span>
              <span>received {lead.receivedAt}</span>
            </div>
          </div>

          <Accordion type="single" collapsible className="border border-border">
            <AccordionItem value="payload" className="border-b-0">
              <AccordionTrigger className="px-4 text-xs uppercase tracking-[0.14em] text-muted-foreground hover:no-underline">
                Raw payload
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <pre className="max-h-80 overflow-auto bg-background p-4 font-mono text-[11px] leading-relaxed text-muted-foreground">
                  {JSON.stringify(
                    {
                      lead_id: lead.id,
                      channel: lead.channel,
                      source: lead.source,
                      email: lead.email,
                      phone: lead.phone,
                      status: lead.status,
                      score: lead.score,
                      tier: lead.tier,
                      routed_to: lead.routedTo,
                      payload: lead.payload,
                    },
                    null,
                    2,
                  )}
                </pre>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>

        <div className="flex items-center gap-3 border-t border-border bg-card/40 p-4">
          <Button
            onClick={() => void step()}
            disabled={running || lead.status === "delivered" || lead.status === "error"}
            className="flex-1"
          >
            {running
              ? "Running engine step…"
              : lead.status === "delivered"
                ? "Pipeline complete"
                : "Advance one pipeline stage"}
          </Button>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
