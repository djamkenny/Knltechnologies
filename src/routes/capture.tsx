import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { advanceLead, submitLead } from "@/lib/engine.functions";
import { LiveFlow } from "@/components/oasis/live-flow";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/capture")({
  head: () => ({
    meta: [
      { title: "Talk to KnL Engine — Request a Revenue Operations Demo" },
      {
        name: "description",
        content:
          "Submit your details and watch the KnL engine capture, score, route and deliver your enquiry in real time.",
      },
      { property: "og:title", content: "Talk to KnL Engine — Request a Demo" },
      {
        property: "og:description",
        content: "A live lead capture page wired straight into the KnL Engine scoring and routing engine.",
      },
      { property: "og:type", content: "website" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CapturePage,
});

const fields = [
  { name: "item_title", label: "Product / service", placeholder: "Lead routing automation", required: true, wide: true },
  { name: "contact_name", label: "Your name", placeholder: "Ada Okoye", required: true },
  { name: "email", label: "Email", placeholder: "ada@northwind.com", type: "email", required: true },
  { name: "phone", label: "Phone", placeholder: "+44 7700 900123" },
  { name: "company", label: "Company", placeholder: "Northwind Freight" },
  { name: "quantity", label: "Quantity / sessions", placeholder: "1", type: "number" },
  { name: "budget", label: "Budget (optional)", placeholder: "e.g. 500", type: "number" },
  { name: "team_size", label: "Team size", placeholder: "120" },
] as const;

function CapturePage() {
  const send = useServerFn(submitLead);
  const advance = useServerFn(advanceLead);
  const [busy, setBusy] = useState(false);
  const [tracked, setTracked] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const budget = String(fd.get("budget") ?? "").trim();
    const payload = {
      contact_name: String(fd.get("contact_name") ?? ""),
      company: String(fd.get("company") ?? ""),
      email: String(fd.get("email") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      team_size: String(fd.get("team_size") ?? ""),
      item_title: String(fd.get("item_title") ?? ""),
      request_kind: (String(fd.get("request_kind") ?? "service") === "product"
        ? "product"
        : "service") as "product" | "service",
      quantity: Number(fd.get("quantity")) || 1,
      ...(budget !== "" && Number.isFinite(Number(budget)) ? { budget: Number(budget) } : {}),
      message: String(fd.get("message") ?? ""),
      source: "oasis-landing",
    };

    setBusy(true);
    try {
      const res = await send({ data: payload });
      setTracked(res.lead_id);
      form.reset();
      toast.success("Received — watch it move through the engine below");

      // Walk the lead through scoring → routing → delivery so the flow is visible.
      for (let i = 0; i < 3; i += 1) {
        await new Promise((r) => setTimeout(r, 1600));
        const step = await advance({ data: { lead_id: res.lead_id } });
        if (step.done) break;
      }
    } catch (err) {
      toast.error((err as Error).message || "Could not submit right now");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between px-5 py-4">
          <span className="flex items-center gap-2.5">
            <span className="flex size-6 items-center justify-center border border-primary/40 bg-tier1-soft text-[11px] font-bold text-tier1">
              O
            </span>
            <span className="text-sm font-semibold tracking-tight">KnL Engine</span>
          </span>
          <Link
            to="/dashboard"
            className="tabular text-[11px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground"
          >
            open console
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-5 py-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <span className="tabular text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              inbound capture · live endpoint
            </span>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">
              Every enquiry, scored and routed in seconds.
            </h1>
            <p className="mt-3 max-w-xl text-sm text-muted-foreground">
              Send a test enquiry through this page. It lands in the KnL Engine intake, gets a
              hybrid firmographic + intent score, is routed to a tier and delivered on the
              outbound rail — all visible in the flow panel below.
            </p>

            <dl className="mt-6 grid grid-cols-3 gap-3">
              {[
                ["< 2s", "capture to score"],
                ["3 tiers", "routing bands"],
                ["100 pts", "hybrid model"],
              ].map(([v, k]) => (
                <div key={k} className="panel px-3 py-3">
                  <dt className="tabular text-lg font-semibold">{v}</dt>
                  <dd className="text-[11px] text-muted-foreground">{k}</dd>
                </div>
              ))}
            </dl>
          </div>

          <form onSubmit={onSubmit} className="panel p-5 md:p-6">
            <h2 className="text-sm font-semibold tracking-tight">Request a walkthrough</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Mention words like “demo”, “pricing” or “urgent” to see a hotter score.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="tabular text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Request type
                </span>
                <select
                  name="request_kind"
                  className="border border-border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary/60"
                >
                  <option value="service">Service request</option>
                  <option value="product">Product purchase</option>
                </select>
              </label>
              {fields.map((f) => (
                <label
                  key={f.name}
                  className={cn("flex flex-col gap-1.5", "wide" in f && f.wide && "sm:col-span-2")}
                >
                  <span className="tabular text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    {f.label}
                  </span>
                  <input
                    name={f.name}
                    type={"type" in f ? f.type : "text"}
                    min={f.name === "quantity" ? 1 : f.name === "budget" ? 0 : undefined}
                    defaultValue={f.name === "quantity" ? 1 : undefined}
                    required={"required" in f ? f.required : false}
                    placeholder={f.placeholder}
                    className="border border-border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary/60"
                  />
                </label>
              ))}

              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="tabular text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  What do you need?
                </span>
                <textarea
                  name="message"
                  rows={4}
                  placeholder="We're evaluating routing tools and need pricing for a 120-person sales org."
                  className="resize-none border border-border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary/60"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="mt-5 w-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {busy ? "Pushing through the engine…" : "Send enquiry"}
            </button>
            <p className="tabular mt-3 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              {tracked ? `tracking ref · ${tracked.slice(0, 8)}` : "test submissions are stored live"}
            </p>
          </form>
        </div>

        <div className="mt-10">
          <LiveFlow highlightId={tracked} />
        </div>
      </main>
    </div>
  );
}
