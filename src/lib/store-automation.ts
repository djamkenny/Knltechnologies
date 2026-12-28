export const automationKinds = [
  { id: "text", label: "Text posts", unit: "posts" },
  { id: "image", label: "Images", unit: "images" },
  { id: "video", label: "Videos", unit: "videos" },
] as const;

export type AutomationKind = (typeof automationKinds)[number]["id"];

export const automationCadence = [
  { hours: 6, label: "Every 6 hours" },
  { hours: 12, label: "Twice a day" },
  { hours: 24, label: "Daily" },
  { hours: 48, label: "Every 2 days" },
  { hours: 72, label: "Every 3 days" },
  { hours: 168, label: "Weekly" },
  { hours: 336, label: "Every 2 weeks" },
];

export interface StoreAutomation {
  storefront_id: string;
  cursor?: number;
  text_enabled: boolean;
  image_enabled: boolean;
  video_enabled: boolean;
  text_limit: number;
  image_limit: number;
  video_limit: number;
  text_hours: number;
  image_hours: number;
  video_hours: number;
  text_cap: number;
  image_cap: number;
  video_cap: number;
  admin_paused: boolean;
  period: string;
  text_used: number;
  image_used: number;
  video_used: number;
  last_text_at: string | null;
  last_image_at: string | null;
  last_video_at: string | null;
  style: string;
  colors: string;
  notes: string;
  image_brief_enabled: boolean;
  image_scene_enabled: boolean;
  image_people_enabled: boolean;
  image_headline_enabled: boolean;
  image_offer_enabled: boolean;
  image_cta_enabled: boolean;
  image_custom_prompt_enabled: boolean;
  image_scene: string;
  image_people: string;
  image_headline: string;
  image_offer: string;
  image_cta: string;
  image_custom_prompt: string;
  ref_start: string;
  ref_middle: string;
  ref_end: string;
  last_status: string | null;
  last_error: string | null;
  auto_post?: boolean;
  post_channel_ids?: string[];
}

export interface StoreAutomationOutput {
  id: string;
  kind: string;
  listing_title: string;
  body: string | null;
  media_url: string | null;
  status: string;
  error: string | null;
  post_result?: string | null;
  created_at: string;
}

export interface StoreAutomationView {
  store: { id: string; handle: string; display_name: string };
  settings: StoreAutomation;
  outputs: StoreAutomationOutput[];
  channels: { id: string; platform: string; account_label: string; status: string }[];
}

export const currentPeriod = () => new Date().toISOString().slice(0, 7);

export function defaultStoreAutomation(storefrontId: string): StoreAutomation {
  return {
    storefront_id: storefrontId,
    text_enabled: false, image_enabled: false, video_enabled: false,
    text_limit: 30, image_limit: 10, video_limit: 0,
    text_hours: 24, image_hours: 48, video_hours: 168,
    text_cap: 60, image_cap: 20, video_cap: 0,
    admin_paused: false, period: currentPeriod(),
    text_used: 0, image_used: 0, video_used: 0,
    last_text_at: null, last_image_at: null, last_video_at: null,
    style: "", colors: "", notes: "",
    image_brief_enabled: true,
    image_scene_enabled: true, image_people_enabled: true, image_headline_enabled: true,
    image_offer_enabled: true, image_cta_enabled: true, image_custom_prompt_enabled: true,
    image_scene: "", image_people: "product_only", image_headline: "", image_offer: "", image_cta: "", image_custom_prompt: "",
    ref_start: "", ref_middle: "", ref_end: "",
    last_status: null, last_error: null, auto_post: false, post_channel_ids: [],
  };
}
