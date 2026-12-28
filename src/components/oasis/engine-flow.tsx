import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useConnections, type ConnectionKind } from "@/lib/oasis-connections";
import {
  eventFor,
  spawnPacket,
  type SimEvent,
  type SimPacket,
  type SimTier,
} from "@/lib/oasis-simulation";
import { cn } from "@/lib/utils";

type StageKey = ConnectionKind | "core";

const stages: {
  key: StageKey;
  index: string;
  title: string;
  sub: string;
  idle: string;
  stageIndex: number;
}[] = [
  { key: "source", index: "01", title: "Intake", sub: "inbound capture", idle: "awaiting link", stageIndex: 0 },
  { key: "core", index: "02", title: "Scoring core", sub: "hybrid model", idle: "standby", stageIndex: 1 },
  { key: "destination", index: "03", title: "Routing", sub: "tier dispatch", idle: "awaiting link", stageIndex: 2 },
  { key: "messaging", index: "04", title: "Delivery", sub: "outbound rails", idle: "awaiting link", stageIndex: 3 },
];

const tierClass: Record<SimTier, string> = {
  1: "bg-tier1",
  2: "bg-tier2",
  3: "bg-tier3",
};

const speeds = [
  { label: "×1", ms: 1400 },
  { label: "×2", ms: 700 },
  { label: "×4", ms: 350 },
];

function Conduit() {
  return (
    <svg
      className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <line x1="0" y1="50" x2="100" y2="50" className="flux-rail" />
      <line x1="0" y1="50" x2="100" y2="50" className="flux-rail-flow" />
      <line x1="0" y1="26" x2="100" y2="26" className="flux-rail-thin" />
      <line x1="0" y1="74" x2="100" y2="74" className="flux-rail-thin" />
    </svg>
  );
}

function Core({ live, mode }: { live: boolean; mode: string }) {
  return (
    <svg viewBox="0 0 120 120" className="mx-auto h-[104px] w-[104px]" aria-hidden="true">
      <circle cx="60" cy="60" r="54" className="flux-ring" />
      <circle cx="60" cy="60" r="42" className="flux-ring-dash" />
      <circle cx="60" cy="60" r="30" className="flux-ring" />
      {Array.from({ length: 24 }).map((_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return (
          <line
            key={i}
            x1={60 + Math.cos(a) * 46}
            y1={60 + Math.sin(a) * 46}
            x2={60 + Math.cos(a) * (i % 3 === 0 ? 52 : 49)}
            y2={60 + Math.sin(a) * (i % 3 === 0 ? 52 : 49)}
            className="flux-tick"
          />
        );
      })}
      <circle cx="60" cy="60" r={live ? 16 : 10} className={cn("flux-core", live && "flux-core-live")} />
      <text x="60" y="63" textAnchor="middle" className="flux-core-label">
        {mode}
      </text>
    </svg>
  );
}

