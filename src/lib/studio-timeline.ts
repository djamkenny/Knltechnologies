/** KNL Studio editor timeline model + browser compositor (preview and export share one renderer). */

export type Transition = "cut" | "fade" | "dissolve" | "dip" | "wipe";
export type ColorPreset = "none" | "warm" | "cool" | "film" | "bw";

export interface VClip {
  id: string; shotId: string; label: string; chapter?: number | undefined;
  trimIn: number; trimOut: number; speed: number; volume: number;
  fadeIn: number; fadeOut: number;
  transition: Transition; transitionDur: number;
  brightness: number; contrast: number; saturation: number; warmth: number; preset: ColorPreset;
}
export interface TextItem {
  id: string; text: string; start: number; duration: number;
  style: "title" | "lower" | "caption"; color: string; size: number; pos: "top" | "center" | "bottom"; fade: number;
}
export interface AudioItem {
  id: string; name: string; url: string; track: "music" | "sfx";
  start: number; duration: number; volume: number; fadeIn: number; fadeOut: number;
  source?: "upload" | "youtube"; sourceUrl?: string; author?: string; mimeType?: string;
}
export type TrackId = "dialogue" | "music" | "sfx";
export interface Timeline {
  video: VClip[]; text: TextItem[]; audio: AudioItem[];
  trackVolume: Record<TrackId, number>; mute: Record<TrackId, boolean>; solo: TrackId | null;
  duck: boolean;
}

export const emptyTimeline = (): Timeline => ({
  video: [], text: [], audio: [],
  trackVolume: { dialogue: 1, music: 0.5, sfx: 0.8 },
  mute: { dialogue: false, music: false, sfx: false }, solo: null, duck: true,
});

let n = 0;
export const uid = (p: string) => `${p}${Date.now().toString(36)}${(n++).toString(36)}`;

export function newVClip(shotId: string, label: string, seconds: number, chapter?: number): VClip {
  return {
    id: uid("v"), shotId, label, chapter, trimIn: 0, trimOut: seconds, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0,
    transition: "cut", transitionDur: 0.5, brightness: 1, contrast: 1, saturation: 1, warmth: 0, preset: "none",
  };
}

export const clipLength = (c: VClip) => Math.max(0.1, (c.trimOut - c.trimIn) / c.speed);

/** Start time of every video clip on the sequential video track. */
export function layout(video: VClip[]): { clip: VClip; start: number; end: number }[] {
  let t = 0;
  return video.map((clip) => { const start = t; t += clipLength(clip); return { clip, start, end: t }; });
}
export const totalLength = (tl: Timeline) =>
  Math.max(layout(tl.video).at(-1)?.end ?? 0, ...tl.text.map((x) => x.start + x.duration), ...tl.audio.map((a) => a.start + a.duration), 0);

export function cssFilter(c: VClip): string {
  const preset = {
    none: "", warm: "sepia(0.25) saturate(1.15)", cool: "hue-rotate(-12deg) saturate(0.9)",
    film: "contrast(1.1) saturate(0.85) sepia(0.12)", bw: "grayscale(1) contrast(1.1)",
  }[c.preset];
  const warmth = c.warmth > 0 ? `sepia(${c.warmth * 0.4})` : c.warmth < 0 ? `hue-rotate(${c.warmth * 20}deg)` : "";
  return `brightness(${c.brightness}) contrast(${c.contrast}) saturate(${c.saturation}) ${warmth} ${preset}`.trim();
}

const trackGain = (tl: Timeline, t: TrackId) =>
  tl.mute[t] || (tl.solo && tl.solo !== t) ? 0 : tl.trackVolume[t];

