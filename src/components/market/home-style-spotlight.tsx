import { Link } from "@tanstack/react-router";
import { Gift, ShoppingBag, Sparkles } from "lucide-react";
import type { SupermarketProduct } from "@/lib/supermarket.functions";

const USD_PER_GHS = 1 / 12;

function ghs(price: number) {
  return `GH₵${price.toLocaleString("en-GH", { maximumFractionDigits: 2 })}`;
}

function usd(price: number) {
  if (!price) return null;
  return `~$${(price * USD_PER_GHS).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

/**
 * Homepage spotlight that makes the Home & Style supermarket obvious to new
 * visitors: real in-stock products with prices and free-gift labels, linking
 * straight into the shop.
 */
export function HomeStyleSpotlight({ products }: { products: SupermarketProduct[] }) {
  if (!products.length) return null;

  const inStock = products.filter((p) => p.stock > 0);
  const picks = (inStock.length ? inStock : products)
    .slice()
    .sort((a, b) => {
      const gift = Number(Boolean(b.giveaway_product_id)) - Number(Boolean(a.giveaway_product_id));
      if (gift) return gift;
      const img = Number(Boolean(b.image_url)) - Number(Boolean(a.image_url));
      if (img) return img;
      return Number(b.featured) - Number(a.featured);
    })
    .slice(0, 10);

  const giftCount = picks.filter((p) => p.giveaway_product_id).length;

  return (
    <section className="relative z-10 border-y border-[var(--retail-line-dark)] bg-[var(--retail-ink)] text-[var(--retail-surface)]">
      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--retail-yellow)]">
              <Sparkles className="size-3.5" /> From KnL Mall itself
            </p>
            <h2 className="mt-2 font-[var(--font-market-display)] text-2xl font-bold leading-tight sm:text-3xl">
              Home &amp; Style — our own supermarket
            </h2>
            <p className="mt-1 max-w-xl text-sm text-[var(--retail-muted)]">
              Towels, bedding, kitchen and home essentials picked by us — with free gifts on
              selected items{giftCount ? `, like ${giftCount} below` : ""}. Order in a few taps.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/supermarket"
              className="flex items-center gap-2 bg-[var(--retail-yellow)] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--retail-ink)] transition-colors hover:bg-[var(--retail-yellow-strong)] sm:text-sm"
            >
              <ShoppingBag className="size-4" /> Shop Home &amp; Style
            </Link>
            <Link
              to="/supermarket/giveaways"
              className="flex items-center gap-2 border border-[var(--retail-yellow)] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--retail-yellow)] transition-colors hover:bg-white/10 sm:text-sm"
            >
              <Gift className="size-4" /> Free giveaways
            </Link>
          </div>
        </div>

        <div className="mt-6 flex snap-x gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {picks.map((p) => {
            const approx = usd(Number(p.price));
            return (
              <Link
                key={p.id}
                to="/supermarket/product/$productId"
                params={{ productId: p.id }}
                className="group w-[168px] shrink-0 snap-start border border-white/15 bg-white/[0.04] transition-colors hover:border-[var(--retail-yellow)] sm:w-[190px]"
              >
                <span className="relative grid aspect-square place-items-center overflow-hidden border-b border-white/10">
                  {p.image_url ? (
                    <img
                      src={p.image_url}
                      alt={p.name}
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <ShoppingBag className="size-8 opacity-40" />
                  )}
                  {p.giveaway_product_id ? (
                    <span className="absolute left-0 top-2 flex items-center gap-1 bg-[var(--retail-yellow)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--retail-ink)]">
                      <Gift className="size-3" /> Free gift
                    </span>
                  ) : null}
                  {p.stock <= 0 ? (
                    <span className="absolute right-0 top-2 bg-[var(--retail-ink)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-white/80">
                      Sold out
                    </span>
                  ) : null}
                </span>
                <span className="block p-2.5">
                  <span className="block truncate text-[13px] font-semibold leading-tight text-[var(--retail-surface)]">
                    {p.name}
                  </span>
                  <span className="mt-1 flex items-baseline gap-1.5">
                    <span className="font-mono text-sm font-bold tabular text-[var(--retail-yellow)]">
                      {ghs(Number(p.price))}
                    </span>
                    {approx ? (
                      <span className="text-[10px] text-[var(--retail-muted)]">{approx}</span>
                    ) : null}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
