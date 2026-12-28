import { SocialChannels } from "@/components/oasis/social-channels";
import { listSocialChannels } from "@/lib/social-channels.functions";
import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { getAgentMessages, getClientDeliverables, getOsHome, sendAgentMessage, toggleOsTask, type OsTask } from "@/lib/business-os.functions";
import { osIndustries, osModules, osStages, osSteps, type OsModule } from "@/lib/business-os";
import { analyseBusinessDoc, removeBusinessDoc, saveOsSetup } from "@/lib/os-setup.functions";
import { BusinessDashboard, type BizTab } from "@/components/business/business-dashboard";
import { cn } from "@/lib/utils";
import { getMyModules } from "@/lib/business-modules.functions";
import { OsShell, useOsHome } from "@/components/business/os-shell";
import { ContentView } from "@/components/business/os-content";
import { RecruitView } from "@/components/business/recruit-views";
import { MetaAdRequests } from "@/components/business/meta-ad-requests";
import { OwnPostComposer } from "@/components/oasis/own-post-composer";
import { SocialSequences } from "@/components/oasis/social-sequences";
import { businessImagery } from "@/lib/business-imagery";
import { DashboardGuide } from "@/components/business/dashboard-guide";
import facebookLogo from "@/assets/channels/facebook.svg.asset.json";
import instagramLogo from "@/assets/channels/instagram.svg.asset.json";
import whatsappLogo from "@/assets/channels/whatsapp.svg.asset.json";
import googleLogo from "@/assets/channels/googlemybusiness.svg.asset.json";
import { ArrowRight, BarChart3, Bell, Bot, CalendarDays, Check, ChevronDown, ChevronRight, ClipboardCheck, Headset, Home as HomeIcon, Map as MapIcon, MapPin, Megaphone, Menu, MessageSquareHeart, Package, Rocket, Send, Settings, Shirt, Sparkles, Store, Truck, Users, Wallet, Zap, type LucideIcon } from "lucide-react";

const keys = osModules.map((m) => m.key) as string[];

