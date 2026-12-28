import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import type { MarketDeal } from "@/lib/market.functions";

const ROTATION_MS = 60_000;

export function StorePromoBanners({ deals }: { deals: MarketDeal[] }) {
  const [rotation, setRotation] = useState(0);
  const picturedDeals = useMemo(() => deals.filter((deal) => Boolean(deal.image)), [deals]);

  useEffect(() => {
    if (picturedDeals.length <= 1) return;
    const timer = window.setInterval(() => setRotation((value) => value + 1), ROTATION_MS);
    return () => window.clearInterval(timer);
  }, [picturedDeals.length]);

  const panels = useMemo(() => {
    if (!picturedDeals.length) return [];
    const start = (rotation * 3) % picturedDeals.length;
    return Array.from({ length: 3 }, (_, index) => picturedDeals[(start + index) % picturedDeals.length])
      .filter((deal): deal is MarketDeal => Boolean(deal));
  }, [picturedDeals, rotation]);

  if (!panels.length) {
    return (
      <section className="market-promo-empty flex min-h-80 items-end border p-6">
        <div>
          <p className="text-xs font-bold uppercase text-[var(--retail-accent)]">Featured on KnL Mall</p>
          <h1 className="mt-2 max-w-xl font-[var(--font-market-display)] text-4xl font-bold leading-none sm:text-5xl">Find your next favourite store.</h1>
        </div>
      </section>
    );
  }

  return (
    <section className="market-promo-grid" aria-label="Featured store collections">
      <div className="market-promo-top">
        {panels.slice(0, 2).map((deal, panelIndex) => (
          <article className={`market-promo-card market-promo-panel-${panelIndex + 1}`} key={`${rotation}-${deal.id}`}>
            <div className="market-promo-copy">
              <span>{deal.seller}</span>
              <h2>{deal.title}</h2>
              <Link to="/market/$handle/listing/$listingId" params={{ handle: deal.handle, listingId: deal.id }}>Shop now</Link>
            </div>
            <Link className="market-promo-card-image" to="/market/$handle/listing/$listingId" params={{ handle: deal.handle, listingId: deal.id }}>
              <img src={deal.image ?? ""} alt={deal.title} loading="eager" />
            </Link>
          </article>
        ))}
      </div>
      {panels[2] ? (
        <article className="market-promo-landscape" key={`${rotation}-wide-${panels[2].id}`}>
          <div className="market-promo-landscape-copy">
            <span>Featured from {panels[2].seller}</span>
            <h2>{panels[2].title}</h2>
            <p>Discover this store pick and more from independent sellers on KnL Mall.</p>
            <Link to="/market/$handle/listing/$listingId" params={{ handle: panels[2].handle, listingId: panels[2].id }}>View this offer</Link>
          </div>
          <Link className="market-promo-landscape-image" to="/market/$handle/listing/$listingId" params={{ handle: panels[2].handle, listingId: panels[2].id }}>
            <img src={panels[2].image ?? ""} alt={panels[2].title} loading="eager" />
          </Link>
        </article>
      ) : null}
    </section>
  );
}