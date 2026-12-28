/**
 * Easy programs: ones you join in minutes and promote with a plain referral
 * link — no network application, no approval queue. Paste your own link and
 * the console creates the program plus a branded tracking link in one step.
 */

export interface EasyProgram {
  id: string;
  name: string;
  /** Network id used for attribution (see `networks` in affiliate.ts). */
  network: string;
  /** Tracking parameter this destination actually reads. */
  subidParam: string;
  category: string;
  commission: string;
  cookieDays: number;
  payout: string;
  /** Where to sign up / find your referral link. */
  joinUrl: string;
  /** Example of what the pasted link looks like. */
  example: string;
  /** One line on how to get the link. */
  how: string;
}

export const easyPrograms: EasyProgram[] = [
  {
    id: "lovable",
    name: "Lovable",
    network: "direct",
    subidParam: "ref",
    category: "AI app builder",
    commission: "Referral credits per signup",
    cookieDays: 30,
    payout: "Account credits",
    joinUrl: "https://lovable.dev/invite",
    example: "https://lovable.dev/invite/XXXXXX",
    how: "Open your Lovable account menu, copy the invite link.",
  },
  {
    id: "amazon",
    name: "Amazon Associates",
    network: "direct",
    subidParam: "ascsubtag",
    category: "Everything store",
    commission: "1–10% per category",
    cookieDays: 1,
    payout: "Bank / gift card",
    joinUrl: "https://affiliate-program.amazon.com",
    example: "https://www.amazon.com/dp/XXXX?tag=yourtag-20",
    how: "Paste a product or storefront link that already has your ?tag=.",
  },
  {
    id: "ebay",
    name: "eBay Partner Network",
    network: "direct",
    subidParam: "customid",
    category: "Marketplace",
    commission: "1–4% per sale",
    cookieDays: 1,
    payout: "Bank / PayPal",
    joinUrl: "https://partnernetwork.ebay.com",
    example: "https://www.ebay.com/itm/XXXX?mkevt=1&mkcid=1&mkrid=XXXX",
    how: "Create a tracking link in the EPN portal (any listing works), then paste it here.",
  },
  {
    id: "shopify",
    name: "Shopify Affiliate",
    network: "impact",
    subidParam: "subId1",
    category: "E-commerce platform",
    commission: "~$150 flat per new merchant",
    cookieDays: 30,
    payout: "PayPal / bank via Impact",
    joinUrl: "https://www.shopify.com/affiliates",
    example: "https://shopify.pxf.io/XXXXXX",
    how: "Apply via Impact, copy your referral link from the Impact dashboard, paste it here.",
  },
  {
    id: "gumtree",
    name: "Gumtree (your listings)",
    network: "direct",
    subidParam: "utm_source",
    category: "Classifieds",
    commission: "You keep the sale price — no affiliate program",
    cookieDays: 0,
    payout: "Direct from the buyer",
    joinUrl: "https://www.gumtree.com/post-ad",
    example: "https://www.gumtree.com/p/XXXXXX",
    how: "Gumtree pays nothing for referrals — use this to track clicks to items you are selling.",
  },
  {
    id: "aliexpress",
    name: "AliExpress Portals",
    network: "direct",
    subidParam: "aff_trace_key",
    category: "Everything store",
    commission: "Up to 9% per order",
    cookieDays: 3,
    payout: "Bank / Payoneer",
    joinUrl: "https://portals.aliexpress.com",
    example: "https://s.click.aliexpress.com/e/_XXXXXX",
    how: "Generate the link in Portals, then paste it here.",
  },
  {
    id: "temu",
    name: "Temu Affiliate",
    network: "direct",
    subidParam: "_x_sessn_id",
    category: "Everything store",
    commission: "Per order + signup bonus",
    cookieDays: 30,
    payout: "Bank / PayPal",
    joinUrl: "https://www.temu.com/affiliate",
    example: "https://temu.to/k/XXXXXX",
    how: "Copy your invite link from the Temu affiliate dashboard.",
  },
  {
    id: "canva",
    name: "Canva Pro",
    network: "direct",
    subidParam: "ref",
    category: "Design",
    commission: "Per Pro signup",
    cookieDays: 30,
    payout: "PayPal",
    joinUrl: "https://www.canva.com/affiliates/",
    example: "https://www.canva.com/join/XXXX-XXXX",
    how: "Use the Canva invite or affiliate link from your dashboard.",
  },
  {
    id: "notion",
    name: "Notion",
    network: "direct",
    subidParam: "r",
    category: "Productivity",
    commission: "Referral credit / 50% first year",
    cookieDays: 90,
    payout: "PayPal / credits",
    joinUrl: "https://affiliate.notion.so",
    example: "https://affiliate.notion.so/XXXXXX",
    how: "Copy your Notion referral link from Settings → Referrals.",
  },
  {
    id: "hostinger",
    name: "Hostinger",
    network: "direct",
    subidParam: "REFERRALCODE",
    category: "Hosting",
    commission: "60%+ per sale",
    cookieDays: 30,
    payout: "Bank / PayPal",
    joinUrl: "https://www.hostinger.com/affiliates",
    example: "https://hostinger.com?REFERRALCODE=XXXX",
    how: "Instant approval — copy the link from the affiliate dashboard.",
  },
  {
    id: "fiverr",
    name: "Fiverr",
    network: "direct",
    subidParam: "ref",
    category: "Freelance marketplace",
    commission: "Up to $150 per first order",
    cookieDays: 30,
    payout: "PayPal / Payoneer",
    joinUrl: "https://affiliates.fiverr.com",
    example: "https://go.fiverr.com/visit/?bta=XXXXX",
    how: "Copy the default link from the Fiverr affiliate dashboard.",
  },
  {
    id: "jumia",
    name: "Jumia Ghana",
    network: "direct",
    subidParam: "utm_term",
    category: "Local ecommerce",
    commission: "Up to 11% per order",
    cookieDays: 7,
    payout: "Mobile money / bank",
    joinUrl: "https://affiliates.jumia.com.gh",
    example: "https://www.jumia.com.gh/?utm_source=XXXX",
    how: "Good for a Ghanaian audience — paste your Jumia affiliate link.",
  },
  {
    id: "grammarly",
    name: "Grammarly",
    network: "direct",
    subidParam: "ref",
    category: "Writing",
    commission: "$20 per Premium signup",
    cookieDays: 90,
    payout: "PayPal",
    joinUrl: "https://www.grammarly.com/affiliates",
    example: "https://grammarly.go2cloud.org/aff_c?offer_id=X&aff_id=XXXX",
    how: "Copy the tracking link from your Grammarly affiliate account.",
  },
];

export const easyProgramById = (id: string) => easyPrograms.find((p) => p.id === id);
