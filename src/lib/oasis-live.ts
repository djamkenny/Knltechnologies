/**
 * Live dashboard data. Everything on the dashboard is derived from the real
 * `leads`, `engine_events` and `integrations` tables — no mock fixtures.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type Tier = 1 | 2 | 3;

export const tierMeta: Record<Tier, { label: string; short: string; token: string }> = {
  1: { label: "Hot — Tier 1", short: "Hot", token: "tier1" },
  2: { label: "Warm — Tier 2", short: "Warm", token: "tier2" },
  3: { label: "Low — Tier 3", short: "Low", token: "tier3" },
};

export interface LeadRow {
  id: string;
  created_at: string;
  updated_at: string;
  company: string | null;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  channel: string;
  source: string | null;
  score: number;
  tier: number;
  status: string;
  routed_to: string | null;
  reasoning: unknown;
  payload: unknown;
  delivered_at: string | null;
}

export interface EventRow {
  id: string;
  created_at: string;
  lead_id: string | null;
  stage: string;
  level: string;
  message: string;
  detail: unknown;
}

export interface IntegrationRow {
  id: string;
  kind: string;
  provider: string;
  label: string;
  status: string;
  config: unknown;
  last_error: string | null;
  updated_at: string;
}

/** View model consumed by the table and drawer. */
export interface LeadView {
  id: string;
  ref: string;
  name: string;
  company: string;
  email: string;
  phone: string | null;
  channel: string;
  source: string;
  score: number;
  tier: Tier;
  status: string;
  routedTo: string | null;
  reasoning: string[];
  payload: Record<string, unknown>;
  createdAt: string;
  receivedAt: string;
  speedMs: number | null;
}

const asTier = (t: number): Tier => (t === 1 ? 1 : t === 2 ? 2 : 3);

