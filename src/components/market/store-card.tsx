import { cardClass, initialsOf, money } from "@/lib/market-embed";
import type { Storefront } from "@/lib/market.functions";
import { Link } from "@tanstack/react-router";

export interface StoreCardData {
  store: Storefront;
  serviceCount: number;
  preview: string[];
  categories?: string[];
  from: number | null;
  currency: string;
}

const line = { borderColor: "var(--cel-line)" } as const;
const muted = { color: "var(--cel-muted)" } as const;

function Avatar({ store, size }: { store: Storefront; size: number }) {
  return (
    <span
      className="halo block shrink-0 rounded-full"
      style={{ width: size, height: size }}
      aria-hidden={false}
    >
      {store.avatar_url ? (
        <img
          src={store.avatar_url}
          alt={`${store.display_name} profile`}
          loading="lazy"
          className="rounded-full object-cover"
          style={{ width: size, height: size }}
        />
      ) : (
        <span
          className="flex items-center justify-center rounded-full bg-black/50 font-semibold"
          style={{ width: size, height: size, fontSize: size / 4 }}
        >
          {initialsOf(store.display_name)}
        </span>
      )}
    </span>
  );
}

function Tags({ preview }: { preview: string[] }) {
  if (!preview.length) return null;
  return (
    <span className="relative flex flex-wrap gap-1.5">
      {preview.map((p) => (
        <span
          key={p}
          className="border px-2 py-1 text-[10px] uppercase tracking-[0.12em]"
          style={{ ...line, ...muted }}
        >
          {p}
        </span>
      ))}
    </span>
  );
}

