import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, notFound, redirect, useNavigate } from "@tanstack/react-router";
import { ListingDetail } from "@/components/market/listing-detail";
import { WhatsAppButton } from "@/components/market/whatsapp-button";
import { ShareBar, useAbsoluteUrl } from "@/components/market/share-bar";
import { getStorefront } from "@/lib/market.functions";
import { initialsOf, money, musicEmbed, storeTheme } from "@/lib/market-embed";
import { categoryInfo, categoryOf } from "@/lib/mall-categories";
import {
  PurchaseRequestDialog,
  type RequestTarget,
} from "@/components/market/purchase-request";
import { Button } from "@/components/ui/button";
import { canonical } from "@/lib/site";
import logoAsset from "@/assets/knl-mall-full.png.asset.json";
import { ArrowUpRight, Search, Store } from "lucide-react";


export const Route = createFileRoute("/market/$handle")({
  validateSearch: (search: Record<string, unknown>): { item?: string; book?: "1" } => {
    const out: { item?: string; book?: "1" } = {};
    if (typeof search["item"] === "string") out.item = search["item"];
    if (search["book"] === "1" || search["book"] === 1) out.book = "1";
    return out;
  },
  loaderDeps: ({ search }) => ({ item: search.item, book: search.book }),
  loader: async ({ params, deps }) => {
    if (deps.item) {
      throw redirect({
        to: "/market/$handle/listing/$listingId",
        params: { handle: params.handle, listingId: deps.item },
        replace: true,
      });
    }
    const bundle = await getStorefront({ data: { handle: params.handle } });
    if (!bundle) throw notFound();
    return bundle;
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return { meta: [{ title: "Store unavailable — KnL Mall" }, { name: "robots", content: "noindex" }] };
    const { store, services, reviews } = loaderData;
    const title = `${store.display_name} (@${store.handle}) — KnL Mall`;
    const description =
      store.tagline ?? `Explore the products and services offered by ${store.display_name} on KnL Mall.`;
    const url = canonical(`/market/${store.handle}`);
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "profile" },
        { property: "og:site_name", content: "KnL Mall" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "robots", content: "index, follow, max-image-preview:large" },
        ...(store.avatar_url?.startsWith("https://")
          ? [
              { property: "og:image", content: store.avatar_url },
              { name: "twitter:image", content: store.avatar_url },
            ]
          : []),
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Store",
            name: store.display_name,
            url,
            description,
            ...(store.avatar_url?.startsWith("https://") ? { image: store.avatar_url } : {}),
            ...(store.location ? { address: { "@type": "PostalAddress", addressLocality: store.location } } : {}),
            makesOffer: services.slice(0, 40).map((s) => ({
              "@type": "Offer",
              name: s.title,
              ...(s.description ? { description: s.description } : {}),
              ...(s.price > 0
                ? { price: String(s.price), priceCurrency: s.currency }
                : {}),
              availability:
                s.kind === "product" && s.stock != null && s.stock <= 0
                  ? "https://schema.org/OutOfStock"
                  : "https://schema.org/InStock",
              url: canonical(`/market/${store.handle}/listing/${s.id}`),
            })),
            ...(reviews.length
              ? {
                  aggregateRating: {
                    "@type": "AggregateRating",
                    ratingValue: reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length,
                    reviewCount: reviews.length,
                  },
                }
              : {}),
          }),
        },
      ],
    };
  },

  notFoundComponent: () => (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 celestial">
      <p className="text-sm opacity-70">This storefront has not opened its gates.</p>
      <Link to="/" className="text-[11px] uppercase tracking-[0.2em] underline">
        Back to the market
      </Link>
    </div>
  ),
  errorComponent: () => (
    <div className="flex min-h-screen items-center justify-center celestial">
      <p className="text-sm opacity-70">This storefront could not be summoned. Refresh to retry.</p>
    </div>
  ),
  component: StorePage,
});