/** Fetch through this site's origin so canvas/audio capture is allowed. */
const blobCache = new Map<string, string>();
export async function localSrc(src: string): Promise<string> {
  if (src.startsWith("blob:")) return src;
  const hit = blobCache.get(src);
  if (hit) return hit;
  let url = src;
  try {
    const u = new URL(src, window.location.origin);
    if (u.pathname.startsWith("/api/public/marketing-media/")) url = u.pathname + u.search;
  } catch { /* keep */ }
  const res = await fetch(url);
  if (!res.ok) throw new Error("A rendered shot could not be loaded — re-render it.");
  const b = URL.createObjectURL(await res.blob());
  blobCache.set(src, b);
  return b;
}

function drawText(ctx: CanvasRenderingContext2D, item: TextItem, t: number, W: number, H: number) {
  const local = t - item.start;
  const alpha = item.fade > 0 ? Math.min(1, local / item.fade, (item.duration - local) / item.fade) : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  const size = Math.round(item.size * (H / 720));
  ctx.font = `${item.style === "title" ? 800 : 600} ${size}px system-ui, sans-serif`;
  ctx.textAlign = item.style === "lower" ? "left" : "center";
  const x = item.style === "lower" ? W * 0.06 : W / 2;
  const y = item.pos === "top" ? H * 0.14 : item.pos === "center" ? H / 2 : H * 0.86;
  const w = ctx.measureText(item.text).width;
  if (item.style !== "title") {
    ctx.fillStyle = "rgba(0,0,0,0.62)";
    const bx = item.style === "lower" ? x - 14 : x - w / 2 - 14;
    ctx.fillRect(bx, y - size * 1.05, w + 28, size * 1.5);
  } else {
    ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 12;
  }
  ctx.fillStyle = item.color;
  ctx.fillText(item.text, x, y);
  ctx.restore();
}

export interface PlayHandle { stop: () => void; done: Promise<void> }

/**
 * Plays the timeline from `from` seconds onto the canvas. When `record` is set the output
 * (picture + mixed audio) is captured and returned as a Blob through onRecorded.
 */