function TransitLane({ packets, ms }: { packets: SimPacket[]; ms: number }) {
  const slots: Record<number, number> = {};
  return (
    <div className="relative mb-5 h-[112px] overflow-hidden border border-[var(--flux-line)] bg-[oklch(0.6_0.14_235_/_5%)]">
      <div className="pointer-events-none absolute inset-0 grid grid-cols-4">
        {stages.map((s) => (
          <div
            key={s.key}
            className="tabular border-r border-dashed border-[var(--flux-line)] px-2 py-1 text-[9px] uppercase tracking-[0.18em] text-[var(--flux-muted)] last:border-r-0"
          >
            {s.index} {s.title}
          </div>
        ))}
      </div>
      {packets.map((p) => {
        const row = (slots[p.stage] = (slots[p.stage] ?? -1) + 1);
        const exiting = p.stage > 3;
        return (
          <div
            key={p.id}
            className="absolute left-0 top-0 w-[24%] px-1.5"
            style={{
              transform: `translate3d(calc(${p.stage * 100}% + ${p.stage * 2}px), ${20 + Math.min(row, 3) * 22}px, 0)`,
              transition: `transform ${ms}ms cubic-bezier(0.35,0.9,0.3,1), opacity ${ms}ms linear`,
              opacity: exiting ? 0 : 1,
            }}
          >
            <div className="flux-chip tabular justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2">
                <span className={cn("size-1 rounded-full", tierClass[p.tier])} />
                <span className="truncate">{p.company}</span>
              </span>
              <span className="shrink-0 text-[10px] text-[var(--flux-muted)]">{p.ref}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}


export function EngineFlow() {
  const connections = useConnections();

  const [sim, setSim] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [packets, setPackets] = useState<SimPacket[]>([]);
  const [feed, setFeed] = useState<SimEvent[]>([]);
  const [delivered, setDelivered] = useState(0);
  const tick = useRef(0);
  const inFlightRef = useRef<SimPacket[]>([]);

  const grouped = useMemo(() => {
    const g: Record<ConnectionKind, string[]> = { source: [], destination: [], messaging: [] };
    for (const c of connections) g[c.kind]?.push(c.label);
    return g;
  }, [connections]);

  const reset = useCallback(() => {
    tick.current = 0;
    inFlightRef.current = [];
    setPackets([]);
    setFeed([]);
    setDelivered(0);
  }, []);

  useEffect(() => {
    if (!sim) return;
    const id = window.setInterval(() => {
      tick.current += 1;
      const events: SimEvent[] = [];
      const advanced: SimPacket[] = [];
      let done = 0;

      for (const p of inFlightRef.current) {
        const next = { ...p, stage: p.stage + 1 };
        if (next.stage > 4) continue;
        if (next.stage === 4) {
          done += 1;
          advanced.push(next);
          continue;
        }
        events.push(eventFor(next, next.stage));
        advanced.push(next);
      }


      // keep the pipeline visibly populated: one or two fresh captures per tick
      const spawns = advanced.length < 3 ? 2 : 1;
      for (let i = 0; i < spawns; i += 1) {
        const fresh = spawnPacket();
        events.push(eventFor(fresh, 0));
        advanced.push(fresh);
      }

      inFlightRef.current = advanced;
      setPackets(advanced);
      if (done) setDelivered((d) => d + done);
      if (events.length) setFeed((f) => [...events.reverse(), ...f].slice(0, 6));
    }, speeds[speed]!.ms);
    return () => window.clearInterval(id);
  }, [sim, speed]);

  const connected = connections.length > 0;
  const live = connected || sim;
  const linked = connections.length;
  const inFlight = packets.filter((p) => p.stage <= 3).length;

  return (
    <section className="flux relative overflow-hidden">
      <div className="flux-grid pointer-events-none absolute inset-0" />
      <div className="flux-scan pointer-events-none absolute inset-0" />

      <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-[var(--flux-line)] px-5 py-3">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "size-1.5 rounded-full",
              live ? "pulse-dot bg-[var(--flux)] text-[var(--flux)]" : "bg-[var(--flux-dim)]",
            )}
          />
          <h2 className="text-sm font-semibold tracking-tight text-[var(--flux-fg)]">
            Operating system — live workflow
          </h2>
          {sim ? (
            <span className="tabular border border-[var(--flux-line)] px-1.5 py-0.5 text-[10px] uppercase tracking-[0.16em] text-[var(--flux)]">
              simulation
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="tabular flex flex-wrap gap-5 text-[10px] uppercase tracking-[0.18em] text-[var(--flux-muted)]">
            <span>links · {String(linked).padStart(2, "0")}</span>
            <span>
              {sim ? `in flight · ${String(inFlight).padStart(2, "0")}` : `throughput · ${connected ? "1.84 s" : "—"}`}
            </span>
            <span>
              state ·{" "}
              {sim ? "simulating" : connected ? "streaming" : "awaiting first link"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {sim ? (
              <div className="tabular flex border border-[var(--flux-line)]">
                {speeds.map((s, i) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => setSpeed(i)}
                    className={cn(
                      "px-2 py-1 text-[10px] tracking-[0.12em] transition-colors",
                      speed === i
                        ? "bg-[oklch(0.6_0.14_235_/_28%)] text-[var(--flux-fg)]"
                        : "text-[var(--flux-muted)] hover:text-[var(--flux-fg)]",
                    )}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => {
                if (sim) {
                  setSim(false);
                  reset();
                } else {
                  reset();
                  setSim(true);
                }
              }}
              className="tabular border border-[var(--flux-line)] bg-[oklch(0.6_0.14_235_/_16%)] px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-[var(--flux-fg)] transition-colors hover:bg-[oklch(0.6_0.14_235_/_30%)]"
            >
              {sim ? "stop simulation" : "run simulation"}
            </button>
          </div>
        </div>
      </div>

      <div className="relative px-5 py-7">
        {sim ? <TransitLane packets={packets} ms={speeds[speed]!.ms} /> : null}
        <Conduit />
        <div className="relative grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

          {stages.map((s) => {
            const items = s.key === "core" ? [] : grouped[s.key as ConnectionKind];
            const atStage = packets.filter((p) => p.stage === s.stageIndex);
            const active = sim ? true : s.key === "core" ? connected : items.length > 0;
            return (
              <div
                key={s.key}
                className={cn("flux-node", active ? "flux-node-on" : "flux-node-off")}
              >
                <div className="flex items-baseline justify-between">
                  <span className="tabular text-[10px] tracking-[0.2em] text-[var(--flux-muted)]">
                    {s.index}
                  </span>
                  <span
                    className={cn(
                      "tabular text-[10px] uppercase tracking-[0.16em]",
                      active ? "text-[var(--flux)]" : "text-[var(--flux-muted)]",
                    )}
                  >
                    {sim
                      ? `${String(atStage.length).padStart(2, "0")} in stage`
                      : active
                        ? "online"
                        : s.idle}
                  </span>
                </div>

                <p className="mt-3 text-sm font-semibold tracking-tight text-[var(--flux-fg)]">
                  {s.title}
                </p>
                <p className="text-[11px] text-[var(--flux-muted)]">{s.sub}</p>

                {s.key === "core" ? (
                  <div className="mt-3">
                    <Core live={live} mode={sim ? "SIM" : connected ? "RUN" : "IDLE"} />
                  </div>
                ) : (
                  <ul className="mt-3 min-h-[104px] space-y-1.5">
                    {items.length === 0 && !sim ? (
                      <li className="tabular text-[11px] text-[var(--flux-muted)]">
                        no channel bound
                      </li>
                    ) : (
                      items.map((label) => (
                        <li key={label} className="flux-chip">
                          <span className="size-1 rounded-full bg-[var(--flux)]" />
                          <span className="truncate">{label}</span>
                        </li>
                      ))
                    )}
                  </ul>
                )}



              </div>
            );
          })}
        </div>

        {sim ? (
          <div className="relative mt-6 border border-[var(--flux-line)]">
            <div className="tabular flex flex-wrap items-center justify-between gap-3 border-b border-[var(--flux-line)] px-3 py-2 text-[10px] uppercase tracking-[0.16em] text-[var(--flux-muted)]">
              <span>simulated event feed</span>
              <span>
                delivered · {String(delivered).padStart(3, "0")} · synthetic data, no systems
                contacted
              </span>
            </div>
            <ul className="divide-y divide-[var(--flux-line)]">
              {feed.length === 0 ? (
                <li className="tabular px-3 py-2 text-[11px] text-[var(--flux-muted)]">
                  priming pipeline…
                </li>
              ) : (
                feed.map((e) => (
                  <li
                    key={e.id}
                    className="tabular row-in flex items-center gap-3 px-3 py-1.5 text-[11px] text-[var(--flux-fg)]"
                  >
                    <span className={cn("size-1 shrink-0 rounded-full", tierClass[e.tier])} />
                    <span className="text-[var(--flux-muted)]">{e.ref}</span>
                    <span className="truncate">{e.text}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        ) : null}

        <p className="tabular relative mt-6 text-[10px] uppercase tracking-[0.18em] text-[var(--flux-muted)]">
          {sim
            ? "simulation mode · synthetic leads · intake → scoring → routing → delivery"
            : connected
              ? "signal path locked · intake → scoring → routing → delivery"
              : "connect an integration in setup — or run the simulation to preview lead movement"}
        </p>
      </div>
    </section>
  );
}
