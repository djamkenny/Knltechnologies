import { useMemo, useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { createPartner, deletePartner, listPartners, type PartnerBundle } from "@/lib/partners.functions";
import { formatMoney, planOf, plans } from "@/lib/plans";
import { managementModes } from "@/lib/knl-business";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/partners/")({
  loader: async () => {
    try {
      return { bundles: await listPartners() };
    } catch {
      return { bundles: [] as PartnerBundle[] };
    }
  },
  head: () => ({
    meta: [
      { title: "Plan subscribers — KnL Administration" },
      {
        name: "description",
        content:
          "Every client subscribed to a KnL Engine monthly plan: tier, monthly fee, billing status and management mode.",
      },
      { property: "og:title", content: "Plan subscribers — KnL Administration" },
      {
        property: "og:description",
        content: "Monthly plan registry: tier, recurring fee, invoices due and operating mode.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PartnerRegistry,
});

function PartnerRegistry() {
  const { bundles } = Route.useLoaderData();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const del = useServerFn(deletePartner);
  const remove = (id: string, name: string) => {
    if (!window.confirm(`Delete ${name} and all of its data? This cannot be undone.`)) return;
    void del({ data: { partner_id: id } }).then(() => { toast.success(`${name} deleted`); void router.invalidate(); }, (e) => toast.error(e instanceof Error ? e.message : "Could not delete"));
  };

  const rows = useMemo(
    () =>
      bundles.map((b) => {
        const due = b.invoices
          .filter((i) => i.status !== "paid")
          .reduce((s, i) => s + i.amount, 0);
        const collected = b.invoices
          .filter((i) => i.status === "paid")
          .reduce((s, i) => s + i.amount, 0);
        return { ...b, due, collected };
      }),
    [bundles],
  );

  const active = rows.filter((r) => r.partner.status === "active");
  const mrr = active.reduce((s, r) => s + r.partner.plan_price, 0);
  const outstanding = rows.reduce((s, r) => s + r.due, 0);
  const collected = rows.reduce((s, r) => s + r.collected, 0);
  const cur = rows[0]?.partner.currency ?? "GHS";

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Plan subscribers</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Clients registered on a monthly KnL Engine plan. One model: a recurring fee for the
            engine and the modules in their tier.
          </p>
        </div>
        <button
          onClick={() => setOpen((v) => !v)}
          className="border border-border px-4 py-2 text-[11px] uppercase tracking-[0.14em] hover:bg-muted"
        >
          {open ? "Close" : "Register client"}
        </button>
      </div>

      <section className="mt-6 grid gap-px border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        <Cell label="Active subscriptions" value={String(active.length)} caption={`${rows.length} total accounts`} />
        <Cell label="Monthly recurring" value={formatMoney(mrr, cur)} caption="Sum of active plan fees" />
        <Cell label="Collected" value={formatMoney(collected, cur)} caption="Paid invoices to date" />
        <Cell label="Outstanding" value={formatMoney(outstanding, cur)} caption="Scheduled and unpaid" />
      </section>

      {open ? <OnboardForm onDone={() => setOpen(false)} /> : null}

      <div className="mt-6 overflow-x-auto border border-border">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              <th className="px-3 py-2 font-medium">Client</th>
              <th className="px-3 py-2 font-medium">Plan</th>
              <th className="px-3 py-2 text-right font-medium">Monthly fee</th>
              <th className="px-3 py-2 text-right font-medium">Collected</th>
              <th className="px-3 py-2 text-right font-medium">Outstanding</th>
              <th className="px-3 py-2 font-medium">Mode</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-10 text-center text-sm text-muted-foreground">
                  No clients registered yet.
                </td>
              </tr>
            ) : (
              rows.map(({ partner, due, collected: paid }) => (
                <tr key={partner.id} className="border-b border-border last:border-0">
                  <td className="px-3 py-2">
                    <Link
                      to="/admin/partners/$slug"
                      params={{ slug: partner.slug }}
                      className="font-medium hover:underline"
                    >
                      {partner.name}
                    </Link>
                    <p className="text-[11px] text-muted-foreground">{partner.sector ?? "—"}</p>
                  </td>
                  <td className="px-3 py-2">{planOf(partner.plan).name}</td>
                  <td className="tabular px-3 py-2 text-right">
                    {formatMoney(partner.plan_price, partner.currency)}
                  </td>
                  <td className="tabular px-3 py-2 text-right">
                    {formatMoney(paid, partner.currency)}
                  </td>
                  <td
                    className={cn(
                      "tabular px-3 py-2 text-right",
                      due > 0 ? "text-tier2" : "text-muted-foreground",
                    )}
                  >
                    {formatMoney(due, partner.currency)}
                  </td>
                  <td className="px-3 py-2 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                    {managementModes.find((m) => m.id === partner.management_mode)?.label ?? "—"}
                  </td>
                  <td className="px-3 py-2 text-[11px] uppercase tracking-[0.12em]">
                    {partner.status}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button onClick={() => remove(partner.id, partner.name)} className="border border-destructive px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-destructive hover:bg-destructive/10">Delete</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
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

function OnboardForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const create = useServerFn(createPartner);
  const [plan, setPlan] = useState("engine");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    const res = await create({
      data: {
        name: String(fd.get("name") ?? ""),
        contact_name: (String(fd.get("contact_name") ?? "") || null) as string | null,
        contact_email: (String(fd.get("contact_email") ?? "") || null) as string | null,
        sector: (String(fd.get("sector") ?? "") || null) as string | null,
        currency: String(fd.get("currency") ?? "GHS") as "GHS" | "USD",
        plan: plan as "ignite" | "engine" | "enterprise",
        plan_price: Number(fd.get("plan_price") ?? 0),
        management_mode: String(fd.get("management_mode") ?? "knl_managed") as
          | "knl_managed"
          | "self_managed",
      },
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    await router.invalidate();
    onDone();
  }

  return (
    <form onSubmit={submit} className="mt-6 grid gap-4 border border-border p-4 md:grid-cols-3">
      <Field name="name" label="Business name" required />
      <Field name="contact_name" label="Contact name" />
      <Field name="contact_email" label="Contact email" type="email" />
      <Field name="sector" label="Sector" />
      <label className="block">
        <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Plan</span>
        <select
          value={plan}
          onChange={(e) => setPlan(e.target.value)}
          className="mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
        >
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} — GHS {p.priceGhs}/mo
            </option>
          ))}
        </select>
      </label>
      <Field
        name="plan_price"
        label="Monthly fee"
        type="number"
        defaultValue={String(planOf(plan).priceGhs)}
        key={plan}
      />
      <label className="block">
        <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          Currency
        </span>
        <select
          name="currency"
          className="mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="GHS">GHS</option>
          <option value="USD">USD</option>
        </select>
      </label>
      <label className="block">
        <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          Operating mode
        </span>
        <select
          name="management_mode"
          className="mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
        >
          {managementModes.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-end gap-3 md:col-span-3">
        <button
          disabled={busy}
          className="border border-border px-4 py-2 text-[11px] uppercase tracking-[0.14em] hover:bg-muted disabled:opacity-50"
        >
          {busy ? "Saving…" : "Register client"}
        </button>
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </div>
    </form>
  );
}

function Field({
  name,
  label,
  type = "text",
  required,
  defaultValue,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  defaultValue?: string;
}) {
  return (
    <label className="block">
      <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{label}</span>
      <input
        name={name}
        type={type}
        required={required}
        defaultValue={defaultValue}
        step={type === "number" ? "0.01" : undefined}
        className="mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
      />
    </label>
  );
}
