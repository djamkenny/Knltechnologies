import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { registerSeller } from "@/lib/reseller.functions";
import { supabase } from "@/integrations/supabase/client";
import { plans } from "@/lib/plans";
import { osIndustries } from "@/lib/business-os";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/register")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Create your business account — KnL Mall" },
      {
        name: "description",
        content:
          "Apply to sell on KnL Mall: register your business, get approved, buy wholesale combos and resell single units for profit.",
      },
      { property: "og:title", content: "Create your business account — KnL Mall" },
      {
        property: "og:description",
        content: "Register your business on KnL Mall, get approved and start reselling combos.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: () => (
    <div className="flex min-h-screen items-center justify-center px-4 text-sm">
      Registration is unavailable right now. Refresh to try again.
    </div>
  ),
  component: RegisterPage,
});

function RegisterPage() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    business_name: "",
    email: "",
    phone: "",
    region: "",
    city: "",
    category: "",
    about: "",
    document_url: "",
  });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [step, setStep] = useState(1);
  const [wantsStore, setWantsStore] = useState<boolean | null>(null);
  const [plan, setPlan] = useState<"" | "ignite" | "engine" | "enterprise">("");
  const [industry, setIndustry] = useState("");

  const set = (key: keyof typeof form) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return void toast.error("Use at least 8 characters for your password.");
    if (password !== confirm) return void toast.error("The passwords do not match.");
    setBusy(true);
    try {
      const result = await registerSeller({ data: { ...form, category: form.category || industry, wants_store: !!wantsStore, store_plan: wantsStore ? plan : "", industry } });
      if (!result.ok && !/already/i.test(result.error ?? "")) {
        toast.error(result.error ?? "Could not register");
        return;
      }
      const { error } = await supabase.auth.signUp({
        email: form.email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/confirm`,
          data: { contact_name: form.full_name, business_name: form.business_name, phone: form.phone, city: form.city, region: form.region, industry, store_plan: wantsStore ? plan : "" },
        },
      });
      if (error) {
        toast.error(/registered|exists/i.test(error.message) ? "This email already has an account. Sign in instead." : error.message);
        return;
      }
      await supabase.auth.signOut();
      setSent(true);
    } catch {
      toast.error("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="os-brand flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <div className="w-full max-w-md rounded-[4px] border border-border bg-card p-8 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">Step 2 · Verify your email</p>
          <h1 className="mt-2 text-2xl font-bold">Check your inbox</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            We sent a verification link to <b className="text-foreground">{form.email}</b>. Click it and you go straight
            into your KnL Business OS dashboard — you can do Business Setup whenever you are ready.
          </p>
          {wantsStore && (
            <p className="mt-3 text-xs text-muted-foreground">Your KnL Mall store request is with our team. We will let you know when your store goes live.</p>
          )}
          <Link to="/auth" className="mt-6 inline-block text-xs font-semibold underline">Already verified? Sign in</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="os-brand min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto w-full max-w-2xl">
        <Link to="/" className="text-xs text-muted-foreground hover:underline">
          ← Back to KnL Mall
        </Link>
        <h1 className="mt-4 text-2xl font-bold sm:text-3xl">Create your KnL business account</h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          Register, verify your email and you are in your Business OS dashboard right away. Business Setup can come later.
        </p>

        <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Step {step} of 3</p>
        {step === 1 && (
          <div className="mt-3 space-y-4">
            <h2 className="text-lg font-bold">Do you want to list and sell on KnL Mall?</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => setWantsStore(true)} className={`rounded-[4px] border-2 p-4 text-left ${wantsStore === true ? "border-primary" : "border-border"}`}><p className="font-semibold">Yes, I want a store</p><p className="text-xs text-muted-foreground">You'll choose a store plan. It's paid monthly once you're approved.</p></button>
              <button type="button" onClick={() => { setWantsStore(false); setPlan(""); }} className={`rounded-[4px] border-2 p-4 text-left ${wantsStore === false ? "border-primary" : "border-border"}`}><p className="font-semibold">Not now</p><p className="text-xs text-muted-foreground">Continue with the Business OS dashboard only. You can open a store later.</p></button>
            </div>
            {wantsStore && (
              <div className="grid gap-3 sm:grid-cols-3">
                {plans.map((pl) => (
                  <button type="button" key={pl.id} onClick={() => setPlan(pl.id as typeof plan)} className={`rounded-[4px] border-2 p-4 text-left ${plan === pl.id ? "border-primary" : "border-border"}`}>
                    <p className="font-semibold">{pl.name}</p><p className="text-sm font-bold">GHS {pl.priceGhs.toLocaleString()}/month</p><p className="mt-1 text-xs text-muted-foreground">{pl.promise}</p>
                  </button>
                ))}
              </div>
            )}
            <Button type="button" disabled={wantsStore === null || (wantsStore && !plan)} onClick={() => setStep(2)}>Continue</Button>
          </div>
        )}
        {step === 2 && (
          <div className="mt-3 space-y-4">
            <h2 className="text-lg font-bold">Which industry is your business in?</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {osIndustries.map((x) => (
                <button type="button" key={x} onClick={() => setIndustry(x)} className={`rounded-[4px] border-2 p-3 text-sm font-semibold ${industry === x ? "border-primary" : "border-border"}`}>{x}</button>
              ))}
            </div>
            <div className="flex gap-3"><Button type="button" variant="outline" onClick={() => setStep(1)}>Back</Button><Button type="button" disabled={!industry} onClick={() => setStep(3)}>Continue</Button></div>
          </div>
        )}
        {step === 3 && <form onSubmit={submit} className="mt-8 grid gap-4 sm:grid-cols-2">
          <Field label="Your full name">
            <Input required maxLength={120} value={form.full_name} onChange={(e) => set("full_name")(e.target.value)} />
          </Field>
          <Field label="Business name">
            <Input required maxLength={120} value={form.business_name} onChange={(e) => set("business_name")(e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Email (we send a verification link)">
              <Input required type="email" value={form.email} onChange={(e) => set("email")(e.target.value)} />
            </Field>
          </div>
          <Field label="Phone / WhatsApp">
            <Input required maxLength={30} value={form.phone} onChange={(e) => set("phone")(e.target.value)} />
          </Field>
          <Field label="Region">
            <Input required maxLength={80} placeholder="Greater Accra" value={form.region} onChange={(e) => set("region")(e.target.value)} />
          </Field>
          <Field label="City / town">
            <Input maxLength={80} value={form.city} onChange={(e) => set("city")(e.target.value)} />
          </Field>
          <Field label="What do you sell?">
            <Input maxLength={120} placeholder="Home & living, fashion…" value={form.category} onChange={(e) => set("category")(e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Tell us about your business">
              <Textarea rows={4} maxLength={1200} value={form.about} onChange={(e) => set("about")(e.target.value)} />
            </Field>
          </div>
          <Field label="Password (8+ characters)">
            <Input required type="password" minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label="Confirm password">
            <Input required type="password" minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Link to your ID or business document (optional)">
              <Input maxLength={600} placeholder="https://…" value={form.document_url} onChange={(e) => set("document_url")(e.target.value)} />
            </Field>
          </div>

          <div className="sm:col-span-2 flex flex-wrap items-center gap-3 pt-2">
            <Button type="submit" disabled={busy}>
              {busy ? "Creating account…" : "Create account"}
            </Button>
            <Link to="/auth" className="text-xs text-muted-foreground hover:underline">
              Already registered? Sign in
            </Link>
            <Button type="button" variant="outline" onClick={() => setStep(2)}>Back</Button>
          </div>
        </form>}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}
