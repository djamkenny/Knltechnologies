/**
 * Shared (client-safe) definition of a content brief: everything the
 * automated content pipeline needs to produce the piece.
 */

export const contentTones = [
  { id: "professional", label: "Professional" },
  { id: "conversational", label: "Conversational" },
  { id: "authoritative", label: "Authoritative" },
  { id: "playful", label: "Playful" },
  { id: "technical", label: "Technical" },
] as const;

export const contentGoals = [
  { id: "awareness", label: "Awareness" },
  { id: "lead_gen", label: "Lead generation" },
  { id: "education", label: "Education" },
  { id: "conversion", label: "Conversion" },
  { id: "retention", label: "Retention / nurture" },
] as const;

export const contentLengths = [
  { id: "short", label: "Short (≤300 words)" },
  { id: "medium", label: "Medium (300–800)" },
  { id: "long", label: "Long (800–1500)" },
  { id: "deep", label: "Deep dive (1500+)" },
] as const;

export interface ContentSpec {
  audience?: string;
  goal?: string;
  tone?: string;
  length?: string;
  language?: string;
  keywords?: string;
  cta?: string;
  references?: string;
  must_include?: string;
  avoid?: string;
  notes?: string;
}

export const automationStatusLabel: Record<string, string> = {
  not_sent: "Not submitted",
  queued: "Sent to pipeline",
  failed: "Submission failed",
  processing: "Generating",
  done: "Draft returned",
  approved: "Approved",
  invalid: "Invalid pipeline payload",
};

/** Tone for the pipeline status chip. */
export type AutomationTone = "idle" | "active" | "done" | "error";

export const automationTone: Record<string, AutomationTone> = {
  not_sent: "idle",
  queued: "active",
  processing: "active",
  done: "done",
  approved: "done",
  failed: "error",
  invalid: "error",
};

export const contentEventStages: { id: string; label: string }[] = [
  { id: "submitted", label: "Submitted" },
  { id: "drafting", label: "Drafting" },
  { id: "generating", label: "Generating" },
  { id: "completed", label: "Completed" },
];

export const stageLabel = (id: string) =>
  contentEventStages.find((s) => s.id === id)?.label ??
  id.charAt(0).toUpperCase() + id.slice(1);

export interface ContentEvent {
  id: string;
  created_at: string;
  content_id: string;
  stage: string;
  level: string;
  message: string;
  detail: Record<string, string | number | boolean | null>;
}
