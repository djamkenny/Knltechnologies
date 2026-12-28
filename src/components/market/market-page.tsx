import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { StoreRetailCard } from "@/components/market/store-retail-card";
import { StoreSpotlight } from "@/components/market/store-spotlight";
import type { MarketDeal, listStorefronts } from "@/lib/market.functions";
import type { SupermarketProduct } from "@/lib/supermarket.functions";
import logoAsset from "@/assets/knl-mall-full.png.asset.json";
import heroImage from "@/assets/mall-hero.jpg";
import heroVideo from "@/assets/mall-hero.mp4.asset.json";
import {
  ArrowRight,
  Car,
  Dumbbell,
  Gamepad2,
  Gift,
  Headphones,
  Heart,
  Home,
  Flower2,
  Monitor,
  Search,
  Shirt,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Store,
  Truck,
  UtensilsCrossed,
} from "lucide-react";
import { categoryOf } from "@/lib/mall-categories";
import { NewsletterSignup } from "@/components/newsletter-signup";

type StoreData = Awaited<ReturnType<typeof listStorefronts>>[number];

const USD_PER_GHS = 1 / 12;

function ghs(price: number) {
  return `GH₵${price.toLocaleString("en-GH", { maximumFractionDigits: 2 })}`;
}

const CATEGORIES = [
  { label: "Food & Drinks", icon: UtensilsCrossed, cat: "food" },
  { label: "Fashion & Design", icon: Shirt, cat: "fashion" },
  { label: "Home & Style", icon: Home, cat: "home-style" },
  { label: "Services & Tech", icon: Monitor, cat: "services" },
] as const;

