import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

interface EventRow {
  id: string;
  created_at: string;
  lead_id: string | null;
  stage: string;
  level: string;
  message: string;
  detail?: unknown;
}

interface LeadRow {
  id: string;
  created_at: string;
  company: string | null;
  email: string | null;
  channel: string;
  source: string | null;
  status: string;
  score: number;
  tier: number;
}

const levelTone: Record<string, string> = {
  info: "text-[var(--flux)]",
  warn: "text-tier2",
  error: "text-destructive",
};

function ago(iso: string) {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  return `${Math.round(s / 3600)}h ago`;
}

/**
 * Real-time monitor of the engine receiving data — every capture-page
 * submission and every stage callback as it lands.
 */
export function EngineMonitor() {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [tick, setTick] = useState(0);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const [e, l] = await Promise.all([
        supabase
          .from("engine_events")
          .select("id, created_at, lead_id, stage, level, message, detail")
          .order("created_at", { ascending: false })
          .limit(40),
        supabase
          .from("leads")
          .select("id, created_at, company, email, channel, source, status, score, tier")
          .order("created_at", { ascending: false })
          .limit(10),
      ]);
      if (cancelled) return;
      if (e.data) setEvents(e.data as EventRow[]);
      if (l.data) setLeads(l.data as LeadRow[]);
    };

    void load();

    const flash = () => {
      setPulse(true);
      window.setTimeout(() => setPulse(false), 900);
      void load();
    };

    const channel = supabase
      .channel("oasis-engine-monitor")
      .on("postgres_changes", { event: "*", schema: "public", table: "engine_events" }, flash)
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, flash)
      .subscribe();

    const poll = window.setInterval(() => {
      setTick((t) => t + 1);
      void load();
    }, 5000);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, []);

  const stats = useMemo(() => {
    const hourAgo = Date.now() - 3_600_000;
    const recent = leads.filter((l) => new Date(l.created_at).getTime() >= hourAgo).length;
    const last = events[0];
    return {
      recent,
      inFlight: leads.filter((l) => l.status !== "delivered").length,
      last: last ? ago(last.created_at) : "—",
      live: last ? Date.now() - new Date(last.created_at).getTime() < 120_000 : false,
    };
    // tick keeps the relative times fresh
  }, [events, leads, tick]);

  const lastLead = leads[0];
  const lastDispatch = events.find((e) => e.stage === "dispatch" && e.detail);

  return (
    <section className="flux relative overflow-hidden">
      <div className="flux-grid pointer-events-none absolute inset-0" />

      <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-[var(--flux-line)] px-5 py-3">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "size-1.5 rounded-full bg-[var(--flux)] text-[var(--flux)] transition-opacity",
              (pulse || stats.live) && "pulse-dot",
            )}
          />
          <h2 className="text-sm font-semibold tracking-tight text-[var(--flux-fg)]">
            Engine monitor — inbound in real time
          </h2>
        </div>
        <div className="tabular flex flex-wrap gap-5 text-[10px] uppercase tracking-[0.18em] text-[var(--flux-muted)]">
          <span>last hour · {String(stats.recent).padStart(2, "0")}</span>
          <span>in flight · {String(stats.inFlight).padStart(2, "0")}</span>
          <span>last signal · {stats.last}</span>
          <a
            href="/capture"
            target="_blank"
            rel="noreferrer"
            className="text-[var(--flux)] underline-offset-4 hover:underline"
          >
            open capture page
          </a>
        </div>
      </div>

      <div className="relative grid gap-0 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="border-b border-[var(--flux-line)] lg:border-b-0 lg:border-r">
          <div className="tabular border-b border-[var(--flux-line)] px-4 py-2 text-[10px] uppercase tracking-[0.16em] text-[var(--flux-muted)]">
            engine signal feed
          </div>
          <ul className="max-h-[320px] divide-y divide-[var(--flux-line)] overflow-y-auto">
            {events.length === 0 ? (
              <li className="tabular px-4 py-3 text-[11px] text-[var(--flux-muted)]">
                waiting for the first submission…
              </li>
            ) : (
              events.map((e) => (
                <li
                  key={e.id}
                  className="tabular row-in flex items-baseline gap-3 px-4 py-1.5 text-[11px] text-[var(--flux-fg)]"
                >
                  <span className="w-[68px] shrink-0 text-[var(--flux-muted)]">
                    {new Date(e.created_at).toLocaleTimeString()}
                  </span>
                  <span
                    className={cn(
                      "w-[76px] shrink-0 uppercase tracking-[0.14em]",
                      levelTone[e.level] ?? "text-[var(--flux-muted)]",
                    )}
                  >
                    {e.stage}
                  </span>
                  <span className="truncate">{e.message}</span>
                </li>
              ))
            )}
          </ul>
        </div>

        <div>
          <div className="tabular border-b border-[var(--flux-line)] px-4 py-2 text-[10px] uppercase tracking-[0.16em] text-[var(--flux-muted)]">
            latest payload received
          </div>
          {lastLead ? (
            <dl className="tabular space-y-1.5 px-4 py-3 text-[11px] text-[var(--flux-fg)]">
              {[
                ["lead", lastLead.company ?? lastLead.email ?? "—"],
                ["email", lastLead.email ?? "—"],
                ["source", lastLead.source ?? lastLead.channel],
                ["status", lastLead.status],
                ["score", lastLead.status === "captured" ? "pending" : String(lastLead.score)],
                ["tier", lastLead.status === "captured" ? "—" : String(lastLead.tier)],
                ["received", ago(lastLead.created_at)],
              ].map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-3">
                  <dt className="uppercase tracking-[0.14em] text-[var(--flux-muted)]">{k}</dt>
                  <dd className="max-w-[62%] truncate text-right">{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="tabular px-4 py-3 text-[11px] text-[var(--flux-muted)]">
              no leads received yet
            </p>
          )}

          <div className="tabular flex items-center justify-between gap-2 border-y border-[var(--flux-line)] px-4 py-2 text-[10px] uppercase tracking-[0.16em] text-[var(--flux-muted)]">
            <span>payload sent to engine</span>
            {lastDispatch ? (
              <span className={lastDispatch.level === "error" ? "text-destructive" : "text-[var(--flux)]"}>
                {lastDispatch.level === "error" ? "failed" : "sent"} · {ago(lastDispatch.created_at)}
              </span>
            ) : null}
          </div>
          {lastDispatch ? (
            <pre className="tabular max-h-[260px] overflow-auto px-4 py-3 text-[10px] leading-relaxed text-[var(--flux-fg)]">
              {JSON.stringify(lastDispatch.detail, null, 2)}
            </pre>
          ) : (
            <p className="tabular px-4 py-3 text-[11px] text-[var(--flux-muted)]">
              nothing dispatched yet — submit a lead on the capture page
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
