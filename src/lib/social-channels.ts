/**
 * Client-safe definitions for connected social media pages.
 *
 * A "channel" is one page/profile an account can publish to. Publishing is
 * always executed by the automation engine (or a direct webhook the account
 * owns) — the Engine never stores browser-visible tokens.
 */

export interface SocialChannel {
  id: string;
  created_at: string;
  partner_id: string;
  platform: string;
  account_label: string;
  handle: string | null;
  target_ref: string | null;
  publish_mode: string;
  webhook_url: string | null;
  status: string;
  last_error: string | null;
  last_published_at: string | null;
  connected_via?: string;
  token_expires_at?: string | null;
  has_credentials?: boolean;
}

export interface SocialPublication {
  id: string;
  created_at: string;
  content_id: string;
  channel_id: string | null;
  platform: string;
  status: string;
  external_url: string | null;
  error: string | null;
}

export const publishModes = [
  {
    id: "engine",
    label: "Automation engine",
    hint: "KnL's automated pipeline posts on your behalf using the page token you paste in.",
  },
  {
    id: "publisher",
    label: "Social publisher pipeline",
    hint: "Facebook, LinkedIn and TikTok posts go through the KnL social publisher pipeline using this page's saved token.",
  },
  {
    id: "webhook",
    label: "Own webhook",
    hint: "We POST the approved post to a URL you control (Zapier, Make, your own service).",
  },
] as const;

/** What each platform needs before it can publish. */
export const channelRequirements: Record<
  string,
  { targetLabel: string; targetHint: string; tokenLabel: string; tokenHint: string }
> = {
  instagram: {
    targetLabel: "Instagram business account ID",
    targetHint: "Found in Meta Business Suite → Accounts.",
    tokenLabel: "Meta page access token",
    tokenHint: "Long-lived token with instagram_content_publish.",
  },
  facebook: {
    targetLabel: "Facebook Page ID",
    targetHint: "Page → About → Page transparency.",
    tokenLabel: "Page access token",
    tokenHint: "Long-lived token with pages_manage_posts.",
  },
  linkedin: {
    targetLabel: "LinkedIn URN",
    targetHint: "e.g. urn:li:organization:12345 for a company page.",
    tokenLabel: "LinkedIn access token",
    tokenHint: "Token with w_member_social or w_organization_social.",
  },
  x: {
    targetLabel: "X account handle",
    targetHint: "Without the @.",
    tokenLabel: "X API bearer / access token",
    tokenHint: "From your X developer app with write access.",
  },
  tiktok: {
    targetLabel: "TikTok open ID",
    targetHint: "From the TikTok developer portal.",
    tokenLabel: "TikTok access token",
    tokenHint: "Token with video.publish scope.",
  },
  whatsapp: {
    targetLabel: "WhatsApp number / list ID",
    targetHint: "The broadcast destination the engine should send to.",
    tokenLabel: "WhatsApp API token",
    tokenHint: "Cloud API permanent token.",
  },
};

export const requirementFor = (platform: string) =>
  channelRequirements[platform] ?? {
    targetLabel: "Account / page ID",
    targetHint: "The destination the engine should publish to.",
    tokenLabel: "Access token",
    tokenHint: "Credential the pipeline uses to post.",
  };

export const channelStatusTone: Record<string, string> = {
  connected: "text-emerald-600 border-emerald-500/50",
  needs_attention: "text-amber-600 border-amber-500/50",
  error: "text-destructive border-destructive/50",
  disabled: "text-muted-foreground border-border",
};

export const publicationTone: Record<string, string> = {
  queued: "text-amber-600",
  published: "text-emerald-600",
  failed: "text-destructive",
};
