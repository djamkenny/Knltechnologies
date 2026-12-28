/**
 * KnL Technologies — the operating company behind the KnL engine.
 *
 * KnL sells the engine through a two-step motion: find businesses willing to
 * test it (prospects), then walk them through onboarding onto a monthly plan
 * until the engine is live — KnL-managed or client-managed. KnL is its own
 * first client.
 */

export const company = {
  name: "KnL Technologies",
  tagline: "Performance-aligned growth infrastructure for Ghanaian businesses.",
  promise:
    "We build and run your entire growth engine on a simple monthly plan — no equity, no revenue share, cancel-friendly terms.",
  email: "enoch@knltechnologies.com",
  location: "Accra, Ghana",
};

export const prospectStages = [
  { id: "new", label: "New interest", note: "Raised a hand — not contacted yet" },
  { id: "contacted", label: "Contacted", note: "First reply sent" },
  { id: "consult", label: "Consultation booked", note: "Free discovery session scheduled" },
  { id: "audit", label: "Plan scoping", note: "Matching them to the right monthly plan" },
  { id: "trial", label: "Testing the engine", note: "Live leads flowing through KnL Engine" },
  { id: "partner", label: "Subscribed", note: "Plan signed and onboarding" },
  { id: "lost", label: "Closed lost", note: "No fit or went quiet" },
] as const;

export type ProspectStage = (typeof prospectStages)[number]["id"];

export const stageLabel = (id: string) =>
  prospectStages.find((s) => s.id === id)?.label ?? id;

export const prospectSources = [
  { id: "manual", label: "Added by KnL" },
  { id: "landing", label: "Landing page form" },
  { id: "engine", label: "Engine intake" },
  { id: "referral", label: "Referral" },
] as const;

export const taskStatuses = ["pending", "in_progress", "done", "blocked"] as const;
export type TaskStatus = (typeof taskStatuses)[number];

export const onboardingPhases = [
  { id: "audit", label: "Phase 01 — Plan scoping" },
  { id: "setup", label: "Phase 02 — Engine deployment" },
  { id: "launch", label: "Phase 03 — Launch & handover" },
] as const;

export const milestoneCategories = [
  { id: "legal", label: "Legal & registration" },
  { id: "finance", label: "Banking & payments" },
  { id: "brand", label: "Brand" },
  { id: "digital", label: "Digital presence" },
  { id: "content", label: "Content & marketing" },
  { id: "ops", label: "Operations" },
] as const;

export const managementModes = [
  { id: "knl_managed", label: "KnL-managed", note: "We operate the engine on their behalf" },
  { id: "self_managed", label: "Client-managed", note: "They run it, we support" },
] as const;

/** Default onboarding checklist applied to every newly converted partner. */
export const onboardingTemplate: {
  phase: string;
  title: string;
  detail: string;
  sort: number;
}[] = [
  { phase: "audit", title: "Scope the requirement", detail: "Channels, volumes and team size that decide the plan tier.", sort: 10 },
  { phase: "audit", title: "Select the monthly plan", detail: "Ignite, Engine or Enterprise.", sort: 20 },
  { phase: "audit", title: "Agree billing terms", detail: "Monthly fee, invoice date and payment method.", sort: 30 },
  { phase: "audit", title: "Sign the service agreement", detail: "Plan tier, term and support SLA.", sort: 40 },
  { phase: "setup", title: "Connect lead sources", detail: "Landing pages, ads and embedded forms into engine intake.", sort: 50 },
  { phase: "setup", title: "Map CRM destination per tier", detail: "Where Tier 1, 2 and 3 leads land.", sort: 60 },
  { phase: "setup", title: "Configure messaging rules", detail: "Booking link, nurture sequence and acknowledgement copy.", sort: 70 },
  { phase: "setup", title: "Set up the monthly invoice", detail: "First plan payment scheduled and confirmed.", sort: 80 },
  { phase: "launch", title: "Run a live scoring test", detail: "Real enquiry end to end, confirm delivery and SLA.", sort: 90 },
  { phase: "launch", title: "Train the partner team", detail: "Dashboard walkthrough and response playbook.", sort: 100 },
  { phase: "launch", title: "Confirm management mode", detail: "KnL-managed or partner-managed operation.", sort: 110 },
];

export const statusTone: Record<string, string> = {
  done: "text-tier1",
  in_progress: "text-tier2",
  pending: "text-muted-foreground",
  blocked: "text-destructive",
};
