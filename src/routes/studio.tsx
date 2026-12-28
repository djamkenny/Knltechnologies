import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  BarChart3,
  BookMarked,
  Trash2,
  Clapperboard,
  Film,
  Check,
  FileText,
  FolderKanban,
  ImagePlus,
  Loader2,
  Lock,
  Pause,
  Play,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Unlock,
  UserRound,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { studioProductions } from "@/lib/studio-productions";
import { checkStudioShot, generateFilmOutline, generateStudioFrame, generateStudioPlan, startStudioShot } from "@/lib/studio.functions";
import { useQuery } from "@tanstack/react-query";
import { deleteStudioProject, getStudioAccess, listStudioProjects, requestStudioAccess, saveStudioProject } from "@/lib/studio-access.functions";
import { StudioEditor } from "@/components/studio/studio-editor";
import { StudioAccount } from "@/components/studio/studio-account";
import { FilmSection, type FilmOutlineState } from "@/components/studio/studio-film";
import { uploadStoreImage } from "@/lib/store-upload";
import type { StudioScenePlan as Scene, StudioShotPlan as Shot, StudioScriptState } from "@/lib/studio-types";
import {
  AnalyticsSection, ProjectsSection, RendersSection, SettingsSection, defaultSettings,
  type StudioEdit, type StudioProject, type StudioSettings,
} from "@/components/studio/studio-sections";
import shot1 from "@/assets/studio-shot-1.jpg";
import shot2 from "@/assets/studio-shot-2.jpg";
import shot3 from "@/assets/studio-shot-3.jpg";

export const Route = createFileRoute("/studio")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "KNL Studio — Cinematic content production" },
      { name: "description", content: "Plan scenes, generate shots and track renders and revenue in KNL Studio." },
      { property: "og:title", content: "KNL Studio — Cinematic content production" },
      { property: "og:description", content: "Storyboard, shot canvas and render hub for KnL Mall content." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: StudioPage,
});

const images = [shot1, shot2, shot3];
const framings = ["Close-up", "Medium shot", "Wide shot"];
const SHOT_SECONDS = 6;
const STORE_KEY = "knl-studio-v2";
type Section = "film" | "projects" | "library" | "storyboard" | "renders" | "editor" | "analytics" | "settings" | "account";
const LIBRARY_KEY = "knl-studio-library-v1";
interface LibraryStory { id: string; title: string; prompt: string; logline: string; characterBible: string; visualBible: string; scenes: Scene[]; saved: number }
const sections: { id: Section; label: string; icon: typeof Film }[] = [
  { id: "film", label: "Film", icon: FileText },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "library", label: "Library", icon: BookMarked },
  { id: "storyboard", label: "Storyboard", icon: Clapperboard },
  { id: "renders", label: "Renders", icon: Film },
  { id: "editor", label: "Editor", icon: SlidersHorizontal },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "account", label: "Account", icon: UserRound },
];
interface SavedProject { name: string; prompt: string; title?: string; logline?: string; characterBible?: string; visualBible?: string; scriptState?: StudioScriptState; scenes: Scene[]; edit: StudioEdit; updated: number; minutes?: number; filmIdea?: string; outline?: FilmOutlineState | null; production?: string; lyrics?: string; characterImage?: string }
const isUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);
const emptyEdit: StudioEdit = { clips: [], musicVolume: 0.5 };
const characterDialogue = (idea: string) => [
  [`I've been thinking about ${idea.replace(/[.!?]+$/, "").toLowerCase()}.`, "Something feels different today.", "Come on, I want to show you something."],
  ["Wait—did you see that?", "This might actually work.", "Okay, now I know what we need to do."],
  ["We're almost there.", "I can't believe we pulled this off.", "Ready? Let's do this together."],
];

function buildScenes(prompt: string): Scene[] {
  const beats = ["The Arrival", "The Discovery", "The Reveal"];
  return beats.map((beat, si) => ({
    id: `s${si + 1}`,
    title: `Scene ${si + 1}: ${beat}`,
    progress: 0,
    shots: framings.map((f, i) => ({
      id: `SHOT_${si + 1}.${i + 1}`,
      label: `Shot ${si + 1}.${i + 1}`,
      framing: f,
      image: images[(si + i) % 3]!,
      frameState: "missing",
      state: "planned",
      start: i * SHOT_SECONDS,
      notes: `${f} · ${beat.toLowerCase()} · ${prompt.slice(0, 60)}`,
      tags: [f.toLowerCase(), si === 1 ? "neon rain" : "film noir", "35mm"],
      speaker: "Lead character",
      line: characterDialogue(prompt)[si]![i]!,
      camera: i === 0 ? "Slow push-in" : i === 1 ? "Gentle lateral track" : "Locked-off establishing view",
      action: `${beat}: the lead character advances the story from this new camera view.`,
    })),
    purpose: `Advance the story through ${beat.toLowerCase()}.`,
    location: "The established story location",
    action: `${beat} unfolds as one continuous sequence.`,
    continuity: si === 0 ? "Establish the lead character, wardrobe and key prop." : `Continue directly from Scene ${si}, preserving position, wardrobe, props and lighting.`,
  }));
}

function normalizeScene(scene: Scene): Scene {
  return {
    ...scene,
    purpose: scene.purpose ?? "Advance the approved story.",
    location: scene.location ?? "Established story location",
    action: scene.action ?? scene.title,
    continuity: scene.continuity ?? "Preserve character, wardrobe, props and lighting from the preceding shot.",
    shots: scene.shots.map((item) => ({
      ...item,
      camera: item.camera ?? "Slow cinematic camera move",
      action: item.action ?? item.notes,
      speaker: item.speaker ?? "Visible speaking character",
      line: item.line ?? "",
      frameState: item.video ? "approved" : (item.frameState ?? "missing"),
    })),
  };
}

const references = [
  { id: "noir", label: "Film Noir Lighting Study", image: shot2 },
  { id: "neon", label: "Neon Rain Palette", image: shot1 },
  { id: "grid", label: "Architectural Grid", image: shot3 },
];

const DURATION = SHOT_SECONDS * 3;
const tc = (s: number) => `00:00:${String(Math.floor(s)).padStart(2, "0")}`;

function StudioPage() {
  const access = useServerFn(getStudioAccess);
  const { data, isLoading, error } = useQuery({ queryKey: ["studio-access"], queryFn: () => access() });
  if (isLoading) return <div className="studio-shell flex min-h-screen items-center justify-center text-studio-muted"><Loader2 className="size-4 animate-spin" /></div>;
  if (error || !data?.access) return <StudioRequestAccess />;
  return <StudioWorkspace isAdmin={data.role === "admin"} />;
}

