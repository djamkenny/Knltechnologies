import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

type LeadRow = {
  id: string;
  created_at: string;
  company: string | null;
  email: string | null;
  status: string;
  score: number;
  tier: number;
  routed_to: string | null;
};

type EventRow = {
  id: string;
  created_at: string;
  lead_id: string | null;
  stage: string;
  level: string;
  message: string;
};

const stages = [
  { key: "captured", index: "01", title: "Intake", sub: "landing page capture" },
  { key: "scored", index: "02", title: "Scoring", sub: "hybrid model" },
  { key: "routed", index: "03", title: "Routing", sub: "tier dispatch" },
  { key: "delivered", index: "04", title: "Delivery", sub: "outbound rails" },
];

const tierClass: Record<number, string> = {
  1: "bg-tier1",
  2: "bg-tier2",
  3: "bg-tier3",
};

function stageIndex(status: string) {
  const i = stages.findIndex((s) => s.key === status);
  return i < 0 ? 0 : i;
}

export function LiveFlow({ highlightId }: { highlightId?: string | null }) {
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const [l, e] = await Promise.all([
        supabase
          .from("leads")
          .select("id, created_at, company, email, status, score, tier, routed_to")
          .order("created_at", { ascending: false })
          .limit(8),
        supabase
          .from("engine_events")
          .select("id, created_at, lead_id, stage, level, message")
          .order("created_at", { ascending: false })
          .limit(8),
      ]);
      if (cancelled) return;
      if (l.data) setLeads(l.data as LeadRow[]);
      if (e.data) setEvents(e.data as EventRow[]);
    };

    void load();

    const channel = supabase
      .channel("oasis-live-flow")
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, () => void load())
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "engine_events" },
        () => void load(),
      )
      .subscribe();

    const poll = window.setInterval(() => void load(), 4000);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, []);

  const inFlight = useMemo(() => leads.filter((l) => l.status !== "delivered").length, [leads]);
  const rows = useMemo(() => leads.slice(0, 5), [leads]);

  return (
    <section className="flux relative overflow-hidden">
      <div className="flux-grid pointer-events-none absolute inset-0" />
      <div className="flux-scan pointer-events-none absolute inset-0" />

      <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-[var(--flux-line)] px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="pulse-dot size-1.5 rounded-full bg-[var(--flux)] text-[var(--flux)]" />
          <h2 className="text-sm font-semibold tracking-tight text-[var(--flux-fg)]">
            Live data flow — real submissions
          </h2>
        </div>
        <div className="tabular flex flex-wrap gap-5 text-[10px] uppercase tracking-[0.18em] text-[var(--flux-muted)]">
          <span>tracked · {String(leads.length).padStart(2, "0")}</span>
          <span>in flight · {String(inFlight).padStart(2, "0")}</span>
          <span>state · {inFlight ? "moving" : "idle"}</span>
        </div>
      </div>

      <div className="relative px-5 py-6">
        <div className="relative mb-5 overflow-hidden border border-[var(--flux-line)] bg-[oklch(0.6_0.14_235_/_5%)]">
          <div className="grid grid-cols-4">
            {stages.map((s) => (
              <div
                key={s.key}
                className="tabular border-r border-dashed border-[var(--flux-line)] px-2 py-1 text-[9px] uppercase tracking-[0.18em] text-[var(--flux-muted)] last:border-r-0"
              >
                {s.index} {s.title}
              </div>
            ))}
          </div>

          <div className="relative h-[136px]">
            {rows.length === 0 ? (
              <p className="tabular absolute inset-0 flex items-center justify-center text-[11px] uppercase tracking-[0.18em] text-[var(--flux-muted)]">
                awaiting first submission
              </p>
            ) : null}
            {rows.map((l, i) => {
              const idx = stageIndex(l.status);
              const hot = highlightId === l.id;
              return (
                <div
                  key={l.id}
                  className="absolute left-0 top-0 w-[25%] px-1.5"
                  style={{
                    transform: `translate3d(${idx * 100}%, ${8 + i * 25}px, 0)`,
                    transition: "transform 900ms cubic-bezier(0.35,0.9,0.3,1)",
                  }}
                >
                  <div
                    className={cn(
                      "flux-chip tabular justify-between gap-2",
                      hot && "ring-1 ring-[var(--flux)]",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className={cn("size-1 rounded-full", tierClass[l.tier] ?? "bg-tier3")} />
                      <span className="truncate">{l.company ?? l.email ?? "lead"}</span>
                    </span>
                    <span className="shrink-0 text-[10px] text-[var(--flux-muted)]">
                      {l.status === "captured" ? "—" : l.score}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stages.map((s) => {
            const at = leads.filter((l) => l.status === s.key).length;
            return (
              <div key={s.key} className={cn("flux-node", at > 0 ? "flux-node-on" : "flux-node-off")}>
                <div className="flex items-baseline justify-between">
                  <span className="tabular text-[10px] tracking-[0.2em] text-[var(--flux-muted)]">
                    {s.index}
                  </span>
                  <span className="tabular text-[10px] uppercase tracking-[0.16em] text-[var(--flux)]">
                    {String(at).padStart(2, "0")} in stage
                  </span>
                </div>
                <p className="mt-3 text-sm font-semibold tracking-tight text-[var(--flux-fg)]">
                  {s.title}
                </p>
                <p className="text-[11px] text-[var(--flux-muted)]">{s.sub}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-5 border border-[var(--flux-line)]">
          <div className="tabular border-b border-[var(--flux-line)] px-3 py-2 text-[10px] uppercase tracking-[0.16em] text-[var(--flux-muted)]">
            engine event log · live
          </div>
          <ul className="divide-y divide-[var(--flux-line)]">
            {events.length === 0 ? (
              <li className="tabular px-3 py-2 text-[11px] text-[var(--flux-muted)]">
                no events yet
              </li>
            ) : (
              events.map((e) => (
                <li
                  key={e.id}
                  className="tabular row-in flex items-center gap-3 px-3 py-1.5 text-[11px] text-[var(--flux-fg)]"
                >
                  <span className="text-[var(--flux-muted)]">
                    {new Date(e.created_at).toLocaleTimeString()}
                  </span>
                  <span className="text-[var(--flux-muted)]">{e.stage}</span>
                  <span className="truncate">{e.message}</span>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
    </section>
  );
}