export function relativeTime(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

export function toLeadView(l: LeadRow): LeadView {
  const payload = (l.payload && typeof l.payload === "object" ? l.payload : {}) as Record<
    string,
    unknown
  >;
  const reasoning = Array.isArray(l.reasoning) ? (l.reasoning as string[]) : [];
  return {
    id: l.id,
    ref: `LD-${l.id.slice(0, 6).toUpperCase()}`,
    name: l.contact_name ?? l.email ?? "Unnamed lead",
    company: l.company ?? "—",
    email: l.email ?? "—",
    phone: l.phone,
    channel: l.channel,
    source: l.source ?? l.channel,
    score: l.score,
    tier: asTier(l.tier),
    status: l.status,
    routedTo: l.routed_to,
    reasoning,
    payload,
    createdAt: l.created_at,
    receivedAt: relativeTime(l.created_at),
    speedMs: l.delivered_at
      ? new Date(l.delivered_at).getTime() - new Date(l.created_at).getTime()
      : null,
  };
}

/* ------------------------------------------------------------------ */
/* live subscription                                                   */
/* ------------------------------------------------------------------ */

export interface EngineLive {
  leads: LeadView[];
  events: EventRow[];
  integrations: IntegrationRow[];
  loading: boolean;
  refresh: () => void;
}

export function useEngineLive(): EngineLive {
  const [leads, setLeads] = useState<LeadView[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [l, e, i] = await Promise.all([
      supabase.from("leads").select("*").order("created_at", { ascending: false }).limit(300),
      supabase
        .from("engine_events")
        .select("id, created_at, lead_id, stage, level, message, detail")
        .order("created_at", { ascending: false })
        .limit(60),
      supabase
        .from("integrations")
        .select("id, kind, provider, label, status, config, last_error, updated_at")
        .order("updated_at", { ascending: false }),
    ]);
    if (l.data) setLeads((l.data as LeadRow[]).map(toLeadView));
    if (e.data) setEvents(e.data as EventRow[]);
    if (i.data) setIntegrations(i.data as IntegrationRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();

    const channel = supabase
      .channel("oasis-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, () => void load())
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "engine_events" },
        () => void load(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "integrations" },
        () => void load(),
      )
      .subscribe();

    const poll = window.setInterval(() => void load(), 8000);

    return () => {
      window.clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [load]);

  return { leads, events, integrations, loading, refresh: () => void load() };
}

/* ------------------------------------------------------------------ */
/* derivations                                                         */
/* ------------------------------------------------------------------ */

const pct = (n: number, d: number) => (d === 0 ? 0 : (n / d) * 100);
const FREEMAIL = ["gmail.", "yahoo.", "hotmail.", "outlook.", "icloud.", "proton."];

export interface RailMetric {
  label: string;
  value: string;
  delta: string;
  caption: string;
}

export function deriveRail(leads: LeadView[], integrations: IntegrationRow[]): RailMetric[] {
  const scored = leads.filter((l) => l.status !== "captured");
  const qualified = scored.filter((l) => l.score >= 45);
  const tier1 = scored.filter((l) => l.tier === 1);
  const delivered = leads.filter((l) => l.speedMs !== null);
  const avgSpeed = delivered.length
    ? delivered.reduce((a, l) => a + (l.speedMs ?? 0), 0) / delivered.length / 1000
    : 0;
  const dayAgo = Date.now() - 86_400_000;
  const last24 = leads.filter((l) => new Date(l.createdAt).getTime() >= dayAgo).length;
  const online = integrations.filter((i) => i.status === "online").length;

  return [
    {
      label: "Leads ingested",
      value: leads.length.toLocaleString(),
      delta: `${last24} in 24h`,
      caption: "all records in the live table",
    },
    {
      label: "Qualification rate",
      value: scored.length ? `${pct(qualified.length, scored.length).toFixed(1)}%` : "—",
      delta: `${qualified.length} / ${scored.length} scored`,
      caption: "scored 45 or above",
    },
    {
      label: "Tier 1 share",
      value: scored.length ? `${pct(tier1.length, scored.length).toFixed(1)}%` : "—",
      delta: `${tier1.length} hot leads`,
      caption: "of all scored leads",
    },
    {
      label: "Speed-to-delivery",
      value: delivered.length ? `${avgSpeed.toFixed(2)}s` : "—",
      delta: `${delivered.length} delivered`,
      caption: "capture to destination handoff",
    },
    {
      label: "Connected systems",
      value: String(integrations.length),
      delta: `${online} online`,
      caption: integrations.length ? "from your setup page" : "connect a system to begin",
    },
  ];
}

export interface ChannelStat {
  rank: number;
  channel: string;
  count: number;
  share: number;
  quality: number;
}

export function deriveChannels(leads: LeadView[]): ChannelStat[] {
  const map = new Map<string, { count: number; score: number; scored: number }>();
  for (const l of leads) {
    const key = l.channel || "unknown";
    const e = map.get(key) ?? { count: 0, score: 0, scored: 0 };
    e.count += 1;
    if (l.status !== "captured") {
      e.score += l.score;
      e.scored += 1;
    }
    map.set(key, e);
  }
  const total = leads.length;
  return [...map.entries()]
    .map(([channel, e]) => ({
      channel,
      count: e.count,
      share: Math.round(pct(e.count, total)),
      quality: e.scored ? Math.round(e.score / e.scored) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .map((c, i) => ({ rank: i + 1, ...c }));
}

export interface CompassVector {
  axis: string;
  v: number;
}

/** Signal coverage across the fields the scoring model actually reads. */
export function deriveCompass(leads: LeadView[], integrations: IntegrationRow[]): CompassVector[] {
  const n = leads.length;
  const share = (fn: (l: LeadView) => boolean) => (n ? leads.filter(fn).length / n : 0);
  const scored = leads.filter((l) => l.status !== "captured");

  return [
    { axis: "Business email", v: share((l) => !!l.email && !FREEMAIL.some((f) => l.email.includes(f))) },
    { axis: "Company named", v: share((l) => l.company !== "—") },
    { axis: "Phone given", v: share((l) => !!l.phone) },
    {
      axis: "Intent text",
      v: share((l) => String((l.payload["message"] as string) ?? "").length > 40),
    },
    { axis: "Team size", v: share((l) => !!(l.payload["team_size"] as string)) },
    { axis: "Scored", v: n ? scored.length / n : 0 },
    { axis: "Delivered", v: share((l) => l.status === "delivered") },
    {
      axis: "Engine coverage",
      v: integrations.length
        ? integrations.filter((i) => i.status === "online").length / integrations.length
        : 0,
    },
  ];
}

export interface QueueStat {
  queue: string;
  load: number;
  count: number;
  tier: Tier;
  sla: string;
}

export function deriveQueues(leads: LeadView[]): QueueStat[] {
  const map = new Map<string, { count: number; tier: Tier; speed: number[] }>();
  for (const l of leads) {
    if (!l.routedTo) continue;
    const e = map.get(l.routedTo) ?? { count: 0, tier: l.tier, speed: [] };
    e.count += 1;
    e.tier = Math.min(e.tier, l.tier) as Tier;
    if (l.speedMs !== null) e.speed.push(l.speedMs);
    map.set(l.routedTo, e);
  }
  const max = Math.max(1, ...[...map.values()].map((e) => e.count));
  return [...map.entries()]
    .map(([queue, e]) => ({
      queue,
      count: e.count,
      load: e.count / max,
      tier: e.tier,
      sla: e.speed.length
        ? `${(e.speed.reduce((a, b) => a + b, 0) / e.speed.length / 1000).toFixed(1)}s avg`
        : "awaiting delivery",
    }))
    .sort((a, b) => b.count - a.count);
}

export interface ScoreBand {
  band: string;
  label: string;
  count: number;
  pct: number;
}

export function deriveScoreBands(leads: LeadView[]): ScoreBand[] {
  const scored = leads.filter((l) => l.status !== "captured");
  const defs: [string, string, (s: number) => boolean][] = [
    ["90 – 100", "Immediate dispatch", (s) => s >= 90],
    ["75 – 89", "Same-hour outreach", (s) => s >= 75 && s < 90],
    ["60 – 74", "Nurture sequence", (s) => s >= 60 && s < 75],
    ["40 – 59", "Long-cycle drip", (s) => s >= 40 && s < 60],
    ["0 – 39", "Archive", (s) => s < 40],
  ];
  return defs.map(([band, label, test]) => {
    const count = scored.filter((l) => test(l.score)).length;
    return { band, label, count, pct: Math.round(pct(count, scored.length || 1)) };
  });
}

export interface ThroughputPoint {
  t: string;
  tier1: number;
  tier2: number;
  tier3: number;
}

/** Eight 3-hour buckets covering the last 24 hours. */
export function deriveThroughput(leads: LeadView[]): ThroughputPoint[] {
  const now = Date.now();
  const buckets: ThroughputPoint[] = [];
  for (let i = 7; i >= 0; i--) {
    const end = now - i * 3 * 3_600_000;
    const start = end - 3 * 3_600_000;
    const inWindow = leads.filter((l) => {
      const t = new Date(l.createdAt).getTime();
      return t >= start && t < end;
    });
    buckets.push({
      t: new Date(end).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      tier1: inWindow.filter((l) => l.status !== "captured" && l.tier === 1).length,
      tier2: inWindow.filter((l) => l.status !== "captured" && l.tier === 2).length,
      tier3: inWindow.filter((l) => l.status !== "captured" && l.tier === 3).length,
    });
  }
  return buckets;
}

export interface CohortPoint {
  cohort: string;
  value: number;
  current?: boolean;
}

/** Qualified-lead count per day for the last 6 days. */
export function deriveCohorts(leads: LeadView[]): CohortPoint[] {
  const out: CohortPoint[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const day = new Date(now);
    day.setDate(now.getDate() - i);
    const key = day.toDateString();
    const value = leads.filter(
      (l) => new Date(l.createdAt).toDateString() === key && l.score >= 45,
    ).length;
    out.push({
      cohort: day.toLocaleDateString([], { month: "short", day: "2-digit" }),
      value,
      current: i === 0,
    });
  }
  return out;
}

export interface ExceptionItem {
  ref: string;
  subject: string;
  fault: string;
  action: string;
  severity: "crit" | "warn" | "info";
}

export function deriveExceptions(
  events: EventRow[],
  integrations: IntegrationRow[],
): ExceptionItem[] {
  const fromIntegrations: ExceptionItem[] = integrations
    .filter((i) => i.status !== "online")
    .map((i) => ({
      ref: i.id.slice(0, 6).toUpperCase(),
      subject: i.label,
      fault: i.status === "error" ? "Handoff failed" : "Awaiting engine",
      action: i.last_error ?? "Reconnect from Setup",
      severity: i.status === "error" ? ("crit" as const) : ("warn" as const),
    }));

  const fromEvents: ExceptionItem[] = events
    .filter((e) => e.level === "warn" || e.level === "error")
    .slice(0, 8)
    .map((e) => ({
      ref: e.id.slice(0, 6).toUpperCase(),
      subject: e.stage,
      fault: e.level === "error" ? "Error" : "Warning",
      action: e.message,
      severity: e.level === "error" ? ("crit" as const) : ("warn" as const),
    }));

  return [...fromIntegrations, ...fromEvents].slice(0, 8);
}