export const Route = createFileRoute("/_authenticated/os")({
  validateSearch: (s: Record<string, unknown>): { m: OsModule } => ({ m: (keys.includes(String(s["m"])) ? s["m"] : "home") as OsModule }),
  beforeLoad: async ({ search }) => {
    const modules = await getMyModules();
    if (modules.recruit) throw redirect({ to: "/hr" });
    if (!modules.enabled.includes(search.m)) throw redirect({ to: "/os", search: { m: "home" } });
  },
  head: () => ({
    meta: [
      { title: "KnL Business OS — Build, manage and grow your business" },
      { name: "description", content: "Guided onboarding, AI business agent, sales, stock, finance and a 30-day growth roadmap for your business." },
      { property: "og:title", content: "KnL Business OS" },
      { property: "og:description", content: "Your digital business partner: build, manage and grow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BusinessOS,
});

type Home = Awaited<ReturnType<typeof getOsHome>>;
const ghs = (n: number) => `GH₵ ${Math.round(n).toLocaleString()}`;

const icons: Record<string, LucideIcon> = { home: HomeIcon, setup: ClipboardCheck, agent: Bot, social: MessageSquareHeart, marketing: Megaphone, leads: Users, finance: Wallet, products: Package, orders: Truck, assistants: Headset, reports: BarChart3 };

function BusinessOS() {
  const { m } = Route.useSearch();
  const { data, isLoading, error } = useOsHome();
  return (
    <OsShell active={m}>
      {isLoading || (data && !Array.isArray(data.modules?.enabled)) ? <p className="text-sm text-shop-muted">Loading your business…</p>
        : error || !data ? <p className="text-sm text-shop-coral">{error instanceof Error ? error.message : "Could not load your business."}</p>
        : <Module m={m} home={data} />}
    </OsShell>
  );
}

const bizMap: Partial<Record<OsModule, BizTab>> = { finance: "expenses", products: "products", leads: "customers", orders: "sales", reports: "overview" };

function Module({ m, home }: { m: OsModule; home: Home }) {
  const [tab, setTab] = useState<BizTab>(bizMap[m] ?? "overview");
  useEffect(() => setTab(bizMap[m] ?? "overview"), [m]);
  if (m === "home") return <HomeView home={home} />;
  if (m === "work") return <WorkDelivered />;
  if (m === "setup") return <SetupView home={home} />;
  if (m === "agent") return <AgentView />;
  if (m === "content") return <ContentView businessType={home.profile?.business_type ?? null} />;
  if (m === "social" || m === "marketing") return <ChannelsView home={home} marketing={m === "marketing"} />;
  if (m === "assistants") return <AssistantsView home={home} />;
  if (m === "rclients" || m === "candidates" || m === "workforce" || m === "forms") return <RecruitView m={m} />;
  return <BusinessDashboard tab={tab} onTab={setTab} title={osModules.find((x) => x.key === m)?.label ?? ""} />;
}

function Card({ className, children, guide }: { className?: string; children: React.ReactNode; guide?: string }) {
  return <section data-guide={guide} className={cn("min-w-0 rounded-lg border border-shop-line bg-shop-surface p-3 sm:p-4", className)}>{children}</section>;
}

function IconBubble({ icon: I }: { icon: LucideIcon }) {
  return <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-shop-coral text-shop-on-coral"><I className="size-4" /></span>;
}

function HomeView({ home }: { home: Home }) {
  const done = home.profile?.completed ?? [];
  const tasks = home.tasks;
  const pct = tasks.length ? Math.round((tasks.filter((t) => t.done).length / tasks.length) * 100) : 0;
  const week = Math.min(4, Math.max(1, tasks.find((t) => !t.done)?.week ?? 1));
  const hour = new Date().getHours();
  const recommended = tasks.filter((t) => !t.done).slice(0, 5);
  const onTrack = done.length >= 4;
  const type = home.profile?.business_type ?? "Business";
  const banner = businessImagery(home.profile?.business_type);
  return (
    <div className="space-y-4">
      <DashboardGuide />
      <CompletedWork />
      <div data-guide="overview" className="grid gap-4 lg:grid-cols-[1fr_1.05fr]">
        <div className="py-2">
          <h1 className="font-shop-display text-2xl font-bold md:text-3xl">Good {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}, {home.userName}! <span aria-hidden>👋</span></h1>
          <p className="mt-2 max-w-md text-base text-shop-ink/80">{home.profile ? `Your ${type.toLowerCase()} business is` : "Your business is"} {onTrack ? "on the right track" : "taking shape"}. Let's keep building.</p>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
            <Fact icon={Shirt} k="Business Type" v={home.profile?.business_type ?? "Not set"} />
            <span className="hidden h-10 border-l border-shop-line sm:block" />
            <Fact icon={MapPin} k="Location" v={home.profile?.location ?? "Not set"} />
            <span className="hidden h-10 border-l border-shop-line sm:block" />
            <div><p className="flex items-center gap-2 font-semibold"><span className={cn("size-2 rounded-full", onTrack ? "bg-tier1" : "bg-shop-coral")} />{onTrack ? "On Track" : "Setting up"}</p><p className="pl-4 text-xs text-shop-muted">Business Status</p></div>
          </div>
        </div>
        <div className="relative overflow-hidden rounded-xl bg-shop-green text-shop-canvas">
          <img src={banner.src} alt={banner.alt} width={768} height={512} className="absolute inset-y-0 right-0 h-full w-3/5 object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-shop-green via-shop-green/90 to-transparent" />
          <div className="relative max-w-sm p-5">
            <span className="rounded-full bg-shop-coral px-2.5 py-1 text-[10px] font-bold uppercase text-shop-on-coral">Your next step</span>
            <h2 className="mt-2 font-shop-display text-xl font-bold leading-tight">{recommended[0]?.title ?? (onTrack ? "Get your first 20 customers this month" : "Finish your business setup")}</h2>
            <p className="mt-2 text-sm text-shop-canvas/80">{recommended[0]?.detail ?? "Follow your personalised 30-day plan and let KnL guide you every step of the way."}</p>
            <Link to="/os" search={{ m: onTrack ? "home" : "setup" }} className="mt-3 inline-flex items-center gap-2 rounded-md bg-shop-coral px-4 py-2 text-sm font-semibold text-shop-on-coral">{onTrack ? "View My Plan" : "Continue setup"} <ArrowRight className="size-4" /></Link>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr_1fr]">
        <Card guide="setup">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="flex min-w-0 gap-3"><IconBubble icon={Rocket} /><div className="min-w-0"><h3 className="font-semibold">Your Business Onboarding</h3><p className="text-xs text-shop-muted">Complete your setup to unlock all features and get tailored recommendations.</p></div></div>
            <div className="w-full text-left sm:w-32 sm:text-right"><p className="text-xs text-shop-muted">{done.length} of 4 steps completed</p><div className="mt-2 h-1.5 rounded-full bg-shop-line"><div className="h-full rounded-full bg-shop-coral" style={{ width: `${(done.length / 4) * 100}%` }} /></div></div>
          </div>
          <div className="mt-3 rounded-lg border border-shop-line p-3">
            <div className="relative grid grid-cols-4 gap-1">
              <div className="absolute left-[12%] right-[12%] top-[18px] border-t border-shop-line" />
              {osSteps.map((s) => (
                <Link key={s.n} to="/os" search={{ m: "setup" }} className="relative flex flex-col items-center text-center text-[11px] leading-tight">
                  <span className={cn("flex size-9 items-center justify-center rounded-full border-2 bg-shop-surface text-sm font-bold", done.includes(s.n) ? "border-shop-coral bg-shop-coral text-shop-on-coral" : "border-shop-line")}>{done.includes(s.n) ? <Check className="size-4" /> : s.n}</span>
                  <span className={cn("mt-2", !done.includes(s.n) && "text-shop-muted")}>{s.short}</span>
                </Link>
              ))}
            </div>
          </div>
        </Card>
        <Card guide="stats">
          <div className="flex items-center justify-between"><h3 className="flex items-center gap-2 font-semibold"><BarChart3 className="size-5" />Quick Stats</h3><span className="rounded-md border border-shop-line px-2 py-1 text-[11px] text-shop-muted">Last 7 days</span></div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[["Total Sales", ghs(home.stats.sales)], ["New Customers", home.stats.customers], ["Active Products", home.stats.products], ["Leads", home.stats.leads]].map(([k, v]) => (
              <div key={String(k)} className="rounded-lg border border-shop-line p-2.5"><p className="text-[11px] text-shop-muted">{k}</p><p className="mt-1 font-shop-display text-lg font-bold tabular-nums">{v}</p></div>
            ))}
          </div>
        </Card>
        {home.modules.enabled.includes("social") && <ChannelList home={home} />}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr_1.05fr]">
        {home.modules.enabled.includes("agent") && <AgentTeaser name={home.userName ?? "there"} />}
        <Card guide="actions">
          <div className="flex gap-3"><Zap className="size-6" /><div><h3 className="font-semibold">Recommended Actions</h3><p className="text-xs text-shop-muted">Personalized for your business</p></div></div>
          {recommended.length === 0 ? <p className="mt-4 text-sm text-shop-muted">Finish Business Setup to generate your personalised actions.</p> : (
            <ul className="mt-3 space-y-2">
              {recommended.map((t) => { const I = icons[t.module] ?? ClipboardCheck; return (
                <li key={t.id}><Link to="/os" search={{ m: (keys.includes(t.module) ? t.module : "home") as OsModule }} className="flex items-center gap-3 rounded-lg border border-shop-line p-2.5 hover:border-shop-coral">
                  <IconBubble icon={I} />
                  <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{t.title}</p><p className="truncate text-xs text-shop-muted">{t.detail}</p></div>
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium capitalize", t.priority === "high" ? "bg-destructive/10 text-destructive" : t.priority === "medium" ? "bg-tier2/15 text-tier2" : "bg-tier1/15 text-tier1")}>{t.priority}</span>
                  <ChevronRight className="size-4 text-shop-muted" />
                </Link></li>); })}
            </ul>
          )}
          <Link to="/os" search={{ m: "setup" }} className="mt-3 inline-flex items-center gap-1 text-xs font-medium">View all actions <ArrowRight className="size-3" /></Link>
        </Card>
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-xl bg-shop-green p-5 text-shop-canvas">
            <img src={banner.src} alt={banner.alt} loading="lazy" width={768} height={512} className="absolute inset-y-0 right-0 h-full w-1/2 object-cover opacity-80" />
            <div className="absolute inset-0 bg-gradient-to-r from-shop-green via-shop-green/85 to-transparent" />
            <div className="relative max-w-[80%] sm:max-w-[60%]">
              <h3 className="font-shop-display text-xl font-bold leading-tight">Grow Your {type.split(" ")[0]} Brand</h3>
              <p className="mt-2 text-sm text-shop-canvas/80">Get the tools, guidance and support you need — all in one place.</p>
              <Link to="/os" search={{ m: home.modules.enabled.includes("marketing") ? "marketing" : "home" }} className="mt-3 inline-flex items-center gap-2 rounded-full bg-shop-coral px-4 py-2 text-sm font-semibold text-shop-on-coral">Explore features <ArrowRight className="size-4" /></Link>
            </div>
          </div>
          <Card>
            <div className="flex items-start justify-between"><div className="flex gap-3"><IconBubble icon={MapIcon} /><div><h3 className="font-semibold">Your Business Roadmap</h3><p className="text-xs text-shop-muted">30-day plan</p></div></div><CalendarDays className="size-5 text-shop-muted" /></div>
            <div className="mt-3 flex items-center gap-4">
              <div className="relative size-20 shrink-0 rounded-full" style={{ background: `conic-gradient(var(--shop-coral) ${pct * 3.6}deg, var(--shop-line) 0)` }}>
                <div className="absolute inset-2 flex items-center justify-center rounded-full bg-shop-surface font-bold">{pct}%</div>
              </div>
              <div className="flex-1 rounded-lg border border-shop-line p-2.5"><p className="font-semibold">Week {week} of 4</p><p className="text-xs text-shop-muted">{tasks.length ? "Keep going! You're making great progress." : "Generate your plan in Business Setup."}</p>
                <Link to="/os" search={{ m: "setup" }} className="mt-1 inline-flex items-center gap-1 text-xs font-medium">View plan <ChevronRight className="size-3" /></Link></div>
            </div>
          </Card>
        </div>
      </div>

      <Card guide="tools">
        <div className="flex gap-3"><Sparkles className="size-6 text-shop-coral" /><div><h3 className="font-semibold">Explore KnL Business OS</h3><p className="text-xs text-shop-muted">Everything you need to build, run and grow your business.</p></div></div>
        <div className="mt-3 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3 xl:grid-cols-6">
          {([["social", "Social Media", "Connect & grow"], ["marketing", "Marketing & Ads", "Reach more customers"], ["leads", "Leads & Customers", "Track & convert"], ["finance", "Finance", "Manage your money"], ["orders", "Inventory & Orders", "Stay in stock"], ["reports", "Reports & Insights", "Make better decisions"]] as const).filter(([k]) => home.modules.enabled.includes(k)).map(([k, l, d]) => (
            <Link key={k} to="/os" search={{ m: k }} className="flex items-center gap-3 rounded-lg border border-shop-line p-2.5 hover:border-shop-coral">
              <IconBubble icon={icons[k] ?? HomeIcon} /><div className="min-w-0"><p className="text-xs font-semibold">{l}</p><p className="truncate text-[11px] text-shop-muted">{d}</p></div>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}

function AgentTeaser({ name }: { name: string }) {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  return (
    <Card className="flex flex-col">
      <h3 className="flex items-center gap-2 font-semibold"><Sparkles className="size-5 text-shop-coral" />AI Business Agent</h3>
      <p className="mt-1 text-xs text-shop-muted">Your 24/7 business partner. Ask questions, get advice, and take action.</p>
      <div className="mt-4 flex flex-1 gap-3">
        <IconBubble icon={Bot} />
        <div className="flex-1 rounded-lg bg-shop-soft p-3 text-sm">
          <p className="text-tier2">Hi {name}! I'm your KnL Business Agent.<br />I can help you with:</p>
          <ul className="mt-2 space-y-1.5 text-xs">{["Product recommendations", "Marketing ideas", "Customer follow-ups", "Financial insights", "Step-by-step guidance"].map((x) => <li key={x} className="flex items-center gap-2"><Check className="size-3.5 text-tier1" />{x}</li>)}</ul>
          <p className="mt-3 text-xs">What would you like to do today?</p>
        </div>
      </div>
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (q.trim()) sessionStorage.setItem("os-agent-q", q.trim()); nav({ to: "/os", search: { m: "agent" } }); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} placeholder="Ask me anything about your business..." className="min-w-0 flex-1 rounded-md border border-shop-line bg-shop-surface px-3 py-2 text-xs" />
        <button aria-label="Send" className="flex size-9 items-center justify-center rounded-full bg-shop-coral text-shop-on-coral"><Send className="size-4" /></button>
      </form>
    </Card>
  );
}

function Fact({ icon: I, k, v }: { icon: LucideIcon; k: string; v: string }) {
  return <div className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-full border border-shop-line"><I className="size-4" /></span><div><p className="font-semibold">{v}</p><p className="text-xs text-shop-muted">{k}</p></div></div>;
}

function TaskList({ tasks }: { tasks: OsTask[] }) {
  const toggle = useServerFn(toggleOsTask);
  const qc = useQueryClient();
  return (
    <ul className="mt-3 divide-y divide-shop-line">
      {tasks.map((t) => (
        <li key={t.id} className="flex items-start gap-3 py-2.5">
          <input type="checkbox" checked={t.done} className="mt-1 accent-[var(--shop-coral)]" aria-label={t.title}
            onChange={async (e) => { await toggle({ data: { id: t.id, done: e.target.checked } }); qc.invalidateQueries({ queryKey: ["os-home"] }); }} />
          <div className="min-w-0 flex-1">
            <p className={cn("text-sm font-medium", t.done && "line-through opacity-60")}>{t.title}</p>
            {t.detail && <p className="text-xs text-shop-muted">{t.detail}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ChannelList({ home }: { home: Home }) {
  const platforms: [string, string][] = [["facebook", "Facebook"], ["instagram", "Instagram"], ["whatsapp", "WhatsApp Business"], ["google", "Google Business"]];
  const logos: Record<string, string> = { facebook: facebookLogo.url, instagram: instagramLogo.url, whatsapp: whatsappLogo.url, google: googleLogo.url };
  return (
    <Card guide="channels">
      <div className="flex items-center justify-between"><h3 className="flex items-center gap-2 font-semibold"><BarChart3 className="size-5" />Connected Channels</h3><Link to="/os" search={{ m: "social" }} className="text-xs text-shop-muted">Manage</Link></div>
      <ul className="mt-3 divide-y divide-shop-line text-sm">
        {platforms.map(([p, label]) => {
          const c = home.channels.find((x) => x.platform.toLowerCase().includes(p));
          const ok = c?.status === "connected";
          return <li key={p} className="flex flex-wrap items-center justify-between gap-2 py-2.5"><span className="flex items-center gap-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-shop-soft"><img src={logos[p]} alt={`${label} logo`} width={22} height={22} className="size-[22px] object-contain" /></span>{label}</span><span className="flex items-center gap-1.5 text-xs text-shop-muted"><span className={cn("size-1.5 rounded-full", ok ? "bg-tier1" : "bg-shop-line")} />{ok ? "Connected" : "Not connected"}</span></li>;
        })}
      </ul>
    </Card>
  );
}

function SetupView({ home }: { home: Home }) {
  const save = useServerFn(saveOsSetup);
  const analyse = useServerFn(analyseBusinessDoc);
  const removeDoc = useServerFn(removeBusinessDoc);
  const qc = useQueryClient();
  const nav = useNavigate();
  const done = home.profile?.completed ?? [];
  const [step, setStep] = useState(osSteps.find((s) => !done.includes(s.n))?.n ?? 1);
  const def = osSteps[step - 1] ?? osSteps[0]!;
  const [acc, setAcc] = useState<Record<string, string>>(home.profile?.account ?? {});
  const [busy, setBusy] = useState(false);
  const [latest, setLatest] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["os-home"] });
  const inp = "mt-1 w-full rounded-[2px] border border-shop-line bg-shop-surface px-3 py-2";

  async function run(data: { account?: Record<string, string>; stage?: string; industry?: string }, next = true) {
    setBusy(true);
    const r = await save({ data: data as never }).catch(() => ({ ok: false, error: "Could not save." }));
    setBusy(false);
    if (!r.ok) { toast.error(r.error ?? "Could not save."); return; }
    await refresh();
    if (next && step < 4) setStep(step + 1);
  }

  async function upload(file?: File) {
    if (!file) return;
    const okTypes = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
    if (!okTypes.includes(file.type)) { toast.error("Upload a PDF, JPG, PNG or WEBP file."); return; }
    if (file.size > 10_000_000) { toast.error("File must be under 10 MB."); return; }
    setBusy(true);
    const base64 = await new Promise<string>((res) => { const rd = new FileReader(); rd.onload = () => res(String(rd.result).split(",")[1] ?? ""); rd.readAsDataURL(file); });
    const r = await analyse({ data: { filename: file.name, mime: file.type as "application/pdf", base64 } }).catch(() => ({ ok: false, error: "Upload failed.", summary: "" }));
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
    if (!r.ok) { toast.error(r.error ?? "Analysis failed"); return; }
    setLatest(r.summary ?? "");
    toast.success("Document analysed — your AI agent now knows this");
    await refresh();
  }

  const docs = home.profile?.documents ?? [];
  return (
    <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
      <Card className="h-fit">
        <h2 className="font-shop-display text-lg font-bold">Set up your account</h2>
        <ol className="mt-3 space-y-1">
          {osSteps.map((s) => (
            <li key={s.n}><button onClick={() => setStep(s.n)} className={cn("flex w-full items-center gap-2 rounded-[2px] px-2 py-1.5 text-left text-sm", step === s.n && "bg-shop-soft font-semibold")}>
              <span className={cn("flex size-6 items-center justify-center rounded-full border text-[11px]", done.includes(s.n) ? "border-shop-coral bg-shop-coral text-shop-on-coral" : "border-shop-line")}>{done.includes(s.n) ? "✓" : s.n}</span>{s.short}
            </button></li>
          ))}
        </ol>
        {done.length === 4 && <button onClick={() => nav({ to: "/os", search: { m: "home" } })} className="mt-4 w-full rounded-[2px] bg-shop-coral px-3 py-2 text-sm font-semibold text-shop-on-coral">Go to my dashboard</button>}
      </Card>
      <Card>
        <p className="text-xs uppercase tracking-wider text-shop-muted">Step {step} of 4</p>
        <h2 className="mt-1 font-shop-display text-2xl font-bold">{def.title}</h2>
        <p className="mt-1 text-sm text-shop-muted">{def.intro}</p>

        {step === 1 && (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {([["owner_name", "Your full name"], ["phone", "Phone number"], ["whatsapp", "WhatsApp Business number"], ["location", "City / area"], ["goal", "Main goal for the next 3 months"]] as const).map(([k, l]) => (
              <label key={k} className={cn("block text-sm", k === "goal" && "sm:col-span-2")}><span className="font-medium">{l}</span>
                <input value={acc[k] ?? ""} maxLength={k === "goal" ? 300 : 120} onChange={(e) => setAcc({ ...acc, [k]: e.target.value })} className={inp} /></label>
            ))}
            <button disabled={busy || !(acc["owner_name"] ?? "").trim() || !(acc["phone"] ?? "").trim()} onClick={() => run({ account: { owner_name: acc["owner_name"] ?? "", phone: acc["phone"] ?? "", whatsapp: acc["whatsapp"] ?? "", location: acc["location"] ?? "", goal: acc["goal"] ?? "" } })} className="w-fit rounded-[2px] bg-shop-coral px-5 py-2 text-sm font-semibold text-shop-on-coral disabled:opacity-50">Save & continue →</button>
          </div>
        )}

        {step === 2 && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {osStages.map((x) => (
              <button key={x.v} disabled={busy} onClick={() => run({ stage: x.v })} className={cn("rounded-lg border-2 p-4 text-left", home.profile?.stage === x.v ? "border-shop-coral bg-shop-coral/10" : "border-shop-line")}>
                <p className="font-semibold">{x.v}</p><p className="text-xs text-shop-muted">{x.d}</p>
              </button>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {osIndustries.map((x) => (
              <button key={x} disabled={busy} onClick={() => run({ industry: x })} className={cn("rounded-lg border-2 p-3 text-sm font-semibold", home.profile?.industry === x ? "border-shop-coral bg-shop-coral/10" : "border-shop-line")}>{x}</button>
            ))}
          </div>
        )}

        {step === 4 && (
          <div className="mt-5 space-y-4">
            <p className="text-sm">Upload registration certificates, business plans, price lists, invoices or sales records (PDF or photo). The AI reads them and your Business Agent uses what it learns.</p>
            <input ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
            <button disabled={busy} onClick={() => fileRef.current?.click()} className="rounded-[2px] bg-shop-coral px-5 py-2 text-sm font-semibold text-shop-on-coral disabled:opacity-50">{busy ? "Analysing document…" : "Upload a document"}</button>
            {latest && <div className="prose prose-sm max-w-none rounded-lg border border-shop-line p-4"><ReactMarkdown>{latest}</ReactMarkdown></div>}
            {docs.length > 0 && (
              <div><p className="text-sm font-semibold">Analysed documents</p>
                <ul className="mt-2 space-y-2">{docs.map((d, i) => (
                  <li key={i} className="rounded-lg border border-shop-line p-3 text-sm">
                    <div className="flex items-center justify-between"><span className="font-medium">{d.name}</span><button onClick={async () => { await removeDoc({ data: { index: i } }); refresh(); }} className="text-xs text-shop-muted underline">Remove</button></div>
                    <details className="mt-1"><summary className="cursor-pointer text-xs text-shop-muted">View AI analysis</summary><div className="prose prose-sm mt-2 max-w-none"><ReactMarkdown>{d.summary}</ReactMarkdown></div></details>
                  </li>))}</ul>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

function AgentView() {
  const list = useServerFn(getAgentMessages);
  const send = useServerFn(sendAgentMessage);
  const qc = useQueryClient();
  const { data: msgs = [] } = useQuery({ queryKey: ["os-agent"], queryFn: () => list({ data: {} }) });
  const [text, setText] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { const q = sessionStorage.getItem("os-agent-q"); if (q) { sessionStorage.removeItem("os-agent-q"); void go(q); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); ref.current?.focus(); }, [msgs.length, pending]);

  async function go(q?: string) {
    const t = (q ?? text).trim();
    if (!t || pending) return;
    setText(""); setPending(t);
    try {
      const r = await send({ data: { text: t } });
      if (!r.ok) toast.error(r.error);
    } catch { toast.error("The agent could not answer right now."); }
    await qc.invalidateQueries({ queryKey: ["os-agent"] });
    qc.invalidateQueries({ queryKey: ["os-home"] });
    setPending(null);
  }

  return (
    <Card className="flex h-[calc(100dvh-5rem)] min-h-80 flex-col p-0">
      <div className="border-b border-shop-line p-4"><h2 className="font-shop-display text-xl font-bold">AI Business Agent</h2><p className="text-xs text-shop-muted">Knows your profile, sales, stock and roadmap. It never contacts customers or spends money without you.</p></div>
      <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto break-words p-3 sm:p-4">
        {msgs.length === 0 && !pending && (
          <div className="flex flex-wrap gap-2">
            {["How do I get my first 20 customers?", "Is my pricing profitable?", "How do I register my business in Ghana?", "Write a WhatsApp follow-up message"].map((q) => (
              <button key={q} onClick={() => go(q)} className="rounded-[2px] border border-shop-line px-3 py-2 text-sm hover:border-shop-coral">{q}</button>
            ))}
          </div>
        )}
        {msgs.map((m) => m.role === "user"
          ? <div key={m.id} className="ml-auto max-w-[80%] rounded-[2px] bg-shop-green px-4 py-2 text-sm text-shop-canvas">{m.content}</div>
          : <div key={m.id} className="prose prose-sm max-w-none text-shop-ink"><ReactMarkdown>{m.content}</ReactMarkdown></div>)}
        {pending && <><div className="ml-auto max-w-[80%] rounded-[2px] bg-shop-green px-4 py-2 text-sm text-shop-canvas">{pending}</div><p className="animate-pulse text-sm text-shop-muted">Thinking…</p></>}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); go(); }} className="flex gap-2 border-t border-shop-line p-3">
        <textarea ref={ref} value={text} rows={1} maxLength={2000} placeholder="Ask me anything about your business…" onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go(); } }} className="min-w-0 flex-1 resize-none rounded-[2px] border border-shop-line bg-shop-surface px-3 py-2 text-sm" />
        <button disabled={!!pending} className="rounded-[2px] bg-shop-coral px-4 text-sm font-semibold text-shop-on-coral disabled:opacity-50">Send</button>
      </form>
    </Card>
  );
}

function ChannelsView({ home, marketing }: { home: Home; marketing: boolean }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <h2 className="font-shop-display text-xl font-bold">{marketing ? "Marketing & Ads" : "Social Media"}</h2>
        <p className="mt-1 text-sm text-shop-muted">{marketing ? "Plan campaigns, generate creatives and track results. You approve every budget before anything goes live." : "Plan, generate and publish posts to your connected pages."}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {home.modules.enabled.includes("content") && <Link to="/os" search={{ m:"content" }} className="rounded-[2px] bg-shop-coral px-4 py-2 text-sm font-semibold text-shop-on-coral">Create content →</Link>}
          {home.modules.enabled.includes("store") && <Link to="/store" className="rounded-[2px] border border-shop-line px-4 py-2 text-sm">Store automation</Link>}
          <Link to="/os" search={{ m: "agent" }} className="rounded-[2px] border border-shop-line px-4 py-2 text-sm">Ask the agent for ideas</Link>
        </div>
        {marketing && <p className="mt-4 text-xs text-shop-muted">Google Ads launching is not connected yet — prepare campaigns here and launch them from your Ads account.</p>}
      </Card>
      {home.modules.enabled.includes("social") && <ChannelList home={home} />}
      {!marketing && home.modules.enabled.includes("social") && <div className="lg:col-span-2"><ConnectChannels /></div>}
      {marketing && <div className="lg:col-span-2"><MetaAdRequests /></div>}
    </div>
  );
}

function ConnectChannels() {
  const list = useServerFn(listSocialChannels);
  const qc = useQueryClient();
  const { data, refetch } = useQuery({ queryKey: ["os-social-channels"], queryFn: () => list() });
  return (
    <div className="min-w-0">
      <h3 className="font-semibold">Connect your social accounts</h3>
      <p className="mt-1 text-xs text-shop-muted">Sign in to each platform once. Posts you approve, schedule or automate are then published straight to these accounts. Only your business can post to them.</p>
      <div className="mt-4">
        <SocialChannels channels={data?.channels ?? []} publications={data?.publications ?? []} onRefresh={() => { void refetch(); void qc.invalidateQueries({ queryKey: ["os-home"] }); }} />
      </div>
      <div className="mt-6 rounded-xl border border-shop-line p-4">
        <h3 className="font-semibold">Post your own content</h3>
        <p className="mt-1 mb-3 text-xs text-shop-muted">Upload your own photo or video, write your caption and post it to your pages.</p>
        <OwnPostComposer scope="business" channels={(data?.channels ?? []).map((c) => ({ id: c.id, label: c.account_label }))} onPosted={() => void refetch()} />
      </div>
      <SocialSequences channels={data?.channels ?? []} />
    </div>
  );
}

function AssistantsView({ home }: { home: Home }) {
  const agentTasks = home.tasks.filter((t) => t.module === "agent");
  const templates = [
    ["Thank-you after purchase", "Hi {name}, thank you for shopping with us! Your order is on its way. Reply here if you need anything."],
    ["Follow-up on enquiry", "Hi {name}, just checking in on the item you asked about. It's still available — shall I reserve it for you?"],
    ["New stock alert", "Hi {name}, new arrivals just landed! Reply YES and I'll send you photos and prices."],
  ];
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <h2 className="font-shop-display text-xl font-bold">Virtual Assistants</h2>
        <p className="mt-1 text-sm text-shop-muted">Approved follow-up templates. Copy them into WhatsApp — nothing is sent automatically.</p>
        <ul className="mt-4 space-y-3">
          {templates.map(([t, b]) => (
            <li key={t} className="rounded-[2px] border border-shop-line p-3 text-sm">
              <div className="flex justify-between"><span className="font-semibold">{t}</span><button className="text-xs underline" onClick={() => { void navigator.clipboard.writeText(b ?? ""); toast.success("Copied"); }}>Copy</button></div>
              <p className="mt-1 text-shop-muted">{b}</p>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h3 className="font-semibold">AI activity log</h3>
        <p className="text-xs text-shop-muted">Tasks the agent added to your roadmap.</p>
        {agentTasks.length ? <TaskList tasks={agentTasks} /> : <p className="mt-3 text-sm text-shop-muted">No agent actions yet.</p>}
      </Card>
    </div>
  );
}

function catLabel(c: string) { return c.replace(/_/g, " "); }

function CompletedWork() {
  const fn = useServerFn(getClientDeliverables);
  const q = useQuery({ queryKey: ["os-deliverables"], queryFn: () => fn({ data: {} }) });
  if (!q.data || (!q.data.items.length && !q.data.inProgress)) return null;
  const { items, inProgress } = q.data;
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-shop-line bg-shop-surface p-4">
      <div className="flex items-center gap-3">
        <IconBubble icon={Sparkles} />
        <div>
          <p className="font-semibold">{items.length} piece{items.length === 1 ? "" : "s"} of work delivered by the KnL team</p>
          <p className="text-sm text-shop-muted">{inProgress > 0 ? `${inProgress} more in progress` : "Everything is up to date"}</p>
        </div>
      </div>
      <Link to="/os" search={{ m: "work" }} className="inline-flex items-center gap-2 rounded-full bg-shop-coral px-4 py-2 text-sm font-semibold text-shop-on-coral">See the work <ArrowRight className="size-4" /></Link>
    </section>
  );
}

function WorkDelivered() {
  const fn = useServerFn(getClientDeliverables);
  const q = useQuery({ queryKey: ["os-deliverables"], queryFn: () => fn({ data: {} }) });
  const [filter, setFilter] = useState("all");
  if (q.isLoading) return <p className="text-sm text-shop-muted">Loading your delivered work…</p>;
  if (q.error) return <p className="text-sm text-destructive">Could not load your work. Please refresh.</p>;
  const items = q.data?.items ?? [];
  const inProgress = q.data?.inProgress ?? 0;
  const cats = Array.from(new Set(items.map((i) => i.category)));
  const shown = filter === "all" ? items : items.filter((i) => i.category === filter);
  const files = items.reduce((n, i) => n + i.files.length, 0);
  const isImg = (n: string | null) => !!n && /\.(png|jpe?g|webp|gif)$/i.test(n);
  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl border border-shop-line bg-shop-surface p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-shop-coral/15 blur-2xl" />
        <p className="text-xs font-semibold uppercase tracking-widest text-shop-muted">Work delivered</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">What the KnL team has done for you</h1>
        <p className="mt-2 max-w-xl text-sm text-shop-muted">Every task here was finished by your team and checked by KnL before reaching you.</p>
        <div className="mt-5 grid grid-cols-3 gap-2 sm:max-w-md">
          {([["Delivered", items.length], ["In progress", inProgress], ["Files & links", files]] as const).map(([l, v]) => (
            <div key={l} className="rounded-lg border border-shop-line bg-shop-canvas p-3"><p className="text-2xl font-bold tabular-nums">{v}</p><p className="text-[11px] uppercase tracking-wide text-shop-muted">{l}</p></div>
          ))}
        </div>
      </section>

      {cats.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {["all", ...cats].map((c) => (
            <button key={c} onClick={() => setFilter(c)} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold capitalize", filter === c ? "border-shop-coral bg-shop-coral text-shop-on-coral" : "border-shop-line bg-shop-surface")}>{c === "all" ? "All work" : catLabel(c)}</button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-shop-line bg-shop-surface p-8 text-center">
          <IconBubble icon={Rocket} />
          <p className="mt-3 font-semibold">{inProgress > 0 ? "Your team is working on it" : "No delivered work yet"}</p>
          <p className="mt-1 text-sm text-shop-muted">Finished work will show up here as soon as it is approved.</p>
        </section>
      ) : (
        <ol className="relative space-y-4 border-l-2 border-shop-line pl-5">
          {shown.map((it) => (
            <li key={it.id} className="relative">
              <span className="absolute -left-[31px] top-4 flex size-5 items-center justify-center rounded-full bg-shop-coral text-shop-on-coral"><Check className="size-3" /></span>
              <article className="rounded-xl border border-shop-line bg-shop-surface p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-shop-coral/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide">{catLabel(it.category)}</span>
                  <span className="text-xs text-shop-muted">{new Date(it.done_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</span>
                </div>
                <h3 className="mt-2 text-lg font-semibold">{it.title}</h3>
                {it.note && <p className="mt-2 rounded-lg bg-shop-canvas p-3 text-sm"><span className="font-semibold">Note from KnL: </span>{it.note}</p>}
                {it.files.some((f) => f.url && isImg(f.name)) && (
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {it.files.filter((f) => f.url && isImg(f.name)).map((f) => (
                      <a key={f.id} href={f.url!} target="_blank" rel="noreferrer" className="group block overflow-hidden rounded-lg border border-shop-line">
                        <img src={f.url!} alt={f.name ?? "Delivered work"} loading="lazy" className="aspect-square w-full object-cover transition-transform group-hover:scale-105" />
                      </a>
                    ))}
                  </div>
                )}
                {it.files.some((f) => f.url && !isImg(f.name)) && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {it.files.filter((f) => f.url && !isImg(f.name)).map((f) => (
                      <a key={f.id} href={f.url!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-shop-line px-3 py-1.5 text-xs font-medium hover:bg-shop-canvas">{f.kind === "link" ? "Open link" : "View file"}: {f.name || f.note || "work"} <ArrowRight className="size-3" /></a>
                    ))}
                  </div>
                )}
              </article>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
