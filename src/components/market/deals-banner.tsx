import { Link } from "@tanstack/react-router";
import { money } from "@/lib/market-embed";
import type { MarketDeal } from "@/lib/market.functions";

const line = { borderColor: "var(--cel-line)" } as const;
const muted = { color: "var(--cel-muted)" } as const;

function DealCard({ deal }: { deal: MarketDeal }) {
  const badge =
    deal.kind === "product"
      ? deal.stock !== null && deal.stock <= 0
        ? "Sold out"
        : (deal.condition ?? "In stock")
      : "Bookable";

  return (
    <Link
      to="/market/$handle/listing/$listingId"
      params={{ handle: deal.handle, listingId: deal.id }}
      className="group flex w-[240px] shrink-0 items-center gap-3 border p-2.5 text-left transition-colors hover:bg-white/5"
      style={line}
      title={`${deal.title} — ${deal.seller}`}
    >
      <span
        className="grid size-14 shrink-0 place-items-center overflow-hidden border"
        style={line}
      >
        {deal.image ? (
          <img
            src={deal.image}
            alt={deal.title}
            loading="lazy"
            className="size-14 object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <span className="text-[10px] uppercase tracking-[0.18em]" style={muted}>
            {deal.kind === "product" ? "Item" : "Svc"}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium leading-tight">{deal.title}</span>
        <span className="mt-0.5 block truncate text-[10px] uppercase tracking-[0.14em]" style={muted}>
          {badge} · @{deal.handle}
        </span>
        <span className="mt-1 block font-mono text-sm tabular" style={{ color: "var(--cel-fg)" }}>
          {money(deal.price, deal.currency)}
        </span>
      </span>
    </Link>
  );
}

/**
 * Amazon-style always-moving deal strip: products and services with live prices,
 * looping seamlessly and pausing on hover so a shopper can actually click.
 */
export function DealsBanner({ deals }: { deals: MarketDeal[] }) {
  if (!deals.length) return null;

  const lane = [...deals, ...deals];

  return (
    <section className="relative z-10 mx-auto w-full max-w-[1200px] px-4 pb-8 sm:px-6">
      <div className="border" style={line}>
        <div
          className="flex items-center justify-between border-b px-4 py-2 text-[10px] uppercase tracking-[0.24em]"
          style={{ ...line, ...muted }}
        >
          <span style={{ color: "var(--cel-fg)" }}>Live on the mall</span>
          <span className="hidden sm:inline">{deals.length} listings · products &amp; services</span>
          <span className="sm:hidden">{deals.length} listings</span>
        </div>
        <div className="marquee py-3">
          <div className="marquee-track gap-3 px-3">
            {lane.map((d, i) => (
              <DealCard key={`${d.id}-${i}`} deal={d} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
