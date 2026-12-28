/**
 * KnL Technologies commercial model.
 *
 * One model only: **monthly plans**. A client registers for a plan, pays a
 * monthly fee and gets the KnL Engine plus the modules in that tier. Scoped
 * work outside a plan is sold as a service (one-time, contract or retainer).
 *
 * There is no revenue-share / baseline arrangement.
 */

export type PlanId = "ignite" | "engine" | "enterprise";

export interface PlanSpec {
  id: PlanId;
  code: string;
  name: string;
  priceGhs: number;
  audience: string;
  promise: string;
  features: string[];
}

export const plans: PlanSpec[] = [
  {
    id: "ignite",
    code: "PLAN_01",
    name: "Ignite",
    priceGhs: 600,
    audience: "Solo operators & early-stage Ghanaian businesses",
    promise: "Get the funnel running and leads landing in one place.",
    features: [
      "1 conversion-built landing page + lead capture form",
      "AI lead qualification & scoring on every enquiry",
      "WhatsApp + email auto-response within 60 seconds",
      "Basic CRM setup — every lead delivered, tagged and tracked",
      "Social media management — 8 posts / month (AI-assisted, human-edited)",
      "Monthly performance report: leads, sources, conversion",
    ],
  },
  {
    id: "engine",
    code: "PLAN_02",
    name: "Engine",
    priceGhs: 1000,
    audience: "Growing SMEs with an active sales team",
    promise: "Full automation engine — capture, nurture, route, close.",
    features: [
      "Everything in Ignite (social media management)",
      "Client nurturing — multi-step AI sequences (WhatsApp, SMS, email)",
      "Meta + Google Ads management & daily budget optimisation",
      "Lead routing rules into your CRM with owner assignment",
      "Automated follow-up until the lead replies or closes",
      "16 posts / month + SEO-optimised content calendar",
      "Live dashboard: pipeline, cost per lead, conversion rate",
      "Bi-weekly strategy call with the KnL team",
    ],
  },
  {
    id: "enterprise",
    code: "PLAN_03",
    name: "Enterprise",
    priceGhs: 15000,
    audience: "Multi-branch firms, estates, financial & hospitality groups",
    promise: "Dedicated build team on a monthly retainer.",
    features: [
      "Everything in Engine",
      "Custom CRM / internal tooling built and maintained for you",
      "Dedicated AI automation engineer + account strategist",
      "Multi-location, multi-team funnel architecture",
      "Sales team enablement, scripts and playbook deployment",
      "Bespoke revenue dashboard and reporting",
      "Priority support, SLA-backed response",
    ],
  },
];

export function planOf(id: string): PlanSpec {
  return plans.find((p) => p.id === id) ?? plans[1]!;
}

export function planPrice(planId: string, override?: number): number {
  return override && override > 0 ? override : planOf(planId).priceGhs;
}

/** Modules included with a plan, and the agency spend each one displaces. */
export const modules = [
  {
    id: "01",
    name: "Custom Dashboard & Revenue Tracking",
    capability:
      "Real-time tracker, monthly comparison, automated alerts, 12-month trend analysis. Updated every 2 hours from the payment processor.",
    agencyLow: 30000,
    agencyHigh: 60000,
  },
  {
    id: "02",
    name: "Lead Generation & Sales Funnel",
    capability:
      "Landing pages, lead scoring, AI-qualified routing, email + SMS nurture sequences, conversion-optimised funnel.",
    agencyLow: 60000,
    agencyHigh: 100000,
  },
  {
    id: "03",
    name: "CRM & Customer Management",
    capability:
      "Centralised customer database, lifecycle segmentation, automated follow-ups, churn detection, profitability analysis.",
    agencyLow: 12000,
    agencyHigh: 25000,
  },
  {
    id: "04",
    name: "Ad Optimisation & Budget Management",
    capability:
      "Meta + Google Ads setup, daily monitoring, automated budget reallocation, weekly creative A/B testing.",
    agencyLow: 12000,
    agencyHigh: 95000,
  },
  {
    id: "05",
    name: "Content & SEO Strategy",
    capability:
      "12–15 high-intent posts/month, AI-assisted with human editing, on-page SEO, distribution automation, monthly reporting.",
    agencyLow: 18000,
    agencyHigh: 50000,
  },
];

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function monthLabel(period: string): string {
  const d = new Date(`${period.slice(0, 10)}T00:00:00Z`);
  return d.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
}

export function formatMoney(value: number, currency: string, compact = false): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: currency === "GHS" ? "GHS" : currency,
    maximumFractionDigits: compact ? 0 : value % 1 === 0 ? 0 : 2,
    notation: compact && Math.abs(value) >= 100000 ? "compact" : "standard",
  }).format(value);
}

export function formatSigned(value: number, currency: string): string {
  const s = formatMoney(Math.abs(value), currency);
  return value > 0 ? `+${s}` : value < 0 ? `−${s}` : s;
}

