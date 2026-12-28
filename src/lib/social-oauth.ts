/**
 * Client-safe description of the "sign in with the platform" connect flow.
 *
 * Each provider below is a real OAuth 2.0 authorization-code flow. The browser
 * only ever sees the authorize URL — the code exchange, the access token and
 * any refresh token stay on the server.
 */

export interface SocialOAuthProvider {
  /** Matches the platform id used by social_channels.platform. */
  id: string;
  label: string;
  /** What the user is granting. */
  grants: string;
  /** Which credentials an admin must configure for this provider. */
  secrets: string[];
}

export const socialOAuthProviders: SocialOAuthProvider[] = [
  {
    id: "facebook",
    label: "Facebook Page",
    grants: "Manage and publish posts on the Pages you select.",
    secrets: ["META_CLIENT_ID", "META_CLIENT_SECRET"],
  },
  {
    id: "instagram",
    label: "Instagram Business",
    grants: "Publish content to Instagram business accounts linked to your Pages.",
    secrets: ["META_CLIENT_ID", "META_CLIENT_SECRET"],
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    grants: "Post on your behalf as the signed-in member.",
    secrets: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
  },
  {
    id: "x",
    label: "X (Twitter)",
    grants: "Read your profile and publish posts.",
    secrets: ["X_CLIENT_ID", "X_CLIENT_SECRET"],
  },
  {
    id: "tiktok",
    label: "TikTok",
    grants: "Read your basic profile and publish videos.",
    secrets: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"],
  },
];

export const oauthProvider = (id: string) => socialOAuthProviders.find((p) => p.id === id) ?? null;

/** Result of the popup handshake, posted back to the studio window. */
export interface SocialOAuthMessage {
  type: "knl-social-oauth";
  ok: boolean;
  platform: string;
  connected?: number;
  error?: string;
}

export const OAUTH_MESSAGE = "knl-social-oauth";
