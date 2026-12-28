/** Public origin that actually serves this deployment's uploaded media. */
const FALLBACK_ORIGIN = "https://oasis-lead-signal-priority.lovable.app";
const LEGACY_HOST = "knlmall.knltechnologies.com";

export function mediaOrigin(configured?: string): string {
  try {
    const url = new URL((configured ?? "").trim());
    if (url.protocol === "https:") return url.origin;
  } catch { /* fall back */ }
  return FALLBACK_ORIGIN;
}

/** Make media URLs reachable by social platforms (absolute, on a live host). */
export function publicMediaUrl(url: string | null | undefined, configured?: string): string | null {
  const value = (url ?? "").trim();
  if (!value) return null;
  const origin = mediaOrigin(configured);
  if (value.startsWith("http")) {
    try {
      const u = new URL(value);
      if (u.hostname === LEGACY_HOST && u.pathname.startsWith("/api/public/")) return `${origin}${u.pathname}${u.search}`;
    } catch { /* keep as is */ }
    return value;
  }
  return `${origin}${value.startsWith("/") ? value : `/${value}`}`;
}