/** Plan invoices are due on the 1st of the month they cover. */
export function billingDue(period: string): string {
  const d = new Date(`${period.slice(0, 10)}T00:00:00Z`);
  const due = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  return due.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/* ── Engine access ────────────────────────────────────────────── */

/** Every surface the KnL Engine can expose. */
export type EngineFeature =
  | "leads"
  | "routing"
  | "automations"
  | "ai_content"
  | "capture"
  | "content"
  | "store"
  | "account"
  | "setup"
  | "settings";

const planFeatureMap: Record<PlanId, EngineFeature[]> = {
  // Lead destinations (the Automations surface) are fundamental — every plan
  // must be able to send its leads somewhere.
  ignite: [
    "leads",
    "automations",
    "capture",
    "content",
    "store",
    "account",
    "setup",
    "settings",
  ],
  engine: [
    "leads",
    "routing",
    "automations",
    "ai_content",
    "capture",
    "content",
    "store",
    "account",
    "setup",
    "settings",
  ],
  enterprise: [
    "leads",
    "routing",
    "automations",
    "ai_content",
    "capture",
    "content",
    "store",
    "account",
    "setup",
    "settings",
  ],
};


export const allEngineFeatures: EngineFeature[] = planFeatureMap.enterprise;

/**
 * Features a workspace may use. Internal (KnL's own admin account) always sees
 * the complete engine regardless of plan.
 */
export function featuresFor(planId: string | null, internal = false): EngineFeature[] {
  if (internal) return allEngineFeatures;
  const key = (planId ?? "engine") as PlanId;
  return planFeatureMap[key] ?? planFeatureMap.engine;
}

/* ── Plan entitlements (limits) ────────────────────────────────── */

/** -1 means unlimited. */
export interface PlanLimits {
  content_per_month: number;
  destinations: number;
  listings: number;
  integrations: number;
  seats: number;
  capture_pages: number;
  history_days: number;
}

export type LimitKey = keyof PlanLimits;

export const UNLIMITED = -1;

const planLimitMap: Record<PlanId, PlanLimits> = {
  ignite: {
    content_per_month: 8,
    destinations: 2,
    listings: UNLIMITED,
    integrations: 1,
    seats: 1,
    capture_pages: 1,
    history_days: 30,
  },
  engine: {
    content_per_month: 16,
    destinations: 3,
    listings: UNLIMITED,
    integrations: 5,
    seats: 5,
    capture_pages: UNLIMITED,
    history_days: 365,
  },
  enterprise: {
    content_per_month: UNLIMITED,
    destinations: UNLIMITED,
    listings: UNLIMITED,
    integrations: UNLIMITED,
    seats: UNLIMITED,
    capture_pages: UNLIMITED,
    history_days: UNLIMITED,
  },
};

export function limitsFor(planId: string | null, internal = false): PlanLimits {
  if (internal) return planLimitMap.enterprise;
  const key = (planId ?? "engine") as PlanId;
  return planLimitMap[key] ?? planLimitMap.engine;
}

export function limitFor(planId: string | null, key: LimitKey, internal = false): number {
  return limitsFor(planId, internal)[key];
}

export interface Entitlements {
  plan: PlanId;
  features: EngineFeature[];
  limits: PlanLimits;
  unlimited: boolean;
}

export function entitlementsFor(planId: string | null, internal = false): Entitlements {
  const plan = ((planId ?? "engine") as PlanId) in planLimitMap ? ((planId ?? "engine") as PlanId) : "engine";
  return {
    plan: internal ? "enterprise" : plan,
    features: featuresFor(planId, internal),
    limits: limitsFor(planId, internal),
    unlimited: internal || plan === "enterprise",
  };
}

/** Usage counters mirrored back to the UI so meters never have to guess. */
export type PlanUsage = Partial<Record<LimitKey, number>>;

export function limitLabel(value: number): string {
  return value === UNLIMITED ? "Unlimited" : value === 0 ? "—" : String(value);
}

export function overLimit(used: number, limit: number): boolean {
  return limit !== UNLIMITED && used >= limit;
}

/** Rows rendered in the plan comparison table on the billing page. */
export const planMatrix: { label: string; values: Record<PlanId, string> }[] = [
  { label: "Live leads & scoring", values: { ignite: "Yes", engine: "Yes", enterprise: "Yes" } },
  { label: "Capture pages", values: { ignite: "1", engine: "Unlimited", enterprise: "Unlimited" } },
  { label: "Content items / month", values: { ignite: "8", engine: "16", enterprise: "Unlimited" } },
  {
    label: "Automated content generation",
    values: { ignite: "Manual drafts", engine: "Yes", enterprise: "Yes" },
  },
  { label: "Routing rules", values: { ignite: "—", engine: "Yes", enterprise: "Yes" } },
  { label: "Lead destinations", values: { ignite: "2", engine: "3", enterprise: "Unlimited" } },
  { label: "Mall listings", values: { ignite: "Unlimited", engine: "Unlimited", enterprise: "Unlimited" } },
  { label: "Integrations", values: { ignite: "1", engine: "5", enterprise: "Unlimited" } },
  { label: "Team seats", values: { ignite: "1", engine: "5", enterprise: "Unlimited" } },
  {
    label: "Analytics history",
    values: { ignite: "30 days", engine: "12 months", enterprise: "Full" },
  },
  {
    label: "Support",
    values: { ignite: "Email", engine: "Bi-weekly call", enterprise: "Priority SLA" },
  },
];
