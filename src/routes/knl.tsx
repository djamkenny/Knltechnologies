import { useState } from "react";
import { SITE_URL, canonical } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createProspect } from "@/lib/knl.functions";
import { company } from "@/lib/knl-business";
import { plans } from "@/lib/plans";
import { billingModels, serviceCatalog } from "@/lib/knl-services";
import { cn } from "@/lib/utils";
import { NewsletterSignup } from "@/components/newsletter-signup";

/** Indicative GHS→USD rate used for display only. */
const USD_PER_GHS = 1 / 12;
const usd = (ghs: number) => `$${Math.round(ghs * USD_PER_GHS).toLocaleString()}`;

export const Route = createFileRoute("/knl")({
  head: () => ({
    meta: [
      { title: "KnL Technologies — Growth infrastructure & digital services, Accra" },
      {
        name: "description",
        content:
          "KnL Technologies is a Ghanaian technology firm. We build and run growth engines on a monthly plan, and deliver websites, brands, dashboards and automation as scoped client work.",
      },
      { property: "og:title", content: "KnL Technologies — Growth infrastructure & digital services" },
      {
        property: "og:description",
        content:
          "A technology firm in Accra, Ghana. Monthly growth-engine plans, plus scoped services — websites, brands, dashboards, automation. Book a free consultation.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonical("/knl") },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: canonical("/knl") }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": `${SITE_URL}/knl#organization`,
              name: "KnL Technologies",
              url: canonical("/knl"),
              email: company.email,
              address: { "@type": "PostalAddress", addressCountry: "GH", addressLocality: company.location },
            },
            {
              "@type": "Service",
              name: "KnL Engine growth infrastructure",
              description: "Managed lead generation, CRM, lead scoring, routing, nurture, advertising and content systems on a monthly plan.",
              provider: { "@id": `${SITE_URL}/knl#organization` },
              areaServed: "Ghana",
              url: canonical("/knl"),
            },
            {
              "@type": "ItemList",
              name: "KnL Technologies services",
              itemListElement: serviceCatalog.filter((service) => service.id !== "custom").map((service, index) => ({
                "@type": "ListItem",
                position: index + 1,
                item: {
                  "@type": "Service",
                  name: service.label,
                  provider: { "@id": `${SITE_URL}/knl#organization` },
                  offers: { "@type": "Offer", priceCurrency: "GHS", price: String(service.typical), url: `${canonical("/knl")}#services` },
                },
              })),
            },
          ],
        }),
      },
    ],
  }),
  component: CompanyPage,
});

function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-[1100px] items-center gap-3 px-5">
        <span className="flex size-6 items-center justify-center border border-primary/40 bg-tier1-soft text-[11px] font-bold text-tier1">
          K
        </span>
        <span className="text-sm font-semibold tracking-tight">{company.name}</span>
        <nav className="ml-auto flex items-center gap-4">
          <a href="#about" className="hidden text-[11px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground sm:inline">
            Company
          </a>
          <a href="#plans" className="hidden text-[11px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground sm:inline">
            Plans
          </a>
          <a href="#services" className="hidden text-[11px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground sm:inline">
            Services
          </a>
          <a href="#process" className="hidden text-[11px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground sm:inline">
            Process
          </a>
          <a
            href="#contact"
            className="border border-border px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] transition-colors hover:border-primary/40"
          >
            Contact
          </a>
        </nav>
      </div>
    </header>
  );
}

function CompanyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />

      <main>
        {/* Hero */}
        <section className="mx-auto w-full max-w-[1100px] px-5 py-16 md:py-24">
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Technology firm · {company.location}
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl font-semibold leading-tight tracking-tight md:text-5xl">
            We build and run the systems that grow your business.
          </h1>
          <p className="mt-5 max-w-2xl text-sm text-muted-foreground md:text-base">
            {company.name} is a technology firm working with businesses that want predictable
            growth. Pick a monthly plan and we deploy and operate your entire growth engine — or
            buy the build outright: websites, brands, dashboards and automation, scoped and
            delivered.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#contact"
              className="bg-primary px-5 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-primary-foreground transition-opacity hover:opacity-90"
            >
              Book a free consultation
            </a>
            <a
              href="#plans"
              className="border border-border px-5 py-2.5 text-xs uppercase tracking-[0.14em] transition-colors hover:border-primary/40"
            >
              Monthly plans
            </a>
            <a
              href="#services"
              className="border border-border px-5 py-2.5 text-xs uppercase tracking-[0.14em] transition-colors hover:border-primary/40"
            >
              Client services
            </a>
          </div>
          <dl className="mt-12 grid max-w-2xl grid-cols-3 gap-px border border-border bg-border">
            {[
              ["01", "Engine + services", "Two clear ways to work with us"],
              ["02", "Monthly billing", "No equity, no revenue share"],
              ["03", "Accra, Ghana", "Serving Ghanaian businesses"],
            ].map(([n, t, d]) => (
              <div key={n} className="bg-background p-4">
                <dt className="tabular text-[11px] text-muted-foreground">{n}</dt>
                <dd className="mt-1 text-xs font-semibold tracking-tight">{t}</dd>
                <dd className="mt-1 text-[11px] text-muted-foreground">{d}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* About */}
        <section id="about" className="border-y border-border bg-muted/20">
          <div className="mx-auto grid w-full max-w-[1100px] gap-10 px-5 py-16 md:grid-cols-2">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">The company</p>
              <h2 className="mt-3 text-lg font-semibold tracking-tight md:text-xl">
                A working technology firm — not an agency that disappears after launch.
              </h2>
              <p className="mt-4 text-xs leading-relaxed text-muted-foreground md:text-sm">
                {company.name} builds the infrastructure behind growth: landing pages, lead
                scoring, tiered routing, CRM delivery, nurture sequences, advertising and content
                systems. We run our own engine first — KnL is its own first client — so everything
                we sell is something we operate daily.
              </p>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground md:text-sm">
                Clients work with us in two ways: a monthly subscription to the KnL Engine, or
                scoped services with a fixed quote. Either way, you deal directly with the people
                who build and run the system.
              </p>
            </div>
            <div className="grid content-start gap-px border border-border bg-border sm:grid-cols-2">
              {[
                { t: "Mission", d: "Make predictable growth infrastructure accessible to every serious business in Ghana." },
                { t: "How we work", d: "Small scoped engagements, clear pricing, written terms, and systems we stay accountable for." },
                { t: "What we run", d: "The KnL Engine — lead capture, scoring, routing, CRM, nurture, ads and content." },
                { t: "What we build", d: "Websites, brands, dashboards, automation and e-commerce for client businesses." },
              ].map((v) => (
                <div key={v.t} className="bg-background p-4">
                  <h3 className="text-xs font-semibold tracking-tight">{v.t}</h3>
                  <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{v.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Two ways to work with us */}
        <section className="mx-auto w-full max-w-[1100px] px-5 pt-16">
          <h2 className="text-lg font-semibold tracking-tight">Two ways to work with us</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="panel p-5">
              <p className="text-[10px] uppercase tracking-[0.14em] text-tier1">Line 01 · Monthly plan</p>
              <h3 className="mt-1.5 text-base font-semibold tracking-tight">KnL Engine subscription</h3>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Register for a plan and the whole engine is yours: landing pages, AI lead scoring,
                tiered routing, CRM delivery, nurture sequences, ads and content. One recurring fee,
                billed monthly, with the option for KnL to operate it for you.
              </p>
              <a href="#plans" className="mt-4 inline-block border border-border px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] transition-colors hover:border-primary/40">
                See the plans
              </a>
            </div>
            <div className="panel p-5">
              <p className="text-[10px] uppercase tracking-[0.14em] text-tier2">Line 02 · Services</p>
              <h3 className="mt-1.5 text-base font-semibold tracking-tight">Client work</h3>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Prefer to just buy the build? We take on scoped work directly — websites, brands,
                dashboards, automation, ads and content — billed as a one-time fee, a fixed-term
                contract or a monthly retainer.
              </p>
              <a href="#services" className="mt-4 inline-block border border-border px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] transition-colors hover:border-primary/40">
                See services
              </a>
            </div>
          </div>
        </section>

        {/* Plans */}
        <section id="plans" className="mx-auto w-full max-w-[1100px] px-5 py-16">
          <h2 className="text-lg font-semibold tracking-tight">Monthly plans</h2>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            A monthly subscription to the KnL Engine. Change tier or cancel with 30 days' notice.
            Work outside your plan is quoted as a service.
          </p>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {plans.map((p) => (
              <div key={p.id} className={cn("panel flex flex-col p-5", p.id === "engine" && "border-primary/50")}>
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{p.code}</p>
                <h3 className="mt-1.5 text-base font-semibold tracking-tight">{p.name}</h3>
                <p className="tabular mt-2 text-lg font-semibold">
                  GHS {p.priceGhs.toLocaleString()}
                  <span className="text-[11px] font-normal text-muted-foreground"> /month</span>
                </p>
                <p className="tabular text-[11px] text-muted-foreground">≈ {usd(p.priceGhs)} / month</p>
                <p className="mt-2 text-[11px] text-muted-foreground">{p.audience}</p>
                <ul className="mt-4 space-y-1.5 border-t border-border pt-4 text-[11px] text-muted-foreground">
                  {p.features.map((f) => (
                    <li key={f}>· {f}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <a
            href="/knl-engagement-terms.pdf"
            download
            className="mt-6 inline-block border border-border px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] transition-colors hover:border-primary/40"
          >
            Download one-page summary (PDF)
          </a>
        </section>

        {/* Services */}
        <section id="services" className="border-t border-border bg-muted/20">
          <div className="mx-auto w-full max-w-[1100px] px-5 py-16">
            <h2 className="text-lg font-semibold tracking-tight">Client services</h2>
            <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
              Straightforward paid work with a fixed scope and a clear price. Indicative starting
              figures shown in GHS with an approximate USD equivalent — final quotes follow a short
              scoping call.
            </p>
            <div className="mt-6 grid gap-px border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
              {serviceCatalog
                .filter((s) => s.id !== "custom")
                .map((s) => (
                  <div key={s.id} className="bg-background p-4">
                    <h3 className="text-xs font-semibold tracking-tight">{s.label}</h3>
                    <p className="tabular mt-2 text-sm">
                      <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">from </span>
                      GHS {s.typical.toLocaleString()}
                    </p>
                    <p className="tabular text-[11px] text-muted-foreground">≈ {usd(s.typical)}</p>
                  </div>
                ))}
              <div className="bg-background p-4">
                <h3 className="text-xs font-semibold tracking-tight">Custom scope</h3>
                <p className="mt-2 text-[11px] text-muted-foreground">Quoted per brief</p>
              </div>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {billingModels.map((b) => (
                <div key={b.id} className="panel p-4">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{b.label}</p>
                  <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{b.note}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Process */}
        <section id="process" className="border-t border-border">
          <div className="mx-auto w-full max-w-[1100px] px-5 py-16">
            <h2 className="text-lg font-semibold tracking-tight">How an engagement runs</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-4">
              {[
                { n: "01", t: "Consultation", d: "A free discovery call. We learn the business and tell you honestly whether we can move your numbers." },
                { n: "02", t: "Scope & quote", d: "You get a written scope: the plan tier or the service, the price, and the timeline. No surprises." },
                { n: "03", t: "Build & deploy", d: "We build, connect and test the system end to end — landing pages to CRM delivery." },
                { n: "04", t: "Run & support", d: "We operate it for you, or hand you the keys with training and a support SLA." },
              ].map((s) => (
                <div key={s.n}>
                  <p className="tabular text-[11px] text-muted-foreground">{s.n}</p>
                  <h3 className="mt-1.5 text-sm font-semibold tracking-tight">{s.t}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{s.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Why us */}
        <section className="border-t border-border bg-muted/20">
          <div className="mx-auto w-full max-w-[1100px] px-5 py-16">
            <h2 className="text-lg font-semibold tracking-tight">Why businesses choose KnL</h2>
            <div className="mt-8 grid gap-px border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
              {[
                { t: "We run what we sell", d: "The engine we deploy for clients is the same one running our own pipeline." },
                { t: "Simple monthly billing", d: "No equity, no revenue share. A predictable fee you can cancel with 30 days' notice." },
                { t: "One accountable partner", d: "Strategy, build, hosting and operation under one roof — no hand-offs between vendors." },
                { t: "Written terms", d: "Every engagement ships with a one-page summary you can download before you commit." },
                { t: "Local focus", d: "Built for Ghanaian businesses — pricing in GHS, WhatsApp-first communication, local support." },
                { t: "Direct access", d: "You talk to the people who build and run your system, not an account manager relay." },
              ].map((v) => (
                <div key={v.t} className="bg-background p-4">
                  <h3 className="text-xs font-semibold tracking-tight">{v.t}</h3>
                  <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{v.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="border-t border-border">
          <div className="mx-auto w-full max-w-[1100px] px-5 py-16">
            <div className="grid gap-10 md:grid-cols-[1fr_2fr]">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">Talk to us</h2>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Book a free consultation. Tell us about the business and we'll come back within
                  one business day with an honest read — and a quote if you'd rather buy the build.
                </p>
                <dl className="mt-6 space-y-3 text-xs">
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Email</dt>
                    <dd className="mt-1">
                      <a href={`mailto:${company.email}`} className="underline underline-offset-4 hover:text-foreground">
                        {company.email}
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Location</dt>
                    <dd className="mt-1">{company.location}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Marketplace</dt>
                    <dd className="mt-1">
                      <Link to="/market" className="underline underline-offset-4 hover:text-foreground">
                        KnL Mall — our client storefronts
                      </Link>
                    </dd>
                  </div>
                </dl>
              </div>
              <InterestForm />
            </div>
          </div>
        </section>
        <NewsletterSignup brand="knl_tech" title="KnL Technology updates by email" />
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-[1100px] flex-wrap items-center gap-3 px-5 py-6 text-[11px] text-muted-foreground">
          <span>
            {company.name} · {company.location} · {company.email}
          </span>
          <span className="flex items-center gap-3">
            <Link to="/privacy" className="transition-colors hover:text-foreground">Privacy</Link>
            <Link to="/terms" className="transition-colors hover:text-foreground">Terms</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}

function InterestForm() {
  const submit = useServerFn(createProspect);
  const [company_, setCompany] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [sector, setSector] = useState("");
  const [plan, setPlan] = useState("engine");
  const [line, setLine] = useState<"partner" | "service">("partner");
  const [service, setService] = useState("website");
  const [notes, setNotes] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const planName = plans.find((p) => p.id === plan)?.name ?? plan;

  if (sent) {
    const confirmation =
      line === "service"
        ? {
            badge: "Paid service",
            title: "Scoped work — quoted per brief",
            body: `We logged your interest in ${serviceCatalog.find((s) => s.id === service)?.label ?? "a service"}. This sits outside the monthly plans — we'll scope the work and send a fixed quote.`,
          }
        : {
            badge: "Monthly plan",
            title: `Engine subscriber — ${planName}`,
            body: `You've been logged as a ${planName} plan lead. KnL will set up your engine and bill the plan monthly — no equity, no revenue share, change tier or cancel with 30 days' notice.`,
          };

    return (
      <div className="panel p-6">
        <span className="inline-block border border-primary/50 bg-tier1-soft px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-tier1">
          {confirmation.badge}
        </span>
        <h3 className="mt-3 text-sm font-semibold tracking-tight">{confirmation.title}</h3>
        <p className="mt-2 max-w-xl text-xs leading-relaxed text-muted-foreground">{confirmation.body}</p>
        <p className="mt-3 text-xs text-muted-foreground">
          We have your details and will reach out within one business day.
        </p>
        <a
          href="/knl-engagement-terms.pdf"
          download
          className="mt-4 inline-block border border-border px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] transition-colors hover:border-primary/40"
        >
          Download the terms summary (PDF)
        </a>
      </div>
    );
  }

  return (
    <form
      className="panel grid gap-3 p-5 md:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!email && !phone) {
          toast.error("Add an email or phone number so we can reply");
          return;
        }
        setBusy(true);
        void submit({
          data: {
            company: company_ || null,
            contact_name: name || null,
            email: email || null,
            phone: phone || null,
            sector: sector || null,
            country: "Ghana",
            interest_plan: plan as "engine",
            business_line: line,
            engagement_type: line === "service" ? "service" : "plan",
            service_interest: line === "service" ? service : null,
            source: "landing",
            owner: null,
            notes:
              line === "service"
                ? [`Service interest: ${serviceCatalog.find((s) => s.id === service)?.label ?? service}`, notes]
                    .filter(Boolean)
                    .join(" — ")
                : [`Engagement: ${planName} monthly plan`, notes].filter(Boolean).join(" — "),
          },
        })
          .then((r) => {
            if (!r.ok) { toast.error(r.error ?? "Something went wrong"); return; }
            setSent(true);
          })
          .finally(() => setBusy(false));
      }}
    >
      <Input value={company_} onChange={(e) => setCompany(e.target.value)} placeholder="Business name" className="h-9 text-xs" />
      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="h-9 text-xs" />
      <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="h-9 text-xs" />
      <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone / WhatsApp" className="h-9 text-xs" />
      <Input value={sector} onChange={(e) => setSector(e.target.value)} placeholder="Sector (e.g. real estate)" className="h-9 text-xs" />
      {line === "partner" ? (
        <div className="grid gap-2 md:col-span-2">
          <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Choose a monthly plan</span>
          <div className="grid gap-2 md:grid-cols-3">
            {plans.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlan(p.id)}
                className={cn(
                  "border p-3 text-left transition-colors",
                  plan === p.id ? "border-primary/50 bg-tier1-soft" : "border-border hover:border-primary/40",
                )}
              >
                <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{p.code}</span>
                <span className="mt-1 block text-xs font-semibold tracking-tight">{p.name}</span>
                <span className="tabular mt-1 block text-[11px] text-muted-foreground">
                  GHS {p.priceGhs.toLocaleString()} / month · ≈ {usd(p.priceGhs)}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <select
          value={service}
          onChange={(e) => setService(e.target.value)}
          className="h-9 w-full border border-border bg-background px-2 text-xs text-foreground md:col-span-2"
        >
          {serviceCatalog.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>
      )}

      <div className="flex gap-2 md:col-span-2">
        {(["partner", "service"] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setLine(id)}
            className={cn(
              "border px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] transition-colors",
              line === id
                ? "border-primary/50 bg-tier1-soft text-foreground"
                : "border-border text-muted-foreground hover:border-primary/40",
            )}
          >
            {id === "partner" ? "Monthly plan" : "Paid service"}
          </button>
        ))}
      </div>
      <Textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={3}
        placeholder={line === "partner" ? "What are you trying to grow?" : "What do you need built?"}
        className="text-xs md:col-span-2"
      />
      <div className="md:col-span-2">
        <Button type="submit" disabled={busy} size="sm" className="h-9 text-xs">
          {busy ? "Sending…" : "Request consultation"}
        </Button>
      </div>
    </form>
  );
}
