import { TierBadge } from "./tier-badge";
import type { LeadView } from "@/lib/oasis-live";
import { cn } from "@/lib/utils";

const accentText = { 1: "text-tier1", 2: "text-tier2", 3: "text-tier3" } as const;

const statusStyle: Record<string, string> = {
  captured: "text-muted-foreground",
  scored: "text-tier2",
  routed: "text-tier1",
  delivered: "text-tier1",
  error: "text-destructive",
};

export function LeadTable({
  rows,
  onInspect,
  onDelete,
  deletingId,
}: {
  rows: LeadView[];
  onInspect: (l: LeadView) => void;
  onDelete?: (l: LeadView) => void;
  deletingId?: string | null;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[840px] border-collapse text-sm">
        <thead>
          <tr className="border-y border-border text-left">
            {["Lead / Company", "Channel", "Stage", "Score", "Tier", ""].map((h, i) => (
              <th
                key={h || i}
                className={cn(
                  "px-5 py-3 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground",
                  i === 3 && "text-right",
                )}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-5 py-10 text-center text-xs text-muted-foreground">
                No leads yet — submit one from the lead capture page to see it flow through.
              </td>
            </tr>
          ) : (
            rows.map((lead, idx) => (
              <tr
                key={lead.id}
                onClick={() => onInspect(lead)}
                style={{ animationDelay: `${idx * 40}ms` }}
                className="row-in group cursor-pointer border-b border-border/70 transition-colors hover:bg-card/60"
              >
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span
                      className={cn("h-8 w-[2px] shrink-0", {
                        "bg-tier1": lead.tier === 1,
                        "bg-tier2": lead.tier === 2,
                        "bg-tier3/60": lead.tier === 3,
                      })}
                    />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{lead.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {lead.company} · {lead.receivedAt}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4">
                  <span className="tabular inline-flex rounded-sm border border-border bg-accent/50 px-2 py-1 text-xs text-foreground/90">
                    {lead.channel}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <span
                    className={cn(
                      "tabular text-[11px] uppercase tracking-[0.14em]",
                      statusStyle[lead.status] ?? "text-muted-foreground",
                    )}
                  >
                    {lead.status}
                  </span>
                </td>
                <td className={cn("tabular px-5 py-4 text-right font-semibold", accentText[lead.tier])}>
                  {lead.status === "captured" ? "—" : lead.score}
                  <span className="font-normal text-muted-foreground"> / 100</span>
                </td>
                <td className="px-5 py-4">
                  <TierBadge tier={lead.tier} />
                </td>
                <td className="px-5 py-4 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onInspect(lead);
                      }}
                      className="rounded-sm border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                    >
                      Inspect
                    </button>
                    {onDelete ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(lead);
                        }}
                        disabled={deletingId === lead.id}
                        aria-label={`Delete lead ${lead.name}`}
                        className="rounded-sm border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-destructive/50 hover:text-destructive disabled:opacity-50"
                      >
                        {deletingId === lead.id ? "Deleting…" : "Delete"}
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
