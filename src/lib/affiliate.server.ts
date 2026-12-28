/** Server-only helpers for the affiliate link layer. */

import { SITE_URL } from "./site";
import { networkParam } from "./affiliate";

export const shortUrl = (slug: string) => `${SITE_URL}/go/${slug}`;
export const bioUrl = (handle: string) => `${SITE_URL}/l/${handle}`;

/** `{slug}-{platform}-{account}-{content}` — trimmed to the 255-char network limit. */
export const buildSubId = (parts: {
  slug: string;
  platform?: string | null;
  account?: string | null;
  contentId?: string | null;
}) =>
  [parts.slug, parts.platform ?? "direct", parts.account ?? "", parts.contentId ?? ""]
    .filter(Boolean)
    .join("~")
    .replace(/[^a-zA-Z0-9~_-]/g, "")
    .slice(0, 255);

/** Adds the network's own sub-id parameter to the destination, keeping existing query. */
export const withSubId = (destination: string, network: string, subid: string) => {
  try {
    const url = new URL(destination);
    url.searchParams.set(networkParam(network), subid);
    return url.toString();
  } catch {
    return destination;
  }
};

const BOTS =
  /bot|crawler|spider|crawling|facebookexternalhit|slackbot|whatsapp|telegrambot|preview|headless|python-requests|curl|wget|monitor/i;

export const looksLikeBot = (userAgent: string | null) =>
  !userAgent || BOTS.test(userAgent);
