export type HomeStyleQueueStatus = "waiting" | "processing" | "review" | "skipped" | "failed";

export interface HomeStyleAutomationSettings {
  enabled: boolean;
  frequency_hours: number;
  platform: string;
  style: string;
  generate_flyer: boolean;
  notes: string;
  cycle: number;
  last_run_at: string | null;
  last_status: string | null;
  last_error: string | null;
  paused_reason: string | null;
  runs: number;
}

export interface HomeStyleAutomationItem {
  id: string;
  product_id: string;
  product_revision: string;
  cycle: number;
  status: HomeStyleQueueStatus;
  content_id: string | null;
  attempt_count: number;
  last_error: string | null;
  started_at: string | null;
  completed_at: string | null;
  product_name: string;
  product_image: string | null;
  product_price: number;
  product_currency: string;
  product_active: boolean;
  draft_body: string | null;
  flyer_url: string | null;
  video_url: string | null;
}

export interface HomeStyleAutomationDashboard {
  settings: HomeStyleAutomationSettings;
  items: HomeStyleAutomationItem[];
  counts: { eligible: number; waiting: number; review: number; failed: number; skipped: number };
  next: HomeStyleAutomationItem | null;
}

export const homeStyleCadence = [
  { hours: 1, label: "Every hour" },
  { hours: 3, label: "Every 3 hours" },
  { hours: 6, label: "Every 6 hours" },
  { hours: 12, label: "Twice a day" },
  { hours: 24, label: "Once a day" },
  { hours: 48, label: "Every 2 days" },
  { hours: 168, label: "Weekly" },
] as const;

export const homeStyleStyles = [
  { id: "promotional", label: "Direct sales" },
  { id: "lifestyle", label: "Lifestyle story" },
  { id: "benefit", label: "Benefits first" },
  { id: "educational", label: "Helpful guide" },
  { id: "gift", label: "Free gift spotlight" },
] as const;

export const defaultHomeStyleAutomation: HomeStyleAutomationSettings = {
  enabled: false,
  frequency_hours: 24,
  platform: "instagram",
  style: "promotional",
  generate_flyer: true,
  notes: "",
  cycle: 1,
  last_run_at: null,
  last_status: null,
  last_error: null,
  paused_reason: null,
  runs: 0,
};