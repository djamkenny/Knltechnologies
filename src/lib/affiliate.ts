/**
 * Client-safe definitions for the affiliate content engine.
 *
 * Every affiliate destination is wrapped in a short link on our own domain so
 * that (a) each network gets the sub-id parameter it actually reads and
 * (b) we can attribute clicks to the exact post, platform and account.
 */

export interface AffiliateProgram {
  id: string;
  partner_id: string | null;
  name: string;
  network: string;
  destination_url: string;
  subid_param: string;
  commission: string;
  cookie_days: number;
  payout_method: string;
  category: string;
  disclosure: string;
  status: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface AffiliateLink {
  id: string;
  partner_id: string | null;
  program_id: string;
  slug: string;
  label: string;
  destination_override: string | null;
  campaign: string;
  blurb: string;
  show_on_bio: boolean;
  sort: number;
  active: boolean;
  clicks: number;
  created_at: string;
  updated_at: string;
}

export interface AffiliateConversion {
  id: string;
  program_id: string | null;
  link_id: string | null;
  subid: string;
  platform: string;
  amount: number;
  currency: string;
  status: string;
  occurred_on: string;
  notes: string;
}

export interface AffiliateBioPage {
  id: string;
  handle: string;
  title: string;
  intro: string;
  platform: string;
  avatar_url: string | null;
  published: boolean;
}

/** Sub-id parameter each network reads. Using the wrong one loses attribution. */
export const networks = [
  { id: "partnerstack", label: "PartnerStack", param: "sid" },
  { id: "impact", label: "Impact.com", param: "subId1" },
  { id: "awin", label: "Awin", param: "clickref" },
  { id: "shareasale", label: "ShareASale", param: "afftrack" },
  { id: "cj", label: "CJ Affiliate", param: "sid" },
  { id: "reditus", label: "Reditus", param: "sid" },
  { id: "rewardful", label: "Rewardful", param: "via" },
  { id: "firstpromoter", label: "FirstPromoter", param: "fpr" },
  { id: "direct", label: "Direct / in-house", param: "ref" },
] as const;

export const networkParam = (network: string) =>
  networks.find((n) => n.id === network)?.param ?? "sid";

/**
 * Per-platform publishing rules, taken from each platform's own policy.
 * The scheduler enforces these instead of trusting the writer.
 */
export interface PlatformRule {
  id: string;
  label: string;
  /** How a tracking link may appear in a post. */
  links: "inline" | "bio" | "none";
  /** Safe number of posts per account per day (below the official API cap). */
  dailyCap: number;
  /** Minimum minutes between two posts on the same account. */
  minGapMinutes: number;
  /** Disclosure text appended when the post carries a tracking link. */
  disclosure: string;
  note: string;
}

export const platformRules: PlatformRule[] = [
  {
    id: "pinterest",
    label: "Pinterest",
    links: "inline",
    dailyCap: 15,
    minGapMinutes: 45,
    disclosure: "#affiliate",
    note: "The only major platform that allows a raw affiliate destination on a pin. Never change the destination of an old pin.",
  },
  {
    id: "x",
    label: "X",
    links: "inline",
    dailyCap: 8,
    minGapMinutes: 60,
    disclosure: "#ad",
    note: "Link posts cost far more on the paid API — keep link posts deliberate, not constant.",
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    links: "inline",
    dailyCap: 2,
    minGapMinutes: 240,
    disclosure: "Affiliate link.",
    note: "Official API only. Browser automation is a ban risk.",
  },
  {
    id: "facebook",
    label: "Facebook",
    links: "inline",
    dailyCap: 5,
    minGapMinutes: 90,
    disclosure: "#ad",
    note: "",
  },
  {
    id: "instagram",
    label: "Instagram",
    links: "bio",
    dailyCap: 4,
    minGapMinutes: 120,
    disclosure: "#ad",
    note: "Captions cannot carry clickable links — the post points at the account's link page.",
  },
  {
    id: "threads",
    label: "Threads",
    links: "inline",
    dailyCap: 5,
    minGapMinutes: 90,
    disclosure: "#ad",
    note: "",
  },
  {
    id: "tiktok",
    label: "TikTok",
    links: "bio",
    dailyCap: 3,
    minGapMinutes: 180,
    disclosure: "#ad — paid partnership toggle on",
    note: "No links, logos or watermarks may be burned into video posted through the API. Use the link page.",
  },
  {
    id: "youtube",
    label: "YouTube",
    links: "inline",
    dailyCap: 2,
    minGapMinutes: 240,
    disclosure: "Affiliate links in the description.",
    note: "Links belong in the description, and 100 uploads/day is the hard API ceiling.",
  },
  {
    id: "reddit",
    label: "Reddit",
    links: "inline",
    dailyCap: 1,
    minGapMinutes: 1440,
    disclosure: "Disclosure: affiliate link.",
    note: "Roughly one promotional post per ten helpful ones, never the same text in two subreddits.",
  },
];

export const ruleFor = (platform: string): PlatformRule =>
  platformRules.find((p) => p.id === platform) ?? {
    id: platform,
    label: platform,
    links: "inline",
    dailyCap: 3,
    minGapMinutes: 120,
    disclosure: "#ad",
    note: "",
  };

/** Content angles that convert for B2B SaaS, per the research. */
export const affiliateFormats = [
  { id: "comparison", label: "Comparison (X vs Y)", direction: "Compare two named tools on the three things a buyer actually decides on. Be fair: say who each one is wrong for." },
  { id: "roundup", label: "Tool round-up", direction: "Three to five tools for one specific job, one line each on who it suits, with the pick at the end." },
  { id: "product_picks", label: "Product picks (Amazon/eBay)", direction: "A 'best picks' post for physical products: name the products from the brief, one honest line each on who it suits, and point to the link for the top pick. Never invent prices, ratings or specs." },
  { id: "deal", label: "Deal / price alert", direction: "Short, urgent post about one product deal from the brief: what it is, who it is for, why now. No invented discounts — only use the price or saving if it was given." },
  { id: "start_store", label: "Start-your-store (Shopify)", direction: "Speak to a small business owner who still sells through WhatsApp or DMs. Show what changes when they open a real online store, then invite them to start through the link. Warm, practical, no pressure." },
  { id: "walkthrough", label: "How-I-use-it walkthrough", direction: "Walk through one real workflow step by step, showing where the tool saves time." },
  { id: "problem", label: "Problem → fix", direction: "Open with a painful, specific problem the reader has this week, then the fix." },
  { id: "result", label: "Result / number", direction: "Lead with a concrete outcome and explain what produced it. Never invent numbers — use only what is given." },
  { id: "question", label: "Question hook", direction: "Open with the question buyers are already asking, answer it in three lines, invite replies." },
] as const;

export const formatDirection = (id: string, index: number) => {
  const list = affiliateFormats;
  const chosen = list.find((f) => f.id === id) ?? list[index % list.length]!;
  return chosen;
};

export const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
