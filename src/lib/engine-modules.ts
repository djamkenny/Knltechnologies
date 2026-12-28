/**
 * KnL Engine is a modular engine. Each module is a self-contained surface inside
 * the same workspace:
 *
 *  1. **Qualification** — inbound capture, scoring, tiering and routing.
 *  2. **Content** — the content production board for partner accounts.
 *  3. **Account** — a partner's own record: profile, payment schedule and
 *     service requests (web build, digital/profile setup, etc.).
 */

export const engineModules = [
  {
    id: "qualification",
    label: "Qualification engine",
    note: "Capture, score, tier and route inbound demand",
  },
  {
    id: "content",
    label: "Content creation",
    note: "Plan, draft and schedule content per account",
  },
  {
    id: "account",
    label: "Account management",
    note: "Account profile, payment schedule and service requests",
  },
] as const;

export type EngineModule = (typeof engineModules)[number]["id"];

/* ── Content module ───────────────────────────────────────────── */

export const contentChannels = [
  { id: "blog", label: "Blog / SEO" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "x", label: "X" },
  { id: "tiktok", label: "TikTok" },
  { id: "email", label: "Email / newsletter" },
  { id: "ads", label: "Ad creative" },
] as const;

export const contentFormats = [
  { id: "post", label: "Post" },
  { id: "article", label: "Article" },
  { id: "video", label: "Video" },
  { id: "carousel", label: "Carousel" },
  { id: "newsletter", label: "Newsletter" },
  { id: "landing", label: "Landing copy" },
] as const;

export const contentStatuses = [
  { id: "idea", label: "Idea", token: "tier3" },
  { id: "drafting", label: "Drafting", token: "tier2" },
  { id: "review", label: "In review", token: "tier2" },
  { id: "scheduled", label: "Scheduled", token: "tier1" },
  { id: "published", label: "Published", token: "tier1" },
] as const;

export const contentStatusIds = contentStatuses.map((s) => s.id);

export const channelLabel = (id: string) =>
  contentChannels.find((c) => c.id === id)?.label ?? id;
export const formatLabel = (id: string) =>
  contentFormats.find((f) => f.id === id)?.label ?? id;
export const contentStatusLabel = (id: string) =>
  contentStatuses.find((s) => s.id === id)?.label ?? id;

/* ── Account module ───────────────────────────────────────────── */

export const paymentKinds = [
  { id: "plan_fee", label: "Monthly plan fee" },
  { id: "engine_contract", label: "Engine contract payment" },
  { id: "service_invoice", label: "Service invoice" },
  { id: "deployment", label: "Deployment cost" },
  { id: "other", label: "Other" },
] as const;

export const paymentCadences = [
  { id: "one_time", label: "One-time" },
  { id: "monthly", label: "Monthly" },
  { id: "quarterly", label: "Quarterly" },
] as const;

export const paymentStatuses = [
  { id: "scheduled", label: "Scheduled" },
  { id: "due", label: "Due" },
  { id: "paid", label: "Paid" },
  { id: "cancelled", label: "Cancelled" },
] as const;

export const paymentMethods = [
  { id: "mobile_money", label: "Mobile money" },
  { id: "bank_transfer", label: "Bank transfer" },
  { id: "card", label: "Card" },
  { id: "cash", label: "Cash" },
] as const;

export const paymentKindLabel = (id: string) =>
  paymentKinds.find((k) => k.id === id)?.label ?? id;
export const cadenceLabel = (id: string) =>
  paymentCadences.find((c) => c.id === id)?.label ?? id;
export const paymentStatusLabel = (id: string) =>
  paymentStatuses.find((s) => s.id === id)?.label ?? id;

/** Services an account can request from inside the engine. */
export const requestableServices = [
  { id: "website", label: "Website / landing build", note: "Design + build + launch" },
  { id: "digital_setup", label: "Digital setup", note: "Social profiles, Google Business, handles" },
  { id: "branding", label: "Brand & identity", note: "Logo, palette, brand kit" },
  { id: "content", label: "Content & SEO programme", note: "Ongoing publishing" },
  { id: "ads", label: "Ads management", note: "Paid acquisition setup and optimisation" },
  { id: "automation", label: "Automation & integrations", note: "CRM, messaging, workflows" },
  { id: "dashboard", label: "Custom dashboard", note: "Internal tools and reporting" },
  { id: "consult", label: "Consultation / audit", note: "Advisory session" },
] as const;

export const requestServiceLabel = (id: string) =>
  requestableServices.find((s) => s.id === id)?.label ?? id;

export const requestStatuses = [
  { id: "requested", label: "Requested" },
  { id: "reviewing", label: "In review" },
  { id: "quoted", label: "Quoted" },
  { id: "accepted", label: "Accepted" },
  { id: "in_progress", label: "In progress" },
  { id: "delivered", label: "Delivered" },
  { id: "declined", label: "Declined" },
] as const;

export const requestStatusLabel = (id: string) =>
  requestStatuses.find((s) => s.id === id)?.label ?? id;

export const urgencies = [
  { id: "low", label: "Whenever" },
  { id: "normal", label: "Normal" },
  { id: "high", label: "Urgent" },
] as const;
