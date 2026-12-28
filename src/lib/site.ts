/** Canonical public origin for the marketplace (used by SEO tags + sitemap). */
export const SITE_URL = "https://hr.careeredupersonnel.com";

export const canonical = (path: string) =>
  `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
