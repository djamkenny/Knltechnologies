import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeDollarSign,
  BriefcaseBusiness,
  CircleAlert,
  CircleDollarSign,
  ClipboardCheck,
  Clock3,
  Megaphone,
  Search,
  Sparkles,
  Store,
  UserPlus,
  Users,
  WalletCards,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { listPartners } from "@/lib/partners.functions";
import { formatMoney, planOf } from "@/lib/plans";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Admin overview — KnL Admin" },
      {
        name: "description",
        content: "See KnL client accounts, billing, urgent work and daily admin shortcuts.",
      },
      { property: "og:title", content: "Admin overview — KnL Admin" },
      {
        property: "og:description",
        content: "See KnL client accounts, billing, urgent work and daily admin shortcuts.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  loader: async () => {
    try {
      return await listPartners();
    } catch {
      return [];
    }
  },
  errorComponent: () => (
    <div className="p-8 text-xs text-muted-foreground">
      Console data unavailable. Reload to retry.
    </div>
  ),
  component: AdminDashboard,
});

const quickActions = [
  {
    label: "Register a client",
    note: "Create an account and monthly plan",
    to: "/admin/partners",
    icon: UserPlus,
  },
  {
    label: "Assign team work",
    note: "Instructions, due dates and proof",
    to: "/admin/team",
    icon: ClipboardCheck,
  },
  {
    label: "Review client requests",
    note: "Modules, stores and approvals",
    to: "/admin/requests",
    icon: BriefcaseBusiness,
  },
  {
    label: "Create marketing",
    note: "Campaigns, images and social posts",
    to: "/admin/marketing",
    icon: Sparkles,
  },
  {
    label: "Manage Meta Ads",
    note: "Requests, drafts and performance",
    to: "/admin/ads",
    icon: Megaphone,
  },
  {
    label: "Register HR agency",
    note: "Create a separate agency workspace",
    to: "/admin/hr-agencies",
    icon: Users,
  },
] as const;

const workflow = [
  {
    number: "01",
    label: "Find & win clients",
    note: "Track prospects and consultations",
    to: "/admin/pipeline",
  },
  {
    number: "02",
    label: "Set up the account",
    note: "Complete onboarding and activation",
    to: "/admin/onboarding",
  },
  {
    number: "03",
    label: "Assign & deliver",
    note: "Give the team clear work instructions",
    to: "/admin/team",
  },
  {
    number: "04",
    label: "Publish & grow",
    note: "Launch content, ads and campaigns",
    to: "/admin/marketing",
  },
] as const;

