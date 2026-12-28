import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { deleteLeads } from "@/lib/engine.functions";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChannelDistribution,
  CohortTrend,
  ExceptionsLog,
  MetricRail,
  QueueCapacity,
  ScoreBands,
  ScoringCompass,
} from "@/components/oasis/mechanics";
import { EngineFlow } from "@/components/oasis/engine-flow";
import { LiveFlow } from "@/components/oasis/live-flow";
import { DestinationMirror } from "@/components/oasis/destination-mirror";
import { LeadTable } from "@/components/oasis/lead-table";
import { LeadDrawer } from "@/components/oasis/lead-drawer";
import {
  deriveChannels,
  deriveCohorts,
  deriveCompass,
  deriveExceptions,
  deriveQueues,
  deriveRail,
  deriveScoreBands,
  deriveThroughput,
  useEngineLive,
  type LeadView,
  type Tier,
} from "@/lib/oasis-live";
import { cn } from "@/lib/utils";
import { isRedirect, redirect } from "@tanstack/react-router";
import { getMyWorkspace } from "@/lib/onboarding.functions";

export const Route = createFileRoute("/_authenticated/dashboard")({
  beforeLoad: async () => {
    try {
      const ws = await getMyWorkspace();
      if (!ws.partner || ws.onboarding_stage !== "complete") {
        throw redirect({ to: "/welcome" });
      }
      const { data: u } = await supabase.auth.getUser();
      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", u.user?.id ?? "");
      if (!(roles ?? []).some((r: { role: string }) => r.role === "admin")) throw redirect({ to: "/os", search: { m: "home" } });
    } catch (error) {
      if (isRedirect(error)) throw error;
    }
  },
  head: () => ({
    meta: [
      { title: "KnL Engine — Lead Intelligence & Routing Engine" },
      {
        name: "description",
        content:
          "Real-time B2B lead scoring console: live intent scores, tiered routing, and speed-to-lead telemetry from your own pipeline.",
      },
      { property: "og:title", content: "KnL Engine — Lead Intelligence & Routing Engine" },
      {
        property: "og:description",
        content:
          "Ingest, score and route inbound leads into Hot, Warm and Low-intent tiers with live pipeline telemetry.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EngineDashboard,
});

const filters: { key: "all" | Tier; label: string }[] = [
  { key: "all", label: "All streams" },
  { key: 1, label: "Tier 1" },
  { key: 2, label: "Tier 2" },
  { key: 3, label: "Tier 3" },
];

function EngineDashboard() {
  const { leads, events, integrations, loading, refresh } = useEngineLive();
  const deleteLeadRecords = useServerFn(deleteLeads);
  const [active, setActive] = useState<LeadView | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | Tier>("all");

  const engineLeads = useMemo(() => leads.filter((l) => l.status !== "captured"), [leads]);

  const rows = useMemo(
    () => (filter === "all" ? engineLeads : engineLeads.filter((l) => l.tier === filter)),
    [filter, engineLeads],
  );


  const rail = useMemo(() => deriveRail(leads, integrations), [leads, integrations]);
  const channels = useMemo(() => deriveChannels(leads), [leads]);
  const compass = useMemo(() => deriveCompass(leads, integrations), [leads, integrations]);
  const queues = useMemo(() => deriveQueues(leads), [leads]);
  const bands = useMemo(() => deriveScoreBands(leads), [leads]);
  const throughput = useMemo(() => deriveThroughput(leads), [leads]);
  const cohorts = useMemo(() => deriveCohorts(leads), [leads]);
  const exceptions = useMemo(() => deriveExceptions(events, integrations), [events, integrations]);

  const scored = rows.filter((l) => l.status !== "captured");
  const avgScore = scored.length
    ? (scored.reduce((a, l) => a + l.score, 0) / scored.length).toFixed(1)
    : "—";

  const inspect = (l: LeadView) => {
    setActive(l);
    setOpen(true);
  };

  const removeLead = async (l: LeadView) => {
    if (!window.confirm(`Delete ${l.name}? This permanently removes the lead record.`)) return;
    setDeletingId(l.id);
    try {
      const res = (await deleteLeadRecords({ data: { ids: [l.id] } })) as {
        ok: boolean;
        error: string | null;
      };
      if (!res.ok) {
        toast.error(res.error ?? "Could not delete this lead");
        return;
      }
      if (active?.id === l.id) setOpen(false);
      toast.success("Lead deleted");
      refresh();
    } catch {
      toast.error("Could not delete this lead");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <div className="mx-auto min-w-0 max-w-[1400px] px-3 py-4 sm:px-5 sm:py-8">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">Executive telemetry</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Every panel below is computed from live pipeline records — no sample data.
            </p>
          </div>
          <span className="tabular text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            {loading ? "syncing…" : `live · ${leads.length} records`}
          </span>
        </div>

        <div className="mt-6">
          <EngineFlow />
        </div>

        <div className="mt-4">
          <LiveFlow />
        </div>

        <div className="mt-4">
          <DestinationMirror />
        </div>

        <div className="mt-4">
          <MetricRail metrics={rail} />
        </div>

        <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <ChannelDistribution channels={channels} />
          <ScoringCompass vectors={compass} />
          <QueueCapacity queues={queues} />
        </section>

        <section className="panel mt-4 p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">Ingestion throughput by tier</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Leads scored per 3-hour bucket · last 24h
              </p>
            </div>
            <div className="flex flex-wrap gap-4 text-[11px] text-muted-foreground">
              {[
                ["Tier 1", "bg-tier1"],
                ["Tier 2", "bg-tier2"],
                ["Tier 3", "bg-tier3"],
              ].map(([label, dot]) => (
                <span key={label} className="inline-flex items-center gap-1.5">
                  <span className={cn("size-1.5 rounded-full", dot)} />
                  {label}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-6 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={throughput} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                <defs>
                  {[
                    ["g1", "var(--tier1)"],
                    ["g2", "var(--tier2)"],
                    ["g3", "var(--tier3)"],
                  ].map(([id, c]) => (
                    <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={c} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={c} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid stroke="var(--grid-line)" vertical={false} />
                <XAxis
                  dataKey="t"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={40}
                  allowDecimals={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ stroke: "var(--border)" }}
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 4,
                    fontSize: 12,
                    color: "var(--foreground)",
                  }}
                />
                <Area type="monotone" dataKey="tier3" stroke="var(--tier3)" strokeWidth={1.5} fill="url(#g3)" isAnimationActive={false} />
                <Area type="monotone" dataKey="tier2" stroke="var(--tier2)" strokeWidth={1.5} fill="url(#g2)" isAnimationActive={false} />
                <Area type="monotone" dataKey="tier1" stroke="var(--tier1)" strokeWidth={1.75} fill="url(#g1)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <ScoreBands bands={bands} />
          <CohortTrend cohorts={cohorts} />
          <ExceptionsLog items={exceptions} />
        </section>

        <section className="panel mt-4">
          <div className="grid gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold tracking-tight">Live lead stream</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {rows.length} records · realtime subscription open
              </p>
            </div>
            <div className="grid grid-cols-4 border border-border">
              {filters.map((f) => (
                <button
                  key={String(f.key)}
                  onClick={() => setFilter(f.key)}
                  className={cn(
                    "px-3 py-1.5 text-xs transition-colors",
                    filter === f.key
                      ? "bg-accent text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <LeadTable
            rows={rows}
            onInspect={inspect}
            onDelete={removeLead}
            deletingId={deletingId}
          />

          <div className="tabular flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-[11px] text-muted-foreground">
            <span>avg. score {avgScore} / 100</span>
            <span>
              {integrations.filter((i) => i.status === "online").length} systems online ·{" "}
              {events.length} recent engine events
            </span>
          </div>
        </section>
      </div>

      <LeadDrawer lead={active} open={open} onOpenChange={setOpen} />
    </div>
  );
}