function StorePage() {
  const { store, services, reviews } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/market/$handle" });
  const storeUrl = useAbsoluteUrl(`/market/${store.handle}`);
  const detail = useMemo(
    () => services.find((s) => s.id === search.item) ?? null,
    [services, search.item],
  );
  const openDetail = (id: string) =>
    void navigate({ to: "/market/$handle/listing/$listingId", params: { handle: store.handle, listingId: id } });
  const closeDetail = () =>
    void navigate({ search: {}, params: { handle: store.handle }, replace: true });
  const [arrived, setArrived] = useState(false);
  const [requesting, setRequesting] = useState<RequestTarget | null>(null);
  const wantsAutoplay = Boolean(store.music_url) && store.music_autoplay !== false;
  const [soundOn, setSoundOn] = useState(wantsAutoplay);
  const [playKey, setPlayKey] = useState(0);
  const [muted, setMuted] = useState(wantsAutoplay);
  const needsGesture = Boolean(store.music_url) && (!soundOn || muted);
  const embed = musicEmbed(store.music_url, true, muted);

  // Browsers only allow a page to start playing with sound after the visitor
  // interacts, so an autoplaying welcome video starts muted and unmutes on the
  // first tap, click, key press or scroll.
  useEffect(() => {
    if (!muted || !soundOn) return;
    const unmute = () => {
      setMuted(false);
      setPlayKey((k) => k + 1);
    };
    const events = ["pointerdown", "keydown", "touchstart", "wheel", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, unmute, { once: true, passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, unmute));
  }, [muted, soundOn]);

  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"all" | "product" | "service">("all");
  const [category, setCategory] = useState("");
  const cat = categoryOf(store);
  const [sort, setSort] = useState("default");

  const usdEstimate = (price: number, currency: string) =>
    currency.toUpperCase() === "GHS"
      ? `≈ ${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(price / 12)}`
      : null;

  const categories = useMemo(
    () => Array.from(new Set(services.map((s) => s.category).filter(Boolean) as string[])).sort(),
    [services],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = services.filter((s) => {
      if (kind !== "all" && (s.kind ?? "service") !== kind) return false;
      if (category && s.category !== category) return false;
      if (!q) return true;
      return [s.title, s.description ?? "", s.category ?? "", ...(s.tags ?? [])]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
    const sorted = [...rows];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    if (sort === "title") sorted.sort((a, b) => a.title.localeCompare(b.title));
    return sorted;
  }, [services, query, kind, category, sort]);

  useEffect(() => {
    if (search.book === "1" && detail) {
      setRequesting({
        id: detail.id,
        title: detail.title,
        kind: detail.kind,
        price: detail.price,
        currency: detail.currency,
      });
    }
  }, [search.book, detail]);

  useEffect(() => {
    const t = window.setTimeout(() => setArrived(true), 950);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div {...storeTheme(store)} className="store-retail relative min-h-screen [overflow-x:clip] celestial">
      {store.background_url ? (
        <div
          className="pointer-events-none absolute inset-0 scale-105 opacity-40 transition-opacity duration-1000"
          style={{
            backgroundImage: `url(${store.background_url})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
          aria-hidden
        />
      ) : null}
      <div className="pointer-events-none absolute inset-0 starfield opacity-50" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[70vh] rays opacity-60" aria-hidden />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, color-mix(in oklab, var(--cel-bg) 45%, transparent) 0%, color-mix(in oklab, var(--cel-bg) 80%, transparent) 60%, var(--cel-bg-2) 100%)",
        }}
        aria-hidden
      />

      {/* Gate flare on arrival */}
      {!arrived ? (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
          <span
            className="size-48 rounded-full ascend-veil shadow-[0_0_100px_var(--halo-a)]"
            style={{
              background:
                "radial-gradient(circle, #fff 0%, var(--halo-a) 40%, transparent 75%)",
            }}
          />
        </div>
      ) : null}

      <header className="market-retail-header relative z-20">
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6">
          <Link to="/" aria-label="KnL Mall home">
            <img src={logoAsset.url} alt="KnL Mall" className="h-9 w-auto max-w-[108px] object-contain sm:h-11 sm:max-w-[150px]" />
          </Link>
          <label className="market-search relative min-w-0">
            <span className="sr-only">Search this store</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${store.display_name}`} className="h-11 w-full border-0 bg-[var(--retail-surface)] px-3 pr-12 text-sm text-[var(--retail-ink)] outline-none" />
            <span className="absolute inset-y-0 right-0 grid w-11 place-items-center bg-[var(--retail-yellow)] text-[var(--retail-ink)]" aria-hidden><Search className="size-5" /></span>
          </label>
          <Link to="/store" className="flex items-center gap-2 text-xs font-semibold"><Store className="size-5 text-[var(--retail-yellow)]" /><span className="hidden sm:inline">Seller centre</span></Link>
        </div>
        <nav className="market-retail-nav flex items-center gap-5 overflow-x-auto border-t border-[var(--retail-line-dark)] px-4 py-2 text-xs font-semibold sm:px-6">
          <Link to="/" className="shrink-0">All stores</Link><span className="shrink-0 text-[var(--retail-yellow)]">{store.display_name}</span>{categories.map((item) => <button key={item} type="button" onClick={() => setCategory(item)} className="shrink-0 opacity-75">{item}</button>)}
          <Link to="/business-os" className="ml-auto shrink-0 opacity-75 hover:opacity-100">Business OS</Link>
          <Link to="/reels" className="shrink-0 opacity-75 hover:opacity-100">Reels</Link>
        </nav>
      </header>

      <section className="store-retail-identity relative z-10 mx-auto flex w-full max-w-[1440px] flex-col items-center px-4 pb-10 pt-7 text-center gate-in sm:px-6">
        <div className="halo relative size-36 rounded-full ring-offset-4 ring-offset-transparent transition-transform hover:scale-105">
          <span
            className="pointer-events-none absolute -inset-8 rounded-full halo-pulse opacity-25"
            style={{
              background: "radial-gradient(circle, var(--halo-a) 0%, transparent 70%)",
            }}
            aria-hidden
          />
          {store.avatar_url ? (
            <img
              src={store.avatar_url}
              alt={`${store.display_name} profile`}
              className="size-36 rounded-full border border-white/10 object-cover shadow-2xl"
            />
          ) : (
            <span className="flex size-36 items-center justify-center rounded-full bg-black/60 text-3xl font-black tracking-tighter shadow-inner">
              {initialsOf(store.display_name)}
            </span>
          )}
        </div>

        <h1 className="mt-6 text-3xl font-bold tracking-tight sm:text-5xl">
          {store.display_name}
        </h1>
        <div className="mt-2 text-sm font-semibold" style={{ color: "var(--retail-accent)" }}>
          @{store.handle}
        </div>

        {store.location || store.business_type || store.opening_hours ? (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <span className="profile-note">{categoryInfo(cat).label}</span>
            {store.opening_hours ? <span className="profile-note">Open: {store.opening_hours}</span> : null}
            {store.location ? (
              <span className="profile-note">{store.location}</span>
            ) : null}
            {store.business_type ? (
              <span className="profile-note">{store.business_type}</span>
            ) : null}
          </div>
        ) : null}

        {store.tagline ? (
          <p
            className="mt-6 max-w-[65ch] text-lg font-medium leading-relaxed opacity-90"
            style={{ color: "var(--cel-fg)" }}
          >
            {store.tagline}
          </p>
        ) : null}
        
        {store.bio ? (
          <p
            className="mt-4 max-w-[75ch] whitespace-pre-line text-[14px] leading-relaxed opacity-60"
            style={{ color: "var(--cel-muted)" }}
          >
            {store.bio}
          </p>
        ) : null}

        <div className="mt-8 flex w-full max-w-md flex-col items-center gap-4">
          {store.whatsapp_number ? (
            <WhatsAppButton
              handle={store.handle}
              number={store.whatsapp_number}
              message={`Hello ${store.display_name}, I found your store on KnL Mall.`}
            />
          ) : null}

          <div className="flex w-full items-center gap-4">
            <div className="h-px flex-1 bg-white/10" />
            <ShareBar
              url={storeUrl}
              text={`${store.display_name} on KnL Mall`}
              tone="celestial"
            />
            <div className="h-px flex-1 bg-white/10" />
          </div>
        </div>

        {embed ? (
          <div className="mt-10 w-full max-w-[320px] transition-transform hover:scale-[1.02]">
            <AtmospherePlayer
              name={store.display_name}
              src={embed.src}
              soundOn={soundOn}
              playKey={playKey}
              needsGesture={needsGesture}
              onToggle={() => {
                setMuted(false);
                setSoundOn((s) => !s);
                setPlayKey((k) => k + 1);
              }}
            />
          </div>
        ) : null}
      </section>

      <section className="store-product-shelf relative z-10 mx-auto w-full max-w-[1440px] px-4 pb-24 pt-7 sm:px-6">
        <div className="store-shelf-heading grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4 border-b pb-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase text-[var(--retail-muted)]">Shop this store</p>
            <h2 className="mt-2 font-luxe-display text-3xl leading-tight sm:text-4xl">The collection</h2>
          </div>
          <span className="shrink-0 text-sm font-semibold text-[var(--retail-muted)]">{visible.length} items</span>
        </div>

        {services.length ? (
          <div className="store-retail-filters mb-7 mt-4 grid gap-2 border bg-[var(--retail-soft)] p-2 sm:grid-cols-[minmax(12rem,1fr)_auto_auto]">
            <div className="flex min-w-0 items-center border bg-[var(--retail-surface)]">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search this store"
                className="w-full bg-transparent px-4 py-3 text-sm outline-none placeholder:text-[var(--retail-muted)]"
              />
            </div>
            <div className="grid grid-cols-3 overflow-hidden border bg-[var(--retail-surface)]">
              {(["all", "product", "service"] as const).map((k) => (
                <Button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  variant="ghost"
                  className={`h-auto rounded-[2px] border-r px-4 py-3 text-[10px] font-black uppercase shadow-none last:border-r-0 ${kind === k ? "bg-[var(--retail-yellow)] text-[var(--retail-ink)] hover:bg-[var(--retail-yellow-strong)]" : "hover:bg-[var(--retail-soft)]"}`}
                >
                  {k}
                </Button>
              ))}
            </div>
            <div className="grid grid-cols-2 border bg-[var(--retail-surface)]">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-w-0 cursor-pointer bg-transparent px-3 py-3 text-xs font-bold outline-none"
              >
                <option value="">{cat === "food" ? "Full menu" : cat === "fashion" ? "All collections" : "Categories"}</option>
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="min-w-0 cursor-pointer border-l bg-transparent px-3 py-3 text-xs font-bold outline-none"
              >
                <option value="default">Featured</option>
                <option value="price-asc">Price: Low</option>
                <option value="price-desc">Price: High</option>
                <option value="title">A → Z</option>
              </select>
            </div>
          </div>
        ) : null}

        {services.length === 0 ? (
          <div className="border border-dashed py-20 text-center">
            <p className="text-sm font-semibold text-[var(--retail-muted)]">This store has no listings yet.</p>
          </div>
        ) : visible.length === 0 ? (
          <div className="border border-dashed py-20 text-center">
            <p className="text-sm font-semibold text-[var(--retail-muted)]">No items match your search.</p>
          </div>
        ) : (
          <div className="store-retail-grid">
            {visible.map((s, i) => (
              <article
                key={s.id}
                className="store-listing-card group relative flex flex-col transition-all rise-in"
                style={{ animationDelay: `${300 + i * 50}ms` }}
              >
                <Button variant="ghost" type="button" onClick={() => openDetail(s.id)} className="luxury-product-image relative h-auto aspect-[4/5] w-full overflow-hidden rounded-none p-0 text-left" aria-label={`View ${s.title}`}>
                  {(s.images?.length ? s.images : s.image_url ? [s.image_url] : []).length ? (
                    <div className="flex size-full snap-x overflow-x-auto overflow-y-hidden scrollbar-none">
                      {(s.images?.length ? s.images : s.image_url ? [s.image_url] : []).map((src, n) => (
                        <img
                          key={`${s.id}-${n}`}
                          src={src}
                          alt={`${s.title} ${n + 1}`}
                          loading="lazy"
                          className="size-full shrink-0 snap-center object-contain p-4 transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="flex size-full items-center justify-center text-xs font-bold text-[var(--retail-muted)]">
                      Photo coming soon
                    </div>
                  )}
                </Button>

                <div className="flex flex-1 flex-col pt-3">
                  <div className="flex min-h-7 items-center gap-2">
                    <span className="store-deal-badge">{s.available_today === false || s.stock === 0 ? "Sold out" : s.made_to_order ? "Made to measure" : s.kind === "service" ? "Book now" : "Available"}</span>
                    <span className="truncate text-xs font-bold text-[var(--retail-deal)]">{s.condition || s.category || "Featured"}</span>
                  </div>
                  <Button variant="ghost" type="button" onClick={() => openDetail(s.id)} className="luxury-product-title mt-2 h-auto min-h-12 justify-start whitespace-normal rounded-none px-0 text-left font-luxe-display text-xl leading-6 hover:bg-transparent">{s.title}</Button>
                  <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="text-base font-black sm:text-xl">{s.price > 0 ? money(s.price, s.currency) : "Price on request"}</span>
                    {s.price > 0 && usdEstimate(s.price, s.currency) ? <span className="whitespace-nowrap text-xs text-[var(--retail-muted)]">{usdEstimate(s.price, s.currency)}</span> : null}
                  </div>
                  {(s.sizes?.length || s.colours?.length) ? <p className="mt-1 text-xs text-[var(--retail-muted)]">{[s.sizes?.length ? `Sizes: ${s.sizes.join(", ")}` : "", s.colours?.length ? `Colours: ${s.colours.join(", ")}` : ""].filter(Boolean).join(" · ")}</p> : null}
                  {s.kind === "product" && s.stock != null ? <p className="mt-1 text-xs font-medium text-[var(--retail-muted)]">{s.stock > 0 ? `${s.stock} in stock` : "Currently unavailable"}</p> : <p className="mt-1 text-xs font-medium text-[var(--retail-muted)]">Offered by {store.display_name}</p>}
                  <Button
                    variant="luxury"
                    onClick={() => setRequesting({ id: s.id, title: s.title, kind: s.kind, price: s.price, currency: s.currency })}
                    disabled={(s.kind === "product" && s.stock === 0) || s.available_today === false}
                    className="mt-auto min-h-11 w-full rounded-[3px] px-3 py-2 text-xs whitespace-normal"
                  >
                    {s.available_today === false ? "Sold out today" : s.made_to_order ? "Request custom order" : cat === "food" ? "Order now" : s.kind === "service" ? "Book service" : s.stock === 0 ? "Out of stock" : "Request to buy"}
                    <ArrowUpRight className="ml-auto size-4" />
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Reviews Section Refinement */}
      <section className="relative z-10 mx-auto w-full max-w-[1200px] px-6 pb-32">
        <div className="mb-10 flex items-end justify-between border-b pb-6" style={{ borderColor: "var(--cel-line)" }}>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.4em] opacity-40">System Feedback</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight uppercase">User Reviews</h2>
          </div>
          {reviews.length ? (
            <div className="flex items-center gap-6 text-right">
              <div className="flex flex-col">
                <span className="font-mono text-[24px] font-black leading-none" style={{ color: "var(--halo-a)" }}>
                  {(reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)}
                </span>
                <span className="text-[9px] font-bold uppercase tracking-widest opacity-40">Average Rating</span>
              </div>
              <div className="flex flex-col">
                <span className="font-mono text-[24px] font-black leading-none">{reviews.length}</span>
                <span className="text-[9px] font-bold uppercase tracking-widest opacity-40">Data Points</span>
              </div>
            </div>
          ) : null}
        </div>

        {reviews.length === 0 ? (
          <div className="border border-dashed py-16 text-center opacity-40" style={{ borderColor: "var(--cel-line)" }}>
            <p className="text-[11px] font-bold uppercase tracking-[0.3em]">No feedback packets received</p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {reviews.map((review) => (
              <article key={review.id} className="border bg-white/[0.02] p-6 transition-colors hover:bg-white/[0.04]" style={{ borderColor: "var(--cel-line)" }}>
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-[15px] font-bold uppercase tracking-tight">{review.customer_name}</h4>
                    {review.service_title && (
                      <p className="mt-1 text-[9px] font-bold uppercase tracking-widest opacity-40" style={{ color: "var(--halo-a)" }}>
                        {review.service_title}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-0.5" style={{ color: "var(--halo-a)" }}>
                    {"★".repeat(review.rating)}
                    <span className="opacity-20">{"★".repeat(5 - review.rating)}</span>
                  </div>
                </div>
                <p className="mt-5 text-[14px] leading-relaxed opacity-70">
                  {review.body}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {detail ? (
        <ListingDetail
          handle={store.handle}
          storeName={store.display_name}
          service={detail}
          whatsapp={store.whatsapp_number ?? null}
          onClose={closeDetail}
          onRequest={() =>
            setRequesting({
              id: detail.id,
              title: detail.title,
              kind: detail.kind,
              price: detail.price,
              currency: detail.currency,
            })
          }
        />
      ) : null}

      {requesting ? (
        <PurchaseRequestDialog
          handle={store.handle}
          target={requesting}
          onClose={() => setRequesting(null)}
        />
      ) : null}
    </div>
  );
}

function AtmospherePlayer({
  name,
  src,
  soundOn,
  playKey,
  needsGesture,
  onToggle,
}: {
  name: string;
  src: string;
  soundOn: boolean;
  playKey: number;
  needsGesture: boolean;
  onToggle: () => void;
}) {
  return (
    <div>
      <div
        className="relative overflow-hidden rounded-lg border bg-black/70 backdrop-blur"
        style={{ borderColor: "var(--halo-a)" }}
      >
        <div className="relative aspect-video w-full">
          {soundOn ? (
            <iframe
              key={playKey}
              title={`${name} atmosphere`}
              src={src}
              className="absolute inset-0 size-full"
              allow="autoplay; encrypted-media; clipboard-write; fullscreen; picture-in-picture"
            />
          ) : (
            <div
              className="absolute inset-0 flex items-center justify-center text-[9px] uppercase tracking-[0.22em]"
              style={{ color: "var(--cel-muted)" }}
            >
              Paused
            </div>
          )}
        </div>
        <Button
          type="button"
          onClick={onToggle}
          aria-label={soundOn ? "Pause atmosphere" : "Play atmosphere"}
          variant="outline"
          size="icon"
          className="absolute bottom-1.5 right-1.5 size-8 rounded-full border bg-black/70 p-0 backdrop-blur transition-opacity hover:bg-black/70 hover:opacity-80"
          style={{ borderColor: "var(--halo-a)", color: "var(--cel-fg)" }}
        >
          {soundOn ? (
            <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden>
              <rect x="6" y="5" width="4" height="14" />
              <rect x="14" y="5" width="4" height="14" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden>
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </Button>
      </div>
      {needsGesture ? (
        <p
          className="mt-1 text-center text-[9px] uppercase tracking-[0.22em]"
          style={{ color: "var(--halo-a)" }}
        >
          Tap play for sound
        </p>
      ) : null}
    </div>
  );
}
