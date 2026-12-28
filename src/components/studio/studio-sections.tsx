import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Download, Music, Pause, Play, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export interface StudioClip { id: string; label: string; framing: string; video?: string | undefined; state: string; line?: string | undefined }
export interface StudioSettings { narrate: boolean; voice: string; music: boolean; musicMood: string; aspect: "16:9" | "9:16"; seconds: number }
export interface EditClip { id: string; trimIn: number; trimOut: number; caption: string; volume: number }
export interface StudioEdit { clips: EditClip[]; musicVolume: number; timeline?: unknown; uploads?: { id: string; label: string; video: string }[] }
export interface StudioProject { id: string; name: string; prompt: string; updated: number; rendered: number }

export const defaultSettings: StudioSettings = {
  narrate: true,
  voice: "Natural Ghanaian English, warm and conversational",
  music: true,
  musicMood: "Uplifting cinematic afrobeat, soft under the voice",
  aspect: "16:9",
  seconds: 6,
};

const box = "rounded-[2px] border border-studio-line bg-studio-panel p-3";
const lbl = "mb-1 block font-mono text-[9px] uppercase tracking-[0.16em] text-studio-muted";
const inp = "w-full rounded-[2px] border border-studio-line bg-studio-card px-2 py-1.5 text-xs outline-none focus:border-studio-cyan";

