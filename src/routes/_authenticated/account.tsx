import { useMemo, useState } from "react";
import { ManageModules } from "@/components/business/manage-modules";
import { InvoicePayment } from "@/components/business/invoice-payment";
import { planOf } from "@/lib/plans";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  listAccounts,
  updateAccount,
  schedulePayment,
  setPaymentStatus,
  deleteScheduledPayment,
  requestService,
  type AccountBundle,
} from "@/lib/account.functions";
import {
  cadenceLabel,
  paymentCadences,
  paymentKindLabel,
  paymentKinds,
  paymentMethods,
  paymentStatusLabel,
  paymentStatuses,
  requestServiceLabel,
  requestStatusLabel,
  requestableServices,
  urgencies,
} from "@/lib/engine-modules";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "Account module — KnL Engine" },
      {
        name: "description",
        content:
          "Manage your account record inside the KnL Engine: profile details, plan subscription, payment schedule and requests for web build, digital setup and more.",
      },
      { property: "og:title", content: "Account module — KnL Engine" },
      {
        property: "og:description",
        content: "Account profile, payment schedule and service requests in one module.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async () => {
    try {
      return await listAccounts();
    } catch {
      return [] as AccountBundle[];
    }
  },
  component: AccountModule,
});

const money = (n: number, currency: string) =>
  `${currency} ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

function AccountModule() {
  const accounts = Route.useLoaderData();
  const router = useRouter();
  const saveProfile = useServerFn(updateAccount);
  const addPayment = useServerFn(schedulePayment);
  const markPayment = useServerFn(setPaymentStatus);
  const dropPayment = useServerFn(deleteScheduledPayment);
  const askService = useServerFn(requestService);

  const [selected, setSelected] = useState<string>(accounts[0]?.partner.id ?? "");
  const bundle = useMemo(
    () => accounts.find((a) => a.partner.id === selected) ?? accounts[0],
    [accounts, selected],
  );

  if (!bundle) {
    return (
      <div className="mx-auto max-w-[1400px] px-5 py-16 text-sm text-muted-foreground">
        <ManageModules />
      </div>
    );
  }

  const p = bundle.partner;
  const cur = p.currency;

  const collected = bundle.payments
    .filter((x) => x.status === "paid")
    .reduce((s, x) => s + Number(x.amount), 0);
  const outstanding = bundle.payments
    .filter((x) => x.status !== "paid" && x.status !== "cancelled")
    .reduce((s, x) => s + Number(x.amount), 0);

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Module 03
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">Account management</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your record: profile, plan subscription, payment schedule and service requests.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            Account
          </span>
          {accounts.length > 1 ? (
            <select
              value={p.id}
              onChange={(e) => setSelected(e.target.value)}
              className="border border-border bg-background px-2 py-1.5 text-xs"
            >
              {accounts.map((a) => (
                <option key={a.partner.id} value={a.partner.id}>
                  {a.partner.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="border border-border px-2 py-1.5 text-xs">{p.name}</span>
          )}
        </div>

      </div>

      <ManageModules />
      <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { k: "Plan", v: planOf(p.plan).name },
          { k: "Monthly fee", v: money(Number(p.plan_price), cur) },
          { k: "Collected", v: money(collected, cur) },
          { k: "Outstanding schedule", v: money(outstanding, cur) },
        ].map((s) => (
          <div key={s.k} className="panel p-4">
            <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              {s.k}
            </span>
            <p className="tabular mt-1 text-lg font-semibold">{s.v}</p>
          </div>
        ))}
      </section>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ProfilePanel bundle={bundle} onSave={saveProfile} refresh={() => void router.invalidate()} />
        <RequestPanel bundle={bundle} onRequest={askService} refresh={() => void router.invalidate()} />
      </div>

      <PaymentPanel
        bundle={bundle}
        onAdd={addPayment}
        onMark={markPayment}
        onDrop={dropPayment}
        refresh={() => void router.invalidate()}
      />

      <section className="panel mt-4">
        <div className="border-b border-border px-4 py-2.5">
          <h2 className="text-sm font-semibold tracking-tight">Service requests</h2>
        </div>
        <div className="divide-y divide-border">
          {bundle.requests.length === 0 && (
            <p className="px-4 py-6 text-[12px] text-muted-foreground">No requests raised yet.</p>
          )}
          {bundle.requests.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-[240px] flex-1">
                <p className="text-[13px] font-medium">{r.title}</p>
                <p className="tabular text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {requestServiceLabel(r.service)} · {r.urgency}
                </p>
                {r.details && (
                  <p className="mt-1 text-[11px] text-muted-foreground">{r.details}</p>
                )}
              </div>
              <span className="tabular text-[12px]">{money(Number(r.budget), r.currency)}</span>
              <span className="border border-border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                {requestStatusLabel(r.status)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ── Profile ──────────────────────────────────────────────────── */

function ProfilePanel({
  bundle,
  onSave,
  refresh,
}: {
  bundle: AccountBundle;
  onSave: ReturnType<typeof useServerFn<typeof updateAccount>>;
  refresh: () => void;
}) {
  const p = bundle.partner;
  const [form, setForm] = useState({
    contact_name: p.contact_name ?? "",
    contact_email: p.contact_email ?? "",
    sector: p.sector ?? "",
    currency: p.currency,
    management_mode: p.management_mode,
    notes: p.notes ?? "",
  });
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const res = (await onSave({
        data: {
          id: p.id,
          contact_name: form.contact_name || null,
          contact_email: form.contact_email || null,
          sector: form.sector || null,
          currency: form.currency as "GHS",
          management_mode: form.management_mode as "knl_managed",
          notes: form.notes || null,
        },
      })) as { ok: boolean; error: string | null };
      if (!res.ok) toast.error(res.error ?? "Could not save");
      else {
        toast.success("Account updated");
        refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel p-5">
      <h2 className="text-sm font-semibold tracking-tight">Account profile</h2>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Plan tier and pricing are managed by KnL and cannot be edited from here.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        <Input
          placeholder="Contact name"
          value={form.contact_name}
          onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
        />
        <Input
          placeholder="Contact email"
          value={form.contact_email}
          onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
        />
        <Input
          placeholder="Sector"
          value={form.sector}
          onChange={(e) => setForm({ ...form, sector: e.target.value })}
        />
        <select
          value={form.currency}
          onChange={(e) => setForm({ ...form, currency: e.target.value })}
          className="border border-border bg-background px-3 py-2 text-sm"
        >
          {["GHS", "USD", "EUR", "GBP", "NGN"].map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={form.management_mode}
          onChange={(e) => setForm({ ...form, management_mode: e.target.value })}
          className="border border-border bg-background px-3 py-2 text-sm md:col-span-2"
        >
          <option value="knl_managed">KnL manages the engine</option>
          <option value="self_managed">We manage the engine ourselves</option>
        </select>
      </div>
      <Textarea
        className="mt-3"
        rows={2}
        placeholder="Account notes"
        value={form.notes}
        onChange={(e) => setForm({ ...form, notes: e.target.value })}
      />
      <Button className="mt-3" onClick={submit} disabled={busy}>
        {busy ? "Saving…" : "Save profile"}
      </Button>
    </section>
  );
}

/* ── Service request ──────────────────────────────────────────── */

const emptyRequest = {
  service: "website",
  title: "",
  details: "",
  budget: "",
  urgency: "normal",
};

function RequestPanel({
  bundle,
  onRequest,
  refresh,
}: {
  bundle: AccountBundle;
  onRequest: ReturnType<typeof useServerFn<typeof requestService>>;
  refresh: () => void;
}) {
  const [form, setForm] = useState(emptyRequest);
  const [busy, setBusy] = useState(false);
  const p = bundle.partner;

  const submit = async () => {
    if (form.title.trim().length < 2) {
      toast.error("Describe what you need");
      return;
    }
    setBusy(true);
    try {
      const res = (await onRequest({
        data: {
          partner_id: p.id,
          service: form.service,
          title: form.title.trim(),
          details: form.details.trim() || null,
          budget: Number(form.budget) || 0,
          currency: p.currency,
          urgency: form.urgency as "normal",
          requester_name: p.contact_name,
          requester_email: p.contact_email,
        },
      })) as { ok: boolean; error: string | null };
      if (!res.ok) toast.error(res.error ?? "Could not send");
      else {
        toast.success("Request sent to KnL");
        setForm(emptyRequest);
        refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel p-5">
      <h2 className="text-sm font-semibold tracking-tight">Request a service</h2>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Website builds, digital/profile setup, branding, ads, automation — raised straight to the
        KnL services desk.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        <select
          value={form.service}
          onChange={(e) => setForm({ ...form, service: e.target.value })}
          className="border border-border bg-background px-3 py-2 text-sm md:col-span-2"
        >
          {requestableServices.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label} — {s.note}
            </option>
          ))}
        </select>
        <Input
          className="md:col-span-2"
          placeholder="What do you need?"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
        <Input
          type="number"
          placeholder={`Budget (${p.currency})`}
          value={form.budget}
          onChange={(e) => setForm({ ...form, budget: e.target.value })}
        />
        <select
          value={form.urgency}
          onChange={(e) => setForm({ ...form, urgency: e.target.value })}
          className="border border-border bg-background px-3 py-2 text-sm"
        >
          {urgencies.map((u) => (
            <option key={u.id} value={u.id}>
              {u.label}
            </option>
          ))}
        </select>
      </div>
      <Textarea
        className="mt-3"
        rows={2}
        placeholder="Details / context"
        value={form.details}
        onChange={(e) => setForm({ ...form, details: e.target.value })}
      />
      <Button className="mt-3" onClick={submit} disabled={busy}>
        {busy ? "Sending…" : "Send request"}
      </Button>
    </section>
  );
}

/* ── Payments ─────────────────────────────────────────────────── */

const emptyPayment = {
  label: "",
  kind: "plan_fee",
  amount: "",
  due_date: "",
  cadence: "one_time",
  method: "mobile_money",
  notes: "",
};

function PaymentPanel({
  bundle,
  onAdd,
  onMark,
  onDrop,
  refresh,
}: {
  bundle: AccountBundle;
  onAdd: ReturnType<typeof useServerFn<typeof schedulePayment>>;
  onMark: ReturnType<typeof useServerFn<typeof setPaymentStatus>>;
  onDrop: ReturnType<typeof useServerFn<typeof deleteScheduledPayment>>;
  refresh: () => void;
}) {
  const [form, setForm] = useState(emptyPayment);
  const [busy, setBusy] = useState(false);
  const p = bundle.partner;

  const submit = async () => {
    if (form.label.trim().length < 2) {
      toast.error("Label the payment");
      return;
    }
    setBusy(true);
    try {
      const res = (await onAdd({
        data: {
          partner_id: p.id,
          label: form.label.trim(),
          kind: form.kind,
          amount: Number(form.amount) || 0,
          currency: p.currency,
          due_date: form.due_date || null,
          cadence: form.cadence,
          method: form.method || null,
          notes: form.notes.trim() || null,
        },
      })) as { ok: boolean; error: string | null };
      if (!res.ok) toast.error(res.error ?? "Could not schedule");
      else {
        toast.success("Payment scheduled");
        setForm(emptyPayment);
        refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel mt-4">
      <div className="border-b border-border px-4 py-2.5">
        <h2 className="text-sm font-semibold tracking-tight">Payment schedule</h2>
      </div>

      <div className="grid grid-cols-1 gap-3 border-b border-border p-4 md:grid-cols-4">
        <Input
          placeholder="Label"
          value={form.label}
          onChange={(e) => setForm({ ...form, label: e.target.value })}
        />
        <select
          value={form.kind}
          onChange={(e) => setForm({ ...form, kind: e.target.value })}
          className="border border-border bg-background px-3 py-2 text-sm"
        >
          {paymentKinds.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
        <Input
          type="number"
          placeholder={`Amount (${p.currency})`}
          value={form.amount}
          onChange={(e) => setForm({ ...form, amount: e.target.value })}
        />
        <Input
          type="date"
          value={form.due_date}
          onChange={(e) => setForm({ ...form, due_date: e.target.value })}
        />
        <select
          value={form.cadence}
          onChange={(e) => setForm({ ...form, cadence: e.target.value })}
          className="border border-border bg-background px-3 py-2 text-sm"
        >
          {paymentCadences.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          value={form.method}
          onChange={(e) => setForm({ ...form, method: e.target.value })}
          className="border border-border bg-background px-3 py-2 text-sm"
        >
          {paymentMethods.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <Input
          className="md:col-span-1"
          placeholder="Notes"
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
        />
        <Button onClick={submit} disabled={busy}>
          {busy ? "Saving…" : "Schedule payment"}
        </Button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-[12px]">
          <thead>
            <tr className="border-b border-border text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              <th className="px-4 py-2 font-medium">Label</th>
              <th className="px-4 py-2 font-medium">Kind</th>
              <th className="px-4 py-2 font-medium">Cadence</th>
              <th className="px-4 py-2 font-medium">Due</th>
              <th className="px-4 py-2 text-right font-medium">Amount</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {bundle.payments.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-muted-foreground">
                  Nothing scheduled.
                </td>
              </tr>
            )}
            {bundle.payments.map((x) => (
              <tr key={x.id} className="border-b border-border/60">
                <td className="px-4 py-2">{x.label}</td>
                <td className="px-4 py-2 text-muted-foreground">{paymentKindLabel(x.kind)}</td>
                <td className="px-4 py-2 text-muted-foreground">{cadenceLabel(x.cadence)}</td>
                <td className="tabular px-4 py-2 text-muted-foreground">{x.due_date ?? "—"}</td>
                <td className="tabular px-4 py-2 text-right">
                  {money(Number(x.amount), x.currency)}
                </td>
                <td className="px-4 py-2">
                  <select
                    value={x.status}
                    onChange={async (e) => {
                      const res = (await onMark({
                        data: { id: x.id, status: e.target.value as "paid" },
                      })) as { ok: boolean };
                      if (res.ok) refresh();
                    }}
                    className={cn(
                      "border border-border bg-background px-1.5 py-1 text-[11px]",
                      x.status === "paid" && "text-tier1",
                      x.status === "due" && "text-tier2",
                    )}
                  >
                    {paymentStatuses.map((s) => (
                      <option key={s.id} value={s.id}>
                        {paymentStatusLabel(s.id)}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-2 text-right">
                  {!["paid", "cancelled"].includes(x.status) && <InvoicePayment id={x.id} pending={Boolean(x.reference && ["stripe", "paystack"].includes(x.method ?? ""))} onPaid={refresh} />}
                  <button
                    onClick={async () => {
                      if (!window.confirm(`Delete "${x.label}"?`)) return;
                      const res = (await onDrop({ data: { id: x.id } })) as { ok: boolean };
                      if (res.ok) {
                        toast.success("Removed");
                        refresh();
                      }
                    }}
                    className="text-[11px] text-muted-foreground hover:text-destructive"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
