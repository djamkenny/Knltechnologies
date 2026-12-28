import { getMyModules } from "@/lib/business-modules.functions";
import { useState } from "react";
import { createFileRoute, Link, useRouter, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { changeMyPlan, declarePayment, getMyWorkspace } from "@/lib/onboarding.functions";
import { formatMoney, planMatrix, plans, type PlanId } from "@/lib/plans";
import { CreditsPanel } from "@/components/business/credits-panel";
import { InvoicePayment } from "@/components/business/invoice-payment";
import { UsageMeter } from "@/components/oasis/plan-gate";
import { cn } from "@/lib/utils";
import { CreditCard, Download, Share2 } from "lucide-react";
import { downloadInvoice, shareInvoice, type InvoiceDoc } from "@/lib/invoice-doc";


export const Route = createFileRoute("/_authenticated/billing")({
  beforeLoad: async () => {
    const modules = await getMyModules();
    if (!modules.billing) throw redirect({ to: "/os", search: { m: "home" } });
  },
  head: () => ({
    meta: [
      { title: "Plan & billing — KnL Engine" },
      {
        name: "description",
        content:
          "Review your KnL account plan, buy credits and pay invoices with Paystack, Stripe or bank transfer.",
      },
      { property: "og:title", content: "Plan & billing — KnL Engine" },
      {
        property: "og:description",
        content: "Your monthly plan, invoices and payment declarations in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async () => {
    try {
      return await getMyWorkspace();
    } catch {
      return null;
    }
  },
  errorComponent: () => (
    <div className="px-6 py-16 text-sm text-muted-foreground">
      Billing is unavailable right now. Refresh to try again.
    </div>
  ),
  notFoundComponent: () => <div className="px-6 py-16 text-sm">Not found.</div>,
  component: Billing,
});

const methods = [
  { id: "mobile_money", label: "Mobile money" },
  { id: "bank_transfer", label: "Bank transfer" },
  { id: "cash", label: "Cash" },
];

const statusLabel: Record<string, string> = {
  scheduled: "Scheduled",
  due: "Due",
  awaiting_confirmation: "Awaiting confirmation",
  paid: "Paid",
  cancelled: "Cancelled",
};

function Billing() {
  const workspace = Route.useLoaderData();
  const router = useRouter();
  const setPlan = useServerFn(changeMyPlan);
  const declare = useServerFn(declarePayment);

  const [openInvoice, setOpenInvoice] = useState<string | null>(null);
  const [method, setMethod] = useState("mobile_money");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{
    plan: string;
    conflicts: { key: string; used: number; limit: number }[];
  } | null>(null);

  if (!workspace?.partner) {
    return (
      <div className="mx-auto max-w-[900px] px-5 py-16">
        <h1 className="text-xl font-semibold tracking-tight">No workspace yet</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Finish onboarding and your plan and invoices appear here.
        </p>
        <Link
          to="/welcome"
          className="mt-4 inline-block border border-border px-3 py-1.5 text-xs hover:border-primary/40"
        >
          Start onboarding
        </Link>
      </div>
    );
  }

  const p = workspace.partner;
  const docFor = (inv: (typeof workspace.invoices)[number]): InvoiceDoc => ({
    id: inv.id,
    label: inv.label,
    amount: inv.amount,
    currency: inv.currency,
    due_date: inv.due_date,
    status: inv.status,
    reference: inv.reference ?? null,
    clientName: p.name,
    clientContact: null,
  });

  const outstanding = workspace.invoices
    .filter((i) => i.status !== "paid" && i.status !== "cancelled")
    .reduce((s, i) => s + i.amount, 0);

  async function switchPlan(id: string, confirm = false) {
    setBusy(true);
    const res = await setPlan({
      data: { plan: id as "ignite" | "engine" | "enterprise", confirm },
    });
    setBusy(false);
    if (!res.ok) {
      if (res.conflicts && res.conflicts.length > 0) {
        setPending({ plan: id, conflicts: res.conflicts });
        return;
      }
      toast.error(res.error ?? "Could not change plan.");
      return;
    }
    setPending(null);
    toast.success("Plan updated.");
    void router.invalidate();
  }

  async function submitDeclaration(id: string) {
    setBusy(true);
    const res = await declare({ data: { id, method, reference: reference.trim() || null } });
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "Could not record the payment.");
      return;
    }
    setOpenInvoice(null);
    setReference("");
    toast.success("Payment recorded — KnL will confirm it shortly.");
    void router.invalidate();
  }

  return (
    <div className="mx-auto max-w-[1100px] px-5 py-8">
      <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        Subscription
      </span>
      <h1 className="text-2xl font-semibold tracking-tight">Plan &amp; billing</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {p.name} · {p.management_mode === "knl_managed" ? "KnL managed" : "Self managed"}
      </p>

      <CreditsPanel />

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="border border-border p-4">
          <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Current plan
          </span>
          <p className="text-lg font-semibold tracking-tight">
            {plans.find((x) => x.id === p.plan)?.name ?? p.plan}
          </p>
        </div>
        <div className="border border-border p-4">
          <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Monthly fee
          </span>
          <p className="tabular text-lg font-semibold">{formatMoney(p.plan_price, p.currency)}</p>
        </div>
        <div className="border border-border p-4">
          <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Outstanding
          </span>
          <p className="tabular text-lg font-semibold">{formatMoney(outstanding, p.currency)}</p>
        </div>
      </div>

      <h2 className="mt-8 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
        Plan usage this month
      </h2>
      <div className="mt-3 grid gap-4 border border-border p-4 sm:grid-cols-2 lg:grid-cols-5">
        <UsageMeter
          label="Content"
          used={workspace.usage.content_per_month ?? 0}
          limit={workspace.limits.content_per_month}
        />
        <UsageMeter
          label="Destinations"
          used={workspace.usage.destinations ?? 0}
          limit={workspace.limits.destinations}
        />
        <UsageMeter
          label="Integrations"
          used={workspace.usage.integrations ?? 0}
          limit={workspace.limits.integrations}
        />
        <UsageMeter
          label="Mall listings"
          used={workspace.usage.listings ?? 0}
          limit={workspace.limits.listings}
        />
        <UsageMeter label="Seats" used={workspace.usage.seats ?? 0} limit={workspace.limits.seats} />
      </div>

      {pending && (
        <div className="mt-4 border border-tier2/60 bg-tier2-soft p-4">
          <p className="text-sm font-medium">
            Switching to {plans.find((x) => x.id === pending.plan)?.name} is below your current
            usage.
          </p>
          <ul className="mt-2 space-y-1 text-[11px] text-muted-foreground">
            {pending.conflicts.map((c) => (
              <li key={c.key} className="tabular">
                · {c.key.replace(/_/g, " ")}: {c.used} in use, new limit {c.limit}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Nothing is deleted — anything over the new limit is simply hidden until you upgrade
            again.
          </p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" disabled={busy} onClick={() => void switchPlan(pending.plan, true)}>
              Switch anyway
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPending(null)}>
              Keep current plan
            </Button>
          </div>
        </div>
      )}

      <h2 className="mt-8 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
        Change plan
      </h2>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {plans.map((sp) => (
          <div
            key={sp.id}
            className={cn(
              "flex flex-col border p-4",
              p.plan === sp.id ? "border-primary/60 bg-tier1-soft" : "border-border",
            )}
          >
            <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              {sp.code}
            </span>
            <span className="text-base font-semibold tracking-tight">{sp.name}</span>
            <span className="tabular mt-1 text-sm">
              GHS {sp.priceGhs.toLocaleString()}
              <span className="text-muted-foreground"> / month</span>
            </span>
            <ul className="mt-3 flex-1 space-y-1 text-[11px] text-muted-foreground">
              {sp.features.slice(0, 5).map((f) => (
                <li key={f}>· {f}</li>
              ))}
            </ul>
            <Button
              className="mt-4"
              variant={p.plan === sp.id ? "outline" : "default"}
              disabled={busy || p.plan === sp.id}
              onClick={() => void switchPlan(sp.id)}
            >
              {p.plan === sp.id ? "Current plan" : `Switch to ${sp.name}`}
            </Button>
          </div>
        ))}
      </div>

      <h2 className="mt-8 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
        What each plan includes
      </h2>
      <div className="mt-3 overflow-x-auto border border-border">
        <table className="w-full min-w-[560px] text-left text-[12px]">
          <thead>
            <tr className="border-b border-border">
              <th className="p-3 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Capability
              </th>
              {plans.map((sp) => (
                <th
                  key={sp.id}
                  className={cn(
                    "p-3 text-[10px] uppercase tracking-[0.14em]",
                    p.plan === sp.id ? "text-tier1" : "text-muted-foreground",
                  )}
                >
                  {sp.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {planMatrix.map((row) => (
              <tr key={row.label} className="border-b border-border last:border-b-0">
                <td className="p-3 text-muted-foreground">{row.label}</td>
                {plans.map((sp) => (
                  <td
                    key={sp.id}
                    className={cn("tabular p-3", p.plan === sp.id && "bg-tier1-soft")}
                  >
                    {row.values[sp.id as PlanId]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-8 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
        Invoices
      </h2>
      <div className="mt-3 border border-border">
        {workspace.invoices.length === 0 && (
          <p className="p-4 text-sm text-muted-foreground">No invoices raised yet.</p>
        )}
        {workspace.invoices.map((inv) => (
          <div key={inv.id} className="border-b border-border last:border-b-0">
            <div className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{inv.label}</p>
                <p className="tabular text-[11px] text-muted-foreground">
                  Due {inv.due_date ?? "—"} · {statusLabel[inv.status] ?? inv.status}
                  {inv.reference ? ` · ref ${inv.reference}` : ""}
                </p>
              </div>
              <span className="tabular text-sm font-semibold">
                {formatMoney(inv.amount, inv.currency)}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-[11px]"
                onClick={() => {
                  if (!downloadInvoice(docFor(inv)))
                    toast.error("Allow pop-ups to download the invoice.");
                }}
              >
                <Download className="h-3.5 w-3.5" /> Download
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-[11px]"
                onClick={async () => {
                  const r = await shareInvoice(docFor(inv));
                  if (r === "copied") toast.success("Invoice details copied.");
                  if (r === "failed") toast.error("Could not share this invoice.");
                }}
              >
                <Share2 className="h-3.5 w-3.5" /> Share
              </Button>
              {inv.status === "paid" ? (
                <span className="border border-border px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-tier1">
                  Paid
                </span>
              ) : inv.status === "awaiting_confirmation" ? (
                <span className="border border-border px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  Awaiting KnL
                </span>
              ) : (
                <>
                  <InvoicePayment id={inv.id} pending={Boolean(inv.reference && ["stripe", "paystack"].includes(inv.method ?? ""))} onPaid={() => void router.invalidate()} />
                  <Button
                    variant="outline"
                    onClick={() => setOpenInvoice(openInvoice === inv.id ? null : inv.id)}
                  >
                    I have paid
                  </Button>
                </>
              )}

            </div>
            {openInvoice === inv.id && (
              <div className="flex flex-wrap items-end gap-3 border-t border-border bg-muted/30 p-4">
                <div className="space-y-1.5">
                  <span className="block text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    Method
                  </span>
                  <div className="flex gap-2">
                    {methods.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMethod(m.id)}
                        className={cn(
                          "border px-3 py-1.5 text-[11px]",
                          method === m.id ? "border-primary/60 bg-tier1-soft" : "border-border",
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="space-y-1.5">
                  <span className="block text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    Reference
                  </span>
                  <Input
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="Transaction ID"
                    className="w-56"
                  />
                </label>
                <Button disabled={busy} onClick={() => void submitDeclaration(inv.id)}>
                  {busy ? "Saving…" : "Submit for confirmation"}
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>

      <p className="mt-6 text-[11px] text-muted-foreground">
        Online payments are verified before your invoice is marked paid. Transfer declarations wait for KnL confirmation.
      </p>
    </div>
  );
}
