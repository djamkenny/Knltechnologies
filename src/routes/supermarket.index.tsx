import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Gift,
  Headphones,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GiveawayStory } from "@/components/supermarket/giveaway-story";
import { CartButton, useCart } from "@/components/supermarket/cart";
import { listSupermarketProducts,
  listRecentlyPurchased, type SupermarketProduct } from "@/lib/supermarket.functions";
import { money } from "@/lib/market-embed";
import { canonical } from "@/lib/site";
import logoAsset from "@/assets/knl-mall-full.png.asset.json";
import supermarketHero from "@/assets/supermarket-hero.jpg";
import supermarketHeroVideo from "@/assets/supermarket-hero.mp4.asset.json";

export const Route = createFileRoute("/supermarket/")({
  head: () => ({
    meta: [
      { title: "KnL Home & Style — Shop Everyday Home Essentials" },
      {
        name: "description",
        content:
          "Shop towels, bedding, bath mats, bundles and casual wear from KnL Home & Style, with convenient ordering and delivery confirmation.",
      },
      { property: "og:title", content: "KnL Home & Style — Everyday Comfort" },
      {
        property: "og:description",
        content: "Fresh home essentials, simple ordering and personal delivery confirmation from KnL Home & Style.",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "KnL Mall" },
      { property: "og:url", content: canonical("/supermarket") },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "index, follow, max-image-preview:large" },
    ],
    links: [{ rel: "canonical", href: canonical("/supermarket") }],
  }),
  loader: async () => {
    try {
      const [products, bought] = await Promise.all([
        listSupermarketProducts(),
        listRecentlyPurchased().catch(() => [] as { id: string; qty: number }[]),
      ]);
      return { products, bought };
    } catch {
      return { products: [] as SupermarketProduct[], bought: [] as { id: string; qty: number }[] };
    }
  },
  component: SupermarketPage,
});

const TRUST = [
  { icon: Sparkles, title: "Quality checked", copy: "We source the best for you." },
  { icon: ShoppingBag, title: "Wide selection", copy: "Home, bath, bedding and wear." },
  { icon: Truck, title: "Delivery arranged", copy: "We confirm every order with you." },
  { icon: ShieldCheck, title: "Secure ordering", copy: "Shop with confidence." },
];

