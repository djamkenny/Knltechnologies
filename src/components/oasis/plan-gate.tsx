import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { limitLabel, planOf, type EngineFeature, type PlanLimits } from "@/lib/plans";

/**
 * Wraps a module surface. When the workspace plan does not include the feature
 * the surface is replaced with an upgrade panel instead of an empty screen.
 */
export function PlanGate({
  feature,
  features,
  title,
  note,
  plan,
  children,
}: {
  feature: EngineFeature;
  features: EngineFeature[];
  title: string;
  note: string;
  plan: string;
  children: ReactNode;
}) {
  if (features.includes(feature)) return <>{children}</>;

  return (
    <div className="mx-auto max-w-[720px] px-5 py-16">
      <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        Locked · {planOf(plan).name} plan
      </span>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{note}</p>
      <Link
        to="/billing"
        className="mt-5 inline-block border border-primary/50 bg-tier1-soft px-3 py-1.5 text-xs hover:border-primary"
      >
        Compare plans
      </Link>
    </div>
  );
}

/** Compact used/limit bar shown next to metered actions. */
export function UsageMeter({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number;
}) {
  const pct = limit <= 0 ? 0 : Math.min(100, Math.round((used / limit) * 100));
  const full = limit > 0 && used >= limit;
  return (
    <div className="min-w-[140px]">
      <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
        <span>{label}</span>
        <span className="tabular">
          {used} / {limitLabel(limit)}
        </span>
      </div>
      <div className="mt-1 h-1 w-full bg-muted">
        <div
          className={full ? "h-1 bg-tier3" : "h-1 bg-tier1"}
          style={{ width: `${limit < 0 ? 8 : pct}%` }}
        />
      </div>
    </div>
  );
}

export type { PlanLimits };