function StudioRequestAccess() {
  const send = useServerFn(requestStudioAccess);
  const [f, setF] = useState({ name: "", email: "", phone: "", useCase: "", applicantType: "creator" as "creator" | "business" | "agency" | "filmmaker" | "other", businessType: "", organization: "", location: "", socialLinks: "", audienceSize: "", contentTypes: [] as string[], experience: "", referral: "" });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const inp = "w-full rounded-[2px] border border-studio-line bg-studio-card px-2 py-1.5 text-xs outline-none focus:border-studio-cyan";
  const lbl = "block space-y-1 text-[10px] uppercase tracking-[0.12em] text-studio-muted";
  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => { if (data.user?.email) setF((v) => ({ ...v, email: data.user!.email! })); });
  }, []);
  const isBiz = f.applicantType === "business" || f.applicantType === "agency";
  const kinds = ["Ads & promos", "Short films", "Music videos", "Social reels", "Product videos", "Storytelling / series", "Education"];
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await send({ data: { ...f, contentTypes: f.contentTypes.join(", ") } });
    setBusy(false);
    if (!r.ok) { toast.error(r.error ?? "Request failed"); return; }
    setDone(true);
  }
  return (
    <div className="studio-shell flex min-h-screen items-center justify-center p-4 text-studio-fg sm:p-6">
      <div className="w-full max-w-md rounded-[2px] border border-studio-line bg-studio-panel p-5">
        <Lock className="mb-2 size-4 text-studio-amber" />
        <h1 className="text-sm font-semibold">Request to try KNL Studio</h1>
        {done ? (
          <p className="mt-2 text-xs text-studio-muted">Thanks — your request was sent. The KnL team will email you an invite once approved.</p>
        ) : (
          <form onSubmit={submit} className="mt-3 space-y-2.5">
            <p className="text-xs text-studio-muted">Studio is invite-only. Tell us about you and we'll get back to you.</p>
            <input required maxLength={120} placeholder="Your name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={inp} />
            <input required type="email" maxLength={200} placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={inp} />
            <input maxLength={40} placeholder="Phone / WhatsApp (optional)" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} className={inp} />
            <label className={lbl}><span>I am a</span>
              <select value={f.applicantType} onChange={(e) => setF({ ...f, applicantType: e.target.value as typeof f.applicantType })} className={inp}>
                <option value="creator">Content creator / influencer</option>
                <option value="business">Business owner</option>
                <option value="agency">Marketing / creative agency</option>
                <option value="filmmaker">Filmmaker / animator</option>
                <option value="other">Other</option>
              </select>
            </label>
            {isBiz ? (
              <>
                <input required maxLength={160} placeholder="Business / agency name" value={f.organization} onChange={(e) => setF({ ...f, organization: e.target.value })} className={inp} />
                <label className={lbl}><span>Type of business</span>
                  <select required value={f.businessType} onChange={(e) => setF({ ...f, businessType: e.target.value })} className={inp}>
                    <option value="">Choose…</option>
                    {["Food & drinks", "Fashion & design", "Beauty & wellness", "Home & living", "Electronics & tech", "Automotive", "Real estate", "Health", "Education", "Events & entertainment", "Professional services", "Other"].map((x) => <option key={x}>{x}</option>)}
                  </select>
                </label>
              </>
            ) : (
              <label className={lbl}><span>Your niche</span>
                <input maxLength={120} placeholder="e.g. comedy, lifestyle, tech reviews" value={f.businessType} onChange={(e) => setF({ ...f, businessType: e.target.value })} className={inp} />
              </label>
            )}
            <input maxLength={120} placeholder="City / country" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} className={inp} />
            <textarea maxLength={500} rows={2} placeholder="Social media or website links (Instagram, TikTok, YouTube…)" value={f.socialLinks} onChange={(e) => setF({ ...f, socialLinks: e.target.value })} className={inp} />
            <div className="grid grid-cols-2 gap-2">
              <label className={lbl}><span>Followers / audience</span>
                <select value={f.audienceSize} onChange={(e) => setF({ ...f, audienceSize: e.target.value })} className={inp}>
                  <option value="">Choose…</option>
                  {["Under 1k", "1k–10k", "10k–50k", "50k–100k", "100k+"].map((x) => <option key={x}>{x}</option>)}
                </select>
              </label>
              <label className={lbl}><span>Video experience</span>
                <select value={f.experience} onChange={(e) => setF({ ...f, experience: e.target.value })} className={inp}>
                  <option value="">Choose…</option>
                  {["Beginner", "Some experience", "Professional"].map((x) => <option key={x}>{x}</option>)}
                </select>
              </label>
            </div>
            <div className={lbl}><span>What will you make?</span>
              <div className="flex flex-wrap gap-1 normal-case tracking-normal">
                {kinds.map((k) => {
                  const on = f.contentTypes.includes(k);
                  return <button type="button" key={k} onClick={() => setF({ ...f, contentTypes: on ? f.contentTypes.filter((x) => x !== k) : [...f.contentTypes, k] })}
                    className={`rounded-[2px] border px-2 py-1 text-[11px] ${on ? "border-studio-cyan text-studio-cyan" : "border-studio-line text-studio-muted"}`}>{k}</button>;
                })}
              </div>
            </div>
            <textarea maxLength={1000} rows={3} placeholder="Tell us about your first project idea" value={f.useCase} onChange={(e) => setF({ ...f, useCase: e.target.value })} className={inp} />
            <input maxLength={120} placeholder="How did you hear about KNL Studio?" value={f.referral} onChange={(e) => setF({ ...f, referral: e.target.value })} className={inp} />
            <button type="submit" disabled={busy} className="studio-btn w-full rounded-[2px] px-3 py-1.5 text-[11px] font-semibold disabled:opacity-40">{busy ? "Sending…" : "Send request"}</button>
          </form>
        )}
        <div className="mt-3 flex items-center gap-3 font-mono text-[10px]">
          <Link to="/knl-studio" className="text-studio-cyan">How it works & pricing</Link>
          <Link to="/" className="text-studio-muted">Back to KnL Mall</Link>
        </div>
      </div>
    </div>
  );
}