/** One seller tile, rendered in whichever sci-fi style the seller picked. */
export function StoreCard({
  data,
  index,
  onEnter,
  styleOverride,
}: {
  data: StoreCardData;
  index?: number;
  onEnter?: (handle: string) => void;
  styleOverride?: string;
}) {
  const { store, serviceCount, preview, from, currency } = data;
  const variant = styleOverride ?? store.card_style ?? "holo";
  const price = from !== null ? `from ${money(from, currency)}` : "Enter →";

  const shell = (children: React.ReactNode, extra = "") => (
    <Link
      to="/market/$handle"
      params={{ handle: store.handle }}
      data-accent={store.accent}
      onClick={(event) => {
        if (!onEnter) return;
        event.preventDefault();
        onEnter(store.handle);
      }}
      className={`rise-in group relative overflow-hidden text-left ${cardClass[variant] ?? "card-holo"} ${extra}`}
      style={{ animationDelay: `${(index ?? 0) * 70}ms` }}
    >
      {store.background_url ? (
        <span
          className="pointer-events-none absolute inset-0 opacity-20 transition-opacity duration-500 group-hover:opacity-40"
          style={{
            backgroundImage: `url(${store.background_url})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
          aria-hidden
        />
      ) : null}
      <span
        className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3"
        style={{ background: "linear-gradient(to top, var(--cel-bg-2), transparent)" }}
        aria-hidden
      />
      {children}
    </Link>
  );

  if (variant === "orbit") {
    return shell(
      <span className="relative flex flex-col items-center px-6 pb-6 pt-8 text-center">
        <Avatar store={store} size={104} />
        <span className="mt-5 block truncate text-base font-semibold">{store.display_name}</span>
        <span className="block font-mono text-[11px]" style={{ color: "var(--halo-a)" }}>
          @{store.handle}
        </span>
        {store.tagline ? (
          <span className="mt-3 line-clamp-2 block text-[13px] leading-relaxed" style={muted}>
            {store.tagline}
          </span>
        ) : null}
        <span className="mt-5 h-px w-24 beam-line" aria-hidden />
        <span
          className="mt-4 flex w-full items-center justify-between text-[11px] uppercase tracking-[0.16em]"
          style={muted}
        >
          <span>{serviceCount} services</span>
          <span style={{ color: "var(--cel-fg)" }}>{price}</span>
        </span>
      </span>,
    );
  }

  if (variant === "monolith") {
    return shell(
      <span className="relative flex h-full flex-col p-6">
        <span className="flex items-start gap-4">
          <Avatar store={store} size={56} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-semibold">{store.display_name}</span>
            <span
              className="block truncate font-mono text-[11px]"
              style={{ color: "var(--halo-a)" }}
            >
              @{store.handle}
            </span>
          </span>
          <span
            className="font-mono text-[10px] uppercase tracking-[0.2em]"
            style={muted}
          >
            {String(serviceCount).padStart(2, "0")}
          </span>
        </span>
        {store.tagline ? (
          <span className="mt-4 block text-sm leading-relaxed" style={muted}>
            {store.tagline}
          </span>
        ) : null}
        <span className="mt-auto pt-5">
          <Tags preview={preview} />
          <span
            className="mt-4 flex items-center justify-between border-t pt-3 font-mono text-[11px] uppercase tracking-[0.18em]"
            style={{ ...line, ...muted }}
          >
            <span>{store.location ?? "Remote"}</span>
            <span style={{ color: "var(--cel-fg)" }}>{price}</span>
          </span>
        </span>
      </span>,
    );
  }

  if (variant === "shard") {
    return shell(
      <span className="relative block p-6 pt-8">
        <span className="flex items-center justify-between gap-4">
          <span className="min-w-0">
            <span className="block truncate text-lg font-semibold">{store.display_name}</span>
            <span
              className="block truncate font-mono text-[11px]"
              style={{ color: "var(--halo-a)" }}
            >
              @{store.handle}
            </span>
          </span>
          <Avatar store={store} size={64} />
        </span>
        {store.tagline ? (
          <span className="mt-4 line-clamp-2 block text-[13px] leading-relaxed" style={muted}>
            {store.tagline}
          </span>
        ) : null}
        <span className="mt-4 block">
          <Tags preview={preview} />
        </span>
        <span className="mt-6 flex items-end justify-between">
          <span className="block font-mono text-xl tabular" style={{ color: "var(--cel-fg)" }}>
            {from !== null ? money(from, currency) : "—"}
          </span>
          <span className="text-[11px] uppercase tracking-[0.2em]" style={muted}>
            {serviceCount} services
          </span>
        </span>
      </span>,
    );
  }

  if (variant === "prism") {
    return shell(
      <span className="relative block p-6">
        <span className="flex items-start gap-4">
          <Avatar store={store} size={72} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lg font-semibold leading-tight">
              {store.display_name}
            </span>
            <span className="block truncate font-mono text-[11px]" style={{ color: "var(--halo-a)" }}>
              @{store.handle}
            </span>
            {store.tagline ? (
              <span className="mt-2 line-clamp-2 block text-[13px] leading-relaxed" style={muted}>
                {store.tagline}
              </span>
            ) : null}
          </span>
        </span>
        <span className="mt-5 block h-px w-full beam-line" aria-hidden />
        <span className="mt-4 block">
          <Tags preview={preview} />
        </span>
        <span className="mt-5 grid grid-cols-2 gap-3 text-[11px] uppercase tracking-[0.16em]">
          <span className="block border px-3 py-2" style={{ ...line, ...muted }}>
            {serviceCount} services
          </span>
          <span
            className="block border px-3 py-2 text-right font-mono"
            style={{ ...line, color: "var(--cel-fg)" }}
          >
            {price}
          </span>
        </span>
      </span>,
    );
  }

  if (variant === "circuit") {
    return shell(
      <span className="relative block p-6 font-mono">
        <span className="flex items-center gap-3 text-[10px] uppercase tracking-[0.24em]" style={muted}>
          <span className="h-px flex-1 beam-line" aria-hidden />
          node/{String((index ?? 0) + 1).padStart(3, "0")}
        </span>
        <span className="mt-4 flex items-center gap-4">
          <Avatar store={store} size={58} />
          <span className="min-w-0">
            <span className="block truncate text-base font-semibold tracking-tight">
              {store.display_name}
            </span>
            <span className="block truncate text-[11px]" style={{ color: "var(--halo-a)" }}>
              @{store.handle}
            </span>
          </span>
        </span>
        {store.tagline ? (
          <span className="mt-4 line-clamp-2 block font-sans text-[13px] leading-relaxed" style={muted}>
            {store.tagline}
          </span>
        ) : null}
        <span className="mt-4 block">
          <Tags preview={preview} />
        </span>
        <span
          className="mt-5 grid grid-cols-2 gap-px border-t pt-3 text-[10px] uppercase tracking-[0.2em]"
          style={{ ...line, ...muted }}
        >
          <span>svc :: {String(serviceCount).padStart(2, "0")}</span>
          <span className="text-right" style={{ color: "var(--cel-fg)" }}>
            {price}
          </span>
        </span>
      </span>,
    );
  }

  if (variant === "veil") {
    return shell(
      <span className="relative flex flex-col items-start px-7 pb-7 pt-8">
        <Avatar store={store} size={86} />
        <span className="mt-5 block truncate text-xl font-semibold tracking-tight">
          {store.display_name}
        </span>
        <span className="block font-mono text-[11px]" style={{ color: "var(--halo-a)" }}>
          @{store.handle}
          {store.location ? ` · ${store.location}` : ""}
        </span>
        {store.tagline ? (
          <span className="mt-3 line-clamp-3 block text-sm leading-relaxed" style={muted}>
            {store.tagline}
          </span>
        ) : null}
        <span className="mt-5 flex w-full items-center justify-between">
          <span className="text-[11px] uppercase tracking-[0.18em]" style={muted}>
            {serviceCount} services
          </span>
          <span
            className="rounded-full border px-4 py-1.5 text-[11px] uppercase tracking-[0.16em]"
            style={{ ...line, color: "var(--cel-fg)" }}
          >
            {price}
          </span>
        </span>
      </span>,
    );
  }

  if (variant === "terminal") {
    return shell(
      <span className="relative block p-5 font-mono text-[12px] leading-relaxed">
        <span
          className="flex items-center justify-between text-[10px] uppercase tracking-[0.22em]"
          style={muted}
        >
          <span>knl://market</span>
          <span>{store.location ?? "remote"}</span>
        </span>
        <span className="mt-4 flex items-center gap-3">
          <Avatar store={store} size={44} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{store.display_name}</span>
            <span className="block truncate text-[11px]" style={{ color: "var(--halo-a)" }}>
              @{store.handle}
            </span>
          </span>
        </span>
        <span className="mt-4 block" style={muted}>
          <span className="block">&gt; services --count {serviceCount}</span>
          <span className="block">&gt; rate --from {price.replace("from ", "")}</span>
          {store.tagline ? (
            <span className="mt-1 line-clamp-2 block">&gt; {store.tagline}</span>
          ) : null}
        </span>
        <span className="mt-4 block">
          <Tags preview={preview} />
        </span>
        <span className="mt-4 flex items-center gap-2" style={{ color: "var(--cel-fg)" }}>
          <span className="text-[11px] uppercase tracking-[0.2em]">enter</span>
          <span className="caret-blink inline-block h-3 w-2" style={{ background: "var(--halo-a)" }} aria-hidden />
        </span>
      </span>,
    );
  }

  // holo (default)
  return shell(
    <span className="relative block p-6">
      <span className="relative flex items-center gap-4">
        <Avatar store={store} size={64} />
        <span className="min-w-0">
          <span className="block truncate text-base font-semibold">{store.display_name}</span>
          <span className="block truncate font-mono text-[11px]" style={{ color: "var(--halo-a)" }}>
            @{store.handle}
          </span>
          {store.location ? (
            <span className="mt-1 block truncate text-[11px]" style={muted}>
              {store.location}
            </span>
          ) : null}
        </span>
      </span>
      {store.tagline ? (
        <span className="relative mt-4 block text-sm leading-relaxed" style={muted}>
          {store.tagline}
        </span>
      ) : null}
      <span className="relative mt-4 block">
        <Tags preview={preview} />
      </span>
      <span
        className="relative mt-5 flex items-center justify-between border-t pt-4 text-[11px] uppercase tracking-[0.16em]"
        style={{ ...line, ...muted }}
      >
        <span>{serviceCount} services</span>
        <span style={{ color: "var(--cel-fg)" }}>{price}</span>
      </span>
    </span>,
  );
}
