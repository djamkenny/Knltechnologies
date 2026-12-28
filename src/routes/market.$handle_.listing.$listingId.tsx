import { useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { PurchaseRequestDialog, type RequestTarget } from "@/components/market/purchase-request";
import { ShareBar, useAbsoluteUrl } from "@/components/market/share-bar";
import { WhatsAppButton } from "@/components/market/whatsapp-button";
import { getStorefront } from "@/lib/market.functions";
import { money, storeTheme } from "@/lib/market-embed";
import { canonical } from "@/lib/site";
import logoAsset from "@/assets/knl-mall-full.png.asset.json";
import { Search } from "lucide-react";

const cleanDescription = (text: string | null | undefined, fallback: string) => {
  const value = (text ?? fallback).replace(/\s+/g, " ").trim();
  return value.length > 155 ? `${value.slice(0, 152).trimEnd()}…` : value;
};

export const Route = createFileRoute("/market/$handle_/listing/$listingId")({
  loader: async ({ params }) => {
    const bundle = await getStorefront({ data: { handle: params.handle } });
    const listing = bundle?.services.find((item) => item.id === params.listingId);
    if (!bundle || !listing) throw notFound();
    return { store: bundle.store, listing, reviews: bundle.reviews.filter((review) => review.service_id === listing.id) };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: "Listing unavailable — KnL Mall" },
          { name: "robots", content: "noindex, nofollow" },
        ],
      };
    }
    const { store, listing, reviews } = loaderData;
    const typeLabel = listing.kind === "product" ? "Product" : "Service";
    const title = `${listing.title} — ${store.display_name} | KnL Mall`;
    const description = cleanDescription(
      listing.description,
      `${typeLabel}: ${listing.title} from ${store.display_name}${store.location ? ` in ${store.location}` : ""}. View details and ${listing.kind === "product" ? "request to purchase" : "book"} on KnL Mall.`,
    );
    const url = canonical(`/market/${store.handle}/listing/${listing.id}`);
    const images = (listing.images.length ? listing.images : listing.image_url ? [listing.image_url] : []).filter(
      (image) => image.startsWith("https://"),
    );
    const rating = reviews.length
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
      : null;
    const offer = {
      "@type": "Offer",
      url,
      priceCurrency: listing.currency,
      ...(listing.price > 0 ? { price: String(listing.price) } : {}),
      availability:
        listing.kind === "product" && listing.stock != null && listing.stock <= 0
          ? "https://schema.org/OutOfStock"
          : "https://schema.org/InStock",
      seller: { "@type": "Organization", name: store.display_name },
    };
    const listingSchema =
      listing.kind === "product"
        ? {
            "@type": "Product",
            name: listing.title,
            description,
            url,
            ...(images.length ? { image: images } : {}),
            ...(listing.category ? { category: listing.category } : {}),
            ...(listing.condition ? { itemCondition: `https://schema.org/${listing.condition === "new" ? "NewCondition" : listing.condition === "used" ? "UsedCondition" : "RefurbishedCondition"}` } : {}),
            offers: offer,
            ...(rating != null
              ? { aggregateRating: { "@type": "AggregateRating", ratingValue: rating.toFixed(1), reviewCount: reviews.length } }
              : {}),
          }
        : {
            "@type": "Service",
            name: listing.title,
            description,
            url,
            ...(images.length ? { image: images } : {}),
            ...(listing.category ? { category: listing.category } : {}),
            provider: { "@type": "Organization", name: store.display_name, url: canonical(`/market/${store.handle}`) },
            offers: offer,
            ...(rating != null
              ? { aggregateRating: { "@type": "AggregateRating", ratingValue: rating.toFixed(1), reviewCount: reviews.length } }
              : {}),
          };
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: listing.kind === "product" ? "product" : "website" },
        { property: "og:site_name", content: "KnL Mall" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "robots", content: "index, follow, max-image-preview:large" },
        ...(images[0]
          ? [
              { property: "og:image", content: images[0] },
              { name: "twitter:image", content: images[0] },
              { property: "og:image:alt", content: `${listing.title} from ${store.display_name}` },
            ]
          : []),
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              listingSchema,
              {
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "KnL Mall", item: canonical("/") },
                  { "@type": "ListItem", position: 2, name: store.display_name, item: canonical(`/market/${store.handle}`) },
                  { "@type": "ListItem", position: 3, name: listing.title, item: url },
                ],
              },
            ],
          }),
        },
      ],
    };
  },
  notFoundComponent: () => (
    <main className="celestial flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-semibold">Listing unavailable</h1>
      <p className="text-sm opacity-70">This product or service is no longer available.</p>
      <Link to="/" className="border px-4 py-2 text-xs uppercase tracking-[0.16em]">Browse KnL Mall</Link>
    </main>
  ),
  component: ListingPage,
});

