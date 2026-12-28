import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import studioHeroMain from "@/assets/studio-hero-main.mp4.asset.json";
import studioHeroCityWalk from "@/assets/studio-hero-city-walk.mp4.asset.json";
import studioHeroClip1 from "@/assets/studio-hero-clip-1.mp4.asset.json";
import studioHeroClip2 from "@/assets/studio-hero-clip-2.mp4.asset.json";
import {
  Clapperboard,
  Film,
  ImageIcon,
  KeyRound,
  PencilLine,
  Scissors,
  Sparkles,
  Wallet,
} from "lucide-react";
import { canonical } from "@/lib/site";
import { studioCosts, studioJobLabel, studioOwnKeyPass, studioPacks } from "@/lib/studio-credits";
import { NewsletterSignup } from "@/components/newsletter-signup";

export const Route = createFileRoute("/knl-studio")({
  head: () => ({
    meta: [
      { title: "KNL Studio — Turn an idea into a finished video" },
      {
        name: "description",
        content:
          "KNL Studio is an AI film studio: write a story, generate story frames, turn them into video clips and edit everything on one timeline. Pay per creation with USD credits, or bring your own AI keys.",
      },
      { property: "og:title", content: "KNL Studio — Turn an idea into a finished video" },
      {
        property: "og:description",
        content:
          "Script → story frames → video clips → timeline edit. AI filmmaking for creators, brands and agencies. Credits from $10, or use your own AI keys.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonical("/knl-studio") },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "index, follow, max-image-preview:large" },
    ],
    links: [{ rel: "canonical", href: canonical("/knl-studio") }],
  }),
  component: StudioLanding,
});

const steps = [
  {
    icon: PencilLine,
    n: "01",
    title: "Write the story",
    body: "Describe your idea — a product ad, a short film, a music video. Studio turns it into a structured script with scenes, characters and natural on-camera dialogue.",
  },
  {
    icon: ImageIcon,
    n: "02",
    title: "Generate story frames",
    body: "Each scene becomes a cinematic still. Your characters, wardrobe and lighting stay consistent from shot to shot, and you approve every frame before moving on.",
  },
  {
    icon: Film,
    n: "03",
    title: "Bring frames to life",
    body: "Approved frames become video clips with lip-synced dialogue spoken by the characters on screen — never a flat voice-over.",
  },
  {
    icon: Scissors,
    n: "04",
    title: "Edit on the timeline",
    body: "Arrange clips, audio and titles on a multitrack editor, preview the whole film and export the finished video.",
  },
];

const audiences = [
  "Content creators & influencers",
  "Businesses making product ads",
  "Marketing & creative agencies",
  "Filmmakers & storytellers",
];

const heroClips = [studioHeroMain, studioHeroCityWalk, studioHeroClip1, studioHeroClip2];

function HeroBackground() {
  const [index, setIndex] = useState(0);
  const clip = heroClips[index] ?? heroClips[0];
  if (!clip) return null;
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      <video
        key={index}
        className="size-full object-cover"
        src={clip.url}
        autoPlay
        muted
        playsInline
        preload="auto"
        onEnded={() => setIndex((i) => (i + 1) % heroClips.length)}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-studio-bg/80 via-studio-bg/70 to-studio-bg" />
    </div>
  );
}

