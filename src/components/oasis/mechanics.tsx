import { cn } from "@/lib/utils";
import type {
  ChannelStat,
  CohortPoint,
  CompassVector,
  ExceptionItem,
  QueueStat,
  RailMetric,
  ScoreBand,
  Tier,
} from "@/lib/oasis-live";

/* ---------- shared chrome ---------- */

export function SectionLabel({ index, title, note }: { index: string; title: string; note?: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="tabular text-[11px] font-medium text-muted-foreground">({index})</span>
      <h2 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-foreground">{title}</h2>
      {note ? <span className="ml-auto text-[11px] text-muted-foreground">{note}</span> : null}
    </div>
  );
}

const tierColor = (tier: Tier) =>
  tier === 1 ? "var(--tier1)" : tier === 2 ? "var(--tier2)" : "var(--tier3)";

function Empty({ label }: { label: string }) {
  return <p className="py-8 text-center text-[11px] text-muted-foreground">{label}</p>;
}

/* ---------- (top) metric rail ---------- */

export function MetricRail({ metrics }: { metrics: RailMetric[] }) {
  return (
    <section className="panel grid grid-cols-1 divide-y divide-border sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
      {metrics.map((m) => (
        <div key={m.label} className="px-5 py-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            {m.label}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular text-[26px] font-semibold leading-none tracking-tight">
              {m.value}
            </span>
            <span className="tabular text-[11px] text-tier1">{m.delta}</span>
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">{m.caption}</p>
        </div>
      ))}
    </section>
  );
}

/* ---------- (a) channel distribution ---------- */

