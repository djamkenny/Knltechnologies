import { cn } from "@/lib/utils";
import { tierMeta, type Tier } from "@/lib/oasis-live";

const styles: Record<Tier, string> = {
  1: "bg-tier1-soft text-tier1 border-tier1/25",
  2: "bg-tier2-soft text-tier2 border-tier2/25",
  3: "bg-tier3-soft text-tier3 border-tier3/25",
};

export function TierBadge({ tier, className }: { tier: Tier; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm border px-2 py-[3px] text-[11px] font-medium tracking-tight",
        styles[tier],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {tierMeta[tier].label}
    </span>
  );
}