function StudioLanding() {
  return (
    <div className="studio-shell min-h-screen text-studio-fg">
      {/* Top bar */}
      <header className="sticky top-0 z-10 border-b border-studio-line bg-studio-panel/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <Clapperboard className="size-4 text-studio-cyan" />
            <span className="text-sm font-semibold tracking-tight">KNL Studio</span>
          </div>
          <div className="flex items-center gap-3">
            <a href="#pricing" className="font-mono text-[11px] text-studio-muted hover:text-studio-fg">
              Pricing
            </a>
            <Link to="/studio" className="studio-btn rounded-[2px] px-3 py-1.5 text-[11px] font-semibold">
              Request access
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <HeroBackground />
        <div className="relative mx-auto flex max-w-5xl flex-col items-center px-4 pb-20 pt-24 text-center sm:pb-28 sm:pt-32">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-studio-cyan">
            AI film studio · invite-only early access
          </p>
          <h1 className="mx-auto mt-4 max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Turn one idea into a finished video.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-studio-muted sm:text-base">
            Write the story, generate cinematic frames, animate them into clips with real dialogue, and cut
            the final film — all in one place. No camera crew, no editing suite.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link to="/studio" className="studio-btn rounded-[2px] px-5 py-2.5 text-xs font-semibold">
              Request to try KNL Studio
            </Link>
            <a
              href="#how"
              className="rounded-[2px] border border-studio-line bg-studio-bg/40 px-5 py-2.5 text-xs text-studio-muted hover:border-studio-cyan hover:text-studio-fg"
            >
              See how it works
            </a>
          </div>
          <p className="mt-10 font-mono text-[10px] uppercase tracking-[0.14em] text-studio-muted">
            Made with KNL Studio · script → frames → video → timeline
          </p>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-t border-studio-line">
        <div className="mx-auto max-w-5xl px-4 py-14">
          <h2 className="text-center text-xl font-semibold tracking-tight sm:text-2xl">How it works</h2>
          <p className="mx-auto mt-2 max-w-lg text-center text-xs text-studio-muted sm:text-sm">
            A gated workflow keeps your story coherent: you approve each stage before the next one is built.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s) => (
              <div key={s.n} className="rounded-[2px] border border-studio-line bg-studio-panel p-4">
                <div className="flex items-center justify-between">
                  <s.icon className="size-4 text-studio-cyan" />
                  <span className="font-mono text-[10px] text-studio-muted">{s.n}</span>
                </div>
                <h3 className="mt-3 text-sm font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-studio-muted">{s.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {audiences.map((a) => (
              <span
                key={a}
                className="rounded-full border border-studio-line px-3 py-1 text-[11px] text-studio-muted"
              >
                {a}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-studio-line">
        <div className="mx-auto max-w-5xl px-4 py-14">
          <h2 className="text-center text-xl font-semibold tracking-tight sm:text-2xl">Simple USD pricing</h2>
          <p className="mx-auto mt-2 max-w-lg text-center text-xs text-studio-muted sm:text-sm">
            Two ways to create: pay per creation with KnL AI credits, or connect your own AI keys with a
            monthly pass.
          </p>

          <div className="mt-8 grid gap-3 lg:grid-cols-2">
            {/* KnL AI credits */}
            <div className="rounded-[2px] border border-studio-line bg-studio-panel p-5">
              <div className="flex items-center gap-2">
                <Wallet className="size-4 text-studio-amber" />
                <h3 className="text-sm font-semibold">KnL AI credits</h3>
              </div>
              <p className="mt-1.5 text-xs text-studio-muted">
                Everything runs on our AI. You only spend credits when you generate — failed jobs are
                refunded automatically.
              </p>
              <div className="mt-4 space-y-2">
                {studioPacks.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-[2px] border border-studio-line bg-studio-card px-3 py-2"
                  >
                    <span className="text-xs">{p.credits.toLocaleString()} credits</span>
                    <span className="font-mono text-xs text-studio-cyan">${p.price}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 border-t border-studio-line pt-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-studio-muted">
                  Cost per creation
                </p>
                <ul className="mt-2 space-y-1 text-xs text-studio-muted">
                  {(Object.keys(studioCosts) as (keyof typeof studioCosts)[]).map((k) => (
                    <li key={k} className="flex justify-between">
                      <span>{studioJobLabel[k]}</span>
                      <span className="font-mono">{studioCosts[k]} credits</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Own keys pass */}
            <div className="rounded-[2px] border border-studio-line bg-studio-panel p-5">
              <div className="flex items-center gap-2">
                <KeyRound className="size-4 text-studio-cyan" />
                <h3 className="text-sm font-semibold">Bring your own AI keys</h3>
              </div>
              <p className="mt-1.5 text-xs text-studio-muted">
                Already paying for Gemini, OpenAI, Anthropic, Stability, Runway, Luma, Kling and more?
                Connect your own keys and generate on your own accounts.
              </p>
              <div className="mt-4 rounded-[2px] border border-studio-cyan/40 bg-studio-card px-3 py-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold">Studio pass</span>
                  <span className="font-mono text-sm text-studio-cyan">
                    ${studioOwnKeyPass.price}
                    <span className="text-[10px] text-studio-muted"> / {studioOwnKeyPass.days} days</span>
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-studio-muted">
                  Unlimited own-key generations while the pass is active. You choose per job: your key or
                  KnL AI.
                </p>
              </div>
              <ul className="mt-4 space-y-1.5 text-xs text-studio-muted">
                <li className="flex gap-2">
                  <Sparkles className="mt-0.5 size-3 shrink-0 text-studio-cyan" /> Keys are stored
                  encrypted — only the last 4 characters are ever shown.
                </li>
                <li className="flex gap-2">
                  <Sparkles className="mt-0.5 size-3 shrink-0 text-studio-cyan" /> Mix and match: your
                  OpenAI for writing, your Runway for video, KnL AI for frames.
                </li>
              </ul>
            </div>
          </div>

          <p className="mt-4 text-center font-mono text-[10px] text-studio-muted">
            Card payments in USD via Paystack · Mobile money & bank transfer accepted
          </p>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-studio-line">
        <div className="mx-auto max-w-5xl px-4 py-14 text-center">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Ready to make your first film?</h2>
          <p className="mx-auto mt-2 max-w-md text-xs text-studio-muted sm:text-sm">
            Studio is in early access. Tell us what you want to create and we'll send your invite.
          </p>
          <Link
            to="/studio"
            className="studio-btn mt-6 inline-block rounded-[2px] px-6 py-2.5 text-xs font-semibold"
          >
            Request to try KNL Studio
          </Link>
          <div className="mt-6">
            <Link to="/" className="font-mono text-[10px] text-studio-muted hover:text-studio-cyan">
              Back to KnL Mall
            </Link>
          </div>
        </div>
      </section>
      <NewsletterSignup brand="knl_studio" title="KNL Studio news by email" />
    </div>
  );
}