export function playTimeline(opts: {
  canvas: HTMLCanvasElement; tl: Timeline; srcFor: (shotId: string) => string | undefined;
  from?: number; to?: number; record?: boolean;
  onTime?: (t: number) => void; onRecorded?: (blob: Blob, mime: string) => void;
}): PlayHandle {
  let stopped = false;
  const stop = () => { stopped = true; };
  const done = (async () => {
    const { canvas, tl } = opts;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    const W = canvas.width, H = canvas.height;
    const ac = new AudioContext();
    await ac.resume().catch(() => {});
    const master = ac.createGain(); master.connect(ac.destination);
    const dest = ac.createMediaStreamDestination(); master.connect(dest);
    let rec: MediaRecorder | null = null;
    const chunks: Blob[] = [];
    if (opts.record) {
      const stream = canvas.captureStream(30);
      const track = dest.stream.getAudioTracks()[0];
      if (track) stream.addTrack(track);
      const mime = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "video/webm";
      rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.start(500);
      master.disconnect(ac.destination); // export silently
    }
    const end = Math.min(opts.to ?? Infinity, totalLength(tl));
    const lay = layout(tl.video);
    const prev = document.createElement("canvas"); prev.width = W; prev.height = H;
    const pctx = prev.getContext("2d")!;
    let hasPrev = false;

    // Music & SFX: start each element when global time reaches it.
    const audioEls = new Map<string, { el: HTMLAudioElement; g: GainNode }>();
    const tickAudio = (t: number, dialogueOn: boolean) => {
      for (const a of tl.audio) {
        const inRange = t >= a.start && t < a.start + a.duration;
        let entry = audioEls.get(a.id);
        if (inRange && !entry) {
          const el = new Audio(a.url); el.crossOrigin = "anonymous";
          el.currentTime = Math.max(0, t - a.start);
          const g = ac.createGain();
          ac.createMediaElementSource(el).connect(g).connect(master);
          void el.play().catch(() => {});
          entry = { el, g }; audioEls.set(a.id, entry);
        }
        if (entry) {
          if (!inRange) { entry.el.pause(); continue; }
          const local = t - a.start;
          let v = a.volume * trackGain(tl, a.track);
          if (a.fadeIn > 0) v *= Math.min(1, local / a.fadeIn);
          if (a.fadeOut > 0) v *= Math.min(1, (a.duration - local) / a.fadeOut);
          if (a.track === "music" && tl.duck && dialogueOn) v *= 0.35;
          entry.g.gain.value = Math.max(0, v);
        }
      }
    };

    try {
      const from = opts.from ?? 0;
      let t = from;
      for (const { clip, start, end: cEnd } of lay) {
        if (stopped || start >= end) break;
        if (cEnd <= from) continue;
        const raw = opts.srcFor(clip.shotId);
        if (!raw) continue;
        const v = document.createElement("video");
        v.src = await localSrc(raw);
        v.playsInline = true;
        v.playbackRate = clip.speed;
        await new Promise<void>((r) => { v.onloadedmetadata = () => r(); v.onerror = () => r(); });
        const g = ac.createGain();
        const vs = ac.createMediaElementSource(v); vs.connect(g).connect(master);
        const offset = Math.max(0, from - start) * clip.speed;
        v.currentTime = clip.trimIn + offset;
        await v.play().catch(() => {});
        await new Promise<void>((resolve) => {
          const frame = () => {
            if (stopped) return resolve();
            const local = (v.currentTime - clip.trimIn) / clip.speed;
            t = start + local;
            const len = clipLength(clip);
            // audio
            let vol = clip.volume * trackGain(tl, "dialogue");
            if (clip.fadeIn > 0) vol *= Math.min(1, local / clip.fadeIn);
            if (clip.fadeOut > 0) vol *= Math.min(1, (len - local) / clip.fadeOut);
            g.gain.value = Math.max(0, vol);
            tickAudio(t, vol > 0.05);
            // picture
            const vw = v.videoWidth || W, vh = v.videoHeight || H;
            const s = Math.min(W / vw, H / vh), dw = vw * s, dh = vh * s;
            ctx.save();
            ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
            const tp = clip.transition !== "cut" && local < clip.transitionDur ? local / clip.transitionDur : 1;
            if (clip.transition === "dissolve" && hasPrev && tp < 1) { ctx.drawImage(prev, 0, 0); ctx.globalAlpha = tp; }
            if (clip.transition === "wipe" && hasPrev && tp < 1) {
              ctx.drawImage(prev, 0, 0);
              ctx.beginPath(); ctx.rect(0, 0, W * tp, H); ctx.clip();
            }
            ctx.filter = cssFilter(clip);
            ctx.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh);
            ctx.restore();
            if ((clip.transition === "fade" || clip.transition === "dip") && tp < 1) {
              ctx.fillStyle = `rgba(0,0,0,${clip.transition === "dip" ? 1 - tp : (1 - tp) * 0.85})`;
              ctx.fillRect(0, 0, W, H);
            }
            if (clip.fadeOut > 0 && len - local < clip.fadeOut) {
              ctx.fillStyle = `rgba(0,0,0,${1 - (len - local) / clip.fadeOut})`; ctx.fillRect(0, 0, W, H);
            }
            for (const item of tl.text) if (t >= item.start && t < item.start + item.duration) drawText(ctx, item, t, W, H);
            opts.onTime?.(t);
            if (v.currentTime >= clip.trimOut || v.ended || t >= end) return resolve();
            requestAnimationFrame(frame);
          };
          frame();
        });
        v.pause(); vs.disconnect();
        pctx.drawImage(canvas, 0, 0); hasPrev = true;
      }
    } finally {
      audioEls.forEach(({ el }) => el.pause());
      if (rec) {
        const stoppedRec = new Promise<void>((r) => { rec!.onstop = () => r(); });
        rec.stop(); await stoppedRec;
        if (!stopped) opts.onRecorded?.(new Blob(chunks, { type: rec.mimeType || "video/webm" }), rec.mimeType || "video/webm");
      }
      void ac.close().catch(() => {});
    }
  })();
  return { stop, done };
}