function ListingPage() {
  const { store, listing, reviews } = Route.useLoaderData();
  const [requesting, setRequesting] = useState<RequestTarget | null>(null);
  const [activePhoto, setActivePhoto] = useState(0);
  const listingUrl = useAbsoluteUrl(`/market/${store.handle}/listing/${listing.id}`);
  const photos = listing.images.length ? listing.images : listing.image_url ? [listing.image_url] : [];
  const rating = reviews.length
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : null;

  const facts: [string, string][] = [
    ["Seller", store.display_name],
    ...(store.location ? ([["Location", store.location]] as [string, string][]) : []),
    ...(listing.condition ? ([["Condition", listing.condition]] as [string, string][]) : []),
    ...(listing.kind === "product" && listing.stock != null
      ? ([["Stock", listing.stock > 0 ? `${listing.stock} units` : "Out of Stock"]] as [string, string][])
      : []),
    ...(listing.delivery_time
      ? ([[listing.kind === "product" ? "Delivery" : "Turnaround", listing.delivery_time]] as [
          string,
          string,
        ][])
      : []),
  ];

  return (
    <div {...storeTheme(store)} className="listing-retail celestial relative min-h-screen [overflow-x:clip]">
      <div className="pointer-events-none absolute inset-0 starfield opacity-50" aria-hidden />
      
      <header className="market-retail-header relative z-20">
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6">
          <Link to="/" aria-label="KnL Mall home"><img src={logoAsset.url} alt="KnL Mall" className="h-9 w-auto max-w-[108px] object-contain sm:h-11 sm:max-w-[150px]" /></Link>
          <Link to="/market/$handle" params={{ handle: store.handle }} className="market-search flex h-11 min-w-0 items-center justify-between bg-[var(--retail-surface)] px-3 text-sm text-[var(--retail-muted)]"><span className="truncate">Search {store.display_name}</span><Search className="size-5 text-[var(--retail-ink)]" /></Link>
          <Link to="/market/$handle" params={{ handle: store.handle }} className="text-right text-xs"><span className="block opacity-60">Sold by</span><strong className="line-clamp-1">{store.display_name}</strong></Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-[1440px] px-4 pb-24 pt-4 sm:px-6">
        <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.25em] opacity-40">
          <Link to="/" className="hover:opacity-100">Hub</Link>
          <span className="opacity-40">/</span>
          <Link to="/market/$handle" params={{ handle: store.handle }} className="hover:opacity-100">{store.handle}</Link>
          <span className="opacity-40">/</span>
          <span className="opacity-100" style={{ color: "var(--halo-a)" }}>{listing.title.slice(0, 20)}{listing.title.length > 20 ? '...' : ''}</span>
        </nav>

        <article className="listing-retail-layout grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.8fr)_minmax(18rem,0.55fr)] lg:items-start">
          <div className="space-y-4">
            {photos.length ? (
              <div className="listing-gallery grid gap-3">
                <div className="relative aspect-square overflow-hidden border bg-[var(--retail-soft)]" style={{ borderColor: "var(--retail-line)" }}>
                  <img src={photos[activePhoto] ?? photos[0]} alt={`${listing.title} photo ${activePhoto + 1}`} className="size-full object-contain" />
                </div>
                {photos.length > 1 ? (
                  <div className="grid grid-cols-5 gap-2">
                    {photos.slice(0, 5).map((photo, index) => (
                      <Button key={`${photo}-${index}`} type="button" variant="outline" onClick={() => setActivePhoto(index)} aria-label={`Show photo ${index + 1}`} className="h-auto aspect-square rounded-[2px] overflow-hidden p-0 shadow-none" style={{ borderColor: index === activePhoto ? "var(--retail-yellow-strong)" : "var(--retail-line)" }}>
                        <img src={photo} alt="" loading={index === 0 ? "eager" : "lazy"} className="size-full object-cover" />
                      </Button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="grid aspect-square place-items-center border bg-black/20 text-[10px] font-black uppercase tracking-[0.3em] opacity-20" style={{ borderColor: "var(--cel-line)" }}>
                No Visual Data Recorded
              </div>
            )}
          </div>

          <div className="listing-retail-information lg:self-start">
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em]" style={{ color: "var(--halo-a)" }}>
              <span className="opacity-40">{listing.kind} //</span>
              <span>{listing.category || 'General'}</span>
            </div>
            
             <h1 className="mt-4 font-[var(--font-market-display)] text-3xl font-bold leading-tight sm:text-4xl">{listing.title}</h1>
            
            <div className="mt-6 flex items-baseline gap-4 border-y py-6" style={{ borderColor: "var(--cel-line)" }}>
              <span className="font-mono text-4xl font-black tracking-tighter" style={{ color: "var(--halo-a)" }}>
                {listing.price > 0 ? money(listing.price, listing.currency) : "TBD"}
              </span>
              {rating != null && (
                <div className="flex flex-col border-l pl-4" style={{ borderColor: "var(--cel-line)" }}>
                  <span className="text-[18px]" style={{ color: "var(--halo-a)" }}>
                    {"★".repeat(Math.round(rating))}
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-widest opacity-40">
                    {rating.toFixed(1)} Rating
                  </span>
                </div>
              )}
            </div>

            {listing.description && (
              <div className="mt-8">
                <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-30 mb-3">System Description</p>
                <p className="whitespace-pre-line text-[16px] leading-relaxed opacity-90">
                  {listing.description}
                </p>
              </div>
            )}

            <div className="mt-8">
              <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-30 mb-4">Technical Specifications</p>
              <dl className="grid grid-cols-2 gap-px border bg-white/5" style={{ borderColor: "var(--cel-line)" }}>
                {facts.map(([k, v]) => (
                  <div key={k} className="flex flex-col p-4 border-r border-b" style={{ borderColor: "var(--cel-line)" }}>
                    <dt className="text-[9px] font-black uppercase tracking-[0.2em] opacity-40">{k}</dt>
                    <dd className="mt-1 text-[12px] font-bold uppercase tracking-wider">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>

          </div>

          <aside className="listing-buy-box luxury-buy-box space-y-5 border border-luxe-line bg-luxe-surface p-6 text-luxe-ink lg:sticky lg:top-4">
              <p className="text-xs font-semibold text-[var(--retail-muted)]">Purchase from {store.display_name}</p>
              <p className="font-luxe-display text-3xl">{listing.price > 0 ? money(listing.price, listing.currency) : "Price on request"}</p>
              <p className="text-sm font-semibold text-[var(--retail-success)]">{listing.kind === "product" && listing.stock === 0 ? "Currently unavailable" : "Available now"}</p>
              <Button
                type="button"
                disabled={listing.kind === "product" && listing.stock === 0}
                onClick={() => setRequesting({ id: listing.id, title: listing.title, kind: listing.kind, price: listing.price, currency: listing.currency })}
                variant="luxury"
                className="min-h-12 w-full whitespace-normal"
              >
                <span className="relative z-10">
                  {listing.kind === "product" ? (listing.stock === 0 ? "Out of stock" : "Request to purchase") : "Book this service"}
                </span>
              </Button>
              
              {store.whatsapp_number && (
                <WhatsAppButton handle={store.handle} number={store.whatsapp_number} serviceId={listing.id} message={`Hello ${store.display_name}, I'm interested in "${listing.title}" on KnL Mall.`} />
              )}
              
              <div className="border-t pt-4" style={{ borderColor: "var(--retail-line)" }}>
                <p className="mb-3 text-[9px] font-black uppercase tracking-[0.2em] text-[var(--retail-muted)]">Share this listing</p>
                <ShareBar url={listingUrl} text={`${listing.title} — ${store.display_name} on KnL Mall`} tone="retail" />
              </div>
          </aside>
        </article>

        {reviews.length ? (
          <section className="mt-24 border-t pt-12" style={{ borderColor: "var(--cel-line)" }}>
            <div className="mb-10 flex items-baseline gap-4">
              <h2 className="text-3xl font-black uppercase tracking-tighter">Verified Feedback</h2>
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              {reviews.map((review) => (
                <article key={review.id} className="border bg-white/[0.02] p-8 transition-colors hover:bg-white/[0.04]" style={{ borderColor: "var(--cel-line)" }}>
                  <div className="flex items-start justify-between">
                    <h3 className="text-[15px] font-bold uppercase tracking-tight">{review.customer_name}</h3>
                    <span className="text-[14px]" style={{ color: "var(--halo-a)" }}>
                      {"★".repeat(review.rating)}
                      <span className="opacity-20">{"★".repeat(5 - review.rating)}</span>
                    </span>
                  </div>
                  <p className="mt-6 text-[15px] leading-relaxed opacity-70">
                    {review.body}
                  </p>
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </main>

      {requesting ? <PurchaseRequestDialog handle={store.handle} target={requesting} onClose={() => setRequesting(null)} /> : null}
    </div>
  );
}

