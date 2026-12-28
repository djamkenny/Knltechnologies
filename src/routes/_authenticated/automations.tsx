import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PlanGate } from "@/components/oasis/plan-gate";
import { useWorkspace } from "@/hooks/use-workspace";
import { relativeTime, useEngineLive } from "@/lib/oasis-live";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/automations")({
  head: () => ({
    meta: [
      { title: "Automations — KnL Engine" },
      {
        name: "description",
        content:
          "Live workflow health for lead ingestion, scoring, routing and delivery, with real run counts per stage.",
      },
      { property: "og:title", content: "Automations — KnL Engine" },
      {
        property: "og:description",
        content: "Stage run history, success rates and connected systems for the KnL Engine pipeline.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GatedAutomationsPage,
});

const stageDefs = [
  { key: "captured", name: "Intake · capture lead", trigger: "Landing page / inbound endpoint" },
  { key: "scored", name: "Scoring · intent model", trigger: "Event · lead.captured" },
  { key: "routed", name: "Routing · tier dispatch", trigger: "Event · lead.scored" },
  { key: "delivered", name: "Delivery · destination handoff", trigger: "Event · lead.routed" },
  { key: "provision", name: "Provisioning · system handoff", trigger: "Setup · Connect action" },
] as const;

function GatedAutomationsPage() {
  const { features, plan } = useWorkspace();
  return (
    <PlanGate
      feature="automations"
      features={features}
      plan={plan}
      title="Automations"
      note="Automated dispatch, nurture sequences and destination handoff are part of the Engine plan and above."
    >
      <AutomationsPage />
    </PlanGate>
  );
}

function AutomationsPage() {
  const { events, integrations, leads, loading } = useEngineLive();

  const flows = useMemo(
    () =>
      stageDefs.map((s) => {
        const stageEvents = events.filter(
          (e) => e.stage === s.key || (s.key === "captured" && e.stage === "intake"),
        );
        const failures = stageEvents.filter((e) => e.level === "error" || e.level === "warn").length;
        const runs =
          s.key === "provision"
            ? integrations.length
            : leads.filter((l) => {
                const order = ["captured", "scored", "routed", "delivered"];
                return order.indexOf(l.status) >= order.indexOf(s.key);
              }).length;
        return {
          ...s,
          runs,
          failures,
          last: stageEvents[0]?.created_at ?? null,
          state: failures > 0 ? ("degraded" as const) : runs > 0 ? ("active" as const) : ("idle" as const),
        };
      }),
    [events, integrations, leads],
  );

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Automations</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {loading
          ? "Syncing pipeline activity…"
          : `Pipeline stages measured from ${leads.length} leads and ${events.length} recent engine events`}
      </p>

      <section className="panel mt-6 divide-y divide-border">
        {flows.map((f) => (
          <div key={f.key} className="flex flex-wrap items-center gap-4 p-5">
            <span
              className={cn(
                "size-1.5 rounded-full",
                f.state === "active" ? "bg-tier1" : f.state === "degraded" ? "bg-tier2" : "bg-tier3",
              )}
            />
            <div className="min-w-56 flex-1">
              <p className="text-sm font-medium tracking-tight">{f.name}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{f.trigger}</p>
            </div>
            <div className="tabular flex gap-8 text-xs">
              <span className="text-muted-foreground">
                runs <span className="text-foreground">{f.runs}</span>
              </span>
              <span className="text-muted-foreground">
                faults <span className="text-foreground">{f.failures}</span>
              </span>
              <span className="text-muted-foreground">
                last <span className="text-foreground">{f.last ? relativeTime(f.last) : "—"}</span>
              </span>
            </div>
            <span
              className={cn(
                "border px-2.5 py-1 text-[11px] capitalize",
                f.state === "active"
                  ? "border-tier1/25 bg-tier1-soft text-tier1"
                  : f.state === "degraded"
                    ? "border-tier2/25 bg-tier2-soft text-tier2"
                    : "border-border text-muted-foreground",
              )}
            >
              {f.state}
            </span>
          </div>
        ))}
      </section>

      <section className="panel mt-4">
        <div className="border-b border-border p-5">
          <h2 className="text-sm font-semibold tracking-tight">Connected systems</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Sources and destinations handed to the automation engine from Setup
          </p>
        </div>
        {integrations.length === 0 ? (
          <p className="p-5 text-[11px] text-muted-foreground">
            Nothing connected yet — connect a source or destination on the Setup page.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {integrations.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-4 p-5">
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    i.status === "online" ? "bg-tier1" : i.status === "error" ? "bg-destructive" : "bg-tier2",
                  )}
                />
                <div className="min-w-48 flex-1">
                  <p className="text-sm font-medium tracking-tight">{i.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {i.kind} · {i.provider}
                  </p>
                </div>
                <span className="tabular text-[11px] text-muted-foreground">
                  updated {relativeTime(i.updated_at)}
                </span>
                <span className="tabular text-[11px] capitalize text-foreground">{i.status}</span>
                {i.last_error ? (
                  <span className="w-full truncate text-[11px] text-destructive">{i.last_error}</span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
