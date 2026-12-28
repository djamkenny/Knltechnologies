/** Client-safe Creative Direction shape shared by every content engine. */

export const creativeEngines = [
  { id: "marketing", label: "Marketing studio" },
  { id: "awareness", label: "Awareness autopilot" },
  { id: "affiliate", label: "Affiliate autopilot" },
  { id: "home_style", label: "Home & Style automation" },
  { id: "custom_video", label: "Custom video" },
] as const;

export type CreativeEngine = (typeof creativeEngines)[number]["id"];

export interface CreativeDirection {
  engines: Record<CreativeEngine, boolean>;
  colors: { primary: string; accent: string; background: string };
  wordmark: string;
  font: string;
  layout: string;
  visual_style: string;
  mood: string;
  lighting: string;
  composition: string;
  must_include: string;
  never_include: string;
  text_rules: string;
  cta: string;
  price_badge: string;
  refs: { start: string; middle: string; end: string };
  prompt: {
    subject: string;
    scene: string;
    action: string;
    camera: string;
    ending: string;
    audio: string;
    extra: string;
  };
  seo: {
    primary_keyword: string;
    secondary_keywords: string;
    location: string;
    brand_tags: string;
  };
}

export const layoutOptions = [
  { id: "knl_poster", label: "KnL Mall poster" },
  { id: "clean_card", label: "Clean product card" },
  { id: "flyer", label: "Sales flyer with price badge" },
  { id: "lifestyle", label: "Lifestyle photo" },
  { id: "custom", label: "Custom (describe below)" },
] as const;

export const defaultCreativeDirection: CreativeDirection = {
  engines: { marketing: true, awareness: true, affiliate: true, home_style: true, custom_video: false },
  colors: { primary: "#111111", accent: "#FFD814", background: "#F5F3EE" },
  wordmark: "KNLMALL",
  font: "Modern geometric sans-serif, heavy headings",
  layout: "knl_poster",
  visual_style: "",
  mood: "",
  lighting: "",
  composition: "",
  must_include: "",
  never_include: "",
  text_rules: "",
  cta: "",
  price_badge: "",
  refs: { start: "", middle: "", end: "" },
  prompt: { subject: "", scene: "", action: "", camera: "", ending: "", audio: "", extra: "" },
  seo: {
    primary_keyword: "",
    secondary_keywords: "",
    location: "Accra, Ghana",
    brand_tags: "#KnLMall #ShopGhana",
  },
};

/** Deep-merge a stored (possibly partial) direction over the defaults. */
export function normalizeDirection(raw: unknown): CreativeDirection {
  const r = (raw ?? {}) as Partial<CreativeDirection>;
  const d = defaultCreativeDirection;
  return {
    ...d,
    ...r,
    engines: { ...d.engines, ...(r.engines ?? {}) },
    colors: { ...d.colors, ...(r.colors ?? {}) },
    refs: { ...d.refs, ...(r.refs ?? {}) },
    prompt: { ...d.prompt, ...(r.prompt ?? {}) },
    seo: { ...d.seo, ...(r.seo ?? {}) },
  };
}

const layoutText: Record<string, string> = {
  knl_poster: "tall KnL Mall retail poster layout",
  clean_card: "clean minimal product card with generous white space",
  flyer: "sales flyer with a large circular price badge and call-to-action bar",
  lifestyle: "natural lifestyle photograph with the product in real use",
  custom: "",
};

/** Visual direction shared by images and videos. */
export function visualLines(d: CreativeDirection): string[] {
  return [
    layoutText[d.layout] && `Layout: ${layoutText[d.layout]}.`,
    `Brand palette: primary ${d.colors.primary}, accent ${d.colors.accent}, background ${d.colors.background}.`,
    d.wordmark && `Brand wordmark text, spelled exactly "${d.wordmark}", as plain text only — no logo symbol.`,
    d.font && `Typography: ${d.font}.`,
    d.visual_style && `Visual style: ${d.visual_style}.`,
    d.mood && `Mood: ${d.mood}.`,
    d.lighting && `Lighting: ${d.lighting}.`,
    d.composition && `Composition: ${d.composition}.`,
    d.must_include && `Must include: ${d.must_include}.`,
    d.never_include && `Never include: ${d.never_include}.`,
    d.text_rules && `On-image text rules: ${d.text_rules}.`,
    d.cta && `Call-to-action wording, spelled exactly: "${d.cta}".`,
    d.price_badge && `Price badge style: ${d.price_badge}.`,
    d.prompt.subject && `Subject: ${d.prompt.subject}.`,
    d.prompt.scene && `Scene: ${d.prompt.scene}.`,
    d.prompt.extra && `Extra direction: ${d.prompt.extra}.`,
  ].filter(Boolean) as string[];
}

export function imageDirection(d: CreativeDirection, refCount: { start: boolean; middle: boolean; end: boolean }): string {
  const refs = [
    refCount.start && "the START reference sets the overall layout and brand look",
    refCount.middle && "the MIDDLE reference shows the subject/product to feature",
    refCount.end && "the END reference sets the finishing call-to-action style",
  ].filter(Boolean);
  return [
    "CREATIVE DIRECTION:",
    ...visualLines(d),
    refs.length ? `Reference images attached after any product photos: ${refs.join("; ")}. Match their style; do not copy other brands.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function videoDirection(d: CreativeDirection, has: { start: boolean; middle: boolean; end: boolean }): string {
  return [
    "CREATIVE DIRECTION:",
    ...visualLines(d),
    has.start && "The clip opens on the START reference frame.",
    has.middle && "Midway, the shot moves to feature the subject shown in the MIDDLE reference.",
    has.end && "It ends on framing that matches the END reference.",
    d.prompt.action && `Action: ${d.prompt.action}.`,
    d.prompt.camera && `Camera: ${d.prompt.camera}.`,
    d.prompt.ending && `Ending: ${d.prompt.ending}.`,
    d.prompt.audio && `Audio: ${d.prompt.audio}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

export interface PostSeo {
  title: string;
  keywords: string[];
  alt_text: string;
  tags: { brand: string[]; niche: string[]; local: string[] };
}
