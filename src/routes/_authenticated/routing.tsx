import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PlanGate } from "@/components/oasis/plan-gate";
import { useWorkspace } from "@/hooks/use-workspace";
import { TierBadge } from "@/components/oasis/tier-badge";
import { deriveQueues, useEngineLive, type Tier } from "@/lib/oasis-live";
import { DestinationMirror } from "@/components/oasis/destination-mirror";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/routing")({
  head: () => ({
    meta: [
      { title: "Routing rules — KnL Engine" },
      {
        name: "description",
        content:
          "Live score thresholds, tier assignment and destination queues used by the KnL Engine lead router.",
      },
      { property: "og:title", content: "Routing rules — KnL Engine" },
      {
        property: "og:description",
        content: "Threshold bands, destinations and measured delivery times for each lead tier.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GatedRoutingPage,
});

/** Mirrors the thresholds in src/lib/lead-scoring.ts. */
const rules: { tier: Tier; band: string; destination: string; action: string }[] = [
  {
    tier: 1,
    band: "75 — 100",
    destination: "AE queue · instant dispatch",
    action: "Immediate owner assignment + alert",
  },
  {
    tier: 2,
    band: "45 — 74",
    destination: "Nurture sequence",
    action: "Multi-touch cadence before handoff",
  },
  {
    tier: 3,
    band: "0 — 44",
    destination: "Marketing pool",
    action: "Content only · no owner assigned",
  },
];

function GatedRoutingPage() {
  const { features, plan } = useWorkspace();
  return (
    <PlanGate
      feature="routing"
      features={features}
      plan={plan}
      title="Routing rules"
      note="Lead routing rules and destination queues are part of the Engine plan and above."
    >
      <RoutingPage />
    </PlanGate>
  );
}

function RoutingPage() {
  const { leads } = useEngineLive();
  const queues = useMemo(() => deriveQueues(leads), [leads]);

  const perTier = (tier: Tier) => leads.filter((l) => l.status !== "captured" && l.tier === tier);

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Routing rules</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Thresholds applied by the scoring engine · measured against {leads.length} live records
      </p>

      <section className="panel mt-6 overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-border text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
              <th className="px-5 py-3 text-left font-medium">Tier</th>
              <th className="px-5 py-3 text-left font-medium">Score band</th>
              <th className="px-5 py-3 text-left font-medium">Destination</th>
              <th className="px-5 py-3 text-right font-medium">Live volume</th>
              <th className="px-5 py-3 text-right font-medium">Avg delivery</th>
              <th className="px-5 py-3 text-left font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {rules.map((r) => {
              const rows = perTier(r.tier);
              const delivered = rows.filter((l) => l.speedMs !== null);
              return (
                <tr key={r.tier} className="border-b border-border last:border-0">
                  <td className="px-5 py-4">
                    <TierBadge tier={r.tier} />
                  </td>
                  <td className="tabular px-5 py-4">{r.band}</td>
                  <td className="px-5 py-4 text-muted-foreground">{r.destination}</td>
                  <td className="tabular px-5 py-4 text-right">{rows.length}</td>
                  <td className="tabular px-5 py-4 text-right text-muted-foreground">
                    {delivered.length
                      ? `${(
                          delivered.reduce((a, l) => a + (l.speedMs ?? 0), 0) /
                          delivered.length /
                          1000
                        ).toFixed(1)}s`
                      : "—"}
                  </td>
                  <td className="px-5 py-4 text-muted-foreground">{r.action}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="panel mt-4 p-5">
        <h2 className="text-sm font-semibold tracking-tight">Destinations receiving leads</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Observed from the `routed_to` value written by the engine
        </p>
        {queues.length === 0 ? (
          <p className="mt-5 text-[11px] text-muted-foreground">
            No leads have been routed yet — submit a lead from the capture page to populate this.
          </p>
        ) : (
          <ul className="mt-5 space-y-3">
            {queues.map((q) => (
              <li key={q.queue} className="flex items-center gap-4">
                <span className="w-56 shrink-0 truncate text-xs">{q.queue}</span>
                <span className="h-1.5 flex-1 bg-muted">
                  <span
                    className={cn(
                      "block h-full",
                      q.tier === 1 ? "bg-tier1" : q.tier === 2 ? "bg-tier2" : "bg-tier3",
                    )}
                    style={{ width: `${q.load * 100}%` }}
                  />
                </span>
                <span className="tabular w-32 text-right text-xs text-muted-foreground">
                  {q.count} · {q.sla}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-4">
        <DestinationMirror />
      </div>
    </div>
  );
}
