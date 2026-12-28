import { Link } from "@tanstack/react-router";
import { ArrowRight, MapPin, Store as StoreIcon } from "lucide-react";
import { initialsOf, money } from "@/lib/market-embed";
import type { StoreCardData } from "@/components/market/store-card";

/** Modern e-commerce seller tile used in the KnL Mall store directory. */
export function StoreRetailCard({
  data,
  index = 0,
  onEnter,
}: {
  data: StoreCardData;
  index?: number;
  onEnter?: (handle: string) => void;
}) {
  const { store, serviceCount, preview, from, currency } = data;
  const tags = (data.categories?.length ? data.categories : preview).slice(0, 2);

  return (
    <Link
      to="/market/$handle"
      params={{ handle: store.handle }}
      onClick={(event) => {
        if (!onEnter) return;
        event.preventDefault();
        onEnter(store.handle);
      }}
      className="shop-tile group flex h-full flex-col overflow-hidden text-left"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <span className="shop-tile-cover relative block aspect-[16/9] overflow-hidden">
        {store.background_url || store.avatar_url ? (
          <img
            src={store.background_url || store.avatar_url || ""}
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <span className="flex size-full items-center justify-center">
            <StoreIcon className="size-7 opacity-30" />
          </span>
        )}
      </span>

      <span className="relative -mt-7 block px-5">
        <span className="shop-tile-avatar block size-14 overflow-hidden rounded-md">
          {store.avatar_url ? (
            <img
              src={store.avatar_url}
              alt={`${store.display_name} logo`}
              loading="lazy"
              className="size-full object-cover"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-base font-bold">
              {initialsOf(store.display_name)}
            </span>
          )}
        </span>
      </span>

      <span className="flex flex-1 flex-col px-5 pb-5 pt-4">
        <span className="font-luxe-display block text-xl leading-tight">
          {store.display_name}
        </span>
        <span className="shop-tile-muted mt-1 flex min-w-0 items-center gap-1 text-xs">
          <MapPin className="size-3.5 shrink-0" />
          <span className="min-w-0 truncate">
            {store.location || store.business_type || "Online store"}
          </span>
        </span>

        {store.tagline ? (
          <span className="shop-tile-muted mt-2 line-clamp-2 block text-[13px] leading-snug">
            {store.tagline}
          </span>
        ) : null}

        {tags.length ? (
          <span className="mt-3 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span key={tag} className="shop-chip truncate">
                {tag}
              </span>
            ))}
          </span>
        ) : null}

        <span className="mt-auto flex items-end justify-between gap-3 border-t border-luxe-line pt-4 mt-5">
          <span className="block min-w-0">
            <span className="shop-tile-muted block text-[11px]">
              {serviceCount} {serviceCount === 1 ? "listing" : "listings"}
            </span>
            <span className="block truncate text-sm font-bold">
              {from !== null ? `from ${money(from, currency)}` : "Browse store"}
            </span>
          </span>
          <span className="shop-tile-cta flex items-center gap-1 whitespace-nowrap">
            Explore
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </span>
      </span>
    </Link>
  );
}
