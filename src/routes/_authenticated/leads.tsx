import { Fragment, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { listEngineLeads } from "@/lib/engine.functions";
import { TierBadge } from "@/components/oasis/tier-badge";
import { DestinationShare } from "@/components/oasis/destination-share";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/leads")({
  head: () => ({
    meta: [
      { title: "Live leads — KnL Engine" },
      {
        name: "description",
        content:
          "Ephemeral live view of leads processed by the automation engine: score, tier, routing destination and the full payload it returned.",
      },
      { property: "og:title", content: "Live leads — KnL Engine" },
      {
        property: "og:description",
        content:
          "Temporary, in-memory stream of engine-processed leads — expires automatically, never stored.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LeadsPage,
});

type EngineLead = {
  leadId: string;
  stage: string;
  score: number | null;
  tier: number | null;
  routedTo: string | null;
  message: string | null;
  reasoning: string[];
  name: string | null;
  company: string | null;
  email: string | null;
  phone: string | null;
  source: string | null;
  userId: string | null;
  sourceId: string | null;
  raw: string;
  receivedAt: string;
  expiresAt: string;
};

const filters: { key: "all" | 1 | 2 | 3; label: string }[] = [
  { key: "all", label: "All streams" },
  { key: 1, label: "Tier 1" },
  { key: 2, label: "Tier 2" },
  { key: 3, label: "Tier 3" },
];

function remaining(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "expired";
  const m = Math.floor(ms / 60000);
  return m >= 1 ? `${m}m left` : `${Math.floor(ms / 1000)}s left`;
}

function LeadsPage() {
  const fetchLeads = useServerFn(listEngineLeads);
  const [leads, setLeads] = useState<EngineLead[]>([]);
  const [ttlMs, setTtlMs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | 1 | 2 | 3>("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = (await fetchLeads()) as { ttlMs: number; leads: EngineLead[] };
        if (cancelled) return;
        setLeads(res.leads);
        setTtlMs(res.ttlMs);
      } catch {
        /* keep last snapshot */
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    const poll = window.setInterval(() => void load(), 4000);
    return () => {
      cancelled = true;
      window.clearInterval(poll);
    };
  }, [fetchLeads]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return leads
      .filter((l) => (filter === "all" ? true : l.tier === filter))
      .filter((l) =>
        term
          ? [l.name, l.company, l.email, l.routedTo, l.leadId]
              .filter(Boolean)
              .some((v) => String(v).toLowerCase().includes(term))
          : true,
      );
  }, [filter, q, leads]);

  const scored = rows.filter((l) => typeof l.score === "number");
  const liveKeys = useMemo(
    () => leads.flatMap((l) => [l.leadId, l.email].filter(Boolean).map((v) => String(v))),
    [leads],
  );

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Live leads</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {loading
          ? "Waiting for engine callbacks…"
          : `Processed by the automation engine · held in memory only, entries expire after ${Math.round(ttlMs / 60000)} minutes`}
      </p>

      <section className="panel mt-6">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, company, email or destination"
            className="w-64 border border-border bg-transparent px-3 py-1.5 text-xs outline-none placeholder:text-muted-foreground focus:border-primary/50"
          />
          <div className="flex border border-border">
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

        <div className="overflow-x-auto border-t border-border">
          <table className="w-full text-left text-xs">
            <thead className="tabular text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              <tr className="border-b border-border">
                <th className="px-5 py-2 font-medium">Lead</th>
                <th className="px-3 py-2 font-medium">Stage</th>
                <th className="px-3 py-2 font-medium">Score</th>
                <th className="px-3 py-2 font-medium">Tier</th>
                <th className="px-3 py-2 font-medium">Routed to</th>
                <th className="px-3 py-2 font-medium">Received</th>
                <th className="px-5 py-2 font-medium">TTL</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="tabular px-5 py-8 text-center text-[11px] uppercase tracking-[0.16em] text-muted-foreground"
                  >
                    no engine-processed leads in the current window
                  </td>
                </tr>
              ) : (
                rows.map((l) => {
                  const open = openId === l.leadId;
                  return (
                    <Fragment key={l.leadId}>
                      <tr
                        onClick={() => setOpenId(open ? null : l.leadId)}
                        className="cursor-pointer border-b border-border/70 hover:bg-accent/50"
                      >
                        <td className="px-5 py-2.5">
                          <div className="font-medium">{l.name ?? l.email ?? l.leadId}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {l.company ?? "—"} · {l.email ?? "—"}
                          </div>
                        </td>
                        <td className="tabular px-3 py-2.5 uppercase text-muted-foreground">
                          {l.stage}
                        </td>
                        <td className="tabular px-3 py-2.5">{l.score ?? "—"}</td>
                        <td className="px-3 py-2.5">
                          {l.tier ? <TierBadge tier={l.tier as 1 | 2 | 3} /> : "—"}
                        </td>
                        <td className="px-3 py-2.5">{l.routedTo ?? "—"}</td>
                        <td className="tabular px-3 py-2.5 text-muted-foreground">
                          {new Date(l.receivedAt).toLocaleTimeString()}
                        </td>
                        <td className="tabular px-5 py-2.5 text-muted-foreground">
                          {remaining(l.expiresAt)}
                        </td>
                      </tr>
                      {open ? (
                        <tr className="border-b border-border/70">
                          <td colSpan={7} className="bg-accent/30 px-5 py-4">
                            <div className="grid gap-4 md:grid-cols-2">
                              <div>
                                <p className="tabular text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                                  engine reasoning
                                </p>
                                {l.reasoning.length ? (
                                  <ul className="mt-2 space-y-1 text-[11px]">
                                    {l.reasoning.map((r, i) => (
                                      <li key={i}>· {r}</li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="mt-2 text-[11px] text-muted-foreground">
                                    {l.message ?? "none supplied"}
                                  </p>
                                )}
                                <p className="tabular mt-4 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                                  identifiers
                                </p>
                                <p className="tabular mt-2 break-all text-[11px]">
                                  lead {l.leadId} · user {l.userId ?? "—"} · source{" "}
                                  {l.sourceId ?? l.source ?? "—"}
                                </p>
                              </div>
                              <div>
                                <p className="tabular text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                                  raw payload from engine
                                </p>
                                <pre className="tabular mt-2 max-h-64 overflow-auto border border-border bg-background p-3 text-[10px] leading-relaxed">
                                  {JSON.stringify(JSON.parse(l.raw || "{}"), null, 2)}
                                </pre>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="tabular flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-[11px] text-muted-foreground">
          <span>{rows.length} records in memory</span>
          <span>
            avg. score{" "}
            {scored.length
              ? (scored.reduce((a, l) => a + (l.score ?? 0), 0) / scored.length).toFixed(1)
              : "—"}{" "}
            / 100
          </span>
        </div>
      </section>

      <DestinationShare liveKeys={liveKeys} />
    </div>
  );
}