export function MarketPage({
  stores,
  deals = [],
  shopProducts = [],
}: {
  stores: StoreData[];
  deals?: MarketDeal[];
  shopProducts?: SupermarketProduct[];
}) {
  const navigate = useNavigate();
  const [ascending, setAscending] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const [onlyStocked, setOnlyStocked] = useState(false);
  const [sort, setSort] = useState("default");

  const locations = useMemo(
    () =>
      Array.from(
        new Set(stores.map((d) => d.store.location).filter(Boolean) as string[]),
      ).sort(),
    [stores],
  );

  const featuredStores = useMemo(
    () =>
      [...stores]
        .sort(
          (a, b) =>
            Number(Boolean(b.store.background_url)) - Number(Boolean(a.store.background_url)) ||
            b.serviceCount - a.serviceCount,
        )
        .slice(0, 5),
    [stores],
  );

  const trending = useMemo(() => {
    const inStock = shopProducts.filter((p) => p.active !== false && p.stock > 0 && p.image_url);
    return (inStock.length ? inStock : shopProducts.filter((p) => p.image_url))
      .slice()
      .sort((a, b) => Number(b.featured) - Number(a.featured))
      .slice(0, 6);
  }, [shopProducts]);

  const dealImage = useMemo(() => deals.find((d) => d.image)?.image ?? null, [deals]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = stores.filter((d) => {
      if (location && d.store.location !== location) return false;
      if (onlyStocked && d.serviceCount === 0) return false;
      if (!q) return true;
      return [
        d.store.display_name,
        d.store.handle,
        d.store.tagline ?? "",
        d.store.location ?? "",
        ...(d.categories ?? []),
        ...d.preview,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
    const sorted = [...rows];
    if (sort === "listings") sorted.sort((a, b) => b.serviceCount - a.serviceCount);
    if (sort === "price-asc")
      sorted.sort((a, b) => (a.from ?? Infinity) - (b.from ?? Infinity));
    if (sort === "name")
      sorted.sort((a, b) => a.store.display_name.localeCompare(b.store.display_name));
    return sorted;
  }, [stores, query, location, onlyStocked, sort]);

  function enter(handle: string) {
    setAscending(handle);
    window.setTimeout(() => navigate({ to: "/market/$handle", params: { handle } }), 620);
  }

  return (
    <div className="market-home market-retail relative min-h-screen bg-[var(--retail-surface)] [overflow-x:clip]">
      {ascending ? (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
          <span
            className="size-40 rounded-full ascend-veil"
            style={{
              background:
                "radial-gradient(circle, oklch(1 0 0 / 95%) 0%, var(--halo-a) 35%, transparent 70%)",
            }}
          />
        </div>
      ) : null}

      <header className="market-retail-header relative z-30">
        <div className="border-b border-[var(--retail-line-dark)]">
          <div className="mx-auto flex w-full max-w-[1440px] items-center gap-5 overflow-x-auto px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] sm:px-6">
            <span className="shrink-0 opacity-60">KnL</span>
            <Link to="/business-os" className="shrink-0 underline-offset-4 hover:text-[var(--retail-yellow)] hover:underline">
              Business OS
            </Link>
            <Link to="/reels" className="shrink-0 underline-offset-4 hover:text-[var(--retail-yellow)] hover:underline">
              KnL Reels
            </Link>
            <Link to="/knl" className="hidden shrink-0 underline-offset-4 hover:text-[var(--retail-yellow)] hover:underline sm:inline">
              KnL Technologies
            </Link>
            <span className="ml-auto hidden shrink-0 font-medium normal-case tracking-normal opacity-60 md:inline">
              Everything your business needs — one workspace, one store page.
            </span>
          </div>
        </div>
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-5 sm:px-6">
          <Link to="/" aria-label="KnL Mall home" className="flex shrink-0 items-center">
            <img src={logoAsset.url} alt="KnL Mall" className="h-9 w-auto max-w-[108px] object-contain sm:h-11 sm:max-w-[150px]" />
          </Link>
          <label className="market-search relative order-last col-span-2 min-w-0 sm:order-none sm:col-span-1">
            <span className="sr-only">Search KnL Mall</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search stores, products and services"
              className="h-11 w-full border-0 bg-[var(--retail-surface)] px-3 pr-12 text-sm text-[var(--retail-ink)] outline-none"
            />
            <span className="absolute inset-y-0 right-0 grid w-11 place-items-center bg-[var(--retail-yellow)] text-[var(--retail-ink)]" aria-hidden>
              <Search className="size-5" />
            </span>
          </label>
          <nav className="flex items-center gap-2 sm:gap-4">
            <Link to="/supermarket" className="flex items-center gap-2 bg-[var(--retail-yellow)] px-3 py-2 text-xs font-bold uppercase tracking-[0.1em] text-[var(--retail-ink)] transition-colors hover:bg-[var(--retail-yellow-strong)] sm:px-4 sm:py-2.5 sm:text-sm">
              <ShoppingBag className="size-4 sm:size-5" />
              Home &amp; Style
            </Link>
            <Link to="/wholesale" className="hidden text-right text-xs leading-tight sm:block">
              <span className="block opacity-60">Buy &amp; resell</span>
              <strong>Wholesale combos</strong>
            </Link>
            <Link to="/register" className="hidden text-right text-xs leading-tight sm:block">
              <span className="block opacity-60">Sell on KnL</span>
              <strong>Register your store</strong>
            </Link>
            <Link to="/register" aria-label="Register as a seller" className="grid size-10 place-items-center border border-[var(--retail-line-dark)] sm:hidden">
              <Store className="size-5" />
            </Link>
            <Link to="/auth" className="border border-[var(--retail-line-dark)] px-3 py-2 text-xs font-bold uppercase tracking-[0.1em] hover:bg-[var(--retail-yellow)] sm:px-4 sm:py-2.5 sm:text-sm">
              Sign in
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="mall-hero relative mx-auto w-full max-w-[1440px] overflow-hidden px-0 sm:px-6 sm:pt-4">
        <div className="relative overflow-hidden sm:rounded-[6px]">
          <video
            src={heroVideo.url}
            poster={heroImage}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-label="Shoppers inside a bright modern mall"
            className="h-[300px] w-full object-cover sm:h-[360px] lg:h-[400px]"
          />
          <div className="mall-hero-scrim absolute inset-0" aria-hidden />
          <div className="absolute inset-0 flex flex-col justify-center gap-4 px-5 sm:px-10 lg:max-w-[52%]">
            <h1 className="text-3xl font-extrabold leading-[1.1] text-[var(--retail-surface)] sm:text-4xl lg:text-[44px]">
              Everything You Need
              <br />
              All in One Place
            </h1>
            <p className="max-w-md text-sm text-[color-mix(in_oklab,var(--retail-surface)_85%,transparent)]">
              Shop, save and enjoy the best offers from your favourite stores — all in one digital mall.
            </p>
            <a
              href="#stores"
              className="inline-flex w-fit items-center gap-2 rounded-[4px] bg-[var(--retail-yellow)] px-5 py-3 text-sm font-bold text-[var(--retail-ink)] transition-colors hover:bg-[var(--retail-yellow-strong)]"
            >
              Explore Stores <ArrowRight className="size-4" />
            </a>
          </div>
          <div className="mall-hero-card absolute bottom-5 right-5 hidden w-[280px] p-5 lg:block">
            <p className="text-sm font-semibold text-[var(--retail-muted)]">Welcome to</p>
            <p className="text-lg font-extrabold text-[var(--retail-ink)]">KnL Mall</p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--retail-muted)]">
              Your trusted marketplace for independent sellers, real products and direct contact.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[
                { icon: ShieldCheck, label: "Secure\nPayments" },
                { icon: Truck, label: "Fast\nDelivery" },
                { icon: Headphones, label: "Direct\nSupport" },
              ].map(({ icon: Icon, label }) => (
                <span key={label} className="mall-chip grid place-items-center gap-1 py-2">
                  <Icon className="size-4 text-[var(--retail-ink)]" />
                  <span className="whitespace-pre-line text-[9px] font-semibold leading-tight text-[var(--retail-muted)]">
                    {label}
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Shop by category */}
      <StoreSpotlight deals={deals} />

      <section className="mx-auto w-full max-w-[1440px] px-4 pt-8 sm:px-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-[var(--retail-ink)]">Shop by Category</h2>
          <a href="#stores" className="text-xs font-semibold text-[var(--retail-accent)]">
            View All →
          </a>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CATEGORIES.map(({ label, icon: Icon, cat }) => (
            <Link key={cat} to="/market/category/$category" params={{ category: cat }} className="mall-cat">
              <Icon className="size-6" />
              <span>{label}</span>
              <span className="text-[10px] font-medium text-[var(--retail-muted)]">{stores.filter((d) => categoryOf(d.store) === cat).length} stores</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured stores */}
      {featuredStores.length ? (
        <section className="mx-auto w-full max-w-[1440px] px-4 pt-8 sm:px-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[var(--retail-ink)]">Featured Stores</h2>
            <a href="#stores" className="text-xs font-semibold text-[var(--retail-accent)]">
              View All →
            </a>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {featuredStores.map((data) => (
              <Link
                key={data.store.id}
                to="/market/$handle"
                params={{ handle: data.store.handle }}
                className="mall-store group block"
              >
                <span className="block h-28 overflow-hidden rounded-[4px] bg-[var(--retail-soft)] sm:h-32">
                  {data.store.background_url ? (
                    <img
                      src={data.store.background_url}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <span className="grid size-full place-items-center">
                      <Store className="size-7 opacity-30" />
                    </span>
                  )}
                </span>
                <span className="mt-2 flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-bold text-[var(--retail-ink)]">
                    {data.store.display_name}
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-[var(--retail-muted)] transition-transform group-hover:translate-x-0.5" />
                </span>
                <span className="block truncate text-xs text-[var(--retail-accent)]">
                  {data.categories?.[0] ?? data.store.business_type ?? "Independent seller"}
                </span>
                <span className="block text-xs text-[var(--retail-muted)]">
                  {data.serviceCount} {data.serviceCount === 1 ? "listing" : "listings"}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Big deals banner */}
      <section className="mx-auto w-full max-w-[1440px] px-4 pt-8 sm:px-6">
        <div className="mall-deal relative grid items-center gap-6 overflow-hidden p-6 sm:p-9 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="relative z-10">
            <h2 className="text-2xl font-extrabold leading-tight text-[var(--retail-surface)] sm:text-3xl">
              Big Deals.
              <br />
              Bigger Savings.
            </h2>
            <p className="mt-3 max-w-md text-sm text-[color-mix(in_oklab,var(--retail-surface)_78%,transparent)]">
              Discover fresh listings from trusted brands and local stores — only on KnL Mall.
            </p>
            <Link
              to="/supermarket"
              className="mt-5 inline-flex items-center gap-2 rounded-[4px] bg-[var(--retail-yellow)] px-5 py-3 text-sm font-bold text-[var(--retail-ink)] transition-colors hover:bg-[var(--retail-yellow-strong)]"
            >
              Shop Deals <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="relative z-10 flex items-center justify-end gap-6">
            {dealImage ? (
              <img
                src={dealImage}
                alt=""
                loading="lazy"
                className="hidden h-40 w-64 rounded-[4px] object-cover sm:block"
              />
            ) : null}
            <span className="mall-deal-badge grid size-24 shrink-0 place-items-center rounded-full text-center sm:size-28">
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em]">Shop</span>
              <span className="text-lg font-extrabold leading-none">NOW</span>
            </span>
          </div>
        </div>
      </section>

      {/* Trending products */}
      {trending.length ? (
        <section className="mx-auto w-full max-w-[1440px] px-4 pt-8 sm:px-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[var(--retail-ink)]">Trending Products</h2>
            <Link to="/supermarket" className="text-xs font-semibold text-[var(--retail-accent)]">
              View All →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {trending.map((p) => (
              <article key={p.id} className="mall-product flex flex-col">
                <Link
                  to="/supermarket/product/$productId"
                  params={{ productId: p.id }}
                  className="relative block overflow-hidden rounded-[4px] bg-[var(--retail-soft)]"
                >
                  {p.image_url ? (
                    <img
                      src={p.image_url}
                      alt={p.name}
                      loading="lazy"
                      className="h-32 w-full object-contain p-3 transition-transform duration-500 hover:scale-105 sm:h-36"
                    />
                  ) : (
                    <span className="grid h-32 place-items-center sm:h-36">
                      <ShoppingBag className="size-7 opacity-30" />
                    </span>
                  )}
                  {p.giveaway_product_id ? (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-[3px] bg-[var(--retail-ink)] px-2 py-1 text-[10px] font-bold text-[var(--retail-surface)]">
                      <Gift className="size-3" /> Free gift
                    </span>
                  ) : null}
                  <span className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-[var(--retail-surface)] text-[var(--retail-muted)]">
                    <Heart className="size-3.5" />
                  </span>
                </Link>
                <Link
                  to="/supermarket/product/$productId"
                  params={{ productId: p.id }}
                  className="mt-2 line-clamp-2 text-sm font-semibold text-[var(--retail-ink)]"
                >
                  {p.name}
                </Link>
                <span className="text-xs text-[var(--retail-muted)]">{p.aisle}</span>
                <span className="mt-1 text-sm font-extrabold text-[var(--retail-ink)]">
                  {ghs(p.price)}
                </span>
                <span className="text-[11px] text-[var(--retail-muted)]">
                  ~${(p.price * USD_PER_GHS).toFixed(2)}
                </span>
                <Link
                  to="/supermarket/product/$productId"
                  params={{ productId: p.id }}
                  className="mall-add mt-3 block rounded-[4px] bg-[var(--retail-ink)] px-3 py-2 text-center text-xs font-bold text-[var(--retail-surface)] transition-opacity hover:opacity-90"
                >
                  Add to Cart
                </Link>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {/* Store directory */}
      <section id="stores" className="relative z-10 mx-auto w-full max-w-[1440px] px-4 pt-10 sm:px-6">
        <div className="mb-4 grid gap-3">
          <div className="flex min-w-0 items-center justify-between gap-3">
            <h2 className="min-w-0 truncate text-lg font-extrabold text-[var(--retail-ink)]">
              Shop independent sellers
            </h2>
            <span className="shrink-0 text-xs text-[var(--retail-muted)]">
              {visible.length}/{stores.length}
            </span>
          </div>
          <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full min-w-0 max-w-full rounded-[4px] border border-[var(--retail-line)] bg-[var(--retail-surface)] px-3 py-2 text-xs text-[var(--retail-ink)] outline-none sm:w-auto"
            >
              <option value="">All locations</option>
              {locations.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-full min-w-0 max-w-full rounded-[4px] border border-[var(--retail-line)] bg-[var(--retail-surface)] px-3 py-2 text-xs text-[var(--retail-ink)] outline-none sm:w-auto"
            >
              <option value="default">Featured</option>
              <option value="listings">Most listings</option>
              <option value="price-asc">Lowest price</option>
              <option value="name">A → Z</option>
            </select>
            <label className="col-span-2 flex items-center gap-2 rounded-[4px] border border-[var(--retail-line)] px-3 py-2 text-[11px] font-semibold text-[var(--retail-muted)] sm:col-span-1">
              <input
                type="checkbox"
                checked={onlyStocked}
                onChange={(e) => setOnlyStocked(e.target.checked)}
              />
              Has listings
            </label>
          </div>
        </div>
        <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stores.length === 0 ? (
            <div className="col-span-full border border-[var(--retail-line)] px-8 py-16 text-center text-[var(--retail-muted)]">
              <p className="text-sm">No storefronts have opened yet.</p>
              <Link
                to="/store"
                className="mt-5 inline-block border border-[var(--retail-line)] px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-[var(--retail-ink)]"
              >
                Be the first
              </Link>
            </div>
          ) : visible.length === 0 ? (
            <p className="col-span-full py-16 text-center text-sm text-[var(--retail-muted)]">
              No storefronts match those filters.
            </p>
          ) : (
            visible.map((data, i) => (
              <StoreRetailCard key={data.store.id} data={data} index={i} onEnter={enter} />
            ))
          )}
        </div>
      </section>

      {/* Trust strip */}
      <section className="mx-auto mt-12 w-full max-w-[1440px] px-4 sm:px-6">
        <div className="grid gap-4 border-y border-[var(--retail-line)] py-6 sm:grid-cols-3">
          {[
            { icon: Truck, title: "Fast delivery", note: "Arranged directly with each seller" },
            { icon: ShieldCheck, title: "Secure payments", note: "Pay the seller you choose" },
            { icon: Headphones, title: "Direct support", note: "Chat with sellers on WhatsApp" },
          ].map(({ icon: Icon, title, note }) => (
            <div key={title} className="flex items-center gap-3">
              <Icon className="size-5 shrink-0 text-[var(--retail-accent)]" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[var(--retail-ink)]">{title}</p>
                <p className="truncate text-xs text-[var(--retail-muted)]">{note}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="relative z-10"><NewsletterSignup brand="knl_mall" title="KnL Mall deals in your inbox" /></div>
      <footer className="relative z-10 px-6 py-8">
        <div className="mx-auto grid w-full max-w-[1200px] gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <span className="text-xs text-[var(--retail-muted)]">KnL Mall · KnL Technologies</span>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-[var(--retail-muted)] sm:flex sm:items-center sm:gap-4">
            <Link to="/business-os" className="hover:underline">
              Business OS
            </Link>
            <Link to="/reels" className="hover:underline">
              KnL Reels
            </Link>
            <Link to="/terms" className="hover:underline">
              Terms
            </Link>
            <Link to="/privacy" className="hover:underline">
              Privacy &amp; Policy
            </Link>
            <Link to="/data-deletion" className="hover:underline">
              Data Deletion
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
