import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  convertProspect,
  createProspect,
  listProspects,
  updateProspect,
  type ProspectRecord,
} from "@/lib/knl.functions";
import {
  managementModes,
  prospectSources,
  prospectStages,
  stageLabel,
} from "@/lib/knl-business";
import { businessLines, serviceCatalog } from "@/lib/knl-services";
import { createEngagement } from "@/lib/services.functions";
import { plans } from "@/lib/plans";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/pipeline")({
  head: () => ({
    meta: [
      { title: "Acquisition pipeline — KnL Admin" },
      {
        name: "description",
        content:
          "Track businesses interested in testing the KnL engine, from first contact through plan scoping to a signed monthly plan.",
      },
      { property: "og:title", content: "Acquisition pipeline — KnL Admin" },
      {
        property: "og:description",
        content: "Prospect pipeline for KnL Technologies: interest, consultation, trial, conversion.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: () => listProspects(),
  component: PipelinePage,
});

function PipelinePage() {
  const prospects = Route.useLoaderData();
  const router = useRouter();
  const add = useServerFn(createProspect);
  const patch = useServerFn(updateProspect);

  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const [company, setCompany] = useState("");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [sector, setSector] = useState("");
  const [notes, setNotes] = useState("");
  const [line, setLine] = useState<"partner" | "service">("partner");
  const [filter, setFilter] = useState<"all" | "partner" | "service">("all");

  const visible = prospects.filter((p) =>
    filter === "all" ? true : (p.business_line ?? "partner") === filter,
  );

  const refresh = () => void router.invalidate();

  return (
    <div className="space-y-6 p-5 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Acquisition
          </p>
          <h1 className="mt-1.5 text-lg font-semibold tracking-tight">Prospect pipeline</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Businesses that raised a hand to test the engine — from first interest to signed
            monthly plan subscriber.
          </p>
        </div>
        <Button size="sm" className="h-8 text-xs" onClick={() => setOpen((v) => !v)}>
          {open ? "Close" : "Add prospect"}
        </Button>
      </header>

      {open ? (
        <section className="panel space-y-3 p-5">
          <h2 className="text-sm font-semibold tracking-tight">New interest</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Business" value={company} onChange={setCompany} placeholder="Accra Dental Collective" />
            <Field label="Contact" value={contact} onChange={setContact} placeholder="Ama Mensah" />
            <Field label="Email" value={email} onChange={setEmail} placeholder="ama@example.com" />
            <Field label="Phone" value={phone} onChange={setPhone} placeholder="+233 …" />
            <Field label="Sector" value={sector} onChange={setSector} placeholder="Healthcare" />
            <label className="block space-y-1">
              <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Business line
              </span>
              <select
                value={line}
                onChange={(e) => setLine(e.target.value as "partner" | "service")}
                className="h-8 w-full border border-border bg-background px-2 text-xs text-foreground"
              >
                {businessLines.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label} — {l.short}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {businessLines.find((l) => l.id === line)?.note}
          </p>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="What they said, what they need, where they came from…"
            className="text-xs"
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              className="h-8 text-xs"
              onClick={() => {
                void add({
                  data: {
                    company: company || null,
                    contact_name: contact || null,
                    email: email || null,
                    phone: phone || null,
                    sector: sector || null,
                    country: null,
                    interest_plan: "engine",
                    source: "manual",
                    business_line: line,
                    owner: null,
                    notes: notes || null,
                  },
                }).then((r) => {
                  if (!r.ok) { toast.error(r.error ?? "Failed"); return; }
                  toast.success("Prospect added");
                  setCompany("");
                  setContact("");
                  setEmail("");
                  setPhone("");
                  setSector("");
                  setNotes("");
                  setOpen(false);
                  refresh();
                });
              }}
            >
              Save prospect
            </Button>
          </div>
        </section>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        {([{ id: "all", label: "All prospects" }, ...businessLines.map((l) => ({ id: l.id, label: l.label }))] as const).map(
          (t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id as "all" | "partner" | "service")}
              className={cn(
                "border px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] transition-colors",
                filter === t.id
                  ? "border-primary/50 bg-tier1-soft text-foreground"
                  : "border-border text-muted-foreground hover:border-primary/40",
              )}
            >
              {t.label}
            </button>
          ),
        )}
      </div>

      <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {prospectStages
          .filter((s) => s.id !== "lost")
          .map((s) => (
            <div key={s.id} className="panel p-3">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                {s.label}
              </p>
              <p className="tabular mt-1.5 text-base font-semibold">
                {visible.filter((p) => p.stage === s.id).length}
              </p>
            </div>
          ))}
      </section>

      <section className="panel p-0">
        <div className="divide-y divide-border/70">
          {visible.map((p) => (
            <ProspectRow
              key={p.id}
              prospect={p}
              expanded={selected === p.id}
              onToggle={() => setSelected(selected === p.id ? null : p.id)}
              onStage={(stage) =>
                void patch({ data: { id: p.id, stage } }).then((r) => {
                  if (!r.ok) { toast.error(r.error ?? "Failed"); return; }
                  refresh();
                })
              }
              onConverted={refresh}
            />
          ))}
          {visible.length === 0 ? (
            <p className="p-6 text-xs text-muted-foreground">
              No prospects yet. Add one above, or wait for the landing page form.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function ProspectRow({
  prospect,
  expanded,
  onToggle,
  onStage,
  onConverted,
}: {
  prospect: ProspectRecord;
  expanded: boolean;
  onToggle: () => void;
  onStage: (stage: "new" | "contacted" | "consult" | "audit" | "trial" | "partner" | "lost") => void;
  onConverted: () => void;
}) {
  const convert = useServerFn(convertProspect);
  const openEngagement = useServerFn(createEngagement);
  const [plan, setPlan] = useState("engine");
  const [mode, setMode] = useState("knl_managed");
  const [service, setService] = useState<string>(serviceCatalog[0]!.id);
  const [fee, setFee] = useState("");
  const isService = (prospect.business_line ?? "partner") === "service";
  const source =
    prospectSources.find((s) => s.id === prospect.source)?.label ?? prospect.source;

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-4 px-5 py-3 text-left transition-colors hover:bg-muted/40"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium">
            {prospect.company ?? prospect.contact_name ?? "Unnamed"}
          </span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {prospect.email ?? prospect.phone ?? "no contact detail"} · {source} ·{" "}
            {(prospect.business_line ?? "partner") === "service" ? "Services" : "Monthly plan"} ·{" "}
            {prospect.engagement_type === "service"
              ? (prospect.service_interest ?? "Scoped work")
              : "Plan subscription"}
          </span>
        </span>
        <span
          className={cn(
            "text-[10px] uppercase tracking-[0.14em]",
            prospect.stage === "partner"
              ? "text-tier1"
              : prospect.stage === "lost"
                ? "text-muted-foreground"
                : "text-tier2",
          )}
        >
          {stageLabel(prospect.stage)}
        </span>
      </button>

      {expanded ? (
        <div className="space-y-4 border-t border-border/70 bg-muted/20 px-5 py-4">
          {prospect.notes ? (
            <p className="text-xs text-muted-foreground">{prospect.notes}</p>
          ) : null}

          <div className="flex flex-wrap gap-1.5">
            {prospectStages.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onStage(s.id)}
                className={cn(
                  "border px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] transition-colors",
                  prospect.stage === s.id
                    ? "border-primary/50 bg-tier1-soft text-foreground"
                    : "border-border text-muted-foreground hover:border-primary/40",
                )}
              >
                {s.label}
              </button>
            ))}
          </div>

          {prospect.partner_id ? (
            <p className="text-[11px] text-tier1">
              Converted — deployment lives in the partner registry.
            </p>
          ) : isService ? (
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-[11px] text-muted-foreground">
                Service
                <select
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  className="ml-2 border border-border bg-background px-2 py-1 text-xs text-foreground"
                >
                  {serviceCatalog.map((sv) => (
                    <option key={sv.id} value={sv.id}>
                      {sv.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[11px] text-muted-foreground">
                Value (GHS)
                <input
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  placeholder="8000"
                  className="ml-2 w-24 border border-border bg-background px-2 py-1 text-xs text-foreground"
                />
              </label>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[11px]"
                onClick={() => {
                  void openEngagement({
                    data: {
                      client_name: prospect.company ?? prospect.contact_name ?? "Unnamed client",
                      contact_name: prospect.contact_name,
                      contact_email: prospect.email,
                      service,
                      billing_model: "one_time",
                      currency: "GHS",
                      contract_value: Number(fee) || 0,
                      recurring_amount: 0,
                      start_date: null,
                      end_date: null,
                      owner: prospect.owner,
                      notes: prospect.notes,
                      prospect_id: prospect.id,
                    },
                  }).then((r) => {
                    if (!r.ok) { toast.error(r.error ?? "Failed"); return; }
                    toast.success("Engagement opened", {
                      description: "Tracked in the services book, not the plan subscriptions.",
                    });
                    onConverted();
                  });
                }}
              >
                Open service engagement
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-[11px] text-muted-foreground">
                Plan
                <select
                  value={plan}
                  onChange={(e) => setPlan(e.target.value)}
                  className="ml-2 border border-border bg-background px-2 py-1 text-xs text-foreground"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[11px] text-muted-foreground">
                Operation
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                  className="ml-2 border border-border bg-background px-2 py-1 text-xs text-foreground"
                >
                  {managementModes.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[11px]"
                onClick={() => {
                  const spec = plans.find((p) => p.id === plan)!;
                  void convert({
                    data: {
                      id: prospect.id,
                      plan: spec.id,
                      plan_price: spec.priceGhs,
                      currency: "GHS",
                      management_mode: mode as "knl_managed" | "self_managed",
                    },
                  }).then((r) => {
                    if (!r.ok) { toast.error(r.error ?? "Failed"); return; }
                    toast.success("Converted to partner", {
                      description: "Onboarding checklist created.",
                    });
                    onConverted();
                  });
                }}
              >
                Convert to partner
              </Button>
            </div>
          )}
        </div>
      ) : null}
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
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-8 text-xs"
      />
    </label>
  );
}