/* ---------------- Projects ---------------- */
export function ProjectsSection({ projects, current, onOpen, onNew, onDelete }: {
  projects: StudioProject[]; current: string; onOpen: (id: string) => void; onNew: () => void; onDelete: (id: string) => void;
}) {
  return (
    <div className="p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-studio-muted">Projects</p>
        <button type="button" onClick={onNew} className="studio-btn flex items-center gap-1 rounded-[2px] px-3 py-1 text-[11px] font-semibold"><Plus className="size-3" /> New project</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {projects.map((p) => (
          <div key={p.id} className={cn(box, p.id === current && "border-studio-cyan")}>
            <p className="truncate text-sm font-semibold">{p.name}</p>
            <p className="mt-1 line-clamp-2 text-xs text-studio-muted">{p.prompt}</p>
            <p className="mt-2 font-mono text-[10px] text-studio-muted">{p.rendered}/9 shots · {new Date(p.updated).toLocaleString()}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => onOpen(p.id)} className="studio-btn rounded-[2px] px-2 py-0.5 text-[11px]">{p.id === current ? "Open (current)" : "Open"}</button>
              {projects.length > 1 ? (
                <button type="button" aria-label="Delete project" onClick={() => onDelete(p.id)} className="rounded-[2px] border border-studio-line px-2 text-studio-muted hover:text-studio-amber"><Trash2 className="size-3" /></button>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Merge helper ---------------- */
export interface MergeItem { src: string; trimIn: number; trimOut: number; caption: string; volume: number }

export async function mergeAndDownload(items: MergeItem[], musicUrl: string | null = null, musicVolume = 0.3) {
  if (!items.length) { toast.error("No rendered shots to merge yet."); return; }
  const toastId = toast.loading(`Merging ${items.length} shots… keep this tab open`);
  const blobUrls: string[] = [];
  try {
    // Load each clip locally first so the browser allows recording it.
    for (const it of items) {
      // Load from this site's own address so the browser doesn't block it (links may point at the custom domain).
      let src = it.src;
      try {
        const u = new URL(it.src, window.location.origin);
        if (u.pathname.startsWith("/api/public/marketing-media/")) src = u.pathname + u.search;
      } catch { /* keep original */ }
      const res = await fetch(src).catch(() => { throw new Error("Could not load a rendered shot — please re-render it."); });
      if (!res.ok) throw new Error("Could not load a rendered shot");
      blobUrls.push(URL.createObjectURL(await res.blob()));
    }
    const canvas = document.createElement("canvas");
    canvas.width = 1280; canvas.height = 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    const ac = new AudioContext();
    await ac.resume().catch(() => {});
    const dest = ac.createMediaStreamDestination();
    const stream = canvas.captureStream(30);
    const track = dest.stream.getAudioTracks()[0];
    if (track) stream.addTrack(track);
    const mime = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "video/webm";
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const stopped = new Promise<void>((r) => { rec.onstop = () => r(); });
    rec.start(250);

    let musicEl: HTMLAudioElement | null = null;
    if (musicUrl) {
      musicEl = new Audio(musicUrl);
      musicEl.loop = true;
      const g = ac.createGain(); g.gain.value = musicVolume;
      ac.createMediaElementSource(musicEl).connect(g).connect(dest);
      await musicEl.play().catch(() => {});
    }

    for (let i = 0; i < items.length; i++) {
      const clip = items[i]!;
      const v = document.createElement("video");
      v.src = blobUrls[i]!;
      v.playsInline = true;
      await new Promise<void>((r) => { v.onloadedmetadata = () => r(); v.onerror = () => r(); });
      const vg = ac.createGain(); vg.gain.value = clip.volume;
      const vSrc = ac.createMediaElementSource(v);
      vSrc.connect(vg).connect(dest);
      v.currentTime = clip.trimIn;
      await v.play().catch(() => {});
      await new Promise<void>((r) => {
        const draw = () => {
          const vw = v.videoWidth || 1280, vh = v.videoHeight || 720;
          const s = Math.min(canvas.width / vw, canvas.height / vh);
          const dw = vw * s, dh = vh * s;
          ctx.fillStyle = "#000";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(v, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
          if (clip.caption) {
            ctx.font = "600 28px sans-serif";
            ctx.textAlign = "center";
            const tw = ctx.measureText(clip.caption).width;
            ctx.fillStyle = "rgba(0,0,0,0.7)";
            ctx.fillRect((canvas.width - tw) / 2 - 16, canvas.height - 96, tw + 32, 44);
            ctx.fillStyle = "#fff";
            ctx.fillText(clip.caption, canvas.width / 2, canvas.height - 66);
          }
          if (v.currentTime >= clip.trimOut || v.ended) { r(); return; }
          requestAnimationFrame(draw);
        };
        draw();
      });
      v.pause();
      vSrc.disconnect();
    }

    rec.stop();
    await stopped;
    musicEl?.pause();
    void ac.close().catch(() => {});
    const type = rec.mimeType || "video/webm";
    const blob = new Blob(chunks, { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `knl-studio-final.${type.includes("mp4") ? "mp4" : "webm"}`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toast.success("Final video downloaded", { id: toastId });
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Merge failed", { id: toastId });
  } finally {
    blobUrls.forEach((u) => URL.revokeObjectURL(u));
  }
}

/* ---------------- Renders library ---------------- */
export function RendersSection({ clips }: { clips: StudioClip[] }) {
  const done = clips.filter((c) => c.video);
  const [busy, setBusy] = useState(false);
  const mergeAll = async () => {
    setBusy(true);
    try { await mergeAndDownload(done.map((c) => ({ src: c.video!, trimIn: 0, trimOut: 99, caption: "", volume: 1 }))); }
    finally { setBusy(false); }
  };
  return (
    <div className="p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-studio-muted">Renders · {done.length} finished</p>
        <button type="button" disabled={!done.length || busy} onClick={() => void mergeAll()} className="studio-btn flex items-center gap-1 rounded-[2px] px-3 py-1 text-[11px] font-semibold disabled:opacity-40">
          <Download className="size-3" /> {busy ? "Merging… keep this tab open" : "Merge all shots & download"}
        </button>
      </div>
      {done.length === 0 ? (
        <p className={cn(box, "text-xs text-studio-muted")}>No finished shots yet. Press Generate or "Render this shot" on the storyboard.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {done.map((c) => (
            <div key={c.id} className={box}>
              <video src={c.video} controls playsInline preload="metadata" className="aspect-video w-full bg-studio-bg object-cover" />
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="truncate text-xs">{c.label} · {c.framing}</span>
                <a href={c.video} download className="flex items-center gap-1 font-mono text-[10px] text-studio-cyan"><Download className="size-3" /> MP4</a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Analytics ---------------- */
export function AnalyticsSection({ clips, projects, seconds }: { clips: StudioClip[]; projects: StudioProject[]; seconds: number }) {
  const done = clips.filter((c) => c.state === "done").length;
  const failed = clips.filter((c) => c.state === "failed").length;
  const stats = [
    ["Projects", String(projects.length)],
    ["Shots rendered", `${done}/${clips.length}`],
    ["Footage", `${done * seconds}s`],
    ["Failed renders", String(failed)],
    ["Success rate", done + failed ? `${Math.round((done / (done + failed)) * 100)}%` : "—"],
  ];
  return (
    <div className="p-3 sm:p-4">
      <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.18em] text-studio-muted">Production analytics (this project)</p>
      <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {stats.map(([k, v]) => (
          <div key={k} className={box}><span className={lbl}>{k}</span><p className="font-mono text-xl tabular-nums">{v}</p></div>
        ))}
      </div>
      <p className="mt-3 text-xs text-studio-muted">Views and earnings appear here once finished videos are posted through the marketing engine.</p>
    </div>
  );
}

/* ---------------- Settings ---------------- */
export function SettingsSection({ settings, setSettings }: { settings: StudioSettings; setSettings: (s: StudioSettings) => void }) {
  const set = <K extends keyof StudioSettings>(k: K, v: StudioSettings[K]) => setSettings({ ...settings, [k]: v });
  return (
    <div className="max-w-2xl space-y-3 p-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-studio-muted">Sound & render settings</p>
      <div className={box}>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={settings.narrate} onChange={(e) => set("narrate", e.target.checked)} /> On-camera character dialogue</label>
        <label className="mt-2 block"><span className={lbl}>Character delivery</span><input value={settings.voice} maxLength={100} onChange={(e) => set("voice", e.target.value)} className={inp} /></label>
      </div>
      <div className={box}>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={settings.music} onChange={(e) => set("music", e.target.checked)} /> Background music</label>
        <label className="mt-2 block"><span className={lbl}>Music mood</span><input value={settings.musicMood} maxLength={100} onChange={(e) => set("musicMood", e.target.value)} className={inp} /></label>
      </div>
      <div className={cn(box, "grid grid-cols-2 gap-3")}>
        <label><span className={lbl}>Shape</span>
          <select value={settings.aspect} onChange={(e) => set("aspect", e.target.value as StudioSettings["aspect"])} className={inp}>
            <option value="16:9">Landscape 16:9</option><option value="9:16">Vertical 9:16</option>
          </select></label>
        <label><span className={lbl}>Shot length</span>
          <select value={settings.seconds} onChange={(e) => set("seconds", Number(e.target.value))} className={inp}>
            {[4, 6, 8].map((s) => <option key={s} value={s}>{s} seconds</option>)}
          </select></label>
      </div>
      <p className="text-[11px] text-studio-muted">Changes apply to the next shots you render. Longer shots use more AI credits.</p>
    </div>
  );
}
