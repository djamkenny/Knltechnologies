import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, ChevronDown, ChevronUp, Heart, Play, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listPublicReels } from "@/lib/reels.functions";
import { listPublicAds, type KnlAd } from "@/lib/ads.functions";
import { KNL_PHONE, KNL_WHATSAPP_INTL } from "@/lib/knl-contact";
import { ReelInteractions, useReelUser } from "@/components/reel-interactions";
import { getReelEngagement } from "@/lib/reel-interactions.functions";
import { canonical } from "@/lib/site";

const reelsQuery = queryOptions({ queryKey: ["public-reels"], queryFn: () => listPublicReels() });
const adsQuery = queryOptions({ queryKey: ["public-ads"], queryFn: () => listPublicAds() });
const engagementQuery = queryOptions({ queryKey: ["reel-engagement"], queryFn: () => getReelEngagement(), staleTime: 15000 });

const whatsappHref = `https://wa.me/${KNL_WHATSAPP_INTL}?text=${encodeURIComponent(
  "Hello KnL, I saw your Reels page and I want to know more.",
)}`;

export const Route = createFileRoute("/reels")({
  validateSearch: (search: Record<string, unknown>): { reel?: string } => typeof search["reel"] === "string" ? { reel: search["reel"] } : {},
  head: () => ({
    meta: [
      { title: "KnL Reels — short videos from Ghanaian businesses" },
      { name: "description", content: "Watch short videos from KnL and the businesses on KnL Mall." },
      { property: "og:title", content: "KnL Reels" },
      { property: "og:description", content: "Short videos from KnL and the businesses on KnL Mall." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonical("/reels") },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(reelsQuery),
      context.queryClient.ensureQueryData(adsQuery),
      context.queryClient.ensureQueryData(engagementQuery),
    ]),
  component: ReelsPage,
});

const HEADER_H = "h-14";

type PublicReel = Awaited<ReturnType<typeof listPublicReels>>[number];

function ReelSlide({ reel, muted, onToggleMute, children }: { reel: PublicReel; muted: boolean; onToggleMute: () => void; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(true);
  const [progress, setProgress] = useState(0);
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([]);
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const el = ref.current, v = videoRef.current;
    if (!el || !v) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting && entry.intersectionRatio > 0.6) void v.play().catch(() => setPaused(true));
      else v.pause();
    }, { threshold: [0, 0.6, 1] });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => { if (videoRef.current) videoRef.current.muted = muted; }, [muted]);

  function onTap(e: React.MouseEvent<HTMLDivElement>) {
    const now = Date.now();
    const rect = e.currentTarget.getBoundingClientRect();
    if (now - lastTap.current < 280) {
      if (tapTimer.current) clearTimeout(tapTimer.current);
      const id = now;
      setHearts(h => [...h, { id, x: e.clientX - rect.left, y: e.clientY - rect.top }]);
      setTimeout(() => setHearts(h => h.filter(x => x.id !== id)), 800);
      const btn = ref.current?.querySelector<HTMLButtonElement>("[data-like-button]") ?? ref.current?.querySelector<HTMLButtonElement>("button[aria-pressed]");
      if (btn && btn.getAttribute("aria-pressed") !== "true") btn.click();
    } else {
      tapTimer.current = setTimeout(() => {
        const v = videoRef.current;
        if (!v) return;
        if (v.paused) void v.play(); else v.pause();
      }, 280);
    }
    lastTap.current = now;
  }

  return (
    <article ref={ref} data-reel-id={reel.id} aria-label={reel.title || "KnL reel"} className="relative h-full shrink-0 snap-start snap-always overflow-hidden bg-foreground sm:rounded-2xl sm:ring-1 sm:ring-background/10">
      <video
        ref={videoRef}
        src={reel.thumbnail_url ? reel.video_url : `${reel.video_url}#t=0.5`}
        poster={reel.thumbnail_url || undefined}
        playsInline
        loop
        muted={muted}
        preload="metadata"
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
        onTimeUpdate={e => { const v = e.currentTarget; if (v.duration) setProgress(v.currentTime / v.duration); }}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div onClick={onTap} className="absolute inset-0 z-[1] cursor-pointer select-none">
        {paused && (
          <span className="absolute left-1/2 top-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-foreground/50 backdrop-blur-sm">
            <Play className="ml-1 size-8 fill-current" />
          </span>
        )}
        {hearts.map(h => (
          <Heart key={h.id} style={{ left: h.x - 40, top: h.y - 40 }} className="pointer-events-none absolute size-20 animate-[reel-heart_0.8s_ease-out_forwards] fill-destructive text-destructive drop-shadow-lg" />
        ))}
      </div>
      <div className="absolute inset-x-0 top-0 z-[2] flex items-center justify-between bg-gradient-to-b from-foreground/60 to-transparent p-3">
        <span className="text-xs font-semibold tracking-wide">Reels</span>
        <button type="button" onClick={onToggleMute} aria-label={muted ? "Turn sound on" : "Turn sound off"} className="flex size-9 items-center justify-center rounded-full bg-foreground/40 backdrop-blur-sm">
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </button>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] bg-gradient-to-t from-foreground/90 via-foreground/40 to-transparent p-4 pb-5 pr-20 pt-16">
        <div className="mb-2 flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
            {(reel.business_name || "KnL").slice(0, 1).toUpperCase()}
          </span>
          <p className="text-sm font-semibold">{reel.business_name || "KnL"}</p>
        </div>
        {reel.title && <p className="text-sm font-medium">{reel.title}</p>}
        {reel.caption && <p className="mt-1 line-clamp-2 text-xs opacity-80">{reel.caption}</p>}
      </div>
      <div className="absolute inset-x-0 bottom-0 z-[3] h-0.5 bg-background/20">
        <div className="h-full bg-background" style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="pointer-events-none absolute inset-0 z-[3] [&>*]:pointer-events-auto">{children}</div>
    </article>
  );
}

