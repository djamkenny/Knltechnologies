import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getMyWorkspace, submitOnboarding } from "@/lib/onboarding.functions";
import { plans } from "@/lib/plans";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/welcome")({
  head: () => ({
    meta: [
      { title: "Set up your workspace — KnL Engine" },
      {
        name: "description",
        content:
          "Tell KnL what your business needs and your engine workspace is configured around those goals, with a monthly plan attached.",
      },
      { property: "og:title", content: "Set up your workspace — KnL Engine" },
      {
        property: "og:description",
        content: "Answer a few questions and your KnL Engine workspace is shaped around your goals.",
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
      Onboarding is unavailable right now. Refresh to try again.
    </div>
  ),
  notFoundComponent: () => <div className="px-6 py-16 text-sm">Not found.</div>,
  component: Welcome,
});

const goalOptions = [
  "More qualified leads",
  "Faster follow-up",
  "Consistent content",
  "Sell products / services online",
  "Organise my CRM",
  "Run paid ads properly",
];

const priorityOptions = [
  "Lead capture & scoring",
  "WhatsApp / SMS automation",
  "Content production",
  "Storefront on KnL Mall",
  "Reporting & dashboards",
  "Custom build work",
];

const teamSizes = ["Just me", "2–5", "6–20", "21–50", "50+"];
const leadVolumes = ["Under 20 / month", "20–100 / month", "100–500 / month", "500+ / month"];

function Chip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "border px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] transition-colors",
        active
          ? "border-primary/60 bg-tier1-soft text-foreground"
          : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}

function Welcome() {
  const workspace = Route.useLoaderData();
  const navigate = useNavigate();
  const save = useServerFn(submitOnboarding);

  const p = workspace?.partner ?? null;
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);

  const [businessName, setBusinessName] = useState(p?.name ?? "");
  const [contactName, setContactName] = useState("");
  const [sector, setSector] = useState(p?.sector ?? "");
  const [website, setWebsite] = useState(p?.website ?? "");
  const [teamSize, setTeamSize] = useState(p?.team_size ?? teamSizes[0]!);
  const [monthlyLeads, setMonthlyLeads] = useState(p?.monthly_leads ?? leadVolumes[0]!);
  const [goals, setGoals] = useState<string[]>(p?.goals ?? []);
  const [priorities, setPriorities] = useState<string[]>(p?.priorities ?? []);
  const [mode, setMode] = useState(p?.management_mode ?? "knl_managed");
  const [plan, setPlan] = useState(p?.plan ?? "engine");
  const [notes, setNotes] = useState("");

  const toggle = (list: string[], set: (v: string[]) => void, value: string) =>
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  async function finish() {
    if (businessName.trim().length < 2) {
      toast.error("Add your business name first.");
      setStep(0);
      return;
    }
    setBusy(true);
    const res = await save({
      data: {
        business_name: businessName.trim(),
        contact_name: contactName.trim() || null,
        sector: sector.trim() || null,
        website: website.trim() || null,
        team_size: teamSize,
        monthly_leads: monthlyLeads,
        goals,
        priorities,
        management_mode: mode as "knl_managed" | "self_managed",
        plan: plan as "ignite" | "engine" | "enterprise",
        currency: "GHS",
        notes: notes.trim() || null,
      },
    });
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "Could not save your setup.");
      return;
    }
    toast.success("Workspace configured — your first invoice is ready.");
    void navigate({ to: "/billing" });
  }

  const steps = ["Business", "Needs", "Plan"];

  return (
    <div className="mx-auto max-w-[860px] px-5 py-10">
      <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        Onboarding
      </span>
      <h1 className="text-2xl font-semibold tracking-tight">Set up your workspace</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Three short steps. Your answers decide how the engine is configured for you.
      </p>

      <div className="mt-6 flex items-center gap-2">
        {steps.map((s, i) => (
          <button
            key={s}
            type="button"
            onClick={() => setStep(i)}
            className={cn(
              "flex-1 border px-3 py-2 text-left text-[11px] uppercase tracking-[0.14em]",
              i === step
                ? "border-primary/60 bg-tier1-soft text-foreground"
                : "border-border text-muted-foreground",
            )}
          >
            {String(i + 1).padStart(2, "0")} · {s}
          </button>
        ))}
      </div>

      <div className="mt-6 border border-border p-5">
        {step === 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                Business name
              </span>
              <Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
            </label>
            <label className="space-y-1.5">
              <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                Your name
              </span>
              <Input value={contactName} onChange={(e) => setContactName(e.target.value)} />
            </label>
            <label className="space-y-1.5">
              <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                Sector
              </span>
              <Input
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                placeholder="Real estate, hospitality, retail…"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                Website (optional)
              </span>
              <Input value={website} onChange={(e) => setWebsite(e.target.value)} />
            </label>
            <div className="space-y-1.5">
              <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                Team size
              </span>
              <div className="flex flex-wrap gap-2">
                {teamSizes.map((t) => (
                  <Chip key={t} label={t} active={teamSize === t} onClick={() => setTeamSize(t)} />
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                Enquiries per month
              </span>
              <div className="flex flex-wrap gap-2">
                {leadVolumes.map((t) => (
                  <Chip
                    key={t}
                    label={t}
                    active={monthlyLeads === t}
                    onClick={() => setMonthlyLeads(t)}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div className="space-y-2">
              <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                What do you want the engine to do?
              </span>
              <div className="flex flex-wrap gap-2">
                {goalOptions.map((g) => (
                  <Chip
                    key={g}
                    label={g}
                    active={goals.includes(g)}
                    onClick={() => toggle(goals, setGoals, g)}
                  />
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                Which modules matter most?
              </span>
              <div className="flex flex-wrap gap-2">
                {priorityOptions.map((g) => (
                  <Chip
                    key={g}
                    label={g}
                    active={priorities.includes(g)}
                    onClick={() => toggle(priorities, setPriorities, g)}
                  />
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                Who runs the engine?
              </span>
              <div className="flex flex-wrap gap-2">
                <Chip
                  label="KnL manages it"
                  active={mode === "knl_managed"}
                  onClick={() => setMode("knl_managed")}
                />
                <Chip
                  label="We manage it ourselves"
                  active={mode === "self_managed"}
                  onClick={() => setMode("self_managed")}
                />
              </div>
            </div>
            <label className="block space-y-1.5">
              <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                Anything else we should know?
              </span>
              <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-3 md:grid-cols-3">
            {plans.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => setPlan(sp.id)}
                className={cn(
                  "flex flex-col border p-4 text-left transition-colors",
                  plan === sp.id
                    ? "border-primary/60 bg-tier1-soft"
                    : "border-border hover:border-primary/40",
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
                <span className="mt-2 text-xs text-muted-foreground">{sp.promise}</span>
                <ul className="mt-3 space-y-1 text-[11px] text-muted-foreground">
                  {sp.features.slice(0, 5).map((f) => (
                    <li key={f}>· {f}</li>
                  ))}
                </ul>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between">
        <Button
          variant="outline"
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
        >
          Back
        </Button>
        {step < 2 ? (
          <Button onClick={() => setStep((s) => Math.min(2, s + 1))}>Continue</Button>
        ) : (
          <Button disabled={busy} onClick={() => void finish()}>
            {busy ? "Saving…" : "Finish setup"}
          </Button>
        )}
      </div>
    </div>
  );
}