export function ChannelDistribution({ channels }: { channels: ChannelStat[] }) {
  const best = [...channels].sort((a, b) => b.quality - a.quality)[0];
  const worst = [...channels].sort((a, b) => a.quality - b.quality)[0];

  return (
    <div className="panel flex flex-col p-5">
      <SectionLabel index="a" title="Channel distribution" />
      <p className="mt-1 text-[11px] text-muted-foreground">Inbound volume and mean score per source</p>

      <div className="mt-5 flex-1 space-y-4">
        {channels.length === 0 ? (
          <Empty label="no inbound channels recorded yet" />
        ) : (
          channels.map((c) => (
            <div key={c.channel} className="grid grid-cols-[14px_1fr_54px_36px] items-center gap-3">
              <span className="tabular text-[11px] text-muted-foreground">{c.rank}</span>
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[12px] text-foreground">{c.channel}</span>
                </div>
                <div className="mt-1.5 h-[6px] w-full bg-muted">
                  <div
                    className="h-full"
                    style={{
                      width: `${Math.max(4, c.share)}%`,
                      background:
                        c.quality >= 65
                          ? "var(--tier1)"
                          : c.quality >= 45
                            ? "var(--tier2)"
                            : "var(--tier3)",
                    }}
                  />
                </div>
              </div>
              <span className="tabular text-right text-[11px] text-foreground">{c.count}</span>
              <span className="tabular text-right text-[11px] text-muted-foreground">{c.share}%</span>
            </div>
          ))
        )}
      </div>

      <div className="mt-5 border-t border-border pt-3 text-[11px] text-muted-foreground">
        <div className="flex justify-between">
          <span>Highest mean score</span>
          <span className="tabular text-foreground">
            {best ? `${best.channel} · ${best.quality}` : "—"}
          </span>
        </div>
        <div className="mt-1.5 flex justify-between">
          <span>Lowest mean score</span>
          <span className="tabular text-foreground">
            {worst ? `${worst.channel} · ${worst.quality}` : "—"}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---------- (b) scoring compass ---------- */

export function ScoringCompass({ vectors }: { vectors: CompassVector[] }) {
  const size = 300;
  const cx = size / 2;
  const cy = size / 2;
  const r = 84;
  const n = vectors.length;

  const point = (i: number, mag: number) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    return [cx + Math.cos(a) * r * mag, cy + Math.sin(a) * r * mag] as const;
  };

  const path =
    vectors
      .map((v, i) => {
        const [x, y] = point(i, Math.max(0.02, v.v));
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ") + " Z";

  return (
    <div className="panel flex flex-col p-5">
      <SectionLabel index="b" title="Signal coverage" note="live leads" />
      <p className="mt-1 text-[11px] text-muted-foreground">
        Share of real leads carrying each scoring signal
      </p>

      <div className="mt-2 flex flex-1 items-center justify-center">
        <svg
          width="100%"
          height={size}
          viewBox={`-50 -6 ${size + 100} ${size + 12}`}
          role="img"
          aria-label="Scoring signal coverage"
        >
          {[0.25, 0.5, 0.75, 1].map((k) => (
            <circle key={k} cx={cx} cy={cy} r={r * k} fill="none" stroke="var(--grid-line)" />
          ))}
          {vectors.map((v, i) => {
            const [x, y] = point(i, 1);
            return <line key={v.axis} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--grid-line)" />;
          })}
          <path d={path} fill="var(--tier1)" fillOpacity={0.14} stroke="var(--tier1)" strokeWidth={1.5} />
          {vectors.map((v, i) => {
            const [x, y] = point(i, Math.max(0.02, v.v));
            return <circle key={v.axis} cx={x} cy={y} r={2.5} fill="var(--tier1)" />;
          })}
          {vectors.map((v, i) => {
            const [x, y] = point(i, 1.34);
            return (
              <text
                key={v.axis}
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={9}
                fill="var(--muted-foreground)"
              >
                {v.axis}
              </text>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 border-t border-border pt-3 text-[11px]">
        {vectors.map((v) => (
          <div key={v.axis} className="flex justify-between">
            <span className="text-muted-foreground">{v.axis}</span>
            <span className="tabular text-foreground">{Math.round(v.v * 100)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- (c) queue capacity rings ---------- */

function Ring({ value, tier }: { value: number; tier: Tier }) {
  const r = 16;
  const c = 2 * Math.PI * r;
  return (
    <svg width={42} height={42} viewBox="0 0 42 42" aria-hidden>
      <circle cx="21" cy="21" r={r} fill="none" stroke="var(--muted)" strokeWidth={4} />
      <circle
        cx="21"
        cy="21"
        r={r}
        fill="none"
        stroke={tierColor(tier)}
        strokeWidth={4}
        strokeDasharray={`${(c * value).toFixed(1)} ${c.toFixed(1)}`}
        transform="rotate(-90 21 21)"
      />
      <text x="21" y="22" textAnchor="middle" dominantBaseline="middle" fontSize={9} fill="var(--foreground)">
        {Math.round(value * 100)}
      </text>
    </svg>
  );
}

export function QueueCapacity({ queues }: { queues: QueueStat[] }) {
  return (
    <div className="panel flex flex-col p-5">
      <SectionLabel index="c" title="Routing queue load" note="live" />
      <p className="mt-1 text-[11px] text-muted-foreground">Destination volume and response time</p>

      <div className="mt-4 flex-1 divide-y divide-border">
        {queues.length === 0 ? (
          <Empty label="no leads routed to a destination yet" />
        ) : (
          queues.map((q) => (
            <div key={q.queue} className="flex items-center gap-4 py-3">
              <Ring value={q.load} tier={q.tier} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] text-foreground">{q.queue}</p>
                <p className="tabular mt-0.5 text-[11px] text-muted-foreground">
                  {q.count} leads · {q.sla}
                </p>
              </div>
              <span
                className={cn(
                  "tabular text-[11px]",
                  q.load > 0.8 ? "text-tier2" : "text-muted-foreground",
                )}
              >
                {q.load > 0.8 ? "busiest" : "nominal"}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ---------- (d) score bands ---------- */

export function ScoreBands({ bands }: { bands: ScoreBand[] }) {
  const total = bands.reduce((a, b) => a + b.count, 0);
  return (
    <div className="panel p-5">
      <SectionLabel index="d" title="Score band ladder" note={`${total} scored`} />
      <p className="mt-1 text-[11px] text-muted-foreground">Scored leads per band</p>

      <div className="mt-5 space-y-3.5">
        {bands.map((b) => (
          <div key={b.band} className="grid grid-cols-[62px_1fr_46px] items-center gap-3">
            <span className="tabular text-[11px] text-foreground">{b.band}</span>
            <div>
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] text-muted-foreground">{b.label}</span>
                <span className="tabular text-[11px] text-muted-foreground">{b.count}</span>
              </div>
              <div className="mt-1.5 h-[6px] w-full bg-muted">
                <div className="h-full bg-tier1" style={{ width: `${b.pct}%` }} />
              </div>
            </div>
            <span className="tabular text-right text-[11px] text-foreground">{b.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- (e) cohort trend ---------- */

export function CohortTrend({ cohorts }: { cohorts: CohortPoint[] }) {
  const max = Math.max(1, ...cohorts.map((c) => c.value));
  const today = cohorts[cohorts.length - 1]?.value ?? 0;
  return (
    <div className="panel p-5">
      <SectionLabel index="e" title="Qualified cohort trend" />
      <p className="mt-1 text-[11px] text-muted-foreground">
        Leads scoring 45 or above, per day
      </p>

      <div className="mt-5 space-y-3.5">
        {cohorts.map((c) => (
          <div key={c.cohort} className="grid grid-cols-[70px_1fr_74px] items-center gap-3">
            <span className="tabular text-[11px] text-muted-foreground">{c.cohort}</span>
            <div className="h-[6px] w-full bg-muted">
              <div
                className={cn("h-full", c.current ? "bg-tier1" : "bg-tier3/50")}
                style={{ width: `${(c.value / max) * 100}%` }}
              />
            </div>
            <span
              className={cn(
                "tabular text-right text-[11px]",
                c.current ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {c.value}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-4 border-t border-border pt-3 text-[11px] text-muted-foreground">
        Today <span className="tabular text-tier1">{today}</span> qualified · peak{" "}
        <span className="tabular text-foreground">{max}</span>
      </p>
    </div>
  );
}

/* ---------- (f) exceptions log ---------- */

const sevStyle = {
  crit: "text-destructive",
  warn: "text-tier2",
  info: "text-muted-foreground",
} as const;

export function ExceptionsLog({ items }: { items: ExceptionItem[] }) {
  return (
    <div className="panel p-5">
      <SectionLabel index="f" title="Exceptions & action items" note={`${items.length} open`} />
      <p className="mt-1 text-[11px] text-muted-foreground">Engine faults requiring operator attention</p>

      <div className="mt-4 divide-y divide-border">
        {items.length === 0 ? (
          <Empty label="no open exceptions — engine healthy" />
        ) : (
          items.map((e) => (
            <div
              key={e.ref}
              className="grid grid-cols-[74px_1fr] items-center gap-x-3 gap-y-1 py-2.5 sm:grid-cols-[74px_1fr_98px_1fr]"
            >
              <span className="tabular text-[11px] text-muted-foreground">{e.ref}</span>
              <span className="truncate text-[12px] text-foreground">{e.subject}</span>
              <span className={cn("truncate text-[11px]", sevStyle[e.severity])}>{e.fault}</span>
              <span className="tabular truncate text-[11px] text-muted-foreground sm:text-right">
                {e.action}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