function AdSlide({ ad }: { ad: KnlAd }) {
  return (
    <article aria-label={`KnL Ad: ${ad.title || "Featured item"}`} className="relative flex h-full shrink-0 snap-start snap-always flex-col bg-foreground">
      <div className="flex items-center justify-between gap-3 border-b border-background/15 px-4 py-3">
        <span className="text-xs font-semibold">KnL Ads</span>
        <span className="text-[10px] uppercase opacity-70">{ad.label || "Sponsored"}</span>
      </div>
      <a href={ad.link_url || undefined} aria-label={ad.title || "Featured item"} className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4">
        <img
          src={ad.image_url}
          alt={ad.title || "KnL ad"}
          loading="lazy"
          className="h-full w-full object-contain"
        />
      </a>
      <div className="shrink-0 border-t border-background/15 p-4">
        {ad.title && <p className="mb-3 line-clamp-2 text-base font-semibold leading-snug">{ad.title}</p>}
        {ad.link_url && (
          <Button asChild className="w-full">
            <a href={ad.link_url}>View item <ArrowUpRight className="size-4" /></a>
          </Button>
        )}
      </div>
    </article>
  );
}

function ReelsPage() {
  const { data: reels } = useSuspenseQuery(reelsQuery);
  const { data: ads } = useSuspenseQuery(adsQuery);
  const { data: engagement } = useSuspenseQuery(engagementQuery);
  const userId = useReelUser();
  const { reel: selectedReel } = Route.useSearch();
  const feedRef = useRef<HTMLElement>(null);
  const [muted, setMuted] = useState(true);
  useEffect(() => {
    if (!selectedReel) return;
    const slide = Array.from(feedRef.current?.querySelectorAll<HTMLElement>("[data-reel-id]") ?? []).find(el => el.dataset["reelId"] === selectedReel);
    if (slide && feedRef.current) feedRef.current.scrollTop = slide.offsetTop - feedRef.current.offsetTop;
  }, [selectedReel, reels]);
  const step = (dir: number) => {
    const el = feedRef.current;
    if (el) el.scrollBy({ top: dir * el.clientHeight, behavior: "smooth" });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowDown") { e.preventDefault(); step(1); }
      if (e.key === "ArrowUp") { e.preventDefault(); step(-1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="min-h-screen bg-foreground text-background">
      <header
        className={`sticky top-0 z-20 border-b border-background/15 bg-foreground/90 backdrop-blur ${HEADER_H}`}
      >
        <div className="mx-auto flex h-full w-full max-w-[1000px] items-center gap-3 px-5">
          <span className="flex size-6 items-center justify-center border border-primary/40 bg-tier1-soft text-[11px] font-bold text-tier1">
            K
          </span>
          <span className="text-sm font-semibold tracking-tight">KnL Reels</span>
          <nav className="ml-auto flex items-center gap-4 text-[11px] uppercase tracking-[0.14em] opacity-80">
            <Link to="/market" className="hidden transition-opacity hover:opacity-100 sm:inline">
              KnL Mall
            </Link>
            <Link to="/business-os" className="hidden transition-opacity hover:opacity-100 sm:inline">
              Business OS
            </Link>
            <Link to="/knl" className="hidden transition-opacity hover:opacity-100 sm:inline">
              KnL Technologies
            </Link>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="border border-background/25 px-3 py-1.5 transition-colors hover:border-primary/50"
            >
              WhatsApp
            </a>
          </nav>
        </div>
      </header>

      {reels.length === 0 ? (
        <main className="mx-auto flex min-h-[70vh] w-full max-w-[600px] flex-col items-center justify-center gap-4 px-5 text-center">
          <h1 className="text-xl font-semibold tracking-tight">No reels yet</h1>
          <p className="text-sm opacity-70">
            We're still putting the first videos together. Check back soon.
          </p>
          <Link
            to="/market"
            className="border border-background/25 px-4 py-2 text-[11px] uppercase tracking-[0.14em] transition-colors hover:border-primary/50"
          >
            Visit KnL Mall
          </Link>
        </main>
      ) : (
        <div className="relative">
            <main ref={feedRef} aria-label="KnL reels feed" className="relative mx-auto h-[calc(100dvh-56px)] w-full max-w-[calc((100dvh-80px)*9/16)] snap-y snap-mandatory overflow-y-auto overscroll-y-contain [scrollbar-width:none] sm:py-3">
              {Array.from({ length: Math.max(reels.length, ads.length) }, (_, index) => {
                const r = reels[index % reels.length];
                const ad = ads[index];
                if (!r) return null;
                const eng = engagement.find(e => e.reel_id === r.id);
                return (
                <Fragment key={`${r.id}-${index}`}>
                  <ReelSlide reel={r} muted={muted} onToggleMute={() => setMuted(m => !m)}>
                    <ReelInteractions reelId={r.id} title={r.title} userId={userId} likes={Number(eng?.likes ?? 0)} comments={Number(eng?.comments ?? 0)} />
                  </ReelSlide>
                  {ad && <div className="h-full shrink-0 snap-start snap-always overflow-hidden sm:rounded-2xl"><AdSlide ad={ad} /></div>}
                </Fragment>
                );
              })}
            </main>
            <div className="absolute right-6 top-1/2 hidden -translate-y-1/2 flex-col gap-3 md:flex">
              <button type="button" aria-label="Previous reel" onClick={() => step(-1)} className="flex size-11 items-center justify-center rounded-full bg-background/10 transition-colors hover:bg-background/20"><ChevronUp className="size-5" /></button>
              <button type="button" aria-label="Next reel" onClick={() => step(1)} className="flex size-11 items-center justify-center rounded-full bg-background/10 transition-colors hover:bg-background/20"><ChevronDown className="size-5" /></button>
            </div>
        </div>
      )}

      <footer className="border-t border-background/15">
        <div className="mx-auto flex w-full max-w-[1000px] flex-wrap items-center gap-x-4 gap-y-2 px-5 py-6 text-[11px] opacity-70">
          <span>KnL Technologies · Accra, Ghana</span>
          <span>{KNL_PHONE}</span>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-opacity hover:opacity-100"
          >
            WhatsApp: 050 713 4930
          </a>
          <span className="ml-auto flex gap-3">
            <Link to="/market" className="transition-opacity hover:opacity-100">
              KnL Mall
            </Link>
            <Link to="/business-os" className="transition-opacity hover:opacity-100">
              Business OS
            </Link>
            <Link to="/privacy" className="transition-opacity hover:opacity-100">
              Privacy
            </Link>
            <Link to="/terms" className="transition-opacity hover:opacity-100">
              Terms
            </Link>
          </span>
        </div>
        <div className="mx-auto w-full max-w-[1000px] px-5 pb-6 text-[11px] opacity-50">
          Run a business on KnL? Submit a video from your dashboard and we'll feature it here.
        </div>
      </footer>
    </div>
  );
}
