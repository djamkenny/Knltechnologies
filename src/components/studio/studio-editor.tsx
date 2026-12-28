import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Copy, Download, Music, Pause, Play, Redo2, Scissors, Square, Trash2, Type, Undo2, Volume2, VolumeX, Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  clipLength, emptyTimeline, layout, newVClip, playTimeline, totalLength, uid,
  type AudioItem, type ColorPreset, type PlayHandle, type TextItem, type Timeline, type TrackId, type Transition, type VClip,
} from "@/lib/studio-timeline";
import { uploadOwnMedia } from "@/lib/store-upload";
import { YouTubeAudioImport } from "@/components/studio/youtube-audio-import";
import type { ImportedStudioAudio } from "@/lib/studio-audio.functions";
import type { StudioClip, StudioEdit } from "@/components/studio/studio-sections";

const box = "rounded-[2px] border border-studio-line bg-studio-panel p-3";
const lbl = "mb-1 block font-mono text-[9px] uppercase tracking-[0.16em] text-studio-muted";
const inp = "w-full rounded-[2px] border border-studio-line bg-studio-card px-2 py-1 text-xs outline-none focus:border-studio-cyan";
const tbtn = "flex items-center gap-1 rounded-[2px] border border-studio-line px-2 py-1 text-[11px] hover:border-studio-cyan disabled:opacity-40";
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(1).padStart(4, "0")}`;

type Sel = { kind: "video" | "text" | "audio"; id: string } | null;

/** Upgrade the older simple edit list into the multi-track timeline. */
function initialTimeline(edit: StudioEdit, clips: StudioClip[], seconds: number): Timeline {
  if (edit.timeline) return { ...emptyTimeline(), ...(edit.timeline as Timeline) };
  const tl = emptyTimeline();
  tl.video = edit.clips.filter((c) => clips.some((x) => x.id === c.id && x.video)).map((c) => ({
    ...newVClip(c.id, clips.find((x) => x.id === c.id)?.label ?? c.id, seconds), trimIn: c.trimIn, trimOut: c.trimOut, volume: c.volume,
  }));
  let t = 0;
  for (const c of tl.video) {
    const caption = edit.clips.find((e) => e.id === c.shotId)?.caption;
    if (caption) tl.text.push({ id: uid("t"), text: caption, start: t, duration: clipLength(c), style: "caption", color: "#ffffff", size: 28, pos: "bottom", fade: 0.3 });
    t += clipLength(c);
  }
  tl.trackVolume.music = edit.musicVolume;
  return tl;
}

export function StudioEditor({ clips: baseClips, edit, setEdit, seconds, chapters }: {
  clips: (StudioClip & { chapter?: number | undefined })[]; edit: StudioEdit; setEdit: (e: StudioEdit) => void; seconds: number; chapters: string[];
}) {
  const [uploads, setUploads] = useState(edit.uploads ?? []);
  const [uploading, setUploading] = useState(false);
  const clips = useMemo<(StudioClip & { chapter?: number | undefined })[]>(() => [
    ...baseClips,
    ...uploads.map((u) => ({ id: u.id, label: u.label, framing: "Your footage", video: u.video, state: "done" })),
  ], [baseClips, uploads]);
  const addFootage = async (file: File) => {
    if (!file.type.startsWith("video/")) { toast.error("Choose a video file (mp4, webm, mov)."); return; }
    setUploading(true);
    const r = await uploadOwnMedia(file);
    setUploading(false);
    if (r.error || !r.url) { toast.error(r.error ?? "Upload failed"); return; }
    setUploads((u) => [...u, { id: uid("up"), label: file.name.replace(/\.[^.]+$/, "").slice(0, 40) || "My footage", video: r.url }]);
    toast.success("Footage added — find it under your shots.");
  };
  const [tl, setTl] = useState<Timeline>(() => initialTimeline(edit, clips, seconds));
  const [past, setPast] = useState<Timeline[]>([]);
  const [future, setFuture] = useState<Timeline[]>([]);
  const [sel, setSel] = useState<Sel>(null);
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(24);
  const [exportScope, setExportScope] = useState<string>("all");
  const [exporting, setExporting] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<PlayHandle | null>(null);

  const srcFor = useCallback((id: string) => clips.find((c) => c.id === id)?.video, [clips]);
  const lay = useMemo(() => layout(tl.video), [tl.video]);
  const total = totalLength(tl);
  const available = clips.filter((c) => c.video);

  // Persist into the project (debounced by the parent save).
  useEffect(() => { setEdit({ ...edit, timeline: tl, uploads }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tl, uploads]);

  const commit = (next: Timeline) => { setPast((p) => [...p.slice(-60), tl]); setFuture([]); setTl(next); };
  const undo = () => { const p = past.at(-1); if (!p) return; setFuture((f) => [tl, ...f]); setPast(past.slice(0, -1)); setTl(p); };
  const redo = () => { const f = future[0]; if (!f) return; setPast((p) => [...p, tl]); setFuture(future.slice(1)); setTl(f); };

  const patchV = (id: string, p: Partial<VClip>) => commit({ ...tl, video: tl.video.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  const patchT = (id: string, p: Partial<TextItem>) => commit({ ...tl, text: tl.text.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  const patchA = (id: string, p: Partial<AudioItem>) => commit({ ...tl, audio: tl.audio.map((c) => (c.id === id ? { ...c, ...p } : c)) });

  const addShot = (c: StudioClip & { chapter?: number | undefined }) => commit({ ...tl, video: [...tl.video, newVClip(c.id, c.label, seconds, c.chapter)] });
  const addAll = () => commit({ ...tl, video: [...tl.video, ...available.filter((c) => !tl.video.some((v) => v.shotId === c.id)).map((c) => newVClip(c.id, c.label, seconds, c.chapter))] });

  const split = () => {
    const hit = lay.find((l) => playhead > l.start + 0.1 && playhead < l.end - 0.1);
    if (!hit) { toast.info("Move the playhead over a video clip to split it."); return; }
    const at = hit.clip.trimIn + (playhead - hit.start) * hit.clip.speed;
    const a = { ...hit.clip, trimOut: at, fadeOut: 0 };
    const b = { ...hit.clip, id: uid("v"), trimIn: at, transition: "cut" as Transition, fadeIn: 0 };
    const i = tl.video.findIndex((c) => c.id === hit.clip.id);
    const video = [...tl.video]; video.splice(i, 1, a, b);
    commit({ ...tl, video }); setSel({ kind: "video", id: b.id });
  };
  const remove = () => {
    if (!sel) return;
    if (sel.kind === "video") commit({ ...tl, video: tl.video.filter((c) => c.id !== sel.id) });
    if (sel.kind === "text") commit({ ...tl, text: tl.text.filter((c) => c.id !== sel.id) });
    if (sel.kind === "audio") commit({ ...tl, audio: tl.audio.filter((c) => c.id !== sel.id) });
    setSel(null);
  };
  const duplicate = () => {
    if (sel?.kind !== "video") return;
    const i = tl.video.findIndex((c) => c.id === sel.id); const c = tl.video[i]; if (!c) return;
    const video = [...tl.video]; video.splice(i + 1, 0, { ...c, id: uid("v") }); commit({ ...tl, video });
  };
  const moveVideo = (from: number, to: number) => {
    if (from === to) return;
    const video = [...tl.video]; const [c] = video.splice(from, 1); video.splice(to, 0, c!); commit({ ...tl, video });
  };
  const addText = (style: TextItem["style"]) => {
    const item: TextItem = { id: uid("t"), text: style === "title" ? "Title" : style === "lower" ? "Name · Role" : "Caption", start: playhead, duration: 3, style, color: "#ffffff", size: style === "title" ? 56 : 28, pos: style === "title" ? "center" : "bottom", fade: 0.4 };
    commit({ ...tl, text: [...tl.text, item] }); setSel({ kind: "text", id: item.id });
  };
  const addAudio = (file: File, track: AudioItem["track"]) => {
    const url = URL.createObjectURL(file);
    const a = new Audio(url);
    a.onloadedmetadata = () => {
      const item: AudioItem = { id: uid("a"), name: file.name, url, track, start: track === "music" ? 0 : playhead, duration: Math.min(a.duration || 30, track === "music" ? Math.max(total, 10) : a.duration || 5), volume: 1, fadeIn: track === "music" ? 1 : 0, fadeOut: track === "music" ? 2 : 0, source: "upload" };
      commit({ ...tl, audio: [...tl.audio, item] }); setSel({ kind: "audio", id: item.id });
    };
  };
  const addImportedAudio = (audio: ImportedStudioAudio) => {
    const item: AudioItem = {
      id: uid("a"), name: audio.name, url: audio.url, track: "music", start: 0,
      duration: Math.min(audio.duration, Math.max(total, 10)), volume: 1, fadeIn: 1, fadeOut: 2,
      source: "youtube", sourceUrl: audio.sourceUrl, author: audio.author, mimeType: audio.mimeType,
    };
    commit({ ...tl, audio: [...tl.audio, item] });
    setSel({ kind: "audio", id: item.id });
  };

  // Snapping: playhead jumps to the nearest clip edge within 0.3s.
  const snap = (t: number) => {
    const edges = [0, ...lay.flatMap((l) => [l.start, l.end]), ...tl.text.flatMap((x) => [x.start, x.start + x.duration])];
    const near = edges.find((e) => Math.abs(e - t) < 0.3);
    return Math.max(0, near ?? t);
  };

  const stopPlay = () => { handle.current?.stop(); handle.current = null; setPlaying(false); };
  const play = () => {
    if (playing) return stopPlay();
    if (!canvasRef.current || !tl.video.length) return;
    setPlaying(true);
    const h = playTimeline({ canvas: canvasRef.current, tl, srcFor, from: playhead >= total - 0.1 ? 0 : playhead, onTime: setPlayhead });
    handle.current = h;
    h.done.catch((e: Error) => toast.error(e.message)).finally(() => { if (handle.current === h) { handle.current = null; setPlaying(false); } });
  };

  const exportVideo = async () => {
    if (!tl.video.length) { toast.error("Add clips to the timeline first."); return; }
    stopPlay();
    const canvas = document.createElement("canvas"); canvas.width = 1280; canvas.height = 720;
    const scoped: Timeline = exportScope === "all" ? tl : (() => {
      const ch = Number(exportScope);
      const video = tl.video.filter((c) => c.chapter === ch);
      const startT = lay.find((l) => l.clip.chapter === ch)?.start ?? 0;
      const len = layout(video).at(-1)?.end ?? 0;
      return { ...tl, video, text: tl.text.filter((x) => x.start >= startT && x.start < startT + len).map((x) => ({ ...x, start: x.start - startT })), audio: tl.audio.map((a) => ({ ...a, start: a.start - startT })).filter((a) => a.start + a.duration > 0) };
    })();
    if (!scoped.video.length) { toast.error("That chapter has no clips on the timeline."); return; }
    const len = totalLength(scoped);
    setExporting("Starting…");
    const id = toast.loading(`Exporting ${fmt(len)} — keep this tab open and visible`);
    try {
      await playTimeline({
        canvas, tl: scoped, srcFor, record: true,
        onTime: (t) => setExporting(`${Math.min(100, Math.round((t / len) * 100))}%`),
        onRecorded: (blob, mime) => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = `knl-studio-${exportScope === "all" ? "film" : `chapter-${Number(exportScope) + 1}`}.${mime.includes("mp4") ? "mp4" : "webm"}`;
          document.body.appendChild(a); a.click(); a.remove();
        },
      }).done;
      toast.success("Export downloaded", { id });
    } catch (e) {
      toast.error((e as Error).message, { id });
    } finally { setExporting(null); }
  };

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === "Space") { e.preventDefault(); play(); }
      else if (e.key === "s" || e.key === "S") split();
      else if (e.key === "Delete" || e.key === "Backspace") remove();
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => () => handle.current?.stop(), []);

  // Draw a still preview at the playhead when paused.
  useEffect(() => {
    if (playing || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d"); if (!ctx) return;
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = "#64748b"; ctx.font = "500 22px system-ui"; ctx.textAlign = "center";
    ctx.fillText(tl.video.length ? "Press Play (space) to preview the edit" : "Add rendered shots to the timeline", 640, 360);
  }, [playing, tl.video.length]);

  // Trim by dragging clip edges.
  const dragTrim = (e: React.PointerEvent, c: VClip, edge: "in" | "out") => {
    e.stopPropagation(); e.preventDefault();
    const x0 = e.clientX, start = { ...c };
    const move = (ev: PointerEvent) => {
      const d = ((ev.clientX - x0) / zoom) * c.speed;
      setTl((cur) => ({ ...cur, video: cur.video.map((v) => v.id !== c.id ? v : edge === "in"
        ? { ...v, trimIn: Math.min(Math.max(0, start.trimIn + d), v.trimOut - 0.5) }
        : { ...v, trimOut: Math.max(Math.min(10, start.trimOut + d), v.trimIn + 0.5) }) }));
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); setPast((p) => [...p, { ...tl }]); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const dragIdx = useRef<number | null>(null);

  const selV = sel?.kind === "video" ? tl.video.find((c) => c.id === sel.id) : undefined;
  const selT = sel?.kind === "text" ? tl.text.find((c) => c.id === sel.id) : undefined;
  const selA = sel?.kind === "audio" ? tl.audio.find((c) => c.id === sel.id) : undefined;
  const width = Math.max(total + 5, 30) * zoom;

  const TrackHead = ({ id, label }: { id: TrackId; label: string }) => (
    <div className="flex h-full items-center gap-1 px-1">
      <span className="w-9 truncate font-mono sm:w-14 text-[9px] uppercase text-studio-muted">{label}</span>
      <button type="button" aria-label={`Mute ${label}`} onClick={() => commit({ ...tl, mute: { ...tl.mute, [id]: !tl.mute[id] } })} className={cn("p-0.5", tl.mute[id] ? "text-studio-amber" : "text-studio-muted")}>{tl.mute[id] ? <VolumeX className="size-3" /> : <Volume2 className="size-3" />}</button>
      <button type="button" aria-label={`Solo ${label}`} onClick={() => commit({ ...tl, solo: tl.solo === id ? null : id })} className={cn("font-mono text-[9px]", tl.solo === id ? "text-studio-cyan" : "text-studio-muted")}>S</button>
    </div>
  );

  return (
    <div className="grid gap-3 p-3 sm:gap-4 sm:p-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-studio-muted">Editor · {tl.video.length} clips · {fmt(total)}</p>
          <div className="flex flex-wrap items-center gap-1">
            <select value={exportScope} onChange={(e) => setExportScope(e.target.value)} className="rounded-[2px] border border-studio-line bg-studio-card px-2 py-1 text-[11px]" aria-label="Export range">
              <option value="all">Whole film</option>
              {chapters.map((c, i) => <option key={c + i} value={i}>Chapter {i + 1}: {c}</option>)}
            </select>
            <button type="button" disabled={!!exporting} onClick={() => void exportVideo()} className="studio-btn flex items-center gap-1 rounded-[2px] px-3 py-1 text-[11px] font-semibold disabled:opacity-40">
              <Download className="size-3" /> {exporting ? `Exporting ${exporting}` : "Export video"}
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-[2px] border border-studio-line bg-studio-bg">
          <canvas ref={canvasRef} width={1280} height={720} className="aspect-video w-full" />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button type="button" onClick={play} disabled={!tl.video.length} className="studio-btn flex items-center gap-1 rounded-[2px] px-3 py-1 text-[11px] font-semibold disabled:opacity-40">
            {playing ? <Pause className="size-3" /> : <Play className="size-3" />} {playing ? "Pause" : "Play"}
          </button>
          <button type="button" className={tbtn} onClick={() => { stopPlay(); setPlayhead(0); }}><Square className="size-3" /> Stop</button>
          <span className="px-2 font-mono text-[11px] tabular-nums">{fmt(playhead)} / {fmt(total)}</span>
          <span className="mx-1 h-4 w-px bg-studio-line" />
          <button type="button" className={tbtn} onClick={split} title="Split at playhead (S)"><Scissors className="size-3" /> Split</button>
          <button type="button" className={tbtn} onClick={duplicate} disabled={sel?.kind !== "video"}><Copy className="size-3" /> Duplicate</button>
          <button type="button" className={tbtn} onClick={remove} disabled={!sel} title="Delete (closes the gap)"><Trash2 className="size-3" /> Delete</button>
          <button type="button" className={tbtn} onClick={undo} disabled={!past.length} title="Undo (Ctrl+Z)"><Undo2 className="size-3" /></button>
          <button type="button" className={tbtn} onClick={redo} disabled={!future.length} title="Redo (Ctrl+Y)"><Redo2 className="size-3" /></button>
          <span className="mx-1 h-4 w-px bg-studio-line" />
          <button type="button" className={tbtn} onClick={() => addText("title")}><Type className="size-3" /> Title</button>
          <button type="button" className={tbtn} onClick={() => addText("lower")}>Lower third</button>
          <button type="button" className={tbtn} onClick={() => addText("caption")}>Caption</button>
          <label className={cn(tbtn, "cursor-pointer")}>{uploading ? "Uploading…" : "+ Upload footage"}
            <input type="file" accept="video/*" className="hidden" disabled={uploading} onChange={(e) => { const f = e.target.files?.[0]; if (f) void addFootage(f); e.target.value = ""; }} /></label>
          <YouTubeAudioImport onImported={addImportedAudio} />
          <label className={cn(tbtn, "cursor-pointer")}><Music className="size-3" /> Music
            <input type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) addAudio(f, "music"); e.target.value = ""; }} /></label>
          <label className={cn(tbtn, "cursor-pointer")}>+ Sound effect
            <input type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) addAudio(f, "sfx"); e.target.value = ""; }} /></label>
          <label className="ml-auto flex items-center gap-1 font-mono text-[9px] text-studio-muted">Zoom
            <input type="range" min={6} max={80} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="studio-range w-20" /></label>
        </div>

        {/* Multi-track timeline */}
        <div className={cn(box, "p-0")}>
          <div className="grid grid-cols-[72px_minmax(0,1fr)] sm:grid-cols-[92px_minmax(0,1fr)]">
            <div className="border-r border-studio-line text-[10px]">
              <div className="h-5 border-b border-studio-line" />
              <div className="flex h-14 items-center px-1 font-mono text-[9px] uppercase text-studio-muted">Video</div>
              <div className="h-7 border-t border-studio-line"><TrackHead id="dialogue" label="Dialogue" /></div>
              <div className="flex h-7 items-center border-t border-studio-line px-1 font-mono text-[9px] uppercase text-studio-muted">Text</div>
              <div className="h-7 border-t border-studio-line"><TrackHead id="music" label="Music" /></div>
              <div className="h-7 border-t border-studio-line"><TrackHead id="sfx" label="SFX" /></div>
            </div>
            <div className="overflow-x-auto">
              <div className="relative" style={{ width }}>
                <div className="relative h-5 cursor-pointer border-b border-studio-line" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPlayhead(snap((e.clientX - r.left) / zoom)); }}>
                  {Array.from({ length: Math.ceil(width / zoom / 5) }, (_, i) => (
                    <span key={i} className="absolute top-0 font-mono text-[8px] text-studio-muted" style={{ left: i * 5 * zoom }}>{fmt(i * 5)}</span>
                  ))}
                </div>
                {/* video */}
                <div className="relative h-14">
                  {lay.map(({ clip, start }, i) => {
                    const src = srcFor(clip.shotId);
                    return (
                      <div key={clip.id} draggable
                        onDragStart={() => { dragIdx.current = i; }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => { if (dragIdx.current != null) moveVideo(dragIdx.current, i); dragIdx.current = null; }}
                        onClick={() => { setSel({ kind: "video", id: clip.id }); setPlayhead(start); }}
                        className={cn("absolute top-1 h-12 cursor-grab overflow-hidden rounded-[2px] border bg-studio-card", sel?.id === clip.id ? "border-studio-cyan" : "border-studio-line")}
                        style={{ left: start * zoom, width: Math.max(8, clipLength(clip) * zoom - 2) }}>
                        {src ? <video src={src} muted preload="metadata" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-60" /> : null}
                        {clip.transition !== "cut" ? <span className="absolute left-0 top-0 h-full w-1.5 bg-studio-cyan/70" title={clip.transition} /> : null}
                        <span className="absolute left-2 top-0.5 bg-studio-bg/80 px-1 font-mono text-[8px]">{clip.label}{clip.speed !== 1 ? ` ${clip.speed}×` : ""}</span>
                        <span onPointerDown={(e) => dragTrim(e, clip, "in")} className="absolute inset-y-0 left-0 w-1.5 cursor-ew-resize hover:bg-studio-cyan" />
                        <span onPointerDown={(e) => dragTrim(e, clip, "out")} className="absolute inset-y-0 right-0 w-1.5 cursor-ew-resize hover:bg-studio-cyan" />
                      </div>
                    );
                  })}
                </div>
                {/* dialogue (clip audio) */}
                <div className="relative h-7 border-t border-studio-line">
                  {lay.map(({ clip, start }) => (
                    <div key={clip.id} className="absolute top-1 h-5 rounded-[2px] bg-studio-cyan/25" style={{ left: start * zoom, width: Math.max(4, clipLength(clip) * zoom - 2), opacity: 0.3 + clip.volume * 0.7 }} />
                  ))}
                </div>
                {/* text */}
                <div className="relative h-7 border-t border-studio-line">
                  {tl.text.map((x) => (
                    <button key={x.id} type="button" onClick={() => setSel({ kind: "text", id: x.id })}
                      className={cn("absolute top-1 h-5 truncate rounded-[2px] border bg-studio-amber/20 px-1 text-left font-mono text-[8px]", sel?.id === x.id ? "border-studio-cyan" : "border-transparent")}
                      style={{ left: x.start * zoom, width: Math.max(8, x.duration * zoom) }}>{x.text}</button>
                  ))}
                </div>
                {(["music", "sfx"] as const).map((track) => (
                  <div key={track} className="relative h-7 border-t border-studio-line">
                    {tl.audio.filter((a) => a.track === track).map((a) => (
                      <button key={a.id} type="button" onClick={() => setSel({ kind: "audio", id: a.id })}
                        className={cn("absolute top-1 h-5 truncate rounded-[2px] border bg-studio-cyan/15 px-1 text-left font-mono text-[8px]", sel?.id === a.id ? "border-studio-cyan" : "border-transparent")}
                        style={{ left: a.start * zoom, width: Math.max(8, a.duration * zoom) }}>{a.name}</button>
                    ))}
                  </div>
                ))}
                <div className="pointer-events-none absolute inset-y-0 w-px bg-studio-amber" style={{ left: playhead * zoom }} />
              </div>
            </div>
          </div>
        </div>
        <p className="text-[10px] text-studio-muted">Drag clips to reorder · drag clip edges to trim · click the ruler to move the playhead (it snaps to edges) · Space play · S split · Delete remove · Ctrl+Z / Ctrl+Y. Imported YouTube songs stay saved with the project; directly uploaded audio stays for this session only.</p>
      </div>

      {/* Inspector */}
      <div className="space-y-3">
        <div className={box}>
          <div className="mb-2 flex items-center justify-between">
            <span className={lbl}>Shots &amp; your footage ({available.length})</span>
            <button type="button" onClick={addAll} disabled={!available.length} className="font-mono text-[10px] text-studio-cyan disabled:opacity-40">+ Add all in order</button>
          </div>
          <div className="max-h-40 space-y-1 overflow-y-auto">
            {available.length === 0 ? <p className="text-xs text-studio-muted">No finished shots yet.</p> : null}
            {available.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate">{c.label} · {c.framing}</span>
                <button type="button" onClick={() => addShot(c)} className="rounded-[2px] border border-studio-line px-2 py-0.5 font-mono text-[10px] hover:border-studio-cyan">+ Add</button>
              </div>
            ))}
          </div>
        </div>

        <div className={box}>
          <span className={lbl}>Mix</span>
          {(["dialogue", "music", "sfx"] as const).map((t) => (
            <label key={t} className="mb-1 flex items-center gap-2 text-[11px]"><span className="w-16 capitalize">{t}</span>
              <input type="range" min={0} max={1.5} step={0.05} value={tl.trackVolume[t]} onChange={(e) => setTl({ ...tl, trackVolume: { ...tl.trackVolume, [t]: Number(e.target.value) } })} className="studio-range flex-1" /></label>
          ))}
          <label className="mt-1 flex items-center gap-2 text-[11px]"><input type="checkbox" checked={tl.duck} onChange={(e) => commit({ ...tl, duck: e.target.checked })} /> Lower music under dialogue</label>
        </div>

        {selV ? (
          <div className={box}>
            <span className={lbl}>Clip · {selV.label}</span>
            <div className="grid grid-cols-2 gap-2">
              <Num label="In (s)" v={selV.trimIn} step={0.1} onChange={(x) => patchV(selV.id, { trimIn: Math.min(Math.max(0, x), selV.trimOut - 0.3) })} />
              <Num label="Out (s)" v={selV.trimOut} step={0.1} onChange={(x) => patchV(selV.id, { trimOut: Math.max(x, selV.trimIn + 0.3) })} />
              <label><span className={lbl}>Speed</span>
                <select value={selV.speed} onChange={(e) => patchV(selV.id, { speed: Number(e.target.value) })} className={inp}>
                  {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4].map((s) => <option key={s} value={s}>{s}×</option>)}
                </select></label>
              <label><span className={lbl}>Transition in</span>
                <select value={selV.transition} onChange={(e) => patchV(selV.id, { transition: e.target.value as Transition })} className={inp}>
                  <option value="cut">Cut</option><option value="fade">Fade</option><option value="dissolve">Cross-dissolve</option><option value="dip">Dip to black</option><option value="wipe">Wipe</option>
                </select></label>
              <Num label="Transition (s)" v={selV.transitionDur} step={0.1} onChange={(x) => patchV(selV.id, { transitionDur: Math.min(3, Math.max(0.1, x)) })} />
              <Num label="Volume" v={selV.volume} step={0.05} onChange={(x) => patchV(selV.id, { volume: Math.min(2, Math.max(0, x)) })} />
              <Num label="Fade in (s)" v={selV.fadeIn} step={0.1} onChange={(x) => patchV(selV.id, { fadeIn: Math.max(0, x) })} />
              <Num label="Fade out (s)" v={selV.fadeOut} step={0.1} onChange={(x) => patchV(selV.id, { fadeOut: Math.max(0, x) })} />
            </div>
            <span className={cn(lbl, "mt-3")}><Wand2 className="mr-1 inline size-3" />Colour</span>
            <select value={selV.preset} onChange={(e) => patchV(selV.id, { preset: e.target.value as ColorPreset })} className={inp}>
              <option value="none">No preset</option><option value="warm">Warm</option><option value="cool">Cool</option><option value="film">Film</option><option value="bw">Black & white</option>
            </select>
            {([["brightness", 0.5, 1.5], ["contrast", 0.5, 1.8], ["saturation", 0, 2], ["warmth", -1, 1]] as const).map(([k, min, max]) => (
              <label key={k} className="mt-1 flex items-center gap-2 text-[11px]"><span className="w-16 capitalize">{k}</span>
                <input type="range" min={min} max={max} step={0.05} value={selV[k]} onChange={(e) => setTl({ ...tl, video: tl.video.map((c) => c.id === selV.id ? { ...c, [k]: Number(e.target.value) } : c) })} className="studio-range flex-1" /></label>
            ))}
            <button type="button" onClick={() => tl.video.length && commit({ ...tl, video: tl.video.map((c) => ({ ...c, preset: selV.preset, brightness: selV.brightness, contrast: selV.contrast, saturation: selV.saturation, warmth: selV.warmth })) })} className="mt-2 font-mono text-[10px] text-studio-cyan">Apply this colour to all clips</button>
          </div>
        ) : null}

        {selT ? (
          <div className={box}>
            <span className={lbl}>Text · {selT.style}</span>
            <textarea rows={2} maxLength={120} value={selT.text} onChange={(e) => patchT(selT.id, { text: e.target.value })} className={inp} />
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Num label="Start (s)" v={selT.start} step={0.1} onChange={(x) => patchT(selT.id, { start: Math.max(0, x) })} />
              <Num label="Length (s)" v={selT.duration} step={0.1} onChange={(x) => patchT(selT.id, { duration: Math.max(0.3, x) })} />
              <Num label="Size" v={selT.size} step={2} onChange={(x) => patchT(selT.id, { size: Math.min(120, Math.max(12, x)) })} />
              <Num label="Fade (s)" v={selT.fade} step={0.1} onChange={(x) => patchT(selT.id, { fade: Math.max(0, x) })} />
              <label><span className={lbl}>Position</span>
                <select value={selT.pos} onChange={(e) => patchT(selT.id, { pos: e.target.value as TextItem["pos"] })} className={inp}><option value="top">Top</option><option value="center">Centre</option><option value="bottom">Bottom</option></select></label>
              <label><span className={lbl}>Colour</span><input type="color" value={selT.color} onChange={(e) => patchT(selT.id, { color: e.target.value })} className="h-7 w-full" /></label>
            </div>
          </div>
        ) : null}

        {selA ? (
          <div className={box}>
            <span className={lbl}>{selA.track === "music" ? "Music" : "Sound effect"} · {selA.name}</span>
            {selA.source === "youtube" ? <p className="mb-2 text-[10px] text-studio-muted">From YouTube{selA.author ? ` · ${selA.author}` : ""} · saved with this project. {selA.sourceUrl ? <a href={selA.sourceUrl} target="_blank" rel="noreferrer" className="text-studio-cyan underline">Open source</a> : null}</p> : null}
            <audio controls preload="metadata" src={selA.url} className="mb-3 h-8 w-full" aria-label={`Preview ${selA.name}`} />
            <div className="grid grid-cols-2 gap-2">
              <Num label="Start (s)" v={selA.start} step={0.1} onChange={(x) => patchA(selA.id, { start: Math.max(0, x) })} />
              <Num label="Length (s)" v={selA.duration} step={0.5} onChange={(x) => patchA(selA.id, { duration: Math.max(0.3, x) })} />
              <Num label="Volume" v={selA.volume} step={0.05} onChange={(x) => patchA(selA.id, { volume: Math.min(2, Math.max(0, x)) })} />
              <Num label="Fade in (s)" v={selA.fadeIn} step={0.1} onChange={(x) => patchA(selA.id, { fadeIn: Math.max(0, x) })} />
              <Num label="Fade out (s)" v={selA.fadeOut} step={0.1} onChange={(x) => patchA(selA.id, { fadeOut: Math.max(0, x) })} />
            </div>
            <button type="button" onClick={() => patchA(selA.id, { duration: Math.max(1, total - selA.start) })} className="mt-2 font-mono text-[10px] text-studio-cyan">Stretch to end of film</button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Num({ label, v, step, onChange }: { label: string; v: number; step: number; onChange: (v: number) => void }) {
  return (
    <label><span className={lbl}>{label}</span>
      <input type="number" step={step} value={Number(v.toFixed(2))} onChange={(e) => onChange(Number(e.target.value))} className={inp} /></label>
  );
}
