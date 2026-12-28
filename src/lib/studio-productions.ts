/** Production types users choose in KnL Studio. Each one shapes the script, frames and video prompts. */
export type StudioProductionId = "film" | "music_video" | "commercial" | "social_short" | "explainer";

export interface StudioProduction {
  id: StudioProductionId;
  label: string;
  hint: string;
  /** Planning direction added to the script request. */
  plan: string;
  /** How the visible character uses their voice in video. */
  voice: "speaks" | "sings";
  aspect: "16:9" | "9:16";
}

export const studioProductions: StudioProduction[] = [
  { id: "film", label: "Short film", hint: "A story with natural dialogue", voice: "speaks", aspect: "16:9",
    plan: "PRODUCTION TYPE: short film. Tell one grounded story with natural on-camera dialogue." },
  { id: "music_video", label: "Music video", hint: "Your character performs the song", voice: "sings", aspect: "9:16",
    plan: "PRODUCTION TYPE: music video. The lead character is the performing artist. Mix performance shots (artist singing to camera) with story shots that visualise the song's meaning. In every shot the 'speaker' is the visible performer and the 'dialogue' field holds the exact lyric line they lip-sync in that shot, taken in order from the supplied lyrics when given (otherwise write short, singable original lyric lines that fit the brief). Lyric lines replace conversational dialogue. Use rhythmic, varied camera moves that cut on the beat. Still no narrator or voice-over." },
  { id: "commercial", label: "Product ad", hint: "Sell a product or service", voice: "speaks", aspect: "16:9",
    plan: "PRODUCTION TYPE: commercial advert. Show the real product or service from the brief in use by the character, with a clear problem, benefit and closing call to action spoken on camera. Never invent prices, claims or features not in the brief." },
  { id: "social_short", label: "Social short", hint: "Vertical clip for TikTok or Reels", voice: "speaks", aspect: "9:16",
    plan: "PRODUCTION TYPE: vertical social short. Hook the viewer in the first shot, keep beats punchy, and have the character speak directly and casually to camera." },
  { id: "explainer", label: "Explainer", hint: "Teach or explain something", voice: "speaks", aspect: "16:9",
    plan: "PRODUCTION TYPE: explainer. The character explains the topic from the brief clearly on camera, step by step, showing each step visually." },
];

export const productionById = (id: string | undefined): StudioProduction =>
  studioProductions.find((p) => p.id === id) ?? studioProductions[0]!;

/** Planning context for the chosen production, including optional song lyrics and character reference. */
export function productionContext(id: string | undefined, opts: { lyrics?: string | undefined; ownCharacter?: boolean | undefined } = {}): string {
  const p = productionById(id);
  return [
    p.plan,
    p.id === "music_video" && opts.lyrics?.trim() ? `SONG LYRICS (use in order, one line per shot):\n${opts.lyrics.trim()}` : "",
    opts.ownCharacter ? "The user supplied a photo of their own lead character. Describe the lead in the characterBible so it matches that real person; do not invent a different-looking lead." : "",
  ].filter(Boolean).join("\n\n");
}
