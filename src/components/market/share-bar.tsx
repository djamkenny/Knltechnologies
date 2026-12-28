import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SITE_URL, canonical } from "@/lib/site";

/**
 * Absolute, shareable URL for a path. Preview/sandbox origins are never shared —
 * those links are rewritten onto the public marketplace domain so a shared store
 * profile always opens that exact storefront for anyone.
 */
export function useAbsoluteUrl(path: string) {
  const [origin, setOrigin] = useState(SITE_URL);
  useEffect(() => {
    const here = window.location.origin;
    const shareable =
      !/localhost|127\.0\.0\.1|\.lovableproject\.com|lovable\.app$/i.test(
        window.location.hostname,
      ) || /^knlmall\./i.test(window.location.hostname);
    setOrigin(shareable ? here : SITE_URL);
  }, []);
  return origin ? `${origin}${path.startsWith("/") ? path : `/${path}`}` : canonical(path);
}

export async function copyLink(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Link copied — paste it anywhere");
  } catch {
    toast.error("Could not copy the link");
  }
}

const networks = (url: string, text: string) => [
  { id: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}` },
  { id: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}` },
  { id: "x", label: "X", href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}` },
  {
    id: "linkedin",
    label: "LinkedIn",
    href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
  },
  { id: "email", label: "Email", href: `mailto:?subject=${encodeURIComponent(text)}&body=${encodeURIComponent(url)}` },
];

/**
 * Copy + social share row. `tone` picks between the celestial storefront palette
 * and the dashboard's own tokens.
 */
export function ShareBar({
  url,
  text,
  tone = "app",
  compact = false,
}: {
  url: string;
  text: string;
  tone?: "app" | "celestial" | "retail";
  compact?: boolean;
}) {
  const cel = tone === "celestial";
  const retail = tone === "retail";
  const btn = cel
    ? "border px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] transition-opacity hover:opacity-80"
    : retail
      ? "border border-[var(--retail-line-dark)] bg-[var(--retail-surface)] px-3 py-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--retail-ink)] transition-colors hover:bg-[var(--retail-soft)] hover:border-[var(--retail-ink)]"
      : "border border-border px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground";
  const style = cel
    ? { borderColor: "var(--cel-line)", color: "var(--cel-fg)" }
    : undefined;
  const shareAccent = retail
    ? "border-[var(--retail-ink)] bg-[var(--retail-yellow)] hover:bg-[var(--retail-yellow-strong)]"
    : undefined;

  const nativeShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: text, text, url });
        return;
      } catch {
        /* user dismissed — fall through to copy */
      }
    }
    await copyLink(url);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => void nativeShare()}
        className={[btn, shareAccent].filter(Boolean).join(" ")}
        style={cel ? { ...style, borderColor: "var(--halo-a)" } : undefined}
      >
        Share
      </button>
      <button type="button" onClick={() => void copyLink(url)} className={btn} style={style}>
        Copy link
      </button>
      {compact
        ? null
        : networks(url, text).map((n) => (
            <a
              key={n.id}
              href={n.href}
              target="_blank"
              rel="noreferrer noopener"
              className={btn}
              style={style}
            >
              {n.label}
            </a>
          ))}
    </div>
  );
}