function StudioWorkspace({ isAdmin }: { isAdmin: boolean }) {
  const startShot = useServerFn(startStudioShot);
  const checkShot = useServerFn(checkStudioShot);
  const planStory = useServerFn(generateStudioPlan);
  const makeFrame = useServerFn(generateStudioFrame);
  const [prompt, setPrompt] = useState("A detective uncovers a corporate conspiracy in a neon-lit Accra of the future");
  const [draft, setDraft] = useState("");
  const [scenes, setScenes] = useState<Scene[]>(() => buildScenes(prompt));
  const [selectedId, setSelectedId] = useState("SHOT_1.1");
  const [lock, setLock] = useState(true);
  const [ref, setRef] = useState("neon");
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [generating, setGenerating] = useState<string | null>(null);
  const [scriptState, setScriptState] = useState<StudioScriptState>("draft");
  const [storyTitle, setStoryTitle] = useState("Untitled production");
  const [logline, setLogline] = useState("");
  const [characterBible, setCharacterBible] = useState("One consistent lead character; preserve face, hair, body, wardrobe and key props in every shot.");
  const [visualBible, setVisualBible] = useState("Cinematic 35mm realism with consistent palette, lighting and production design.");
  const [queue, setQueue] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [approvals, setApprovals] = useState<Record<string, boolean>>({ "Client A": true, "Client B": false, "Client C": false });
  const videoRef = useRef<HTMLVideoElement>(null);
  const [section, setSection] = useState<Section>(() => (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("s") === "account" ? "account" : "storyboard"));
  const [settings, setSettings] = useState<StudioSettings>(defaultSettings);
  const [edit, setEdit] = useState<StudioEdit>(emptyEdit);
  const [projects, setProjects] = useState<Record<string, SavedProject>>({});
  const [projectId, setProjectId] = useState("p1");
  const [minutes, setMinutes] = useState(5);
  const [filmIdea, setFilmIdea] = useState("");
  const [outline, setOutline] = useState<FilmOutlineState | null>(null);
  const [production, setProduction] = useState<string>("film");
  const [lyrics, setLyrics] = useState("");
  const [characterImage, setCharacterImage] = useState("");
  const [uploadingCharacter, setUploadingCharacter] = useState(false);
  const listCloud = useServerFn(listStudioProjects);
  const saveCloud = useServerFn(saveStudioProject);
  const deleteCloud = useServerFn(deleteStudioProject);
  const planOutline = useServerFn(generateFilmOutline);

  const allShots = useMemo(() => scenes.flatMap((s) => s.shots), [scenes]);
  const shot = allShots.find((s) => s.id === selectedId) ?? allShots[0]!;

  const applyProject = (p: SavedProject) => {
    setPrompt(p.prompt); setStoryTitle(p.title ?? p.name); setLogline(p.logline ?? "");
    setCharacterBible(p.characterBible || "One consistent lead character; preserve face, hair, body, wardrobe and key props in every shot.");
    setVisualBible(p.visualBible || "Cinematic 35mm realism with consistent palette, lighting and production design.");
    setScriptState(p.scriptState ?? "draft"); setScenes(p.scenes.map(normalizeScene)); setEdit(p.edit ?? emptyEdit);
    setMinutes(p.minutes ?? 5); setFilmIdea(p.filmIdea ?? ""); setOutline(p.outline ?? null);
    setProduction(p.production ?? "film"); setLyrics(p.lyrics ?? ""); setCharacterImage(p.characterImage ?? "");
  };

  // Restore projects from the cloud; first visit moves any browser-saved projects up.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const rawSettings = localStorage.getItem(STORE_KEY + "-settings");
        if (rawSettings) setSettings({ ...defaultSettings, ...(JSON.parse(rawSettings) as StudioSettings) });
        let rows = await listCloud();
        if (!rows.length) {
          const raw = localStorage.getItem(STORE_KEY);
          const saved = raw ? (JSON.parse(raw) as { projects?: Record<string, SavedProject>; settings?: StudioSettings }) : null;
          if (saved?.settings) setSettings({ ...defaultSettings, ...saved.settings });
          for (const p of Object.values(saved?.projects ?? {})) {
            await saveCloud({ data: { title: p.title ?? p.name ?? "Untitled production", target_minutes: Math.min(20, Math.max(1, p.minutes ?? 1)), data: p as unknown as Record<string, unknown> } });
          }
          if (saved?.projects && Object.keys(saved.projects).length) { rows = await listCloud(); toast.success("Your browser projects were moved to your Studio account"); }
        }
        if (cancelled) return;
        const map: Record<string, SavedProject> = {};
        for (const r of rows) { const d = JSON.parse(r.data) as SavedProject; map[r.id] = { ...d, scenes: d.scenes ?? [], name: d.name ?? r.title, updated: new Date(r.updated_at).getTime() }; }
        setProjects(map);
        const first = rows[0];
        if (first) { setProjectId(first.id); applyProject(map[first.id]!); }
      } catch (e) { toast.error(e instanceof Error ? e.message : "Projects could not be loaded"); }
      if (!cancelled) setLoaded(true);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentProject = (): SavedProject => ({ name: projects[projectId]?.name ?? storyTitle ?? prompt.slice(0, 40), prompt, title: storyTitle, logline, characterBible, visualBible, scriptState, scenes, edit, updated: Date.now(), minutes, filmIdea, outline, production, lyrics, characterImage });
  // Debounced cloud save of the open project.
  const savingRef = useRef<Promise<unknown> | null>(null);
  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(STORE_KEY + "-settings", JSON.stringify(settings));
    const t = setTimeout(() => {
      const p = currentProject();
      const id = projectId;
      const run = async () => {
        await savingRef.current?.catch(() => undefined);
        const r = await saveCloud({ data: { id: isUuid(id) ? id : undefined, title: p.title || p.name || "Untitled production", target_minutes: Math.min(20, Math.max(1, minutes)), data: p as unknown as Record<string, unknown> } });
        if (!isUuid(id)) {
          setProjects((all) => { const next = { ...all, [r.id]: p }; delete next[id]; return next; });
          setProjectId((cur) => (cur === id ? r.id : cur));
        }
      };
      savingRef.current = run().catch((e: Error) => toast.error(`Not saved: ${e.message}`));
    }, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, prompt, storyTitle, logline, characterBible, visualBible, scriptState, scenes, edit, settings, projectId, minutes, filmIdea, outline, production, lyrics, characterImage]);

  const snapshot = () => ({ ...projects, [projectId]: currentProject() });
  const openProject = (id: string) => {
    const all = snapshot(); const p = all[id]; if (!p) return;
    setProjects(all); setProjectId(id); applyProject(p); setQueue([]); setSelectedId("SHOT_1.1"); setSection("storyboard");
  };
  const newProject = () => {
    const all = snapshot(); const id = `p${Date.now()}`; const idea = "A new KnL Mall story";
    setProjects({ ...all, [id]: { name: `Project ${Object.keys(all).length + 1}`, prompt: idea, scenes: buildScenes(idea), edit: emptyEdit, updated: Date.now() } });
    setProjectId(id); setPrompt(idea); setStoryTitle("Untitled production"); setLogline(""); setCharacterBible("One consistent lead character; preserve face, hair, body, wardrobe and key props in every shot."); setVisualBible("Cinematic 35mm realism with consistent palette, lighting and production design."); setScriptState("draft"); setScenes(buildScenes(idea)); setEdit(emptyEdit); setMinutes(5); setFilmIdea(""); setOutline(null); setQueue([]); setSelectedId("SHOT_1.1"); setSection("storyboard");
  };
  // ---- Story library: approved stories saved for reuse (browser-local) ----
  const [library, setLibrary] = useState<LibraryStory[]>([]);
  useEffect(() => { try { setLibrary(JSON.parse(localStorage.getItem(LIBRARY_KEY) ?? "[]") as LibraryStory[]); } catch { /* ignore */ } }, []);
  const persistLibrary = (list: LibraryStory[]) => { setLibrary(list); localStorage.setItem(LIBRARY_KEY, JSON.stringify(list)); };
  const saveToLibrary = () => {
    if (scriptState !== "approved") { toast.error("Approve the script first, then save it to the library."); return; }
    const entry: LibraryStory = { id: `s${Date.now()}`, title: storyTitle, prompt, logline, characterBible, visualBible, scenes, saved: Date.now() };
    persistLibrary([entry, ...library]);
    toast.success("Story saved to your library");
  };
  const useLibraryStory = (s: LibraryStory) => {
    const all = snapshot(); const id = `p${Date.now()}`;
    const fresh = s.scenes.map((sc) => normalizeScene({ ...sc, shots: sc.shots.map((sh) => ({ ...sh, video: undefined, state: "planned" as const })) }));
    setProjects({ ...all, [id]: { name: s.title, prompt: s.prompt, title: s.title, logline: s.logline, characterBible: s.characterBible, visualBible: s.visualBible, scriptState: "approved", scenes: fresh, edit: emptyEdit, updated: Date.now() } });
    setProjectId(id); setPrompt(s.prompt); setStoryTitle(s.title); setLogline(s.logline); setCharacterBible(s.characterBible); setVisualBible(s.visualBible); setScriptState("approved"); setScenes(fresh); setEdit(emptyEdit); setQueue([]); setSelectedId("SHOT_1.1"); setSection("storyboard");
    toast.success(`"${s.title}" opened as a new project`);
  };
  const deleteProject = (id: string) => {
    const all = snapshot(); delete all[id]; setProjects(all);
    if (isUuid(id)) void deleteCloud({ data: { id } }).catch(() => toast.error("Could not delete from the cloud"));
    if (id === projectId) { const next = Object.keys(all)[0]; if (next) openProject(next); }
  };
  const projectList: StudioProject[] = Object.entries(snapshot()).map(([id, p]) => ({
    id, name: p.name, prompt: p.prompt, updated: p.updated, rendered: p.scenes.flatMap((s) => s.shots).filter((s) => s.state === "done").length,
  })).sort((a, b) => b.updated - a.updated);

  const patch = (id: string, p: Partial<Shot>) =>
    setScenes((all) =>
      all.map((sc) => {
        const shots = sc.shots.map((s) => (s.id === id ? { ...s, ...p } : s));
        return { ...sc, shots, progress: Math.round((shots.filter((s) => s.state === "done").length / 3) * 100) };
      }),
    );

  // One render at a time: start the next queued shot when nothing is running.
  const running = allShots.find((s) => s.state === "active");
  useEffect(() => {
    if (!loaded || running || !queue.length) return;
    const [next, ...rest] = queue;
    setQueue(rest);
    const target = allShots.find((s) => s.id === next);
    if (!target) return;
    const scene = scenes.find((sc) => sc.shots.some((s) => s.id === next))!;
    patch(next!, { state: "active", error: undefined });
    startShot({
      data: {
        story: prompt,
        scene: `${scene.title}. ${scene.purpose}. Location: ${scene.location}. Scene action: ${scene.action}`,
        framing: target.framing,
        style: references.find((r) => r.id === ref)?.label ?? "",
        consistent: lock,
        seconds: settings.seconds,
        aspect: settings.aspect,
        speaker: target.speaker,
        dialogue: settings.narrate ? (target.line ?? "") : "",
        delivery: settings.voice,
        music: settings.music ? settings.musicMood : "",
        imageUrl: target.image,
        characterBible,
        continuity: scene.continuity,
        action: target.action,
        camera: target.camera,
        production,
      },
    })
      .then((r) => {
        if (!r.ok || !r.job_id) { patch(next!, { state: "failed", error: r.error ?? "Could not start" }); toast.error(r.error ?? "Could not start the render"); setQueue([]); }
        else patch(next!, { job: r.job_id });
      })
      .catch((e: Error) => { patch(next!, { state: "failed", error: e.message }); toast.error(e.message); setQueue([]); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, running?.id, queue]);

  // Poll the running job.
  useEffect(() => {
    if (!running?.job) return;
    const id = running.id, job = running.job;
    const t = setInterval(async () => {
      try {
        const r = await checkShot({ data: { job_id: job } });
        if (r.status === "completed" && r.url) {
          patch(id, { state: "done", video: r.url, job: undefined });
          setEdit((e) => (e.clips.some((c) => c.id === id) ? e : { ...e, clips: [...e.clips, { id, trimIn: 0, trimOut: settings.seconds, caption: "", volume: 1 }] }));
          toast.success(`${id} rendered`);
        }
        else if (r.status === "failed" || !r.ok) { patch(id, { state: "failed", job: undefined, error: r.error ?? "Render failed" }); toast.error(r.error ?? "Render failed"); }
      } catch { /* keep polling */ }
    }, 8000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running?.id, running?.job]);

  const enqueue = (ids: string[]) => {
    const blocked = ids.find((id) => {
      const candidate = allShots.find((s) => s.id === id);
      return !candidate || candidate.frameState !== "approved" || !candidate.line.trim();
    });
    if (scriptState !== "approved" || blocked) { toast.error("Approve the script, frame and character dialogue before rendering."); return; }
    const fresh = ids.filter((id) => !queue.includes(id) && allShots.find((s) => s.id === id)?.state !== "active");
    fresh.forEach((id) => patch(id, { state: "queued", error: undefined }));
    setQueue((q) => [...q, ...fresh]);
  };

  const pauseGeneration = () => {
    const queuedIds = queue;
    setQueue([]);
    queuedIds.forEach((id) => patch(id, { state: "planned" }));
    if (running?.id) patch(running.id, { state: "planned", job: undefined, error: "Paused by you" });
    toast.info("Generation paused — queued and running renders stopped.");
  };

  const deck = scenes.find((s) => s.shots.some((x) => x.id === shot.id))?.shots ?? [];

  // Sync the preview video to the timeline position within the scene.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    v.volume = 1;
    if (playing) void v.play().catch(() => {}); else v.pause();
  }, [playing, shot.id]);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setTime((v) => (v + 0.25 >= DURATION ? 0 : v + 0.25)), 250);
    return () => clearInterval(t);
  }, [playing]);

  // Moving the playhead across the three-shot timeline selects that shot.
  useEffect(() => {
    const idx = Math.min(2, Math.floor(time / SHOT_SECONDS));
    const s = deck[idx];
    if (s && s.id !== selectedId) setSelectedId(s.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [time]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); setPlaying((p) => !p); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const select = (s: Shot) => { setSelectedId(s.id); setTime(s.start); };

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    const idea = draft.trim();
    if (!idea || generating || running) return;
    setGenerating("Writing the story, continuity and character dialogue…");
    try {
      const result = await planStory({ data: { idea, production, lyrics: lyrics || undefined, ownCharacter: !!characterImage } });
      if (!result.ok) { toast.error(result.error); return; }
      const plan = result.plan;
      const next: Scene[] = plan.scenes.map((scene, si) => ({
        id: `s${si + 1}`, title: `Scene ${si + 1}: ${scene.title}`, purpose: scene.purpose, location: scene.location,
        action: scene.action, continuity: scene.continuity, progress: 0,
        shots: scene.shots.map((planned, i) => ({
          id: `SHOT_${si + 1}.${i + 1}`, label: `Shot ${si + 1}.${i + 1}`, framing: planned.framing,
          camera: planned.camera, action: planned.action, image: images[(si + i) % images.length] ?? shot1,
          frameState: "missing", state: "planned", start: i * SHOT_SECONDS,
          notes: `${planned.framing} · ${planned.action}`, tags: [planned.framing.toLowerCase(), "continuity locked", "35mm"], line: planned.dialogue,
          speaker: planned.speaker,
        })),
      }));
      setPrompt(idea); setStoryTitle(plan.title); setLogline(plan.logline); setCharacterBible(plan.characterBible); setVisualBible(plan.visualBible);
      setScriptState("draft"); setScenes(next); setEdit(emptyEdit); setQueue([]); setSelectedId("SHOT_1.1"); setTime(0); setDraft("");
      toast.success("Story plan ready for your approval");
    } catch (error) { toast.error(error instanceof Error ? error.message : "The story plan could not be created."); }
    finally { setGenerating(null); }
  };

  const markScriptChanged = () => {
    if (scriptState === "approved") setScriptState("changes_requested");
    setScenes((current) => current.map((scene) => ({ ...scene, shots: scene.shots.map((item) => ({ ...item, frameState: "missing", state: "planned", video: undefined, job: undefined })) })));
  };

  const generateFrames = async (ids: string[], approvedNow = false) => {
    if ((!approvedNow && scriptState !== "approved") || generating) return;
    let previousFrame = allShots[0]?.image;
    setGenerating("Generating continuity-locked frames…");
    for (const id of ids) {
      const currentShots = scenes.flatMap((scene) => scene.shots);
      const target = currentShots.find((item) => item.id === id);
      const scene = scenes.find((item) => item.shots.some((candidate) => candidate.id === id));
      if (!target || !scene) continue;
      patch(id, { frameState: "generating", error: undefined });
      try {
        const result = await makeFrame({ data: { story: `${storyTitle}. ${logline}. ${prompt}`, characterBible, visualBible, scene: `${scene.title}. ${scene.action}`, continuity: scene.continuity, framing: target.framing, camera: target.camera, action: target.action, speaker: target.speaker, dialogue: target.line, previousFrame: id === allShots[0]?.id ? undefined : previousFrame, characterImage: characterImage || undefined } });
        patch(id, { image: result.url, frameState: "ready", frameSource: "generated" });
        previousFrame = result.url;
      } catch (error) {
        patch(id, { frameState: "failed", error: error instanceof Error ? error.message : "Frame failed" });
        toast.error(error instanceof Error ? error.message : "Frame failed");
        break;
      }
    }
    setGenerating(null);
  };

  const approveScriptAndGenerateFrames = () => {
    setScriptState("approved");
    const missing = allShots.filter((item) => item.frameState !== "approved").map((item) => item.id);
    if (missing.length) void generateFrames(missing, true);
  };

  const uploadCharacter = async (file: File) => {
    setUploadingCharacter(true);
    try {
      const result = await uploadStoreImage(file);
      if (result.error || !result.url) { toast.error(result.error ?? "Upload failed"); return; }
      setCharacterImage(result.url);
      toast.success("Your character is set — new scripts and frames will use this person");
    } finally { setUploadingCharacter(false); }
  };

  const replaceFrame = async (id: string, file: File) => {
    const result = await uploadStoreImage(file);
    if (result.error || !result.url) { toast.error(result.error ?? "Upload failed"); return; }
    patch(id, { image: result.url, frameState: "ready", frameSource: "uploaded", video: undefined, state: "planned" });
    toast.success("Replacement frame added");
  };

  // ---------- Film (movie-length) ----------
  const chapterShots = (i: number) => scenes.filter((sc) => sc.chapter === i).flatMap((sc) => sc.shots);
  const chapterStats = (i: number) => {
    const list = chapterShots(i);
    return { shots: list.length, framesApproved: list.filter((x) => x.frameState === "approved").length, rendered: list.filter((x) => x.state === "done").length, failed: list.filter((x) => x.state === "failed" || x.frameState === "failed").length };
  };
  const editorClips = allShots.map((x) => ({ ...x, chapter: scenes.find((sc) => sc.shots.includes(x))?.chapter }));

  const writeOutline = async () => {
    if (generating) return;
    setGenerating(`Writing a ${minutes}-minute film outline…`);
    try {
      const r = await planOutline({ data: { idea: filmIdea.trim(), minutes } });
      if (!r.ok) { toast.error(r.error); return; }
      setOutline({ approved: false, chapters: r.outline.chapters.map((c) => ({ ...c, written: false })) });
      setStoryTitle(r.outline.title); setLogline(r.outline.logline); setCharacterBible(r.outline.characterBible); setVisualBible(r.outline.visualBible);
      setPrompt(filmIdea.trim()); setScenes([]); setScriptState("draft"); setEdit(emptyEdit); setQueue([]);
      toast.success("Outline ready — review and approve it");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Outline failed"); }
    finally { setGenerating(null); }
  };

  const writeChapter = async (i: number) => {
    const ch = outline?.chapters[i];
    if (!outline || !ch || generating) return;
    const perChapter = (minutes * 60) / outline.chapters.length;
    const sceneCount = Math.min(12, Math.max(1, Math.round(perChapter / (3 * settings.seconds))));
    const prev = outline.chapters[i - 1];
    const lastScene = scenes.filter((sc) => sc.chapter === i - 1).at(-1);
    setGenerating(`Writing chapter ${i + 1} (${sceneCount} scenes)…`);
    try {
      const context = [
        `This is CHAPTER ${i + 1} of ${outline.chapters.length} of the film "${storyTitle}". Logline: ${logline}.`,
        `LOCKED CHARACTER BIBLE (reuse exactly, same names): ${characterBible}`,
        `LOCKED VISUAL BIBLE: ${visualBible}`,
        `Full outline: ${outline.chapters.map((c, k) => `Ch${k + 1} ${c.title}: ${c.summary}`).join(" | ")}`,
        `Write ONLY chapter ${i + 1}: ${ch.title} — ${ch.summary}. It must end with: ${ch.continuity}`,
        prev ? `It begins exactly where chapter ${i} ended: ${prev.continuity}${lastScene ? ` Last scene of chapter ${i}: ${lastScene.title} — ${lastScene.action}` : ""}` : "This is the opening chapter.",
      ].join("\n");
      const r = await planStory({ data: { idea: prompt || filmIdea, scenes: sceneCount, context, production, lyrics: lyrics || undefined, ownCharacter: !!characterImage } });
      if (!r.ok) { toast.error(r.error); return; }
      const fresh: Scene[] = r.plan.scenes.map((scene, si) => ({
        id: `c${i + 1}s${si + 1}`, chapter: i, title: `Ch ${i + 1} · Scene ${si + 1}: ${scene.title}`, purpose: scene.purpose, location: scene.location,
        action: scene.action, continuity: si === 0 && prev ? `${prev.continuity} ${scene.continuity}` : scene.continuity, progress: 0,
        shots: scene.shots.map((planned, k) => ({
          id: `SHOT_${i + 1}-${si + 1}.${k + 1}`, label: `Shot ${i + 1}-${si + 1}.${k + 1}`, framing: planned.framing,
          camera: planned.camera, action: planned.action, image: images[(si + k) % images.length] ?? shot1,
          frameState: "missing" as const, state: "planned" as const, start: k * SHOT_SECONDS,
          notes: `${planned.framing} · ${planned.action}`, tags: [planned.framing.toLowerCase(), `chapter ${i + 1}`], line: planned.dialogue, speaker: planned.speaker,
        })),
      }));
      setScenes((all) => {
        const others = all.filter((sc) => sc.chapter !== i && sc.chapter !== undefined);
        return [...others, ...fresh].sort((a, b) => (a.chapter ?? 0) - (b.chapter ?? 0));
      });
      setOutline({ ...outline, chapters: outline.chapters.map((c, k) => (k === i ? { ...c, written: true } : c)) });
      setScriptState("approved");
      toast.success(`Chapter ${i + 1} script ready — review it on the storyboard, then generate frames`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Chapter failed"); }
    finally { setGenerating(null); }
  };

  const pending = allShots.filter((s) => s.state === "queued").length;
  const active = allShots.filter((s) => s.state === "active").length;
  const rendered = allShots.filter((s) => s.state === "done").length;

  return (
    <div className="studio-shell flex min-h-screen overflow-x-hidden text-studio-fg">
      <aside className="hidden w-14 shrink-0 flex-col items-center gap-2 border-r border-studio-line bg-studio-panel py-3 md:flex">
        <Link to={isAdmin ? "/admin" : "/studio"} className="studio-mark mb-3 flex size-9 items-center justify-center font-black">K</Link>
        {sections.map(({ id, label, icon: I }) => (
          <button key={id} type="button" aria-label={label} title={label} onClick={() => setSection(id)} className={cn("flex size-9 items-center justify-center rounded-[2px] text-studio-muted hover:bg-studio-card hover:text-studio-cyan", section === id && "bg-studio-card text-studio-cyan")}>
            <I className="size-4" />
          </button>
        ))}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-2 border-b border-studio-line bg-studio-panel px-3 py-2 sm:gap-3 sm:px-4 sm:py-2.5">
          <div className="flex items-center gap-2">
            <span className="studio-mark flex size-7 items-center justify-center text-sm font-black md:hidden">K</span>
            <h1 className="text-sm font-semibold tracking-wide">KNL Studio</h1>
            <span className="hidden font-mono text-[10px] text-studio-muted sm:inline">/ project_01</span>
          </div>
          <form onSubmit={run} className="order-3 flex w-full min-w-0 items-center gap-2 rounded-[2px] border border-studio-line bg-studio-card px-2 py-1 lg:order-none lg:w-auto lg:flex-1">
            <Sparkles className="size-3.5 shrink-0 text-studio-cyan" />
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Describe a new story idea…" className="min-w-0 flex-1 bg-transparent py-1 text-xs outline-none placeholder:text-studio-muted" />
            <button type="submit" disabled={!!generating || !!running || !draft.trim()} className="studio-btn rounded-[2px] px-3 py-1 text-[11px] font-semibold disabled:opacity-40">
              {generating ? "Planning…" : running ? "Rendering" : "Plan story"}
            </button>
          </form>
          <div className="ml-auto flex items-center gap-2">
            <span className="studio-live flex max-w-[45vw] items-center gap-1.5 truncate rounded-[2px] border px-2 py-1 font-mono text-[10px]">
              <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-studio-green" /> <span className="truncate">{running ? `RENDERING ${running.id}` : "READY"}</span>
            </span>
          </div>
        </header>
        <div className="flex flex-wrap items-center gap-2 border-b border-studio-line bg-studio-bg px-3 py-2 sm:px-4">
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-studio-muted">Production</span>
          <div role="radiogroup" aria-label="Production type" className="flex flex-wrap gap-1">
            {studioProductions.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={production === p.id} title={p.hint}
                onClick={() => { setProduction(p.id); setSettings((st) => ({ ...st, aspect: p.aspect, ...(p.id === "music_video" ? { music: true, narrate: true } : {}) })); }}
                className={`rounded-[2px] border px-2 py-0.5 text-[11px] ${production === p.id ? "border-studio-cyan text-studio-cyan" : "border-studio-line text-studio-muted hover:text-studio-fg"}`}>
                {p.label}
              </button>
            ))}
          </div>
          <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.16em] text-studio-muted">Your character</span>
          {characterImage ? <img src={characterImage} alt="Your character" className="size-7 shrink-0 rounded-[2px] border border-studio-line object-cover" /> : null}
          <label className="studio-btn cursor-pointer rounded-[2px] px-2 py-0.5 text-[11px] font-semibold">
            {uploadingCharacter ? "Uploading…" : characterImage ? "Change photo" : "Upload photo"}
            <input type="file" accept="image/*" className="sr-only" disabled={uploadingCharacter} onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadCharacter(f); e.target.value = ""; }} />
          </label>
          {characterImage ? <button type="button" onClick={() => setCharacterImage("")} className="text-[11px] text-studio-muted hover:text-studio-amber">Remove</button> : null}
          {production === "music_video" ? (
            <div className="flex w-full flex-col gap-1">
              <textarea value={lyrics} onChange={(e) => setLyrics(e.target.value)} maxLength={3000} rows={3} aria-label="Song lyrics"
                placeholder="Paste your song lyrics (optional) — one line per shot. Describe the song's mood in the idea box above, then press Plan story."
                className="w-full resize-y rounded-[2px] border border-studio-line bg-studio-card p-2 text-[11px] outline-none focus:border-studio-cyan" />
              <p className="text-[10px] text-studio-muted">Tip: in Settings, set the music mood to your song's style. Your character sings each line on camera.</p>
            </div>
          ) : null}
        </div>

        {generating ? (
          <div className="flex items-center gap-2 border-b border-studio-line bg-studio-card px-3 py-1.5 font-mono text-[11px] text-studio-amber sm:px-4">
            <Loader2 className="size-3 animate-spin" /> {generating}
          </div>
        ) : null}

        <div className="grid grid-cols-4 border-b border-studio-line bg-studio-panel">
          {[
            ["01", "Script", scriptState === "approved"],
            ["02", "Frames", allShots.length > 0 && allShots.every((item) => item.frameState === "approved")],
            ["03", "Video", allShots.some((item) => item.state === "done")],
            ["04", "Edit", edit.clips.length > 0],
          ].map(([number, label, complete]) => (
            <div key={String(label)} className={cn("flex min-w-0 items-center gap-1 border-r border-studio-line px-2 py-1.5 last:border-r-0 sm:gap-2 sm:px-3 sm:py-2", complete && "bg-studio-card text-studio-green")}>
              <span className="hidden font-mono text-[9px] text-studio-muted sm:inline">{number}</span>
              <span className="truncate font-mono text-[10px] uppercase">{label}</span>
              {complete ? <Check className="ml-auto size-3" /> : null}
            </div>
          ))}
        </div>

        <nav className="sticky top-0 z-20 flex gap-1 overflow-x-auto border-b border-studio-line bg-studio-panel px-2 py-1.5 [scrollbar-width:none] md:hidden">
          {sections.map(({ id, label }) => (
            <button key={id} type="button" onClick={() => setSection(id)} className={cn("shrink-0 rounded-[2px] px-2.5 py-1.5 font-mono text-[10px] uppercase", section === id ? "bg-studio-card text-studio-cyan" : "text-studio-muted")}>{label}</button>
          ))}
        </nav>

        {section === "projects" ? <ProjectsSection projects={projectList} current={projectId} onOpen={openProject} onNew={newProject} onDelete={deleteProject} /> : null}
        {section === "library" ? (
          <div className="p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-studio-muted">Story library · {library.length} saved</p>
              <button type="button" disabled={scriptState !== "approved"} onClick={saveToLibrary} className="studio-btn flex items-center gap-1 rounded-[2px] px-3 py-1 text-[11px] font-semibold disabled:opacity-40">
                <BookMarked className="size-3" /> Save current approved story
              </button>
            </div>
            {scriptState !== "approved" ? <p className="mb-3 text-[11px] text-studio-muted">Only approved scripts can be saved. Approve the current story on the Storyboard first.</p> : null}
            {library.length === 0 ? (
              <p className="rounded-[2px] border border-studio-line bg-studio-panel p-3 text-xs text-studio-muted">No saved stories yet.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {library.map((s) => {
                  const cover = s.scenes[0]?.shots[0]?.image;
                  return (
                    <div key={s.id} className="rounded-[2px] border border-studio-line bg-studio-panel p-3">
                      {cover ? <img src={cover} alt={s.title} className="mb-2 aspect-video w-full rounded-[2px] object-cover" /> : null}
                      <p className="truncate text-sm font-semibold">{s.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-studio-muted">{s.logline || s.prompt}</p>
                      <p className="mt-2 font-mono text-[10px] text-studio-muted">{s.scenes.length} scenes · saved {new Date(s.saved).toLocaleDateString()}</p>
                      <div className="mt-2 flex gap-2">
                        <button type="button" onClick={() => useLibraryStory(s)} className="studio-btn rounded-[2px] px-2 py-0.5 text-[11px] font-semibold">Use this story</button>
                        <button type="button" aria-label="Remove from library" onClick={() => persistLibrary(library.filter((x) => x.id !== s.id))} className="rounded-[2px] border border-studio-line px-2 text-studio-muted hover:text-studio-amber"><Trash2 className="size-3" /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}
        {section === "renders" ? <RendersSection clips={allShots} /> : null}
        {section === "editor" ? <StudioEditor clips={editorClips} edit={edit} setEdit={setEdit} seconds={settings.seconds} chapters={outline?.chapters.map((c) => c.title) ?? []} /> : null}
        {section === "analytics" ? <AnalyticsSection clips={allShots} projects={projectList} seconds={settings.seconds} /> : null}
        {section === "settings" ? <SettingsSection settings={settings} setSettings={setSettings} /> : null}
        {section === "account" ? <StudioAccount /> : null}
        {section === "film" ? (
          <FilmSection minutes={minutes} setMinutes={setMinutes} idea={filmIdea} setIdea={setFilmIdea} outline={outline} setOutline={setOutline}
            busy={generating} seconds={settings.seconds} stats={chapterStats} onOutline={() => void writeOutline()} onWriteChapter={(i) => void writeChapter(i)}
            onFrames={(i) => void generateFrames(chapterShots(i).filter((x) => x.frameState !== "approved").map((x) => x.id), true)}
            onApproveFrames={(i) => chapterShots(i).filter((x) => x.frameState === "ready").forEach((x) => patch(x.id, { frameState: "approved" }))}
            onRender={(i) => enqueue(chapterShots(i).filter((x) => x.frameState === "approved" && x.state !== "done" && x.line.trim()).map((x) => x.id))}
            onOpen={(i) => { const first = chapterShots(i)[0]; if (first) { setSelectedId(first.id); setSection("storyboard"); } }} />
        ) : null}

        {section === "storyboard" ? (
        <div className="grid min-h-0 flex-1 gap-px bg-studio-line xl:grid-cols-[300px_minmax(0,1fr)_300px] lg:grid-cols-[280px_minmax(0,1fr)]">
          {/* Storyboard */}
          <section className="min-w-0 bg-studio-bg p-3 sm:p-4">
            <Label>Cinematic storyboard</Label>
            <div className="mb-4 rounded-[2px] border border-studio-line bg-studio-panel p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-studio-muted">Written production plan</p>
                <span className={cn("border px-1.5 py-0.5 font-mono text-[8px] uppercase", scriptState === "approved" ? "border-studio-green text-studio-green" : "border-studio-amber text-studio-amber")}>{scriptState.replace("_", " ")}</span>
              </div>
              <input value={storyTitle} onChange={(e) => { setStoryTitle(e.target.value); markScriptChanged(); }} aria-label="Story title" className="mb-2 w-full border-b border-studio-line bg-transparent pb-1 text-sm font-semibold outline-none focus:border-studio-cyan" />
              <textarea value={logline} onChange={(e) => { setLogline(e.target.value); markScriptChanged(); }} aria-label="Story summary" rows={2} className="w-full resize-none rounded-[2px] border border-studio-line bg-studio-card p-2 text-xs leading-relaxed outline-none focus:border-studio-cyan" placeholder="Story summary" />
              <details className="mt-2 border-t border-studio-line pt-2">
                <summary className="cursor-pointer font-mono text-[9px] uppercase text-studio-cyan">Character & visual bible</summary>
                <label className="mt-2 block font-mono text-[8px] uppercase text-studio-muted">Character identity</label>
                <textarea value={characterBible} onChange={(e) => { setCharacterBible(e.target.value); markScriptChanged(); }} rows={4} className="mt-1 w-full resize-none rounded-[2px] border border-studio-line bg-studio-card p-2 text-[11px] outline-none focus:border-studio-cyan" />
                <label className="mt-2 block font-mono text-[8px] uppercase text-studio-muted">Visual continuity</label>
                <textarea value={visualBible} onChange={(e) => { setVisualBible(e.target.value); markScriptChanged(); }} rows={3} className="mt-1 w-full resize-none rounded-[2px] border border-studio-line bg-studio-card p-2 text-[11px] outline-none focus:border-studio-cyan" />
              </details>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={approveScriptAndGenerateFrames} disabled={!characterBible.trim() || !visualBible.trim() || !!generating} className="studio-btn flex items-center gap-1 rounded-[2px] px-2 py-1 font-mono text-[10px] disabled:opacity-40"><Check className="size-3" /> Approve & generate frames</button>
                <button type="button" onClick={() => setScriptState("changes_requested")} className="rounded-[2px] border border-studio-line px-2 py-1 font-mono text-[10px] text-studio-amber">Request changes</button>
              </div>
            </div>
            <div className="space-y-4">
              {scenes.map((scene) => (
                <div key={scene.id}>
                  <div className="rounded-[2px] border border-studio-line bg-studio-card p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold">{scene.title}</p>
                      <span className="font-mono text-[10px] text-studio-muted">{scene.progress}%</span>
                    </div>
                    <div className="mt-2 h-1 bg-studio-line">
                      <div className="h-full bg-studio-cyan" style={{ width: `${scene.progress}%` }} />
                    </div>
                    <div className="mt-2 space-y-2 text-[10px] leading-relaxed text-studio-muted">
                      <label className="block"><span className="text-studio-fg">Purpose</span><textarea value={scene.purpose} onChange={(e) => { const value = e.target.value; setScenes((current) => current.map((item) => item.id === scene.id ? { ...item, purpose: value } : item)); markScriptChanged(); }} rows={2} className="mt-1 w-full resize-none border border-studio-line bg-studio-panel p-1.5 outline-none focus:border-studio-cyan" /></label>
                      <label className="block"><span className="text-studio-fg">Location & action</span><textarea value={`${scene.location}\n${scene.action}`} onChange={(e) => { const [location = "", ...action] = e.target.value.split("\n"); setScenes((current) => current.map((item) => item.id === scene.id ? { ...item, location, action: action.join("\n") } : item)); markScriptChanged(); }} rows={3} className="mt-1 w-full resize-none border border-studio-line bg-studio-panel p-1.5 outline-none focus:border-studio-cyan" /></label>
                      <label className="block"><span className="text-studio-fg">Continuity from previous scene</span><textarea value={scene.continuity} onChange={(e) => { const value = e.target.value; setScenes((current) => current.map((item) => item.id === scene.id ? { ...item, continuity: value } : item)); markScriptChanged(); }} rows={2} className="mt-1 w-full resize-none border border-studio-line bg-studio-panel p-1.5 outline-none focus:border-studio-cyan" /></label>
                    </div>
                  </div>
                  <div className="ml-3 border-l border-studio-line pl-3 pt-2">
                    {scene.shots.map((s) => (
                      <button key={s.id} type="button" onClick={() => select(s)} className={cn("relative mb-1.5 flex w-full items-center gap-2 rounded-[2px] border p-1.5 text-left before:absolute before:-left-3 before:top-1/2 before:h-px before:w-3 before:bg-studio-line", s.id === shot.id ? "border-studio-cyan bg-studio-card before:bg-studio-cyan" : "border-studio-line bg-studio-panel hover:border-studio-muted")}>
                        {s.video ? (
                          <video src={s.video} muted playsInline preload="metadata" className="h-9 w-14 shrink-0 object-cover" />
                        ) : s.frameState === "missing" ? (
                          <span className="flex h-9 w-14 shrink-0 items-center justify-center bg-studio-card font-mono text-[8px] uppercase text-studio-muted">Pending</span>
                        ) : <img src={s.image} alt="" width={1280} height={720} loading="lazy" className="h-9 w-14 shrink-0 object-cover" />}
                        <span className="min-w-0">
                          <span className="block truncate text-[11px] font-medium">{s.label}: {s.framing}</span>
                          <span className={cn("font-mono text-[9px] uppercase", s.state === "failed" || s.frameState === "failed" ? "text-studio-amber" : "text-studio-muted")}>frame {s.frameState} · video {s.state === "active" ? "rendering" : s.state}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Canvas */}
          <section className="min-w-0 bg-studio-bg p-3 sm:p-4">
            <Label>Shot generation canvas</Label>
            <div className="mb-3 grid grid-cols-3 gap-1 sm:gap-2">
              {deck.map((s) => (
                <button key={s.id} type="button" onClick={() => select(s)} className={cn("relative overflow-hidden rounded-[2px] border text-left", s.id === shot.id ? "border-studio-cyan studio-glow" : "border-studio-line")}>
                  {s.video ? (
                    <video src={s.video} muted loop playsInline autoPlay className="aspect-video w-full object-cover" />
                  ) : s.frameState === "missing" ? (
                    <span className="flex aspect-video w-full items-center justify-center bg-studio-panel font-mono text-[9px] uppercase text-studio-muted">Frame pending</span>
                  ) : <img src={s.image} alt={s.label} width={1280} height={720} loading="lazy" className={cn("aspect-video w-full object-cover", (s.state === "queued" || s.state === "active" || s.frameState === "generating") && "opacity-40")} />}
                  {s.state === "active" || s.state === "queued" || s.frameState === "generating" ? (
                    <span className="absolute inset-0 flex items-center justify-center gap-1 font-mono text-[10px] text-studio-amber"><Loader2 className="size-3 animate-spin" /> {s.frameState === "generating" ? "Creating frame…" : s.state === "active" ? "Rendering…" : "Queued"}</span>
                  ) : null}
                  <span className="absolute left-1 top-1 bg-studio-bg/80 px-1 font-mono text-[9px]">{s.id}</span>
                  <span className="absolute bottom-1 right-1 bg-studio-bg/80 px-1 font-mono text-[9px] uppercase text-studio-muted">{s.framing}</span>
                </button>
              ))}
            </div>

            <div className="relative overflow-hidden rounded-[2px] border border-studio-line bg-studio-panel">
              {shot.video ? (
                <video key={shot.video} ref={videoRef} src={shot.video} controls loop playsInline autoPlay={playing} className="aspect-video w-full object-cover" />
              ) : shot.frameState === "missing" ? (
                <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-studio-panel text-studio-muted">
                  <ImagePlus className="size-6" />
                  <span className="font-mono text-[10px] uppercase">Approve the script to generate this frame</span>
                </div>
              ) : <img src={shot.image} alt={shot.label} width={1280} height={720} className="aspect-video w-full object-cover" />}
              <div className="absolute left-2 top-2 flex gap-1 font-mono text-[10px]">
                <span className="bg-studio-bg/80 px-1.5 py-0.5 text-studio-cyan">{shot.id}</span>
                <span className="bg-studio-bg/80 px-1.5 py-0.5">16:9</span>
                <span className="bg-studio-bg/80 px-1.5 py-0.5">{shot.video ? "RENDERED" : shot.frameState === "missing" ? "FRAME PENDING" : "REFERENCE FRAME"}</span>
              </div>
              <p className="absolute bottom-2 left-2 right-2 truncate bg-studio-bg/80 px-2 py-1 text-[11px]">{shot.error ? `Failed: ${shot.error}` : shot.notes}</p>
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5 sm:gap-2 [&>button]:py-1.5 sm:[&>button]:py-1">
              <button type="button" disabled={scriptState !== "approved" || !!generating} onClick={() => void generateFrames(allShots.filter((item) => item.frameState !== "approved").map((item) => item.id))} className="studio-btn flex items-center gap-1 rounded-[2px] px-3 py-1 text-[11px] font-semibold disabled:opacity-40">
                <FileText className="size-3" /> Generate all missing frames
              </button>
              <button type="button" disabled={scriptState !== "approved" || shot.frameState === "generating"} onClick={() => void generateFrames([shot.id])} className="rounded-[2px] border border-studio-cyan px-3 py-1 text-[11px] text-studio-cyan disabled:opacity-40">
                {shot.frameState === "missing" ? "Generate reference frame" : "Regenerate frame"}
              </button>
              <label className="cursor-pointer rounded-[2px] border border-studio-line px-3 py-1 text-[11px] hover:border-studio-cyan">
                <ImagePlus className="mr-1 inline size-3" /> Replace frame
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) void replaceFrame(shot.id, file); e.currentTarget.value = ""; }} />
              </label>
              <button type="button" disabled={shot.frameState !== "ready"} onClick={() => patch(shot.id, { frameState: "approved" })} className="rounded-[2px] border border-studio-green px-3 py-1 text-[11px] text-studio-green disabled:opacity-40">
                {shot.frameState === "approved" ? "Frame approved" : "Approve frame"}
              </button>
              <button type="button" disabled={shot.state === "active" || shot.state === "queued" || shot.frameState !== "approved" || !shot.line.trim()} onClick={() => enqueue([shot.id])} className="studio-btn rounded-[2px] px-3 py-1 text-[11px] font-semibold disabled:opacity-40">
                {shot.video ? "Re-render this shot" : "Render this shot"}
              </button>
              <button type="button" disabled={!deck.every((item) => item.frameState === "approved" && item.line.trim())} onClick={() => enqueue(deck.filter((s) => !s.video).map((s) => s.id))} className="rounded-[2px] border border-studio-line px-3 py-1 text-[11px] hover:border-studio-cyan disabled:opacity-40">
                Render missing shots in scene
              </button>
              <button type="button" disabled={queue.length === 0 && !running?.job} onClick={pauseGeneration} className="rounded-[2px] border border-studio-amber px-3 py-1 text-[11px] text-studio-amber hover:bg-studio-amber/10 disabled:opacity-40">
                <Pause className="mr-1 inline size-3" /> Pause generation
              </button>
              <span className="w-full self-center font-mono text-[10px] text-studio-muted sm:w-auto">Approve script → frame → character dialogue before each real {settings.seconds}s render.</span>
            </div>

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <Panel title="Analyzer reference">
                <div className="grid grid-cols-3 gap-1">
                  {references.map((r) => (
                    <button key={r.id} type="button" title={r.label} onClick={() => setRef(r.id)} className={cn("overflow-hidden rounded-[2px] border", ref === r.id ? "border-studio-cyan" : "border-studio-line opacity-60")}>
                      <img src={r.image} alt={r.label} width={1280} height={720} loading="lazy" className="aspect-video w-full object-cover" />
                    </button>
                  ))}
                </div>
                <p className="mt-1 truncate text-[10px] text-studio-muted">{references.find((r) => r.id === ref)?.label}</p>
              </Panel>
              <Panel title="Temporal consistency">
                <button type="button" onClick={() => setLock((l) => !l)} className={cn("w-full rounded-[2px] border px-2 py-1.5 font-mono text-[11px]", lock ? "border-studio-green text-studio-green" : "border-studio-amber text-studio-amber")}>
                  {lock ? <Lock className="mr-1 inline size-3" /> : <Unlock className="mr-1 inline size-3" />} {lock ? "LOCKED" : "UNLOCKED"}
                </button>
              </Panel>
            </div>

            <div className="mt-3 rounded-[2px] border border-studio-line bg-studio-panel p-3">
              <div className="mb-2 flex items-center gap-3">
                <button type="button" aria-label={playing ? "Pause" : "Play"} onClick={() => setPlaying((p) => !p)} className="studio-btn flex size-7 items-center justify-center rounded-[2px]">
                  {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                </button>
                <span className="font-mono text-xs tabular-nums">{tc(time)} / {tc(DURATION)}</span>
                <div className="ml-auto flex flex-wrap gap-1">
                  {shot.tags.map((t) => <span key={t} className="border border-studio-line px-1.5 font-mono text-[9px] uppercase text-studio-muted">{t}</span>)}
                </div>
              </div>
              <input type="range" min={0} max={DURATION} step={0.25} value={time} onChange={(e) => setTime(Number(e.target.value))} aria-label="Timeline" className="studio-range w-full" />
              <div className="mt-2 grid grid-cols-3 gap-1">
                {deck.map((s) => (
                  <button key={s.id} type="button" onClick={() => select(s)} className={cn("relative overflow-hidden rounded-[2px] border", s.id === shot.id ? "border-studio-cyan" : "border-studio-line")}>
                    {s.video ? (
                      <video src={s.video} muted playsInline preload="metadata" className="aspect-[32/9] w-full object-cover" />
                    ) : s.frameState === "missing" ? (
                      <span className="flex aspect-[32/9] w-full items-center justify-center bg-studio-card font-mono text-[8px] uppercase text-studio-muted">Pending</span>
                    ) : <img src={s.image} alt="" width={1280} height={720} loading="lazy" className="aspect-[32/9] w-full object-cover opacity-70" />}
                    <span className="absolute bottom-0 left-0 bg-studio-bg/80 px-1 font-mono text-[8px]">{s.start}s · {s.framing}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Hub */}
          <section className="min-w-0 bg-studio-bg p-3 sm:p-4 lg:col-span-2 xl:col-span-1">
            <Label>Render & monetization hub</Label>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">
              <Panel title="Engine telemetry">
                <p className="font-mono text-[11px]"><span className="text-studio-green">● {running ? "RENDERING" : "READY"}</span></p>
                <div className="mt-2 grid grid-cols-3 gap-1 font-mono">
                  <Stat k="Active" v={String(active)} />
                  <Stat k="Queued" v={String(pending)} />
                  <Stat k="Done" v={`${rendered}/9`} />
                </div>
              </Panel>
              <Panel title="Sound">
                <p className="text-[11px]">{settings.narrate ? `Character delivery: ${settings.voice}` : "No character dialogue"}</p>
                <p className="mt-1 text-[11px] text-studio-muted">{settings.music ? `Music: ${settings.musicMood}` : "No music"}</p>
                <button type="button" onClick={() => setSection("settings")} className="mt-2 font-mono text-[10px] text-studio-cyan">Change sound →</button>
              </Panel>
              <Panel title="Character dialogue for this shot">
                <label className="mb-1 block font-mono text-[8px] uppercase text-studio-muted">Visible speaker</label>
                <input maxLength={120} value={shot.speaker} onChange={(e) => { patch(shot.id, { speaker: e.target.value, video: undefined, state: "planned" }); if (scriptState === "approved") setScriptState("changes_requested"); }} className="mb-2 w-full rounded-[2px] border border-studio-line bg-studio-card p-1.5 text-[11px] outline-none focus:border-studio-cyan" />
                <textarea rows={3} maxLength={280} value={shot.line} onChange={(e) => { patch(shot.id, { line: e.target.value, video: undefined, state: "planned" }); if (scriptState === "approved") setScriptState("changes_requested"); }} className="w-full rounded-[2px] border border-studio-line bg-studio-card p-1.5 text-[11px] outline-none focus:border-studio-cyan" />
                <p className="mt-1 font-mono text-[9px] text-studio-muted">The visible character speaks this exact line naturally, with synchronized mouth movement.</p>
              </Panel>
              <Panel title="Shot direction">
                <label className="font-mono text-[8px] uppercase text-studio-muted">Camera view</label>
                <input value={shot.framing} onChange={(e) => { patch(shot.id, { framing: e.target.value, frameState: "missing", video: undefined, state: "planned" }); markScriptChanged(); }} className="mt-1 w-full rounded-[2px] border border-studio-line bg-studio-card p-1.5 text-[11px] outline-none focus:border-studio-cyan" />
                <label className="mt-2 block font-mono text-[8px] uppercase text-studio-muted">Camera movement</label>
                <input value={shot.camera} onChange={(e) => { patch(shot.id, { camera: e.target.value, frameState: "missing", video: undefined, state: "planned" }); markScriptChanged(); }} className="mt-1 w-full rounded-[2px] border border-studio-line bg-studio-card p-1.5 text-[11px] outline-none focus:border-studio-cyan" />
                <label className="mt-2 block font-mono text-[8px] uppercase text-studio-muted">Visible action</label>
                <textarea rows={3} value={shot.action} onChange={(e) => { patch(shot.id, { action: e.target.value, frameState: "missing", video: undefined, state: "planned" }); markScriptChanged(); }} className="mt-1 w-full rounded-[2px] border border-studio-line bg-studio-card p-1.5 text-[11px] outline-none focus:border-studio-cyan" />
              </Panel>
              <Panel title="Social syndication">
                <div className="flex flex-wrap gap-1">
                  {["YouTube", "TikTok", "Instagram", "Facebook"].map((c) => <span key={c} className="border border-studio-line px-2 py-0.5 font-mono text-[10px]">{c}</span>)}
                </div>
              </Panel>
              <Panel title="Client approval">
                <div className="space-y-1.5">
                  {Object.entries(approvals).map(([name, ok]) => (
                    <div key={name} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-xs"><span className="flex size-6 items-center justify-center rounded-full bg-studio-card font-mono text-[9px]">{name.slice(-1)}</span>{name}</span>
                      <button type="button" onClick={() => setApprovals((a) => ({ ...a, [name]: !a[name] }))} className={cn("rounded-[2px] border px-2 py-0.5 font-mono text-[9px] uppercase", ok ? "border-studio-green text-studio-green" : "border-studio-amber text-studio-amber")}>
                        {ok ? "Approved" : "Pending review"}
                      </button>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          </section>
        </div>
        ) : null}
      </div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.18em] text-studio-muted">{children}</p>;
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[2px] border border-studio-line bg-studio-panel p-3">
      <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-studio-muted">{title}</p>
      {children}
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="border border-studio-line bg-studio-card p-1.5">
      <p className="text-[8px] uppercase text-studio-muted">{k}</p>
      <p className="text-sm tabular-nums">{v}</p>
    </div>
  );
}
