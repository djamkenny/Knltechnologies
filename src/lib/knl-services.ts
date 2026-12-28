/**
 * KnL Technologies runs two books of business:
 *
 *  1. **Plan subscriptions** — a client registers for a monthly plan (Ignite,
 *     Engine, Enterprise) and pays a recurring fee for the KnL Engine.
 *     Tracked in `partners` / `payment_schedules`.
 *  2. **Services** — scoped paid work: one-time projects, fixed-term contracts
 *     and monthly retainers, billed directly.
 *     Tracked in `service_engagements` / `service_payments`.
 */

export const businessLines = [
  {
    id: "partner",
    label: "Plan subscription",
    short: "Monthly plan",
    note: "Recurring monthly fee for the KnL Engine and its modules",
  },
  {
    id: "service",
    label: "Services",
    short: "Paid work",
    note: "One-time projects, contracts and retainers billed directly",
  },
] as const;

export type BusinessLine = (typeof businessLines)[number]["id"];

export const lineLabel = (id: string) =>
  businessLines.find((l) => l.id === id)?.label ?? id;

export const serviceCatalog = [
  { id: "website", label: "Website / landing build", typical: 3500 },
  { id: "branding", label: "Brand & identity", typical: 2500 },
  { id: "dashboard", label: "Custom dashboard / internal tool", typical: 8000 },
  { id: "automation", label: "Automation & integrations", typical: 5000 },
  { id: "ads", label: "Ads management", typical: 2000 },
  { id: "content", label: "Content & SEO", typical: 1800 },
  { id: "consult", label: "Consultation / audit", typical: 900 },
  { id: "custom", label: "Custom scope", typical: 0 },
] as const;

export const serviceLabel = (id: string) =>
  serviceCatalog.find((s) => s.id === id)?.label ?? id;

export const billingModels = [
  {
    id: "one_time",
    label: "One-time",
    note: "Single fee, delivered and closed",
  },
  {
    id: "contract",
    label: "Contract",
    note: "Fixed term with a total value and a payment schedule",
  },
  {
    id: "retainer",
    label: "Retainer",
    note: "Recurring monthly fee for ongoing work",
  },
] as const;

export type BillingModel = (typeof billingModels)[number]["id"];

export const billingLabel = (id: string) =>
  billingModels.find((b) => b.id === id)?.label ?? id;

export const engagementStatuses = [
  { id: "proposed", label: "Proposed" },
  { id: "signed", label: "Signed" },
  { id: "in_progress", label: "In progress" },
  { id: "delivered", label: "Delivered" },
  { id: "closed", label: "Closed" },
  { id: "cancelled", label: "Cancelled" },
] as const;

export const engagementStatusLabel = (id: string) =>
  engagementStatuses.find((s) => s.id === id)?.label ?? id;

export const openStatuses = ["proposed", "signed", "in_progress", "delivered"];

export interface PaymentLike {
  amount: number;
  paid: boolean;
}

/** Money position for a single engagement. */
export function engagementTotals(
  contractValue: number,
  payments: PaymentLike[],
) {
  const invoiced = payments.reduce((n, p) => n + p.amount, 0);
  const collected = payments.filter((p) => p.paid).reduce((n, p) => n + p.amount, 0);
  const outstanding = invoiced - collected;
  const uninvoiced = Math.max(contractValue - invoiced, 0);
  return { invoiced, collected, outstanding, uninvoiced };
}
