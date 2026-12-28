import { useState } from "react";
import { canonical } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createWaitlistSignup } from "@/lib/waitlist.functions";

export const Route = createFileRoute("/waitlist")({
  head: () => ({
    meta: [
      { title: "Join the KnL Engine waitlist" },
      {
        name: "description",
        content:
          "Get early access to the KnL Engine — a monthly growth system for lead scoring, content, social publishing, and a storefront.",
      },
      { property: "og:title", content: "Join the KnL Engine waitlist" },
      {
        property: "og:description",
        content:
          "Sign up for early access to monthly plans that include landing pages, lead scoring, CRM delivery, content, social publishing, and a marketplace storefront.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonical("/waitlist") },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: canonical("/waitlist") }],
  }),
  component: WaitlistPage,
});

function WaitlistPage() {
  const submit = useServerFn(createWaitlistSignup);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [plan, setPlan] = useState<"not_sure" | "ignite" | "engine" | "enterprise">("not_sure");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="mx-auto flex min-h-screen max-w-[520px] flex-col justify-center px-5">
          <div className="panel p-8 text-center">
            <p className="text-[10px] uppercase tracking-[0.14em] text-tier1">You're on the list</p>
            <h1 className="mt-3 text-xl font-semibold tracking-tight">We received your details.</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              KnL will reach out as soon as spots open on the next plan batch. Keep an eye on your
              inbox.
            </p>
            <a
              href="/"
              className="mt-6 inline-block border border-border px-4 py-2 text-[11px] uppercase tracking-[0.14em] transition-colors hover:border-primary/40"
            >
              Back to the Mall
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 w-full max-w-[1100px] items-center px-5">
          <span className="text-sm font-semibold tracking-tight">KnL Engine</span>
          <a
            href="/knl"
            className="ml-auto text-[11px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground"
          >
            Plans
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1100px] px-5 py-16 md:py-24">
        <div className="grid gap-12 md:grid-cols-2 md:items-start">
          <div>
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Early access
            </p>
            <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight md:text-4xl">
              Join the waitlist for the KnL Engine.
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-muted-foreground md:text-base">
              A monthly growth system that runs your lead scoring, CRM routing, social content,
              publishing, and storefront — so you can focus on closing deals.
            </p>
            <ul className="mt-8 space-y-3 text-sm text-muted-foreground">
              {[
                "Landing pages + lead capture",
                "AI scoring + tiered routing",
                "Social content studio",
                "Multi-channel publishing",
                "KnL Mall storefront",
              ].map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <span className="inline-flex size-5 items-center justify-center border border-primary/40 text-[10px] text-primary">
                    ✓
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <form
            className="panel p-6"
            onSubmit={(e) => {
              e.preventDefault();
              if (!email) {
                toast.error("Please enter an email address");
                return;
              }
              setBusy(true);
              void submit({
                data: {
                  email,
                  name: name || null,
                  company: company || null,
                  phone: phone || null,
                  plan_interest: plan,
                  notes: notes || null,
                },
              })
                .then((r) => {
                  if (!r.ok) {
                    toast.error(r.error ?? "Something went wrong");
                    return;
                  }
                  setDone(true);
                })
                .finally(() => setBusy(false));
            }}
          >
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Reserve your spot
            </p>
            <h2 className="mt-1 text-base font-semibold tracking-tight">Tell us about you</h2>

            <div className="mt-5 grid gap-3">
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email *"
                className="h-10 text-xs"
              />
              <div className="grid gap-3 md:grid-cols-2">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="h-10 text-xs"
                />
                <Input
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Business name"
                  className="h-10 text-xs"
                />
              </div>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone / WhatsApp"
                className="h-10 text-xs"
              />
              <div className="grid gap-2">
                <label className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  Plan interest
                </label>
                <select
                  value={plan}
                  onChange={(e) => setPlan(e.target.value as typeof plan)}
                  className="h-10 w-full border border-border bg-background px-2 text-xs text-foreground"
                >
                  <option value="not_sure">Not sure yet — tell me about all plans</option>
                  <option value="ignite">Ignite — GHS 600 / month</option>
                  <option value="engine">Engine — GHS 1,000 / month</option>
                  <option value="enterprise">Enterprise — GHS 15,000 / month</option>
                </select>
              </div>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="What do you need help with? (optional)"
                rows={3}
                className="w-full border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground"
              />
            </div>

            <Button type="submit" disabled={busy} size="sm" className="mt-5 h-9 text-xs">
              {busy ? "Joining…" : "Join the waitlist"}
            </Button>

            <p className="mt-3 text-[11px] text-muted-foreground">
              No payment required. We will email you when onboarding opens.
            </p>
          </form>
        </div>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-[1100px] flex-wrap items-center gap-3 px-5 py-6 text-[11px] text-muted-foreground">
          <span>KnL Technologies · Accra, Ghana</span>
          <a href="mailto:knlbookery@gmail.com" className="ml-auto transition-colors hover:text-foreground">
            knlbookery@gmail.com
          </a>
        </div>
      </footer>
    </div>
  );
}
