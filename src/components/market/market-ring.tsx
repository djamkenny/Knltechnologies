import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { StoreCardData } from "@/components/market/store-card";
import { initialsOf, storeTheme } from "@/lib/market-embed";
import ringLogo from "@/assets/knl-mall-full.png.asset.json";
import { Link } from "@tanstack/react-router";
import { Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const FALLBACK_CATEGORY = "Marketplace";

function categoryOf(data: StoreCardData) {
  return data.categories?.[0]?.trim() || data.store.business_type?.trim() || FALLBACK_CATEGORY;
}

export function MarketRing({
  stores,
  onEnter,
  compact = false,
}: {
  stores: StoreCardData[];
  onEnter: (handle: string) => void;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef(1);
  zoomRef.current = zoom;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const pointers = new Map<number, { x: number; y: number }>();
    let startDistance = 0;
    let startZoom = 1;

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = Array.from(pointers.values());
        if (!a || !b) return;
        startDistance = Math.hypot(a.x - b.x, a.y - b.y);
        startZoom = zoomRef.current;
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2 && startDistance > 0) {
        const [a, b] = Array.from(pointers.values());
        if (!a || !b) return;
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        const next = Math.min(2.5, Math.max(0.6, startZoom * (distance / startDistance)));
        setZoom(next);
      }
    };
    const onPointerEnd = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) startDistance = 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2) e.preventDefault();
    };

    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerup", onPointerEnd);
    el.addEventListener("pointercancel", onPointerEnd);
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", onPointerEnd);
      el.removeEventListener("pointercancel", onPointerEnd);
      el.removeEventListener("touchmove", onTouchMove);
    };
  }, []);

  const orbiting = stores.slice(0, expanded ? 12 : 8);
  const categories = useMemo(() => {
    const names = Array.from(new Set(orbiting.map(categoryOf)));
    return names.slice(0, expanded ? 4 : 3);
  }, [expanded, orbiting]);

  const arranged = orbiting.map((data, index) => {
    const rawCategory = categoryOf(data);
    const categoryIndex = categories.indexOf(rawCategory);
    const ringIndex = categoryIndex >= 0 ? categoryIndex : Math.max(categories.length - 1, 0);
    return {
      data,
      ringIndex,
      // Spread merchants around the full circle. Grouping every single-store
      // category at the same starting angle caused profiles to pile up on phones.
      angle: (360 / Math.max(orbiting.length, 1)) * index - 90,
    };
  });

  return (
    <section className={`market-ring-section relative z-10 flex w-full flex-col ${compact ? "market-ring-section-compact" : "mx-auto max-w-[1440px] px-4 pb-6 pt-4 sm:px-6"}`}>
      <div
        ref={stageRef}
        className="market-ring-stage relative flex flex-1 items-center justify-center [touch-action:pan-y]"
        data-expanded={expanded ? "true" : "false"}
      >
        <div
          className="market-ring"
          aria-label="KnL Mall shops orbiting by business category"
          style={{ "--ring-zoom": zoom } as CSSProperties}
        >
        {categories.map((category, index) => (
          <div
            key={category}
            className="market-category-axis"
            style={{ "--axis-index": index } as CSSProperties}
            aria-hidden
          >
            <span className="market-axis-label">{category}</span>
          </div>
        ))}
        <div className="market-ring-core">
          <img
            src={ringLogo.url}
            alt="KnL Mall"
            className="mx-auto block h-12 w-auto object-contain sm:h-16"
          />
        </div>

        {arranged.map(({ data, ringIndex, angle }, index) => {
          const { store } = data;
          const ringStyle = {
            "--ring-angle": `${angle}deg`,
            "--ring-delay": `${-index * 1.8}s`,
            "--ring-index": ringIndex,
            "--ring-speed": `${34 + ringIndex * 11}s`,
          } as CSSProperties;
          return (
            <div key={store.id} className="market-ring-node" style={ringStyle}>
              <Link
                {...storeTheme(store)}
                to="/market/$handle"
                params={{ handle: store.handle }}
                className="market-ring-merchant group"
                onClick={(event) => {
                  event.preventDefault();
                  onEnter(store.handle);
                }}
                aria-label={`Visit ${store.display_name}`}
              >
                <span className="market-ring-avatar halo block size-10 rounded-full sm:size-12">
                  {store.avatar_url ? (
                    <img
                      src={store.avatar_url}
                      alt=""
                      className="size-10 rounded-full object-cover sm:size-12"
                    />
                  ) : (
                    <span className="flex size-10 items-center justify-center rounded-full text-xs font-semibold sm:size-12 sm:text-sm">
                      {initialsOf(store.display_name)}
                    </span>
                  )}
                </span>
                <span className="mt-2 block max-w-20 truncate text-[10px] font-semibold sm:text-[11px]">
                  {store.display_name}
                </span>
                <span className="block max-w-20 truncate text-[9px]" style={{ color: "var(--orbit-muted)" }}>
                  {categoryOf(data)}
                </span>
              </Link>
            </div>
          );
        })}
        </div>

        <div className="market-orbit-controls absolute right-0 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-3">
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="size-11 rounded-full border-[var(--orbit-line)] bg-[var(--orbit-glass)] text-[var(--orbit-fg)] backdrop-blur-xl hover:bg-[var(--orbit-accent)] hover:text-[var(--orbit-bg)]"
            onClick={() => setExpanded((value) => !value)}
            aria-label={expanded ? "Collapse category orbit" : "Expand category orbit"}
            title={expanded ? "Collapse orbit" : "Expand orbit"}
          >
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </Button>
          <span className="market-control-line" aria-hidden />
          <span className="market-control-label">{expanded ? "Collapse" : "Expand"}</span>
        </div>
      </div>

      {!compact ? <div className="market-hero-copy grid gap-4 border-t border-[var(--orbit-line)] bg-[var(--retail-surface)] p-5 text-[var(--retail-ink)] sm:grid-cols-[minmax(0,1fr)_minmax(15rem,0.65fr)] sm:items-end sm:gap-8 sm:p-7">
        <div className="min-w-0 max-w-2xl text-left">
          <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[var(--retail-accent)]">
            Featured merchant discovery
          </p>
          <h1 className="mt-2 font-[var(--font-market-display)] text-4xl font-bold uppercase leading-none sm:text-5xl lg:text-6xl">
            Find your next favourite store<span className="text-[var(--retail-accent)]">.</span>
          </h1>
        </div>
        <p className="hidden min-w-0 max-w-[34ch] justify-self-end text-right text-sm leading-relaxed text-[var(--retail-muted)] sm:block">
          Browse the orbit by business category, then enter a store to shop its products and services.
        </p>
      </div> : null}
    </section>
  );
}