function SupermarketPage() {
  const { products, bought } = Route.useLoaderData();
  const purchased = bought
    .map((b) => ({ p: products.find((x) => x.id === b.id), qty: b.qty }))
    .filter((x): x is { p: SupermarketProduct; qty: number } => Boolean(x.p));
  const cart = useCart();
  const [aisle, setAisle] = useState("");
  const [query, setQuery] = useState("");

  const aisles = useMemo(
    () => Array.from(new Set(products.map((product) => product.aisle))).sort(),
    [products],
  );

  const visible = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return products.filter((product) => {
      if (aisle && product.aisle !== aisle) return false;
      if (!normalizedQuery) return true;
      return [product.name, product.brand ?? "", product.aisle, product.description ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [products, aisle, query]);

  const featured = useMemo(
    () => products.filter((product) => product.active && product.stock > 0 && product.image_url).slice(0, 4),
    [products],
  );

  const giftFor = (product: SupermarketProduct) =>
    products.find((item) => item.id === product.giveaway_product_id && item.active && item.stock > 0);

  const addToCart = (product: SupermarketProduct) =>
    cart.add({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      currency: product.currency,
      image_url: product.image_url ?? null,
      stock: product.stock,
      gift_name: giftFor(product)?.name ?? null,
    });

  const scrollToProducts = () => {
    document.getElementById("products")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="supermarket min-h-screen bg-shop-soft/40 font-shop-body text-shop-ink">
      {/* utility category bar */}
      <div className="bg-shop-ink text-shop-surface">
        <div className="mx-auto flex w-full max-w-[1280px] items-center gap-1 overflow-x-auto px-4 text-xs sm:px-6">
          <button
            type="button"
            onClick={() => {
              setAisle("");
              scrollToProducts();
            }}
            className="shrink-0 px-3 py-2.5 font-semibold text-shop-surface/90 hover:text-shop-surface"
          >
            All categories
          </button>
          {aisles.slice(0, 7).map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => {
                setAisle(category);
                scrollToProducts();
              }}
              className={`shrink-0 border-b-2 px-3 py-2.5 transition-colors ${
                aisle === category
                  ? "border-shop-coral text-shop-surface"
                  : "border-transparent text-shop-surface/70 hover:text-shop-surface"
              }`}
            >
              {category}
            </button>
          ))}
          <Link to="/supermarket/giveaways" className="ml-auto shrink-0 px-3 py-2.5 text-shop-surface/80 hover:text-shop-surface">
            Free giveaways
          </Link>
          <Link to="/track" search={{ id: "" }} className="shrink-0 px-3 py-2.5 text-shop-surface/80 hover:text-shop-surface">
            Track order
          </Link>
        </div>
      </div>

      <header className="sticky top-0 z-30 border-b border-shop-line bg-shop-canvas/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center gap-4 px-4 sm:px-6">
          <Link to="/" aria-label="KnL Mall home" className="flex shrink-0 items-center">
            <img src={logoAsset.url} alt="KnL Mall" className="h-9 w-auto max-w-[104px] object-contain" />
          </Link>
          <Link to="/supermarket" className="hidden font-shop-display text-lg font-semibold text-shop-green sm:block">
            Home &amp; Style
          </Link>
          <div className="relative ml-auto hidden w-full max-w-md sm:block">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-shop-muted" aria-hidden />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search products..."
              aria-label="Search products"
              className="h-10 w-full rounded-full border border-shop-line bg-shop-surface pl-11 pr-4 text-sm outline-none focus:ring-2 focus:ring-shop-green/20"
            />
          </div>
          <CartButton className="relative ml-auto size-10 rounded-full p-0 text-shop-green hover:bg-shop-soft sm:ml-0" />
          <Link to="/auth" className="shrink-0 rounded-full border border-shop-line px-4 py-2 text-sm font-semibold text-shop-green hover:bg-shop-soft">
            Sign in
          </Link>
        </div>
      </header>

      <main>
        {/* hero */}
        <section className="relative overflow-hidden bg-shop-ink">
          <video
            src={supermarketHeroVideo.url}
            poster={supermarketHero}
            autoPlay
            muted
            loop
            playsInline
            aria-hidden
            className="absolute inset-y-0 right-0 h-full w-full object-cover object-center opacity-70 sm:w-3/5"
          />
          <div className="shop-hero-shade absolute inset-0" aria-hidden />
          <div className="relative mx-auto w-full max-w-[1280px] px-4 py-12 sm:px-6 sm:py-16">
            <h1 className="font-shop-display text-4xl font-semibold text-shop-surface sm:text-5xl">Home &amp; Style</h1>
            <p className="mt-3 max-w-md text-sm text-shop-surface/85 sm:text-base">
              Towels, bedding, bath mats, bundles and everyday wear — delivered to your door.
            </p>
            <div className="relative mt-6 max-w-md">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search for products..."
                aria-label="Search products"
                className="h-12 w-full rounded-full border border-shop-line bg-shop-surface pl-5 pr-14 text-sm outline-none"
              />
              <button
                type="button"
                onClick={scrollToProducts}
                aria-label="Search"
                className="absolute right-1.5 top-1.5 flex size-9 items-center justify-center rounded-full bg-shop-coral text-shop-ink"
              >
                <Search className="size-4" />
              </button>
            </div>
          </div>
        </section>

        <div className="mx-auto grid w-full max-w-[1280px] gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[230px_minmax(0,1fr)]">
          {/* sidebar */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-md border border-shop-line bg-shop-canvas p-4">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-shop-ink">All categories</p>
              <ul className="space-y-1">
                <li>
                  <button
                    type="button"
                    onClick={() => setAisle("")}
                    className={`flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm transition-colors ${
                      aisle === "" ? "bg-shop-soft font-semibold text-shop-green" : "text-shop-ink hover:bg-shop-soft"
                    }`}
                  >
                    <ShoppingBag className="size-4 text-shop-green" /> All products
                  </button>
                </li>
                {aisles.map((category) => (
                  <li key={category}>
                    <button
                      type="button"
                      onClick={() => setAisle(category)}
                      className={`flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm transition-colors ${
                        aisle === category ? "bg-shop-soft font-semibold text-shop-green" : "text-shop-ink hover:bg-shop-soft"
                      }`}
                    >
                      <Sparkles className="size-4 text-shop-green" /> {category}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <div className="min-w-0">
            {/* featured picks */}
            {featured.length > 0 ? (
              <section className="mb-8">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-shop-display text-xl font-semibold text-shop-ink">Featured picks</h2>
                  <button type="button" onClick={scrollToProducts} className="text-xs font-semibold text-shop-green hover:underline">
                    View all →
                  </button>
                </div>
                <div className="flex gap-4 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:overflow-visible">
                  {featured.map((product) => {
                    const gift = giftFor(product);
                    return (
                      <Link
                        key={product.id}
                        to="/supermarket/product/$productId"
                        params={{ productId: product.id }}
                        className="group relative w-[160px] shrink-0 rounded-md border border-shop-line bg-shop-canvas p-3 transition-shadow hover:shadow-md sm:w-auto"
                      >
                        {gift ? (
                          <span className="absolute left-2 top-2 z-10 rounded bg-shop-coral px-2 py-0.5 text-[10px] font-bold uppercase text-shop-ink">
                            Free gift
                          </span>
                        ) : null}
                        <div className="relative mb-3 aspect-square overflow-hidden rounded bg-shop-soft">
                          <img
                            src={product.image_url ?? ""}
                            alt={product.name}
                            loading="lazy"
                            className="size-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
                          />
                          {gift ? <GiveawayStory productName={product.name} giftName={gift.name} /> : null}
                        </div>
                        <p className="line-clamp-2 text-xs font-medium leading-snug">{product.name}</p>
                        <p className="mt-1 font-shop-display text-sm font-bold text-shop-ink">
                          {money(Number(product.price), product.currency)}
                        </p>
                      </Link>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {purchased.length ? (
              <section className="mb-8">
                <h2 className="mb-3 font-shop-display text-xl font-semibold text-shop-ink">Customers bought</h2>
                <div className="flex snap-x gap-3 overflow-x-auto pb-2">
                  {purchased.map(({ p, qty }) => (
                    <Link
                      key={p.id}
                      to="/supermarket/product/$productId"
                      params={{ productId: p.id }}
                      className="w-[150px] shrink-0 snap-start rounded-[2px] border border-border bg-card"
                    >
                      {p.image_url ? (
                        <img src={p.image_url} alt={p.name} loading="lazy" className="aspect-square w-full object-cover" />
                      ) : (
                        <span className="grid aspect-square place-items-center text-xs text-shop-muted">No photo</span>
                      )}
                      <span className="block p-2">
                        <span className="block truncate text-xs font-semibold text-shop-ink">{p.name}</span>
                        <span className="text-[10px] text-shop-muted">{qty} bought</span>
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            {/* products */}
            <section id="products" className="scroll-mt-24">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-shop-display text-xl font-semibold text-shop-ink">{aisle || "Popular products"}</h2>
                <span className="text-xs font-medium text-shop-muted">{visible.length} items</span>
              </div>

              {visible.length === 0 ? (
                <div className="rounded-md border border-shop-line bg-shop-canvas py-16 text-center text-sm text-shop-muted">
                  {products.length === 0 ? "The shelves are being stocked. Check back shortly." : "Nothing matches that search."}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                  {visible.map((product) => {
                    const qty = cart.qtyOf(product.id);
                    const out = product.stock <= 0;
                    const gift = giftFor(product);
                    return (
                      <article
                        key={product.id}
                        className="group flex min-w-0 flex-col rounded-md border border-shop-line bg-shop-canvas p-3 transition-shadow hover:shadow-md"
                      >
                        <Link
                          to="/supermarket/product/$productId"
                          params={{ productId: product.id }}
                          aria-label={`View ${product.name}`}
                          className="relative mb-3 block aspect-square overflow-hidden rounded bg-shop-soft"
                        >
                          {product.image_url ? (
                            <img
                              src={product.image_url}
                              alt={product.name}
                              loading="lazy"
                              className="size-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex size-full items-center justify-center px-4 text-center text-xs font-semibold uppercase tracking-[0.14em] text-shop-muted">
                              {product.aisle}
                            </div>
                          )}
                          {out ? (
                            <span className="absolute left-2 top-2 rounded bg-shop-ink/85 px-2 py-0.5 text-[10px] font-semibold uppercase text-shop-surface">
                              Out of stock
                            </span>
                          ) : null}
                          {gift ? (
                            <span className="absolute left-2 top-2 flex items-center gap-1 rounded bg-shop-coral px-2 py-0.5 text-[10px] font-bold uppercase text-shop-ink">
                              <Gift className="size-3" /> Free gift
                            </span>
                          ) : null}
                          {gift ? <GiveawayStory productName={product.name} giftName={gift.name} /> : null}
                        </Link>

                        <h3 className="line-clamp-2 text-xs font-medium leading-snug sm:text-sm">
                          <Link to="/supermarket/product/$productId" params={{ productId: product.id }} className="hover:text-shop-green hover:underline">
                            {product.name}
                          </Link>
                        </h3>
                        {product.unit || product.brand ? (
                          <p className="mt-1 text-[11px] text-shop-muted">{[product.brand, product.unit].filter(Boolean).join(" · ")}</p>
                        ) : null}
                        <p className="mt-2 font-shop-display text-base font-bold text-shop-ink">
                          {money(Number(product.price), product.currency)}
                        </p>
                        {gift ? (
                          <p className="mt-1 truncate text-[11px] font-semibold text-shop-green">Free {gift.name} included</p>
                        ) : null}

                        <div className="mt-auto pt-3">
                          {out ? (
                            <Button disabled variant="outline" className="h-9 w-full border-shop-line bg-shop-soft text-xs">Unavailable</Button>
                          ) : qty === 0 ? (
                            <Button
                              type="button"
                              onClick={() => addToCart(product)}
                              className="h-9 w-full rounded bg-shop-ink text-xs text-shop-surface hover:bg-shop-ink/90"
                            >
                              Add to Cart
                            </Button>
                          ) : (
                            <div className="flex h-9 items-center justify-between rounded border border-shop-green bg-shop-surface text-shop-green">
                              <Button type="button" variant="ghost" size="icon" onClick={() => cart.setQty(product.id, qty - 1)} aria-label={`Remove one ${product.name}`} className="h-8 w-8 hover:bg-shop-soft">
                                <Minus className="size-4" />
                              </Button>
                              <span className="text-sm font-semibold tabular-nums">{qty}</span>
                              <Button type="button" variant="ghost" size="icon" onClick={() => cart.setQty(product.id, qty + 1)} aria-label={`Add one ${product.name}`} className="h-8 w-8 hover:bg-shop-soft">
                                <Plus className="size-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* promo banner */}
            <section className="relative mt-10 overflow-hidden rounded-md bg-shop-ink">
              <img src={supermarketHero} alt="" aria-hidden className="absolute inset-y-0 right-0 h-full w-2/3 object-cover opacity-45" />
              <div className="shop-hero-shade absolute inset-0" aria-hidden />
              <div className="relative max-w-md px-6 py-10 sm:px-10">
                <h2 className="font-shop-display text-2xl font-semibold text-shop-surface sm:text-3xl">
                  Comfort Made<br />Simple
                </h2>
                <p className="mt-2 text-sm text-shop-surface/85">Everyday essentials, thoughtfully selected for your home.</p>
                <Button onClick={scrollToProducts} className="mt-5 h-10 rounded-full bg-shop-coral px-6 text-sm text-shop-ink hover:bg-shop-coral/90">
                  Shop now →
                </Button>
              </div>
            </section>

            {/* trust */}
            <section className="mt-10">
              <h2 className="mb-5 text-center font-shop-display text-xl font-semibold text-shop-ink">Why shop at KnL Home &amp; Style?</h2>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {TRUST.map((item) => (
                  <div key={item.title} className="rounded-md border border-shop-line bg-shop-canvas p-4 text-center">
                    <item.icon className="mx-auto mb-2 size-5 text-shop-green" aria-hidden />
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="mt-1 text-[11px] leading-4 text-shop-muted">{item.copy}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>

      <footer className="border-t border-shop-line bg-shop-canvas">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-3 px-4 py-8 text-sm text-shop-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span className="flex items-center gap-2">
            <Headphones className="size-4" aria-hidden /> KnL Home &amp; Style · Everyday comfort, delivered.
          </span>
          <Link to="/" className="font-medium text-shop-green hover:underline">Explore KnL Mall</Link>
        </div>
      </footer>
    </div>
  );
}
