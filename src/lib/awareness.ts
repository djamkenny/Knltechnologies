/** Client-safe definitions for the awareness content engine. */

export interface AwarenessSettings {
  enabled: boolean;
  auto_publish: boolean;
  media_mode: "text" | "image" | "video" | "all";
  frequency_hours: number;
  platform: string;
  focus: string;
  style: string;
  notes: string;
  last_run_at: string | null;
  last_status: string | null;
  last_error: string | null;
  runs: number;
}

export const awarenessFocus = [
  { id: "mixed", label: "KnL Mall & KnL Technologies" },
  { id: "mall", label: "KnL Mall only" },
  { id: "tech", label: "KnL Technologies only" },
] as const;

export const awarenessMedia = [
  { id: "text", label: "Text only" },
  { id: "image", label: "Text + image" },
  { id: "video", label: "Text + video" },
  { id: "all", label: "Everything" },
] as const;

/** How each post should read — chosen per account, rotated when "mixed". */
export const awarenessStyles = [
  {
    id: "mixed",
    label: "Mixed (rotate styles)",
    direction: "",
  },
  {
    id: "educational",
    label: "Educational / how it works",
    direction:
      "Teach one clear idea step by step. Plain language, no hype, the reader should learn something useful even if they never buy.",
  },
  {
    id: "promotional",
    label: "Promotional / offer",
    direction:
      "Lead with the benefit and make a confident, direct offer. One strong reason to act now and a clear call to action.",
  },
  {
    id: "story",
    label: "Story / behind the scenes",
    direction:
      "Open with a short, concrete scene about a business owner or shopper, then connect it to what we do. Warm and human, first person plural.",
  },
  {
    id: "tips",
    label: "Tips list",
    direction:
      "Give 3 to 5 short, numbered, practical tips a business owner can use today, then a one-line close.",
  },
  {
    id: "question",
    label: "Question / conversation starter",
    direction:
      "Open with a sharp question your audience is already asking, answer it briefly, and invite replies in the comments.",
  },
  {
    id: "announcement",
    label: "Announcement",
    direction:
      "Write it as news: what is new, who it is for, and what to do next. Short sentences, confident tone.",
  },
  {
    id: "testimonial",
    label: "Social proof",
    direction:
      "Frame it around results and trust — what merchants get, why shoppers trust the marketplace. Never invent fake names, quotes or numbers.",
  },
] as const;

export const styleDirection = (id: string, index: number): { id: string; direction: string } => {
  const real =
    id === "mixed"
      ? awarenessStyles.filter((s) => s.id !== "mixed")[
          index % (awarenessStyles.length - 1)
        ]!
      : (awarenessStyles.find((s) => s.id === id) ?? awarenessStyles[1]!);
  return { id: real.id, direction: real.direction };
};

export const awarenessCadence = [
  { hours: 0.5, label: "Every 30 minutes" },
  { hours: 1, label: "Every hour" },
  { hours: 3, label: "Every 3 hours" },
  { hours: 6, label: "Every 6 hours" },
  { hours: 12, label: "Twice a day" },
  { hours: 24, label: "Once a day" },
  { hours: 48, label: "Every 2 days" },
  { hours: 72, label: "Every 3 days" },
  { hours: 168, label: "Weekly" },
] as const;

export const defaultAwareness: AwarenessSettings = {
  enabled: false,
  auto_publish: false,
  media_mode: "image",
  frequency_hours: 24,
  platform: "instagram",
  focus: "mixed",
  style: "mixed",
  notes: "",
  last_run_at: null,
  last_status: null,
  last_error: null,
  runs: 0,
};

