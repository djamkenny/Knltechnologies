import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Animated cartoon that plays in front of a listing that carries a free gift.
 * Tells the giveaway story in three beats and plays short non-musical,
 * non-vocal sound effects (whoosh / thud / pop / sparkle).
 */

const LAST_PLAY_KEY = "knl-giveaway-last-play";
const REPLAY_INTERVAL_MS = 15 * 60 * 1000;

function canReplay() {
  if (typeof window === "undefined") return false;
  const last = Number(window.localStorage.getItem(LAST_PLAY_KEY) ?? 0);
  return Date.now() - last >= REPLAY_INTERVAL_MS;
}

function markPlayed() {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LAST_PLAY_KEY, String(Date.now()));
}

let ctx: AudioContext | null = null;
let unlocked = false;

function audio() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

if (typeof window !== "undefined") {
  const unlock = () => {
    unlocked = true;
    audio();
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
    window.removeEventListener("scroll", unlock);
  };
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
  window.addEventListener("scroll", unlock, { once: true, passive: true });
}

function blip(freq: number, at: number, dur = 0.09, type: OscillatorType = "triangle", gain = 0.06) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function whoosh(at: number) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + at;
  const frames = Math.floor(ac.sampleRate * 0.35);
  const buf = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(500, t);
  filter.frequency.exponentialRampToValueAtTime(2400, t + 0.3);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.05, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t);
}

function playStorySfx() {
  whoosh(0);
  blip(180, 0.42, 0.14, "sine", 0.07); // gift lands
  blip(520, 0.95, 0.08, "square", 0.04); // bow pops
  blip(880, 1.05, 0.08, "triangle", 0.05);
  blip(1320, 1.18, 0.12, "triangle", 0.05); // sparkle
  blip(1760, 1.3, 0.16, "sine", 0.04);
}

export function GiveawayStory({ productName, giftName }: { productName: string; giftName: string }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(0);

  const play = useCallback(() => {
    if (playing || !canReplay()) return;
    markPlayed();
    setPlaying(true);
    setBeat(0);
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (unlocked && !reduced) playStorySfx();
    const t1 = window.setTimeout(() => setBeat(1), 900);
    const t2 = window.setTimeout(() => setBeat(2), 1900);
    const t3 = window.setTimeout(() => setPlaying(false), 3200);
    return () => [t1, t2, t3].forEach(window.clearTimeout);
  }, [playing]);

  // Plays only on hover (desktop) or tap (mobile) — no auto-play on scroll.

  const beats = [
    `Pick up ${productName}`,
    `We drop in a free ${giftName}`,
    "Yours free — one gift per item",
  ];

  return (
    <div
      ref={hostRef}
      className="absolute inset-0 z-20 overflow-hidden"
      onMouseEnter={() => {
        // Ignore the emulated mouseenter that mobile browsers fire on tap —
        // taps are handled by onClick below.
        if (typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches) play();
      }}
      onClick={(event) => {
        // First tap on a due cartoon plays the story instead of navigating;
        // while playing or on cooldown the tap falls through to the card link.
        if (!playing && canReplay()) {
          event.preventDefault();
          event.stopPropagation();
          play();
        }
      }}
      data-playing={playing ? "1" : "0"}
    >
      <div className={`giveaway-toon absolute inset-0 ${playing ? "is-playing" : "is-idle"}`}>
        <svg viewBox="0 0 200 200" className="size-full" role="img" aria-label={`Free ${giftName} with every ${productName}`}>
          {/* cart rolls in */}
          <g className="toon-cart">
            <rect x="24" y="118" width="46" height="30" rx="3" fill="var(--shop-ink)" />
            <rect x="30" y="124" width="34" height="18" rx="2" fill="var(--shop-surface)" opacity="0.25" />
            <circle cx="35" cy="156" r="7" fill="var(--shop-ink)" />
            <circle cx="60" cy="156" r="7" fill="var(--shop-ink)" />
          </g>
          {/* gift drops */}
          <g className="toon-gift">
            <rect x="112" y="104" width="52" height="46" rx="3" fill="var(--shop-coral)" stroke="var(--shop-ink)" strokeWidth="4" />
            <rect x="133" y="104" width="10" height="46" fill="var(--shop-ink)" />
            <rect x="112" y="121" width="52" height="10" fill="var(--shop-ink)" />
            <g className="toon-bow">
              <circle cx="128" cy="100" r="9" fill="var(--shop-coral)" stroke="var(--shop-ink)" strokeWidth="4" />
              <circle cx="148" cy="100" r="9" fill="var(--shop-coral)" stroke="var(--shop-ink)" strokeWidth="4" />
            </g>
          </g>
          {/* sparkles */}
          <g className="toon-spark" fill="var(--shop-surface)" stroke="var(--shop-ink)" strokeWidth="2">
            <path d="M92 70 l5 11 11 5 -11 5 -5 11 -5 -11 -11 -5 11 -5z" />
            <path d="M168 66 l4 8 8 4 -8 4 -4 8 -4 -8 -8 -4 8 -4z" />
            <path d="M104 160 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" />
          </g>
        </svg>

        <p className="absolute inset-x-0 bottom-12 mx-3 rounded-[2px] border-2 border-shop-ink bg-shop-surface px-2 py-1 text-center text-[10px] font-black uppercase leading-tight tracking-[0.08em] text-shop-ink">
          {beats[beat]}
        </p>
      </div>
    </div>
  );
}
