import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronLeft, ChevronRight, Megaphone, Store } from "lucide-react";
import type { MarketDeal } from "@/lib/market.functions";

function shuffle<T>(rows: T[]): T[] {
  const a = rows.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Rotating ads of random products from published stores. Shuffles after mount to keep SSR stable. */
export function StoreSpotlight({ deals }: { deals: MarketDeal[] }) {
  const [ads, setAds] = useState<MarketDeal[]>(() => deals.filter((d) => d.image).slice(0, 12));
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    // One product per store first, then the rest — so every seller gets a turn.
    const pool = shuffle(deals.filter((d) => d.image && (d.stock == null || d.stock > 0)));
    const seen = new Set<string>();
    const first: MarketDeal[] = [];
    const rest: MarketDeal[] = [];
    for (const d of pool) (seen.has(d.handle) ? rest : (seen.add(d.handle), first)).push(d);
    setAds([...first, ...rest].slice(0, 12));
    setI(0);
  }, [deals]);

  useEffect(() => {
    if (paused || ads.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % ads.length), 5000);
    return () => window.clearInterval(t);
  }, [paused, ads.length]);

  if (!ads.length) return null;
  const ad = ads[i % ads.length]!;
  const go = (step: number) => setI((n) => (n + step + ads.length) % ads.length);

  return (
    <section
      aria-label="Sponsored products from KnL Mall stores"
      className="mx-auto w-full max-w-[1440px] px-4 pt-6 sm:px-6"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="overflow-hidden border border-luxe-line bg-luxe-ink text-luxe-on-ink">
        <div className="grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <Link
            to="/market/$handle/listing/$listingId"
            params={{ handle: ad.handle, listingId: ad.id }}
            className="group relative block aspect-[4/3] overflow-hidden md:aspect-auto md:min-h-[340px]"
          >
            <img
              key={ad.id}
              src={ad.image!}
              alt={ad.title}
              className="spotlight-in absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 bg-luxe-accent px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-luxe-ink">
              <Megaphone className="size-3" /> Featured ad
            </span>
          </Link>
          <div key={ad.id} className="spotlight-in flex min-w-0 flex-col justify-center gap-4 p-6 sm:p-10">
            <p className="flex min-w-0 items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-luxe-accent">
              <Store className="size-3.5 shrink-0" />
              <span className="truncate">{ad.seller}</span>
            </p>
            <h2 className="font-[family-name:var(--font-luxe-display)] text-3xl leading-tight text-luxe-on-ink sm:text-4xl">
              {ad.title}
            </h2>
            <p className="text-2xl font-semibold tabular-nums">
              {ad.price > 0 ? `${ad.currency === "GHS" ? "GH₵" : ad.currency + " "}${ad.price.toLocaleString()}` : "Ask for price"}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/market/$handle/listing/$listingId"
                params={{ handle: ad.handle, listingId: ad.id }}
                className="inline-flex items-center gap-2 bg-luxe-accent px-5 py-3 text-sm font-bold text-luxe-ink transition-opacity hover:opacity-90"
              >
                Shop now <ArrowRight className="size-4" />
              </Link>
              <Link
                to="/market/$handle"
                params={{ handle: ad.handle }}
                className="inline-flex items-center gap-2 border border-luxe-accent/60 px-5 py-3 text-sm font-semibold hover:bg-luxe-accent/10"
              >
                Visit store
              </Link>
            </div>
            {ads.length > 1 ? (
              <div className="mt-2 flex items-center gap-3">
                <button type="button" aria-label="Previous ad" onClick={() => go(-1)} className="grid size-9 place-items-center border border-luxe-accent/40 hover:bg-luxe-accent/10">
                  <ChevronLeft className="size-4" />
                </button>
                <button type="button" aria-label="Next ad" onClick={() => go(1)} className="grid size-9 place-items-center border border-luxe-accent/40 hover:bg-luxe-accent/10">
                  <ChevronRight className="size-4" />
                </button>
                <div className="flex min-w-0 flex-wrap gap-1.5">
                  {ads.map((a, n) => (
                    <button
                      key={a.id}
                      type="button"
                      aria-label={`Show ad ${n + 1}`}
                      onClick={() => setI(n)}
                      className={`h-1.5 transition-all ${n === i ? "w-6 bg-luxe-accent" : "w-2 bg-luxe-accent/35"}`}
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
