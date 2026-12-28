/** Client-safe definitions for the marketing studio. */

export interface MarketingListing {
  id: string;
  title: string;
  description: string | null;
  price: number;
  currency: string;
  kind: string;
  category: string | null;
  image_url: string | null;
  store_id: string;
  store_handle: string;
  store_name: string;
  store_location: string | null;
}

/** One shop that can be promoted on its own. */
export interface MarketingShop {
  id: string;
  handle: string;
  display_name: string;
  location: string | null;
  listing_count: number;
  from: number | null;
  currency: string;
  cover: string | null;
}

export interface MarketingPost {
  id: string;
  created_at: string;
  title: string;
  channel: string;
  body: string | null;
  status: string;
  image_url: string | null;
  video_url: string | null;
  listing_title: string | null;
  shop_name: string | null;
  /** Live permalinks returned by the platforms after publishing. */
  published_links: { channel: string; url: string }[];
  /** Every send attempt for this post, with its link when the page returned one. */
  deliveries: { channel: string; status: string; url: string | null; error: string | null }[];
}

export interface MarketingChannel {
  id: string;
  platform: string;
  account_label: string;
  status: string;
}

export const marketingAngles = [
  { id: "promo", label: "Promote an offer" },
  { id: "spotlight", label: "Spotlight a seller" },
  { id: "platform", label: "Market the platform itself" },
  { id: "testimonial", label: "Proof / results" },
  { id: "education", label: "Teach / explain" },
  { id: "launch", label: "Announcement" },
] as const;

export const imageStyles = [
  { id: "bold", label: "Bold poster with big headline" },
  { id: "clean", label: "Clean minimal product card" },
  { id: "luxury", label: "Premium dark & gold" },
  { id: "street", label: "Vibrant street / urban" },
  { id: "flyer", label: "Sales flyer with price badge" },
] as const;

/**
 * The fixed KnL look used whenever "Keep the brand look" is switched on.
 * Ink black + brand yellow on ivory, in the fixed KNLMALL poster layout.
 */
export const brandLook = {
  name: "KnL Mall poster",
  base: "#111111",
  accent: "#FFD814",
  ink: "#F5F3EE",
  description:
    "Tall KNLMALL poster: plain KNLMALL wordmark (no logo symbol), headline with benefit icons, yellow call-to-action, phone mockup and product shot, category tiles, dark footer bar.",
} as const;

