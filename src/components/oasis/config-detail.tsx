import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getConfigSnapshot, type ConfigSnapshot } from "@/lib/engine.functions";
import { cn } from "@/lib/utils";

const statusTone: Record<string, string> = {
  online: "text-tier1",
  error: "text-destructive",
  pending: "text-tier2",
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-dashed border-border py-1.5 last:border-b-0">
      <span className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{label}</span>
      <span className="tabular max-w-[62%] truncate text-right text-xs">{value || "—"}</span>
    </div>
  );
}

/** Read-only mirror of everything the automation engine receives per lead. */
export function ConfigDetail({ refreshKey = 0 }: { refreshKey?: number }) {
  const fetchSnapshot = useServerFn(getConfigSnapshot);
  const [snap, setSnap] = useState<ConfigSnapshot | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(() => {
    void fetchSnapshot()
      .then((s) => {
        setSnap(s);
        setErr(null);
      })
      .catch((e: Error) => setErr(e.message));
  }, [fetchSnapshot]);

  useEffect(() => {
    load();
    const poll = window.setInterval(load, 10000);
    return () => window.clearInterval(poll);
  }, [load, refreshKey]);

  if (err) {
    return (
      <div className="panel p-4 text-xs text-destructive">Could not load configuration: {err}</div>
    );
  }
  if (!snap) {
    return (
      <div className="panel p-4 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
        loading configuration…
      </div>
    );
  }

  const tiers: [string, 1 | 2 | 3][] = [
    ["tier1", 1],
    ["tier2", 2],
    ["tier3", 3],
  ];

  return (
    <div className="space-y-4">
      <div className="panel p-5">
        <div className="flex items-baseline justify-between border-b border-border pb-2">
          <p className="text-sm font-semibold tracking-tight">Active configuration</p>
          <span className="tabular text-[11px] text-muted-foreground">
            {snap.updatedAt ? `saved ${new Date(snap.updatedAt).toLocaleString()}` : "not saved yet"}
          </span>
        </div>

        <div className="mt-4 grid gap-6 md:grid-cols-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
              Thresholds
            </p>
            <div className="mt-2">
              <Row label="Tier 1 ≥" value={String(snap.thresholds.tier1)} />
              <Row label="Tier 2 ≥" value={String(snap.thresholds.tier2)} />
              <Row label="Tier 3" value={`below ${snap.thresholds.tier2}`} />
            </div>
          </div>

          <div className="md:col-span-2">
            <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
              Routing &amp; messaging per tier
            </p>
            <div className="mt-2 grid gap-4 sm:grid-cols-3">
              {tiers.map(([key, n]) => {
                const r = snap.routing[key] ?? {};
                const m = snap.messaging[key] ?? {};
                const dot = n === 1 ? "bg-tier1" : n === 2 ? "bg-tier2" : "bg-tier3";
                return (
                  <div key={key} className="border border-border p-3">
                    <p className="flex items-center gap-2 text-xs font-medium tracking-tight">
                      <span className={cn("size-1.5 rounded-full", dot)} />
                      Tier {n}
                    </p>
                    <div className="mt-2">
                      <Row label="Destination" value={String(r["destination"] ?? r["value"] ?? "")} />
                      <Row label="Target" value={String(r["target"] ?? r["tab"] ?? "")} />
                      {r["alert_channel"] ? (
                        <Row label="Alert" value={String(r["alert_channel"])} />
                      ) : null}
                      <Row
                        label="Follow-up"
                        value={String(
                          m["provider"] ?? m["action"] ?? m["template"] ?? (m["enabled"] === "true" ? "enabled" : "—"),
                        )}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="panel p-5">
        <div className="flex items-baseline justify-between border-b border-border pb-2">
          <p className="text-sm font-semibold tracking-tight">Connected systems &amp; credentials</p>
          <span className="tabular text-[11px] text-muted-foreground">
            {snap.integrations.length} connected
          </span>
        </div>

        {snap.integrations.length === 0 ? (
          <p className="mt-3 text-xs text-muted-foreground">
            Nothing connected yet — connect a source or destination below.
          </p>
        ) : (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {snap.integrations.map((i) => (
              <div key={`${i.kind}:${i.provider}`} className="border border-border p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate text-xs font-medium tracking-tight">{i.label}</p>
                  <span
                    className={cn(
                      "tabular text-[10px] uppercase tracking-[0.16em]",
                      statusTone[i.status] ?? "text-muted-foreground",
                    )}
                  >
                    {i.status}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {i.kind} · {i.provider}
                </p>
                <div className="mt-2">
                  {Object.entries(i.config).map(([k, v]) => (
                    <Row key={k} label={k.replace(/_/g, " ")} value={String(v)} />
                  ))}
                  {i.secretKeys.length > 0 && (
                    <Row
                      label="secrets on file"
                      value={i.secretKeys.map((k) => `${k}: ••••••`).join("  ·  ")}
                    />
                  )}
                </div>
                {i.lastError && (
                  <p className="mt-2 text-[11px] text-destructive">{i.lastError}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
