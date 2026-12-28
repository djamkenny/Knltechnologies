/** KNL Studio USD credit packs, per-action costs and AI services — one source for UI and server. */
export const studioPacks = [
  { id: "s500", credits: 500, price: 10 },
  { id: "s1500", credits: 1500, price: 25 },
  { id: "s4000", credits: 4000, price: 60 },
] as const;
export type StudioPackId = (typeof studioPacks)[number]["id"];

/** Credits charged only when a job runs on KnL AI (own keys are free). */
export const studioCosts = { text: 4, image: 6, video: 120 } as const;
export type StudioJob = keyof typeof studioCosts;
export const studioJobLabel: Record<StudioJob, string> = {
  text: "Story plan / script",
  image: "Story frame",
  video: "Video clip (up to 8s)",
};

export type StudioProvider =
  | "gemini" | "openai" | "anthropic"
  | "stability" | "fal" | "ideogram"
  | "runway" | "luma" | "kling";

export const studioProviders: { id: StudioProvider; name: string; jobs: StudioJob[]; where: string; twoPart?: boolean }[] = [
  { id: "gemini", name: "Google Gemini", jobs: ["text", "image", "video"], where: "Google AI Studio → Get API key" },
  { id: "openai", name: "OpenAI", jobs: ["text", "image"], where: "platform.openai.com → API keys" },
  { id: "anthropic", name: "Anthropic Claude", jobs: ["text"], where: "console.anthropic.com → API keys" },
  { id: "stability", name: "Stability AI", jobs: ["image"], where: "platform.stability.ai → API keys" },
  { id: "fal", name: "Flux (fal.ai)", jobs: ["image"], where: "fal.ai → Dashboard → Keys" },
  { id: "ideogram", name: "Ideogram", jobs: ["image"], where: "ideogram.ai → API" },
  { id: "runway", name: "Runway", jobs: ["video"], where: "dev.runwayml.com → API keys" },
  { id: "luma", name: "Luma Dream Machine", jobs: ["video"], where: "lumalabs.ai → API keys" },
  { id: "kling", name: "Kling", jobs: ["video"], where: "Kling API console → Access key + Secret key", twoPart: true },
];
export const providerName = (id: string) => studioProviders.find((p) => p.id === id)?.name ?? id;
/** "auto" = own key when available, otherwise KnL AI with credits. "knl" = always KnL AI. */
export type StudioRouteChoice = "auto" | "knl" | StudioProvider;
/** Monthly pass (USD) required to run Studio jobs on the user's own API keys. */
export const studioOwnKeyPass = { id: "pass_month", price: 10, days: 30 } as const;
