import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Gift } from "lucide-react";
import { listSupermarketProducts, type SupermarketProduct } from "@/lib/supermarket.functions";
import { money } from "@/lib/market-embed";
import { GiveawayStory } from "@/components/supermarket/giveaway-story";
import { canonical } from "@/lib/site";
import logoAsset from "@/assets/knl-mall-full.png.asset.json";

export const Route = createFileRoute("/supermarket/giveaways")({
  head: () => ({
    meta: [
      { title: "Free Giveaways — KnL Home & Style" },
      {
        name: "description",
        content:
          "See which free gift comes with each product before you buy at KnL Home & Style. One free item per qualifying purchase.",
      },
      { property: "og:title", content: "Free Giveaways — KnL Home & Style" },
      {
        property: "og:description",
        content: "Every product with a free gift, all in one place. Buy it and the gift is added automatically.",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "KnL Mall" },
      { property: "og:url", content: canonical("/supermarket/giveaways") },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "index, follow, max-image-preview:large" },
    ],
    links: [{ rel: "canonical", href: canonical("/supermarket/giveaways") }],
  }),
  loader: async () => {
    try {
      return { products: await listSupermarketProducts() };
    } catch {
      return { products: [] as SupermarketProduct[] };
    }
  },
  component: GiveawaysPage,
});

function GiveawaysPage() {
  const { products } = Route.useLoaderData();

  const deals = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    return products.flatMap((product) => {
      if (!product.giveaway_product_id) return [];
      const gift = byId.get(product.giveaway_product_id);
      if (!gift || !gift.active || gift.stock <= 0) return [];
      return [{ product, gift }];
    });
  }, [products]);

  return (
    <div className="supermarket min-h-screen bg-shop-canvas font-shop-body text-shop-ink">
      <div className="border-b border-shop-line bg-shop-green py-2 text-center text-xs font-medium text-shop-on-green">
        One free gift with every qualifying purchase
      </div>

      <header className="sticky top-0 z-30 border-b border-shop-line bg-shop-canvas/95 backdrop-blur">
        <div className="mx-auto flex h-20 w-full max-w-[1200px] items-center gap-4 px-4 sm:px-6">
          <Link to="/" aria-label="KnL Mall home" className="flex shrink-0 items-center">
            <img src={logoAsset.url} alt="KnL Mall" className="h-10 w-auto max-w-[112px] object-contain" />
          </Link>
          <span className="hidden h-7 w-px bg-shop-line sm:block" aria-hidden />
          <Link to="/supermarket" className="hidden font-shop-display text-xl font-semibold text-shop-green sm:block">
            Home &amp; Style
          </Link>
          <Link
            to="/supermarket"
            className="ml-auto inline-flex h-11 items-center gap-2 rounded-full border border-shop-line bg-shop-surface px-5 text-sm font-medium text-shop-ink transition-colors hover:bg-shop-soft"
          >
            <ArrowLeft className="size-4" /> Back to shop
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-10 max-w-2xl">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-shop-coral">
            <Gift className="size-4" /> Free giveaways
          </p>
          <h1 className="mt-3 font-shop-display text-4xl font-semibold leading-tight text-shop-green sm:text-5xl">
            See the gift before you buy.
          </h1>
          <p className="mt-4 text-sm leading-6 text-shop-muted sm:text-base">
            Each product below comes with a free gift, added to your order automatically — one gift per qualifying
            item. Gifts are included while stock lasts.
          </p>
        </div>

        {deals.length === 0 ? (
          <div className="rounded-lg border border-shop-line bg-shop-surface py-16 text-center">
            <Gift className="mx-auto mb-4 size-8 text-shop-muted" />
            <p className="text-sm text-shop-muted">No giveaways are running right now. Check back soon.</p>
            <Link to="/supermarket" className="mt-4 inline-block text-sm font-medium text-shop-green hover:underline">
              Browse the shop
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {deals.map(({ product, gift }) => (
              <article
                key={`${product.id}-${gift.id}`}
                className="flex min-w-0 flex-col overflow-hidden rounded-[2px] border-2 border-shop-ink bg-shop-surface shadow-[6px_6px_0_var(--shop-ink)]"
              >
                <div className="relative grid grid-cols-2 border-b-2 border-shop-ink">
                  <GiveawayStory productName={product.name} giftName={gift.name} />
                  <Link
                    to="/supermarket/product/$productId"
                    params={{ productId: product.id }}
                    aria-label={`View ${product.name}`}
                    className="relative block aspect-square overflow-hidden border-r-2 border-shop-ink bg-shop-soft"
                  >
                    {product.image_url ? (
                      <img src={product.image_url} alt={product.name} loading="lazy" className="size-full object-cover" />
                    ) : (
                      <div className="flex size-full items-center justify-center px-3 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">
                        {product.aisle}
                      </div>
                    )}
                    <span className="absolute left-2 top-2 rounded-full bg-shop-surface/90 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-shop-ink">
                      You buy
                    </span>
                  </Link>
                  <div className="relative aspect-square overflow-hidden bg-shop-soft">
                    {gift.image_url ? (
                      <img src={gift.image_url} alt={gift.name} loading="lazy" className="size-full object-cover" />
                    ) : (
                      <div className="flex size-full items-center justify-center px-3 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">
                        {gift.aisle}
                      </div>
                    )}
                    <span className="absolute left-2 top-2 bg-shop-coral px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.12em] text-shop-ink">
                      Free gift
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-shop-coral">{product.aisle}</span>
                  <h2 className="mt-2 text-base font-semibold leading-snug">
                    <Link
                      to="/supermarket/product/$productId"
                      params={{ productId: product.id }}
                      className="hover:text-shop-green hover:underline"
                    >
                      {product.name}
                    </Link>
                  </h2>
                  <p className="mt-2 flex items-center gap-2 text-xs text-shop-muted">
                    <Gift className="size-3.5 shrink-0 text-shop-coral" aria-hidden />
                    <span>
                      Free <strong className="text-shop-ink">{gift.name}</strong> with every one you buy
                    </span>
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                    <span className="font-shop-display text-xl font-black text-shop-ink">
                      {money(Number(product.price), product.currency)}
                    </span>
                    {product.stock > 0 ? (
                      <Link
                        to="/supermarket/product/$productId"
                        params={{ productId: product.id }}
                        className="inline-flex h-10 items-center rounded-full bg-shop-green px-5 text-xs font-semibold text-shop-on-green transition-colors hover:bg-shop-green/90"
                      >
                        Buy &amp; get the gift
                      </Link>
                    ) : (
                      <span className="text-xs font-semibold uppercase tracking-[0.1em] text-shop-muted">
                        Out of stock
                      </span>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <footer className="border-t border-shop-line bg-shop-canvas">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-4 py-8 text-sm text-shop-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>KnL Home &amp; Style · Everyday comfort, delivered.</span>
          <Link to="/" className="font-medium text-shop-green hover:underline">
            Explore KnL Mall
          </Link>
        </div>
      </footer>
    </div>
  );
}
