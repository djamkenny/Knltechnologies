/** Turns a pasted Spotify / YouTube / SoundCloud / Apple Music link into an embed URL. */
export function musicEmbed(
  url: string | null,
  autoplay = false,
  muted = false,
): { src: string; height: number } | null {
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./, "");

  if (host === "open.spotify.com") {
    return {
      src: `https://open.spotify.com/embed${u.pathname}${autoplay ? "?autoplay=1" : ""}`,
      height: 152,
    };
  }
  const yt = (id: string) =>
    `https://www.youtube.com/embed/${id}?rel=0&playsinline=1&enablejsapi=1${autoplay ? `&autoplay=1&mute=${muted ? 1 : 0}` : ""}`;
  if (host === "youtu.be") {
    return { src: yt(u.pathname.replace(/^\//, "")), height: 160 };
  }
  if (host === "youtube.com" || host === "music.youtube.com") {
    const id = u.searchParams.get("v");
    if (id) return { src: yt(id), height: 160 };
    if (u.pathname.startsWith("/embed/"))
      return { src: yt(u.pathname.replace("/embed/", "")), height: 160 };
  }
  if (host === "soundcloud.com") {
    return {
      src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(u.toString())}&color=%23ffffff&visual=false&auto_play=${autoplay ? "true" : "false"}`,
      height: 140,
    };
  }
  if (host === "music.apple.com") {
    return { src: `https://embed.music.apple.com${u.pathname}${u.search}`, height: 160 };
  }
  return null;
}

/** Marketplace card designs a seller can choose between. */
export const cardStyles = [
  { id: "holo", label: "Holo Pod", note: "Floating glass panel, scanline sweep" },
  { id: "orbit", label: "Orbital Hub", note: "Round hub with a rotating orbit ring" },
  { id: "monolith", label: "Monolith", note: "Tall slab with an edge-lit spine" },
  { id: "shard", label: "Data Shard", note: "Angular clipped shard, saturated core" },
  { id: "prism", label: "Prism Facet", note: "Faceted glass with a refracting edge sheen" },
  { id: "circuit", label: "Circuit Deck", note: "Etched board traces with a corner node" },
  { id: "veil", label: "Nebula Veil", note: "Soft gradient bloom, rounded and weightless" },
  { id: "terminal", label: "Terminal Feed", note: "CRT console readout, mono type, blinking cursor" },
] as const;

export type CardStyle = (typeof cardStyles)[number]["id"];

export const cardClass: Record<string, string> = {
  holo: "card-holo",
  orbit: "card-orbit",
  monolith: "card-monolith",
  shard: "card-shard",
  prism: "card-prism",
  circuit: "card-circuit",
  veil: "card-veil",
  terminal: "card-terminal",
};


export const accents = [
  { id: "aurora", label: "Aurora", note: "Cyan → violet halo" },
  { id: "solar", label: "Solar", note: "Gold → amber halo" },
  { id: "nebula", label: "Nebula", note: "Magenta → indigo halo" },
  { id: "void", label: "Void", note: "Silver → white halo" },
] as const;

export const storeFonts = [
  { id: "modern", label: "Modern", note: "Clean and versatile" },
  { id: "editorial", label: "Editorial", note: "Refined serif character" },
  { id: "rounded", label: "Friendly", note: "Soft, approachable lettering" },
  { id: "mono", label: "Technical", note: "Precise monospaced type" },
] as const;

export type StoreFont = (typeof storeFonts)[number]["id"];

/** Quick-pick brand colours a seller can tap instead of using the colour wheel. */
export const brandColorPresets = [
  { id: "#22D3EE", label: "Cyan" },
  { id: "#3B82F6", label: "Blue" },
  { id: "#8B5CF6", label: "Violet" },
  { id: "#EC4899", label: "Pink" },
  { id: "#EF4444", label: "Red" },
  { id: "#F59E0B", label: "Amber" },
  { id: "#22C55E", label: "Green" },
  { id: "#14B8A6", label: "Teal" },
  { id: "#0B2545", label: "Navy" },
  { id: "#111827", label: "Graphite" },
] as const;

export const isBrandColor = (value: string | null | undefined) =>
  /^#[0-9a-fA-F]{6}$/.test((value ?? "").trim());

/**
 * Turns a store's appearance settings into the attributes/vars its page needs:
 * the seller's own colour when they picked one, plus light or dark background.
 */
export function storeTheme(opts: {
  accent?: string | null;
  brand_color?: string | null;
  light_mode?: boolean | null;
  font_style?: string | null;
}) {
  const hex = (opts.brand_color ?? "").trim();
  const style: Record<string, string> = {};
  if (isBrandColor(hex)) {
    style["--halo-a"] = hex;
    style["--halo-b"] = `color-mix(in oklab, ${hex} 70%, oklch(0.45 0.18 300))`;
    style["--halo-c"] = `color-mix(in oklab, ${hex} 50%, white)`;
  }
  return {
    "data-accent": opts.accent ?? "aurora",
    "data-cel": opts.light_mode ? "light" : "dark",
    "data-store-font": opts.font_style ?? "modern",
    style: style as React.CSSProperties,
  };
}

export const money = (n: number, currency: string) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);

export const initialsOf = (name: string) =>
  name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
