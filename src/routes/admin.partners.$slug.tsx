import { ClientModuleSummary } from "@/components/business/manage-modules";
import { ClientProjectDesk } from "@/components/admin/client-project-desk";
import { useMemo, useState } from "react";
import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  listPartnerPeople,
  listPartners,
  scheduleInvoice,
  setInvoicePaid,
  updatePlan,
} from "@/lib/partners.functions";
import { formatMoney, modules, planOf, plans } from "@/lib/plans";
import { managementModes } from "@/lib/knl-business";
import { cn } from "@/lib/utils";
import { downloadInvoice, shareInvoice, type InvoiceDoc } from "@/lib/invoice-doc";


export const Route = createFileRoute("/admin/partners/$slug")({
  loader: async ({ params }) => {
    const bundles = await listPartners();
    const bundle = bundles.find((b) => b.partner.slug === params.slug);
    if (!bundle) throw notFound();
    const people = await listPartnerPeople({ data: { partner_id: bundle.partner.id } });
    return { ...bundle, people };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [{ title: "Client unavailable — KnL Tech" }, { name: "robots", content: "noindex" }],
      };
    }
    const name = loaderData.partner.name;
    return {
      meta: [
        { title: `${name} — plan subscription` },
        {
          name: "description",
          content: `Monthly plan, billing schedule and operating mode for ${name} on the KnL Engine.`,
        },
        { property: "og:title", content: `${name} — plan subscription` },
        {
          property: "og:description",
          content: `Plan tier, recurring fee and invoice history for ${name}.`,
        },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  notFoundComponent: PartnerMissing,
  errorComponent: PartnerMissing,
  component: PartnerDashboard,
});

function PartnerMissing() {
  return (
    <div className="mx-auto max-w-[900px] px-5 py-16 text-center">
      <h1 className="text-xl font-semibold">Client not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This account does not exist or has been retired.
      </p>
      <Link
        to="/admin/partners"
        className="mt-6 inline-block border border-border px-4 py-2 text-[11px] uppercase tracking-[0.14em]"
      >
        Back to registry
      </Link>
    </div>
  );
}

function PartnerDashboard() {
  const { partner, invoices, people } = Route.useLoaderData();
  const router = useRouter();
  const savePlan = useServerFn(updatePlan);
  const addInvoice = useServerFn(scheduleInvoice);
  const markPaid = useServerFn(setInvoicePaid);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const plan = planOf(partner.plan);
  const cur = partner.currency;

  const docFor = (i: (typeof invoices)[number]): InvoiceDoc => ({
    id: i.id,
    label: i.label,
    amount: i.amount,
    currency: i.currency,
    due_date: i.due_date,
    status: i.status,
    reference: null,
    clientName: partner.name,
    clientContact: partner.contact_email,
  });


  const totals = useMemo(() => {
    const paid = invoices.filter((i) => i.status === "paid");
    const open = invoices.filter((i) => i.status !== "paid");
    return {
      collected: paid.reduce((s, i) => s + i.amount, 0),
      outstanding: open.reduce((s, i) => s + i.amount, 0),
      paidCount: paid.length,
      openCount: open.length,
    };
  }, [invoices]);

  const replaced = modules.reduce((s, m) => s + (m.agencyLow + m.agencyHigh) / 2, 0);

  async function run(fn: () => Promise<{ ok: boolean; error: string | null }>) {
    setBusy(true);
    setError(null);
    const res = await fn();
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    await router.invalidate();
  }

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-8">
      <ClientModuleSummary partnerId={partner.id} />
      <Link
        to="/admin/partners"
        className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground"
      >
        ← Plan subscribers
      </Link>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{partner.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {partner.sector ?? "—"} · {plan.name} plan · {formatMoney(partner.plan_price, cur)} /
            month · {partner.contact_name ?? "no contact"}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Subscription
          </p>
          <p className="tabular text-xl font-semibold">{formatMoney(partner.plan_price, cur)}</p>
          <p className="text-[11px] text-muted-foreground">
            {partner.status} ·{" "}
            {managementModes.find((m) => m.id === partner.management_mode)?.label ?? "—"}
          </p>
        </div>
      </div>

      <section className="mt-6 grid gap-px border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        <Cell label="Monthly fee" value={formatMoney(partner.plan_price, cur)} caption={plan.name} />
        <Cell
          label="Collected"
          value={formatMoney(totals.collected, cur)}
          caption={`${totals.paidCount} paid invoices`}
        />
        <Cell
          label="Outstanding"
          value={formatMoney(totals.outstanding, cur)}
          caption={`${totals.openCount} scheduled`}
        />
        <Cell
          label="Agency spend displaced"
          value={formatMoney(replaced, "GHS", true)}
          caption="Typical cost of the same modules"
        />
      </section>

      <ClientProjectDesk partnerId={partner.id} />

      <section className="mt-6 border border-border">
        <header className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-2">
          <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            People on this account
          </span>
          <span className="tabular text-[10px] text-muted-foreground">{people.length}</span>
        </header>
        {people.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            Nobody has been given a login for this account yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Name</th>
                  <th className="px-3 py-2 font-medium">Email</th>
                  <th className="px-3 py-2 font-medium">Role</th>
                  <th className="px-3 py-2 font-medium">Access</th>
                  <th className="px-3 py-2 font-medium">Joined</th>
                  <th className="px-3 py-2 font-medium">Last sign-in</th>
                </tr>
              </thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-2">
                      {p.full_name ?? "—"}
                      {p.job_title ? (
                        <span className="ml-2 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                          {p.job_title}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{p.email ?? "—"}</td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {(p.role ?? "—").replace(/_/g, " ")}
                    </td>
                    <td
                      className={cn(
                        "px-3 py-2 text-[11px] uppercase tracking-[0.12em]",
                        p.access_status === "active"
                          ? "text-tier1"
                          : p.access_status
                            ? "text-tier2"
                            : "text-muted-foreground",
                      )}
                    >
                      {p.access_status ?? "—"}
                    </td>
                    <td className="tabular px-3 py-2 text-muted-foreground">{dateOf(p.created_at)}</td>
                    <td className="tabular px-3 py-2 text-muted-foreground">
                      {dateOf(p.last_sign_in_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {error ? <p className="mt-4 text-xs text-destructive">{error}</p> : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Billing schedule */}
        <section className="border border-border">
          <header className="border-b border-border bg-muted/40 px-4 py-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Billing schedule
          </header>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                <th className="px-3 py-2 font-medium">Charge</th>
                <th className="px-3 py-2 font-medium">Due</th>
                <th className="px-3 py-2 text-right font-medium">Amount</th>
                <th className="px-3 py-2 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-10 text-center text-muted-foreground">
                    No charges scheduled yet.
                  </td>
                </tr>
              ) : (
                invoices.map((i) => (
                  <tr key={i.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-2">
                      {i.label}
                      <span className="ml-2 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                        {i.cadence}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{i.due_date ?? "—"}</td>
                    <td className="tabular px-3 py-2 text-right">
                      {formatMoney(i.amount, i.currency)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          title="Download invoice"
                          onClick={() => downloadInvoice(docFor(i))}
                          className="border border-border px-2 py-1 text-[10px] uppercase tracking-[0.12em] hover:bg-muted"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          title="Share invoice"
                          onClick={() => void shareInvoice(docFor(i))}
                          className="border border-border px-2 py-1 text-[10px] uppercase tracking-[0.12em] hover:bg-muted"
                        >
                          Share
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => run(() => markPaid({ data: { id: i.id, paid: i.status !== "paid" } }))}
                          className={cn(
                            "border border-border px-2 py-1 text-[10px] uppercase tracking-[0.12em]",
                            i.status === "paid" ? "text-tier1" : "text-tier2",
                          )}
                        >
                          {i.status === "paid" ? "Paid" : "Mark paid"}
                        </button>
                      </div>
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>

          <form
            className="grid gap-3 border-t border-border p-4 sm:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const form = e.currentTarget;
              run(() =>
                addInvoice({
                  data: {
                    partner_id: partner.id,
                    label: String(fd.get("label") ?? ""),
                    amount: Number(fd.get("amount") ?? 0),
                    currency: cur,
                    due_date: (String(fd.get("due_date") ?? "") || null) as string | null,
                    cadence: String(fd.get("cadence") ?? "monthly") as "monthly" | "one_time",
                    notes: null,
                  },
                }),
              ).then(() => form.reset());
            }}
          >
            <input
              name="label"
              required
              placeholder={`${plan.name} plan — monthly`}
              className="border border-border bg-background px-3 py-2 text-sm"
            />
            <input
              name="amount"
              type="number"
              step="0.01"
              defaultValue={partner.plan_price}
              className="border border-border bg-background px-3 py-2 text-sm"
            />
            <input
              name="due_date"
              type="date"
              className="border border-border bg-background px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <select
                name="cadence"
                className="w-full border border-border bg-background px-2 py-2 text-sm"
              >
                <option value="monthly">Monthly</option>
                <option value="one_time">One-time</option>
              </select>
              <button
                disabled={busy}
                className="border border-border px-3 text-[10px] uppercase tracking-[0.12em] hover:bg-muted disabled:opacity-50"
              >
                Add
              </button>
            </div>
          </form>
        </section>

        {/* Plan controls */}
        <aside className="space-y-6">
          <section className="border border-border p-4">
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Subscription
            </p>
            <form
              className="mt-3 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                run(() =>
                  savePlan({
                    data: {
                      partner_id: partner.id,
                      plan: String(fd.get("plan")) as "ignite" | "engine" | "enterprise",
                      plan_price: Number(fd.get("plan_price") ?? 0),
                      status: String(fd.get("status")) as
                        | "onboarding"
                        | "active"
                        | "paused"
                        | "cancelled",
                      management_mode: String(fd.get("management_mode")) as
                        | "knl_managed"
                        | "self_managed",
                    },
                  }),
                );
              }}
            >
              <select
                name="plan"
                defaultValue={partner.plan}
                className="w-full border border-border bg-background px-3 py-2 text-sm"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — GHS {p.priceGhs}/mo
                  </option>
                ))}
              </select>
              <input
                name="plan_price"
                type="number"
                step="0.01"
                defaultValue={partner.plan_price}
                className="w-full border border-border bg-background px-3 py-2 text-sm"
              />
              <select
                name="status"
                defaultValue={partner.status}
                className="w-full border border-border bg-background px-3 py-2 text-sm"
              >
                {["onboarding", "active", "paused", "cancelled"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                name="management_mode"
                defaultValue={partner.management_mode}
                className="w-full border border-border bg-background px-3 py-2 text-sm"
              >
                {managementModes.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <button
                disabled={busy}
                className="w-full border border-border px-3 py-2 text-[10px] uppercase tracking-[0.12em] hover:bg-muted disabled:opacity-50"
              >
                {busy ? "Saving…" : "Save subscription"}
              </button>
            </form>
          </section>

          <section className="border border-border p-4">
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Included in {plan.name}
            </p>
            <ul className="mt-3 space-y-1.5 text-[12px] text-muted-foreground">
              {plan.features.map((f) => (
                <li key={f}>· {f}</li>
              ))}
            </ul>
          </section>

          <section className="border border-border p-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                Card &amp; mobile money
              </p>
              <span className="border border-border px-2 py-0.5 text-[9px] uppercase tracking-[0.14em] text-tier2">
                Not live
              </span>
            </div>
            <p className="mt-3 text-[12px] text-muted-foreground">
              Online checkout for these invoices is set up but not switched on yet. Once it is,
              clients can settle an invoice with a card, mobile money or bank app and it is marked
              paid automatically.
            </p>
            <button
              type="button"
              onClick={() =>
                setError("Online checkout is not switched on yet — connect it to start collecting.")
              }
              className="mt-3 w-full border border-border px-3 py-2 text-[10px] uppercase tracking-[0.12em] hover:bg-muted"
            >
              Set up online payments
            </button>
          </section>

        </aside>
      </div>
    </div>
  );
}

function Cell({ label, value, caption }: { label: string; value: string; caption: string }) {
  return (
    <div className="bg-background px-4 py-3">
      <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="tabular mt-1 text-lg font-semibold">{value}</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{caption}</p>
    </div>
  );
}

function dateOf(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString();
}
