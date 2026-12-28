import { SITE_URL } from "./site";

/**
 * Names the app itself uses as the first part of an address. A store with one
 * of these handles keeps its longer /market/<handle> link, because the short
 * one would open the app page instead of the store.
 */
export const RESERVED_STORE_LINKS: ReadonlySet<string> = new Set([
  "account", "admin", "api", "assets", "auth", "automations", "billing", "business-os",
  "capture", "content", "dashboard", "data-deletion", "f", "favicon", "go", "hr", "hr-login",
  "index", "knl", "knl-studio", "l", "leads", "lovable", "market", "my-stock", "onboarding",
  "os", "privacy", "reels", "register", "reset-password", "robots", "routing", "shortlist",
  "sitemap", "store", "studio", "studio-invite", "supermarket", "supermarket-desk", "team",
  "team-login", "terms", "track", "waitlist", "welcome", "wholesale",
]);

const HANDLE_RE = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

/** True when an address segment could be a store handle worth looking up. */
export function isStoreLinkCandidate(segment: string): boolean {
  const s = segment.toLowerCase();
  return HANDLE_RE.test(s) && !RESERVED_STORE_LINKS.has(s);
}

/** Shortest working path for a store: /<handle>, or /market/<handle> for reserved names. */
export function storeShortPath(handle: string): string {
  const h = handle.toLowerCase();
  return isStoreLinkCandidate(h) ? `/${h}` : `/market/${encodeURIComponent(h)}`;
}

/** The link a seller shares, on the main domain. */
export function storeShortUrl(handle: string): string {
  return `${SITE_URL}${storeShortPath(handle)}`;
}
