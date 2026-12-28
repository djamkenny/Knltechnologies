import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { canonical } from "@/lib/site";
import { KNL_PHONE, KNL_WHATSAPP_INTL } from "@/lib/knl-contact";
import { createBusinessOsLead } from "@/lib/knl.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const whatsappHref = `https://wa.me/${KNL_WHATSAPP_INTL}?text=${encodeURIComponent(
  "Hello KnL, I want to know more about KnL Business OS for my business.",
)}`;

const benefits = [
  {
    title: "All customer chats in one place",
    body: "Every enquiry and follow-up is kept together, so you stop losing customers in WhatsApp messages.",
  },
  {
    title: "Post to social media from your dashboard",
    body: "Create a post and send it to your Facebook, Instagram and TikTok pages — no need to open each app.",
  },
  {
    title: "Follow up on interested people",
    body: "The system reminds you who is still deciding, so more of the people who ask actually buy.",
  },
  {
    title: "Track orders and delivery",
    body: "See every order from the first request to the final delivery, with nothing written on paper alone.",
  },
  {
    title: "Know your money",
    body: "Simple records of what comes in and what goes out, so you always know how the business is doing.",
  },
  {
    title: "Your own online store page",
    body: "One link with your products and services that you can share anywhere — status, Instagram, flyers.",
  },
];

const whoFor = [
  { label: "Food & drinks", detail: "Restaurants, bakers, caterers, chops bars" },
  { label: "Fashion & design", detail: "Designers, boutiques, tailors" },
  { label: "Beauty", detail: "Salons, barbers, cosmetics sellers" },
  { label: "Shops & retail", detail: "Home businesses, boutiques, supermarkets" },
  { label: "Services & tech", detail: "Agents, consultants, repairers, creatives" },
];

const steps = [
  {
    n: "1",
    title: "You talk to us",
    body: "A free chat on WhatsApp or a short call about your business — how you sell, how customers reach you.",
  },
  {
    n: "2",
    title: "We set it up for you",
    body: "We arrange your dashboard, your store page and your social channels. You don't need to be a computer expert.",
  },
  {
    n: "3",
    title: "You run your business from one place",
    body: "Customers, posts, orders and money — all in one dashboard. And we're on WhatsApp whenever you need help.",
  },
];

export const Route = createFileRoute("/business-os")({
  head: () => ({
    meta: [
      { title: "KnL Business OS — Run your business from one place" },
      {
        name: "description",
        content:
          "KnL Business OS helps Ghanaian businesses keep customers, social posting, orders and money records in one dashboard. Monthly plans from GHS 600. Chat with us on WhatsApp.",
      },
      { property: "og:title", content: "KnL Business OS — Run your business from one place" },
      {
        property: "og:description",
        content:
          "Running a business is not easy. KnL Business OS brings your customers, posting, orders and records together — set up for you, from GHS 600 a month.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonical("/business-os") },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: canonical("/business-os") }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Service",
          name: "KnL Business OS",
          description:
            "A business dashboard for Ghanaian small businesses: customers, content and social posting, orders, records and an online store, on a monthly plan.",
          areaServed: "Ghana",
          provider: { name: "KnL Technologies", url: canonical("/knl") },
          offers: { "@type": "Offer", priceCurrency: "GHS", price: "600" },
          url: canonical("/business-os"),
        }),
      },
    ],
  }),
  component: BusinessOsLanding,
});

function BusinessOsLanding() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-[1000px] items-center gap-3 px-5">
          <span className="flex size-6 items-center justify-center border border-primary/40 bg-tier1-soft text-[11px] font-bold text-tier1">
            K
          </span>
          <span className="text-sm font-semibold tracking-tight">KnL Business OS</span>
          <div className="ml-auto flex items-center gap-2">
            <a
              href="#form"
              className="hidden border border-border px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] transition-colors hover:border-primary/40 sm:inline-block"
            >
              Fill the form
            </a>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="wa-highlight"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 fill-current">
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.9-4.45 9.9-9.91A9.85 9.85 0 0 0 12.04 2Zm5.8 14.03c-.24.68-1.4 1.3-1.93 1.35-.53.05-1.02.24-3.44-.72-2.93-1.15-4.75-4.2-4.9-4.4-.14-.2-1.15-1.55-1.15-2.96 0-1.4.73-2.09 1-2.38.26-.29.57-.36.76-.36.19 0 .38 0 .55.01.17.01.41-.07.64.49.24.58.8 1.98.87 2.12.07.14.12.31.02.5-.09.19-.19.32-.38.5-.19.19-.28.29-.41.48-.14.19-.28.36-.14.65.14.29.62 1.02 1.34 1.66.92.82 1.68 1.07 1.92 1.19.24.12.38.1.53-.06.14-.17.6-.7.76-.94.17-.24.34-.19.57-.1.24.09 1.5.7 1.75.83.26.12.43.19.48.29.07.1.07.58-.17 1.26Z" />
              </svg>
              WhatsApp
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="border-b border-border">
          <div className="mx-auto w-full max-w-[1000px] px-5 py-14 md:py-20">
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              For small businesses in Ghana
            </p>
            <h1 className="mt-4 max-w-2xl text-3xl font-semibold leading-tight tracking-tight md:text-4xl">
              Running a business is not easy. We help you put it in order — all in one place.
            </h1>
            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
              You're on WhatsApp with customers, writing orders in a notebook, posting on Instagram,
              and still trying to remember who owes you. KnL Business OS brings your customers, your
              posting, your orders and your money records together — so nothing slips through.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#form"
                className="border border-primary/50 bg-tier1-soft px-4 py-2.5 text-[11px] uppercase tracking-[0.14em] text-tier1 transition-colors hover:border-primary"
              >
                Talk to us — it's free
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[12px] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
              >
                or send us a WhatsApp message
              </a>
            </div>
            <p className="mt-6 text-[11px] text-muted-foreground">
              Monthly plans from GHS 600 · We set everything up for you · Change or stop with 30
              days' notice
            </p>
          </div>
        </section>

        {/* What it helps you do */}
        <section className="border-b border-border">
          <div className="mx-auto w-full max-w-[1000px] px-5 py-14">
            <h2 className="text-lg font-semibold tracking-tight">What it helps you do</h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {benefits.map((b) => (
                <div key={b.title} className="panel p-4">
                  <h3 className="text-xs font-semibold tracking-tight">{b.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{b.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Who it is for */}
        <section className="border-b border-border">
          <div className="mx-auto w-full max-w-[1000px] px-5 py-14">
            <h2 className="text-lg font-semibold tracking-tight">Who it is for</h2>
            <p className="mt-2 max-w-xl text-xs leading-relaxed text-muted-foreground">
              Any business that sells through WhatsApp, Instagram, Facebook, by phone or walk-in —
              and wants things organised.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {whoFor.map((w) => (
                <span
                  key={w.label}
                  className="border border-border px-3 py-2 text-[11px] transition-colors hover:border-primary/40"
                >
                  <span className="font-semibold">{w.label}</span>
                  <span className="text-muted-foreground"> — {w.detail}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* How we start */}
        <section className="border-b border-border">
          <div className="mx-auto w-full max-w-[1000px] px-5 py-14">
            <h2 className="text-lg font-semibold tracking-tight">How we start</h2>
            <div className="mt-6 grid gap-3 md:grid-cols-3">
              {steps.map((s) => (
                <div key={s.n} className="panel p-4">
                  <span className="inline-flex size-6 items-center justify-center border border-primary/40 text-[11px] font-bold text-tier1">
                    {s.n}
                  </span>
                  <h3 className="mt-3 text-xs font-semibold tracking-tight">{s.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Form */}
        <section id="form" className="scroll-mt-16 border-b border-border">
          <div className="mx-auto w-full max-w-[1000px] px-5 py-14">
            <LeadForm />
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-[1000px] flex-wrap items-center gap-x-4 gap-y-2 px-5 py-6 text-[11px] text-muted-foreground">
          <span>KnL Technologies · Accra, Ghana</span>
          <span>{KNL_PHONE}</span>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-foreground"
          >
            WhatsApp: 050 713 4930
          </a>
          <a
            href="mailto:knlbookery@gmail.com"
            className="transition-colors hover:text-foreground"
          >
            knlbookery@gmail.com
          </a>
          <span className="ml-auto flex gap-3">
            <Link to="/reels" className="transition-colors hover:text-foreground">
              KnL Reels
            </Link>
            <Link to="/knl" className="transition-colors hover:text-foreground">
              KnL Technologies
            </Link>
            <Link to="/privacy" className="transition-colors hover:text-foreground">
              Privacy
            </Link>
            <Link to="/terms" className="transition-colors hover:text-foreground">
              Terms
            </Link>
          </span>
        </div>
      </footer>
    </div>
  );
}

function LeadForm() {
  const submit = useServerFn(createBusinessOsLead);
  const [name, setName] = useState("");
  const [company_, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [type, setType] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <div className="panel max-w-xl p-6">
        <p className="text-[10px] uppercase tracking-[0.14em] text-tier1">We have your details</p>
        <h3 className="mt-3 text-sm font-semibold tracking-tight">Thank you — we'll be in touch.</h3>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          KnL will call or message you within one business day to talk about your business and how
          Business OS can help. If it's urgent, send us a WhatsApp message on 050 713 4930.
        </p>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="wa-highlight mt-4"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 fill-current">
            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.9-4.45 9.9-9.91A9.85 9.85 0 0 0 12.04 2Zm5.8 14.03c-.24.68-1.4 1.3-1.93 1.35-.53.05-1.02.24-3.44-.72-2.93-1.15-4.75-4.2-4.9-4.4-.14-.2-1.15-1.55-1.15-2.96 0-1.4.73-2.09 1-2.38.26-.29.57-.36.76-.36.19 0 .38 0 .55.01.17.01.41-.07.64.49.24.58.8 1.98.87 2.12.07.14.12.31.02.5-.09.19-.19.32-.38.5-.19.19-.28.29-.41.48-.14.19-.28.36-.14.65.14.29.62 1.02 1.34 1.66.92.82 1.68 1.07 1.92 1.19.24.12.38.1.53-.06.14-.17.6-.7.76-.94.17-.24.34-.19.57-.1.24.09 1.5.7 1.75.83.26.12.43.19.48.29.07.1.07.58-.17 1.26Z" />
          </svg>
          Chat on WhatsApp
        </a>
      </div>
    );
  }

  return (
    <form
      className="panel grid max-w-xl gap-3 p-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!phone.trim()) {
          toast.error("Please add your phone or WhatsApp number");
          return;
        }
        setBusy(true);
        void submit({
          data: {
            contact_name: name || null,
            company: company_ || null,
            phone,
            business_type: type || null,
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
        Tell us about your business
      </p>
      <h2 className="text-sm font-semibold tracking-tight">
        Fill this short form and we'll contact you.
      </h2>
      <div className="mt-2 grid gap-3">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          className="h-10 text-xs"
        />
        <Input
          value={company_}
          onChange={(e) => setCompany(e.target.value)}
          placeholder="Business name"
          className="h-10 text-xs"
        />
        <Input
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone / WhatsApp *"
          className="h-10 text-xs"
        />
        <div className="grid gap-2">
          <label className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Type of business
          </label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className={cn(
              "h-10 w-full border border-border bg-background px-2 text-xs text-foreground",
              !type && "text-muted-foreground",
            )}
          >
            <option value="">Choose one…</option>
            {whoFor.map((w) => (
              <option key={w.label} value={w.label}>
                {w.label}
              </option>
            ))}
            <option value="Other">Other</option>
          </select>
        </div>
      </div>
      <Button type="submit" disabled={busy} className="mt-3 h-9 text-xs">
        {busy ? "Sending…" : "Send my details"}
      </Button>
      <p className="text-[11px] text-muted-foreground">
        No payment now. We'll first talk about your business, then advise the plan that suits it.
      </p>
    </form>
  );
}