function AdminDashboard() {
  const bundles = Route.useLoaderData();
  const [query, setQuery] = useState("");
  const rows = useMemo(
    () =>
      bundles.map((bundle) => {
        const due = bundle.invoices
          .filter((invoice) => invoice.status !== "paid")
          .reduce((sum, invoice) => sum + invoice.amount, 0);
        const collected = bundle.invoices
          .filter((invoice) => invoice.status === "paid")
          .reduce((sum, invoice) => sum + invoice.amount, 0);
        return { ...bundle, due, collected };
      }),
    [bundles],
  );

  const activeRows = rows.filter(({ partner }) => partner.status === "active");
  const onboarding = rows.filter(({ partner }) => partner.status === "onboarding");
  const paused = rows.filter(
    ({ partner }) => partner.status === "paused" || partner.status === "cancelled",
  );
  const openInvoices = rows
    .flatMap((row) => row.invoices)
    .filter((invoice) => invoice.status !== "paid");
  const paidInvoices = rows
    .flatMap((row) => row.invoices)
    .filter((invoice) => invoice.status === "paid");
  const monthlyPlans = moneyByCurrency(activeRows, (row) => row.partner.plan_price);
  const collected = moneyByCurrency(rows, (row) => row.collected);
  const outstanding = moneyByCurrency(rows, (row) => row.due);
  const recent = [...rows].sort((a, b) =>
    (b.partner.created_at ?? "").localeCompare(a.partner.created_at ?? ""),
  );
  const filtered = recent.filter(({ partner }) =>
    `${partner.name} ${partner.sector ?? ""} ${partner.contact_name ?? ""}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  return (
    <div className="admin-dashboard min-h-[calc(100vh-68px)] p-4 sm:p-6">
      <div className="mx-auto max-w-[1500px]">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-primary">
              KnL control centre
            </p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">Admin overview</h1>
            <p className="mt-1.5 max-w-2xl text-xs leading-5 text-muted-foreground sm:text-sm">
              Start here to see your clients, money, urgent work and the next action for each part
              of the business.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/partners">
                <UserPlus /> Add client
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/admin/marketing">
                <Sparkles /> Create content
              </Link>
            </Button>
          </div>
        </header>

        <section
          aria-label="Key business totals"
          className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4"
        >
          <Metric
            icon={BriefcaseBusiness}
            label="Client accounts"
            value={String(rows.length)}
            note={`${activeRows.length} active · ${onboarding.length} onboarding`}
          />
          <Metric
            icon={WalletCards}
            label="Active monthly plans"
            value={formatTotals(monthlyPlans)}
            note="Plan value by currency"
          />
          <Metric
            icon={CircleDollarSign}
            label="Collected"
            value={formatTotals(collected)}
            note={`${paidInvoices.length} paid payment schedules`}
          />
          <Metric
            icon={BadgeDollarSign}
            label="Open balance"
            value={formatTotals(outstanding)}
            note={`${openInvoices.length} unpaid payment schedules`}
            tone={openInvoices.length ? "warning" : "default"}
          />
        </section>

        <section aria-label="Daily admin workflow" className="mt-6">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Your operating flow
              </p>
              <h2 className="mt-1 text-sm font-semibold">From new lead to client growth</h2>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {workflow.map((step) => (
              <Link
                key={step.number}
                to={step.to}
                className="admin-panel group grid min-h-24 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4 transition-colors hover:border-primary/50 hover:bg-accent/30"
              >
                <span className="tabular text-xl font-bold text-primary/70">{step.number}</span>
                <span className="min-w-0">
                  <strong className="block text-xs">{step.label}</strong>
                  <span className="mt-1 block text-[10px] leading-4 text-muted-foreground">
                    {step.note}
                  </span>
                </span>
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>
            ))}
          </div>
        </section>

        <div className="mt-6 grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.55fr)]">
          <section className="admin-panel min-w-0">
            <PanelHeader
              icon={CircleAlert}
              title="Needs attention"
              note="Real account and billing items from your records"
            />
            <div className="divide-y divide-border">
              <AttentionRow
                label="Client onboarding"
                count={onboarding.length}
                note={
                  onboarding.length
                    ? `${onboarding
                        .slice(0, 2)
                        .map((row) => row.partner.name)
                        .join(
                          ", ",
                        )}${onboarding.length > 2 ? ` and ${onboarding.length - 2} more` : ""}`
                    : "No accounts are currently in onboarding."
                }
                to="/admin/onboarding"
                action="Open onboarding"
              />
              <AttentionRow
                label="Unpaid payment schedules"
                count={openInvoices.length}
                note={
                  openInvoices.length
                    ? `${formatTotals(outstanding)} still open across client billing.`
                    : "All recorded payment schedules are paid."
                }
                to="/admin/payments"
                action="Review payments"
              />
              <AttentionRow
                label="Paused or cancelled accounts"
                count={paused.length}
                note={
                  paused.length
                    ? `${paused
                        .slice(0, 2)
                        .map((row) => row.partner.name)
                        .join(", ")}${paused.length > 2 ? ` and ${paused.length - 2} more` : ""}`
                    : "No paused or cancelled client accounts."
                }
                to="/admin/partners"
                action="View accounts"
              />
            </div>
            <div className="border-t border-border bg-muted/30 p-4">
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Review queues
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <QueueLink to="/admin/requests" label="Client requests" />
                <QueueLink to="/admin/sellers" label="Seller applications" />
                <QueueLink to="/admin/team" label="Team submissions" />
                <QueueLink to="/admin/reviews" label="Customer reviews" />
              </div>
            </div>
          </section>

          <section className="admin-panel min-w-0">
            <PanelHeader
              icon={Sparkles}
              title="Quick actions"
              note="Jump straight to common admin work"
            />
            <div className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-1">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <Link
                    key={action.to}
                    to={action.to}
                    className="group grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 bg-card p-3.5 transition-colors hover:bg-accent/40"
                  >
                    <span className="flex size-8 items-center justify-center rounded-[2px] bg-admin-icon text-admin-icon-foreground">
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <strong className="block truncate text-[11px]">{action.label}</strong>
                      <span className="mt-0.5 block truncate text-[9px] text-muted-foreground">
                        {action.note}
                      </span>
                    </span>
                    <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                  </Link>
                );
              })}
            </div>
          </section>
        </div>

        <section className="admin-panel mt-4 min-w-0 overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold">Client accounts</h2>
              <p className="mt-1 text-[10px] text-muted-foreground">
                Newest accounts first, with plan and open billing balance.
              </p>
            </div>
            <label className="grid h-9 w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-[2px] border border-input bg-background px-2.5 sm:w-64">
              <Search className="size-3.5 text-muted-foreground" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search clients…"
                aria-label="Search client accounts"
                className="min-w-0 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
              />
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-muted/50 text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Client</th>
                  <th className="px-4 py-3 font-medium">Plan</th>
                  <th className="px-4 py-3 font-medium">Management</th>
                  <th className="px-4 py-3 font-medium">Monthly</th>
                  <th className="px-4 py-3 font-medium">Open balance</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.slice(0, 8).map((row) => (
                  <tr key={row.partner.id} className="transition-colors hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-[2px] bg-secondary text-[10px] font-bold">
                          <Store className="size-3.5" />
                        </span>
                        <span className="min-w-0">
                          <Link
                            to="/admin/partners/$slug"
                            params={{ slug: row.partner.slug }}
                            className="block truncate font-semibold hover:text-primary"
                          >
                            {row.partner.name}
                          </Link>
                          <span className="mt-0.5 block truncate text-[9px] text-muted-foreground">
                            {row.partner.sector ?? "KnL business account"}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {planOf(row.partner.plan).name}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {row.partner.management_mode === "knl_managed"
                        ? "KnL managed"
                        : "Self managed"}
                    </td>
                    <td className="tabular px-4 py-3">
                      {formatMoney(row.partner.plan_price, row.partner.currency)}
                    </td>
                    <td
                      className={cn(
                        "tabular px-4 py-3",
                        row.due > 0 ? "font-semibold text-tier2" : "text-muted-foreground",
                      )}
                    >
                      {formatMoney(row.due, row.partner.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.partner.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to="/admin/partners/$slug"
                        params={{ slug: row.partner.slug }}
                        className="inline-flex items-center gap-1 font-semibold text-primary"
                      >
                        Open <ArrowRight className="size-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filtered.length ? (
              <div className="p-10 text-center">
                <Users className="mx-auto size-6 text-muted-foreground" />
                <p className="mt-3 text-xs font-medium">No client accounts found</p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Try another search or register a new client.
                </p>
              </div>
            ) : null}
          </div>
          {filtered.length > 8 ? (
            <div className="border-t border-border p-3 text-center">
              <Link to="/admin/partners" className="text-[10px] font-semibold text-primary">
                View all {filtered.length} matching accounts →
              </Link>
            </div>
          ) : null}
        </section>

        <footer className="mt-5 flex items-center justify-center gap-2 pb-2 text-[9px] text-muted-foreground">
          <Clock3 className="size-3" />
          <span>Use “Find an admin page” above to jump to any tool.</span>
        </footer>
      </div>
    </div>
  );
}

function moneyByCurrency<T>(rows: T[], amount: (row: T) => number) {
  const totals = new Map<string, number>();
  rows.forEach((row) => {
    const item = row as { partner?: { currency?: string } };
    const currency = item.partner?.currency ?? "GHS";
    totals.set(currency, (totals.get(currency) ?? 0) + amount(row));
  });
  return totals;
}

function formatTotals(totals: Map<string, number>) {
  const entries = [...totals.entries()].filter(([, amount]) => amount !== 0);
  if (!entries.length) return formatMoney(0, "GHS");
  return entries.map(([currency, amount]) => formatMoney(amount, currency, true)).join(" · ");
}

function Metric({
  icon: Icon,
  label,
  value,
  note,
  tone = "default",
}: {
  icon: typeof Store;
  label: string;
  value: string;
  note: string;
  tone?: "default" | "warning";
}) {
  return (
    <div className="admin-panel min-w-0 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </p>
        <Icon className={cn("size-4", tone === "warning" ? "text-tier2" : "text-primary")} />
      </div>
      <p className="tabular mt-3 break-words text-lg font-bold leading-tight sm:text-xl">{value}</p>
      <p className="mt-1.5 text-[9px] leading-4 text-muted-foreground">{note}</p>
    </div>
  );
}

function PanelHeader({
  icon: Icon,
  title,
  note,
}: {
  icon: typeof Store;
  title: string;
  note: string;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-border p-4">
      <span className="flex size-8 items-center justify-center rounded-[2px] bg-admin-icon text-admin-icon-foreground">
        <Icon className="size-4" />
      </span>
      <div>
        <h2 className="text-xs font-semibold">{title}</h2>
        <p className="mt-0.5 text-[9px] text-muted-foreground">{note}</p>
      </div>
    </div>
  );
}

function AttentionRow({
  label,
  count,
  note,
  to,
  action,
}: {
  label: string;
  count: number;
  note: string;
  to: string;
  action: string;
}) {
  return (
    <div className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="flex min-w-0 items-start gap-3">
        <span
          className={cn(
            "tabular flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
            count ? "bg-tier2-soft text-tier2" : "bg-tier1-soft text-tier1",
          )}
        >
          {count}
        </span>
        <div className="min-w-0">
          <h3 className="text-xs font-semibold">{label}</h3>
          <p className="mt-1 text-[10px] leading-4 text-muted-foreground">{note}</p>
        </div>
      </div>
      <Link
        to={to}
        className="inline-flex items-center gap-1.5 pl-11 text-[10px] font-semibold text-primary sm:pl-0"
      >
        {action}
        <ArrowRight className="size-3" />
      </Link>
    </div>
  );
}

function QueueLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-[10px] font-medium transition-colors hover:border-primary/50 hover:text-primary"
    >
      {label}
      <ArrowRight className="size-3" />
    </Link>
  );
}

function StatusBadge({ status }: { status: string }) {
  const active = status === "active";
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-1 text-[8px] font-semibold capitalize",
        active
          ? "bg-tier1-soft text-tier1"
          : status === "onboarding"
            ? "bg-tier2-soft text-tier2"
            : "bg-tier3-soft text-tier3",
      )}
    >
      {status}
    </span>
  );
}
