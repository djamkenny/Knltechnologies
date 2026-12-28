import { useMemo, useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  addPayment,
  createEngagement,
  deleteEngagement,
  listEngagements,
  setPaymentPaid,
  updateEngagement,
  type EngagementBundle,
} from "@/lib/services.functions";
import {
  billingLabel,
  billingModels,
  engagementStatuses,
  engagementStatusLabel,
  engagementTotals,
  openStatuses,
  serviceCatalog,
  serviceLabel,
} from "@/lib/knl-services";
import { formatMoney } from "@/lib/plans";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/services")({
  head: () => ({
    meta: [
      { title: "Services book — KnL Admin" },
      {
        name: "description",
        content:
          "KnL's paid services line: one-time projects, fixed contracts and retainers, with invoicing and collection tracked per engagement.",
      },
      { property: "og:title", content: "Services book — KnL Admin" },
      {
        property: "og:description",
        content:
          "Track one-time and contract-based service work separately from the monthly plan subscriptions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: () => listEngagements(),
  component: ServicesPage,
});

function ServicesPage() {
  const bundles = Route.useLoaderData();
  const router = useRouter();
  const create = useServerFn(createEngagement);
  const refresh = () => void router.invalidate();

  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const [client, setClient] = useState("");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [service, setService] = useState<string>(serviceCatalog[0]!.id);
  const [model, setModel] = useState<string>("one_time");
  const [currency, setCurrency] = useState("GHS");
  const [value, setValue] = useState("");
  const [recurring, setRecurring] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [notes, setNotes] = useState("");

  const totals = useMemo(() => {
    const contracted: Record<string, number> = {};
    const collected: Record<string, number> = {};
    const outstanding: Record<string, number> = {};
    const recurringSum: Record<string, number> = {};
    for (const b of bundles) {
      const c = b.engagement.currency;
      const t = engagementTotals(b.engagement.contract_value, b.payments);
      contracted[c] = (contracted[c] ?? 0) + b.engagement.contract_value;
      collected[c] = (collected[c] ?? 0) + t.collected;
      outstanding[c] = (outstanding[c] ?? 0) + t.outstanding;
      if (b.engagement.billing_model === "retainer" && openStatuses.includes(b.engagement.status))
        recurringSum[c] = (recurringSum[c] ?? 0) + b.engagement.recurring_amount;
    }
    return { contracted, collected, outstanding, recurringSum };
  }, [bundles]);

  const live = bundles.filter((b) => openStatuses.includes(b.engagement.status)).length;

  return (
    <div className="space-y-6 p-5 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Business line 02 — Services
          </p>
          <h1 className="mt-1.5 text-lg font-semibold tracking-tight">Services book</h1>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            Paid work billed directly — one-time projects, fixed-term contracts and monthly
            retainers. Separate from the monthly KnL Engine plans, which bill a recurring
            subscription fee instead.
          </p>
        </div>
        <Button size="sm" className="h-8 text-xs" onClick={() => setOpen((v) => !v)}>
          {open ? "Close" : "New engagement"}
        </Button>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Engagements" value={String(bundles.length)} note={`${live} live`} />
        <Stat label="Contracted value" value={money(totals.contracted)} note="signed + proposed" />
        <Stat label="Collected" value={money(totals.collected)} note="invoices marked paid" />
        <Stat
          label="Outstanding"
          value={money(totals.outstanding)}
          note={`retainers ${money(totals.recurringSum)}/mo`}
        />
      </section>

      {open ? (
        <section className="panel space-y-3 p-5">
          <h2 className="text-sm font-semibold tracking-tight">New engagement</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Client" value={client} onChange={setClient} placeholder="Volta Hospitality" />
            <Field label="Contact" value={contact} onChange={setContact} placeholder="Kwesi Boateng" />
            <Field label="Email" value={email} onChange={setEmail} placeholder="kwesi@example.com" />
            <Select label="Service" value={service} onChange={setService}
              options={serviceCatalog.map((s) => ({ id: s.id, label: s.label }))} />
            <Select label="Billing" value={model} onChange={setModel}
              options={billingModels.map((b) => ({ id: b.id, label: b.label }))} />
            <Select label="Currency" value={currency} onChange={setCurrency}
              options={[{ id: "GHS", label: "GHS" }, { id: "USD", label: "USD" }]} />
            <Field label="Total value" value={value} onChange={setValue} placeholder="8000" />
            <Field
              label={model === "retainer" ? "Monthly fee" : "Monthly fee (optional)"}
              value={recurring}
              onChange={setRecurring}
              placeholder="1500"
            />
            <Field label="Start date" value={start} onChange={setStart} placeholder="2026-09-01" />
            <Field label="End date" value={end} onChange={setEnd} placeholder="2027-08-31" />
          </div>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Scope, deliverables, payment terms…"
            className="text-xs"
          />
          <p className="text-[11px] text-muted-foreground">
            {billingModels.find((b) => b.id === model)?.note}
          </p>
          <div className="flex justify-end">
            <Button
              size="sm"
              className="h-8 text-xs"
              onClick={() => {
                if (!client.trim()) {
                  toast.error("Client name is required");
                  return;
                }
                void create({
                  data: {
                    client_name: client.trim(),
                    contact_name: contact || null,
                    contact_email: email || null,
                    service,
                    billing_model: model as "one_time" | "contract" | "retainer",
                    currency: currency as "GHS" | "USD",
                    contract_value: Number(value) || 0,
                    recurring_amount: Number(recurring) || 0,
                    start_date: /^\d{4}-\d{2}-\d{2}$/.test(start) ? start : null,
                    end_date: /^\d{4}-\d{2}-\d{2}$/.test(end) ? end : null,
                    owner: null,
                    notes: notes || null,
                    prospect_id: null,
                  },
                }).then((r) => {
                  if (!r.ok) {
                    toast.error(r.error ?? "Failed");
                    return;
                  }
                  toast.success("Engagement opened");
                  setClient("");
                  setContact("");
                  setEmail("");
                  setValue("");
                  setRecurring("");
                  setStart("");
                  setEnd("");
                  setNotes("");
                  setOpen(false);
                  refresh();
                });
              }}
            >
              Save engagement
            </Button>
          </div>
        </section>
      ) : null}

      <section className="panel p-0">
        <div className="divide-y divide-border/70">
          {bundles.map((b) => (
            <EngagementRow
              key={b.engagement.id}
              bundle={b}
              expanded={selected === b.engagement.id}
              onToggle={() =>
                setSelected(selected === b.engagement.id ? null : b.engagement.id)
              }
              onChanged={refresh}
            />
          ))}
          {bundles.length === 0 ? (
            <p className="p-6 text-xs text-muted-foreground">
              No service engagements yet. Open one above — plan subscriptions stay in the subscriber
              registry.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function EngagementRow({
  bundle,
  expanded,
  onToggle,
  onChanged,
}: {
  bundle: EngagementBundle;
  expanded: boolean;
  onToggle: () => void;
  onChanged: () => void;
}) {
  const { engagement: e, payments } = bundle;
  const patch = useServerFn(updateEngagement);
  const invoice = useServerFn(addPayment);
  const markPaid = useServerFn(setPaymentPaid);
  const remove = useServerFn(deleteEngagement);

  const [label, setLabel] = useState("Invoice");
  const [amount, setAmount] = useState("");
  const [due, setDue] = useState("");

  const t = engagementTotals(e.contract_value, payments);

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-4 px-5 py-3 text-left transition-colors hover:bg-muted/40"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium">{e.client_name}</span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {serviceLabel(e.service)} · {billingLabel(e.billing_model)}
            {e.billing_model === "retainer"
              ? ` · ${formatMoney(e.recurring_amount, e.currency)}/mo`
              : ""}
          </span>
        </span>
        <span className="tabular hidden text-[11px] text-muted-foreground sm:inline">
          {formatMoney(e.contract_value, e.currency)}
        </span>
        <span
          className={cn(
            "tabular text-[11px]",
            t.outstanding > 0 ? "text-tier2" : "text-muted-foreground",
          )}
        >
          due {formatMoney(t.outstanding, e.currency)}
        </span>
        <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          {engagementStatusLabel(e.status)}
        </span>
      </button>

      {expanded ? (
        <div className="space-y-4 border-t border-border/70 bg-muted/20 px-5 py-4">
          {e.notes ? <p className="text-xs text-muted-foreground">{e.notes}</p> : null}

          <div className="flex flex-wrap gap-1.5">
            {engagementStatuses.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() =>
                  void patch({ data: { id: e.id, status: s.id } }).then((r) => {
                    if (!r.ok) {
                      toast.error(r.error ?? "Failed");
                      return;
                    }
                    onChanged();
                  })
                }
                className={cn(
                  "border px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] transition-colors",
                  e.status === s.id
                    ? "border-primary/50 bg-tier1-soft text-foreground"
                    : "border-border text-muted-foreground hover:border-primary/40",
                )}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <Mini label="Contracted" value={formatMoney(e.contract_value, e.currency)} />
            <Mini label="Invoiced" value={formatMoney(t.invoiced, e.currency)} />
            <Mini label="Collected" value={formatMoney(t.collected, e.currency)} />
            <Mini label="Not yet invoiced" value={formatMoney(t.uninvoiced, e.currency)} />
          </div>

          <div className="border-y border-border/70">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1 truncate text-xs">{p.label}</span>
                <span className="tabular text-[11px] text-muted-foreground">
                  {p.due_date ?? "no date"}
                </span>
                <span className="tabular text-xs">{formatMoney(p.amount, e.currency)}</span>
                <button
                  type="button"
                  onClick={() =>
                    void markPaid({ data: { id: p.id, paid: !p.paid } }).then((r) => {
                      if (!r.ok) {
                        toast.error(r.error ?? "Failed");
                        return;
                      }
                      onChanged();
                    })
                  }
                  className={cn(
                    "border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em]",
                    p.paid
                      ? "border-primary/50 bg-tier1-soft text-tier1"
                      : "border-border text-muted-foreground hover:border-primary/40",
                  )}
                >
                  {p.paid ? "Paid" : "Mark paid"}
                </button>
              </div>
            ))}
            {payments.length === 0 ? (
              <p className="py-3 text-[11px] text-muted-foreground">
                No invoices scheduled yet.
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <Field label="Invoice label" value={label} onChange={setLabel} placeholder="Deposit 50%" />
            <Field label="Amount" value={amount} onChange={setAmount} placeholder="4000" />
            <Field label="Due date" value={due} onChange={setDue} placeholder="2026-09-15" />
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-[11px]"
              onClick={() =>
                void invoice({
                  data: {
                    engagement_id: e.id,
                    label: label || "Invoice",
                    amount: Number(amount) || 0,
                    due_date: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
                    notes: null,
                  },
                }).then((r) => {
                  if (!r.ok) {
                    toast.error(r.error ?? "Failed");
                    return;
                  }
                  setAmount("");
                  setDue("");
                  onChanged();
                })
              }
            >
              Add invoice
            </Button>
            <button
              type="button"
              className="ml-auto text-[11px] text-muted-foreground underline-offset-2 hover:text-destructive hover:underline"
              onClick={() =>
                void remove({ data: { id: e.id } }).then((r) => {
                  if (!r.ok) {
                    toast.error(r.error ?? "Failed");
                    return;
                  }
                  toast.success("Engagement removed");
                  onChanged();
                })
              }
            >
              Delete engagement
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function money(map: Record<string, number>) {
  const entries = Object.entries(map).filter(([, v]) => v !== 0);
  if (entries.length === 0) return "—";
  return entries.map(([c, v]) => formatMoney(v, c)).join(" · ");
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="panel p-4">
      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </p>
      <p className="tabular mt-2 text-base font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">{note}</p>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className="tabular mt-1 text-xs font-medium">{value}</p>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </span>
      <Input
        value={value}
        onChange={(ev) => onChange(ev.target.value)}
        placeholder={placeholder}
        className="h-8 text-xs"
      />
    </label>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { id: string; label: string }[];
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 w-full border border-border bg-background px-2 text-xs text-foreground"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
