/**
 * Server-only OAuth engine for connecting social accounts.
 *
 * Nothing here may be imported from a component: it reads client secrets from
 * the server environment and returns access tokens.
 */
import { createHash, randomBytes } from "node:crypto";
import { LINKEDIN_MEMBER_SCOPES, socialCallbackUrl } from "./social-connection-rules";

export interface DiscoveredAccount {
  /** Platform-side id the publisher targets (page id, IG account id, URN…). */
  targetRef: string;
  label: string;
  handle: string | null;
  /** Token used when publishing to this specific account. */
  token: string;
  refreshToken?: string | null;
  expiresAt?: string | null;
}

interface ProviderConfig {
  clientId: string;
  clientSecret: string;
  authorizeUrl: string;
  scope: string;
  usePkce: boolean;
  extraAuthParams?: Record<string, string>;
}

const env = (name: string) => process.env[name]?.trim() || "";

/** The canonical https origin providers redirect back to. */
export function oauthRedirectUri(platform: string, requestOrigin: string): string {
  return socialCallbackUrl(platform, env("PUBLIC_APP_URL"), requestOrigin);
}

export async function providerConfig(platform: string): Promise<ProviderConfig | null> {
  switch (platform) {
    case "facebook":
    case "instagram": {
      let clientId = env("META_CLIENT_ID");
      let clientSecret = env("META_CLIENT_SECRET");
      if (!clientId || !clientSecret) {
        // Fall back to the single platform Meta app saved in Admin → Meta API.
        const { loadMetaSettings } = await import("./meta-settings.server");
        const m = await loadMetaSettings().catch(() => null);
        clientId = clientId || m?.appId || "";
        clientSecret = clientSecret || m?.appSecret || "";
      }
      if (!clientId || !clientSecret) return null;
      return {
        clientId,
        clientSecret,
        authorizeUrl: "https://www.facebook.com/v21.0/dialog/oauth",
        scope:
          platform === "instagram"
            ? "pages_show_list,pages_read_engagement,instagram_basic,instagram_content_publish,business_management"
            : "pages_show_list,pages_read_engagement,pages_manage_posts,business_management",
        usePkce: false,
      };
    }
    case "linkedin": {
      const clientId = env("LINKEDIN_CLIENT_ID");
      const clientSecret = env("LINKEDIN_CLIENT_SECRET");
      if (!clientId || !clientSecret) return null;
      return {
        clientId,
        clientSecret,
        authorizeUrl: "https://www.linkedin.com/oauth/v2/authorization",
        scope: LINKEDIN_MEMBER_SCOPES,
        usePkce: false,
      };
    }
    case "x": {
      const clientId = env("X_CLIENT_ID");
      const clientSecret = env("X_CLIENT_SECRET");
      if (!clientId || !clientSecret) return null;
      return {
        clientId,
        clientSecret,
        authorizeUrl: "https://twitter.com/i/oauth2/authorize",
        scope: "tweet.read tweet.write users.read offline.access",
        usePkce: true,
      };
    }
    case "tiktok": {
      const clientId = env("TIKTOK_CLIENT_KEY");
      const clientSecret = env("TIKTOK_CLIENT_SECRET");
      if (!clientId || !clientSecret) return null;
      return {
        clientId,
        clientSecret,
        authorizeUrl: "https://www.tiktok.com/v2/auth/authorize/",
        scope: "user.info.basic,video.publish",
        usePkce: true,
        extraAuthParams: { client_key: clientId },
      };
    }
    default:
      return null;
  }
}

export const isProviderConfigured = async (platform: string) => (await providerConfig(platform)) !== null;

const base64url = (buf: Buffer) => buf.toString("base64url");

export function newPkcePair() {
  const verifier = base64url(randomBytes(48));
  const challenge = base64url(createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
}

export function newState() {
  return base64url(randomBytes(24));
}

export function buildAuthorizeUrl(
  platform: string,
  config: ProviderConfig,
  state: string,
  codeChallenge: string | null,
  redirectUri: string,
): string {
  const url = new URL(config.authorizeUrl);
  const params = url.searchParams;
  params.set("response_type", "code");
  params.set("client_id", config.clientId);
  params.set("redirect_uri", redirectUri);
  params.set("scope", config.scope);
  params.set("state", state);
  if (codeChallenge) {
    params.set("code_challenge", codeChallenge);
    params.set("code_challenge_method", "S256");
  }
  for (const [k, v] of Object.entries(config.extraAuthParams ?? {})) params.set(k, v);
  return url.toString();
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  open_id?: string;
  [key: string]: unknown;
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { error: text.slice(0, 300) };
  }
}

/** Swap the one-time code for an access token. */
export async function exchangeCode(
  platform: string,
  config: ProviderConfig,
  code: string,
  codeVerifier: string | null,
  redirectUri: string,
): Promise<TokenResponse> {

  if (platform === "facebook" || platform === "instagram") {
    const url = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
    url.searchParams.set("client_id", config.clientId);
    url.searchParams.set("client_secret", config.clientSecret);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("code", code);
    const json = await readJson(await fetch(url));
    if (!json['access_token']) throw new Error(describe(json));
    // Swap the short-lived user token for a long-lived one so the Page
    // Access Tokens derived from it do not expire (needed for automation).
    const long = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
    long.searchParams.set("grant_type", "fb_exchange_token");
    long.searchParams.set("client_id", config.clientId);
    long.searchParams.set("client_secret", config.clientSecret);
    long.searchParams.set("fb_exchange_token", String(json['access_token']));
    const longJson = await readJson(await fetch(long)).catch(() => ({}) as Record<string, unknown>);
    if (longJson['access_token']) return longJson as TokenResponse;
    return json as TokenResponse;
  }

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
  });
  const headers: Record<string, string> = {
    "content-type": "application/x-www-form-urlencoded",
  };

  if (platform === "x") {
    body.set("client_id", config.clientId);
    if (codeVerifier) body.set("code_verifier", codeVerifier);
    headers['authorization'] =
      "Basic " + Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64");
  } else if (platform === "tiktok") {
    body.set("client_key", config.clientId);
    body.set("client_secret", config.clientSecret);
    if (codeVerifier) body.set("code_verifier", codeVerifier);
  } else {
    body.set("client_id", config.clientId);
    body.set("client_secret", config.clientSecret);
  }

  const tokenUrl =
    platform === "linkedin"
      ? "https://www.linkedin.com/oauth/v2/accessToken"
      : platform === "x"
        ? "https://api.twitter.com/2/oauth2/token"
        : "https://open.tiktokapis.com/v2/oauth/token/";

  const json = await readJson(await fetch(tokenUrl, { method: "POST", headers, body }));
  if (!json['access_token']) throw new Error(describe(json));
  return json as TokenResponse;
}

function describe(json: Record<string, unknown>): string {
  const err = json['error'];
  if (typeof err === "string") return `${err}${json['error_description'] ? `: ${String(json['error_description'])}` : ""}`;
  if (err && typeof err === "object") {
    const e = err as Record<string, unknown>;
    return String(e['message'] ?? e['error_description'] ?? JSON.stringify(e));
  }
  return "The platform rejected the authorization.";
}

const expiryFrom = (seconds?: number) =>
  seconds ? new Date(Date.now() + seconds * 1000).toISOString() : null;

/** Ask the platform which pages/accounts the grant covers. */
export async function discoverAccounts(
  platform: string,
  token: TokenResponse,
): Promise<DiscoveredAccount[]> {
  const access = token.access_token;

  if (platform === "facebook" || platform === "instagram") {
    const url = new URL("https://graph.facebook.com/v21.0/me/accounts");
    url.searchParams.set(
      "fields",
      "id,name,username,access_token,instagram_business_account{id,username,name}",
    );
    url.searchParams.set("access_token", access);
    const json = (await readJson(await fetch(url))) as {
      data?: {
        id: string;
        name: string;
        username?: string;
        access_token: string;
        instagram_business_account?: { id: string; username?: string; name?: string };
      }[];
      error?: unknown;
    };
    const pages = json.data ?? [];
    if (pages.length === 0) throw new Error("No Pages were shared with this app.");

    if (platform === "facebook") {
      return pages.map((p) => ({
        targetRef: p.id,
        label: p.name,
        handle: p.username ? `@${p.username}` : null,
        token: p.access_token,
      }));
    }
    const ig = pages.flatMap((p) => {
      const account = p.instagram_business_account;
      if (!account?.id) return [];
      return [{ targetRef: account.id, label: account.name || p.name,
        handle: account.username ? `@${account.username}` : null, token: p.access_token }];
    });
    if (ig.length === 0)
      throw new Error("None of the shared Pages has an Instagram business account linked.");
    return ig;
  }

  if (platform === "linkedin") {
    const json = (await readJson(
      await fetch("https://api.linkedin.com/v2/userinfo", {
        headers: { authorization: `Bearer ${access}` },
      }),
    )) as { sub?: string; name?: string; email?: string };
    if (!json.sub) throw new Error("LinkedIn did not return a member id.");
    return [
      {
        targetRef: `urn:li:person:${json.sub}`,
        label: json.name || "LinkedIn member",
        handle: json.email ?? null,
        token: access,
        refreshToken: token.refresh_token ?? null,
        expiresAt: expiryFrom(token.expires_in),
      },
    ];
  }

  if (platform === "x") {
    const json = (await readJson(
      await fetch("https://api.twitter.com/2/users/me", {
        headers: { authorization: `Bearer ${access}` },
      }),
    )) as { data?: { id: string; name: string; username: string } };
    if (!json.data?.id) throw new Error("X did not return the authorized account.");
    return [
      {
        targetRef: json.data.id,
        label: json.data.name,
        handle: `@${json.data.username}`,
        token: access,
        refreshToken: token.refresh_token ?? null,
        expiresAt: expiryFrom(token.expires_in),
      },
    ];
  }

  if (platform === "tiktok") {
    const json = (await readJson(
      await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,username", {
        headers: { authorization: `Bearer ${access}` },
      }),
    )) as { data?: { user?: { open_id?: string; display_name?: string; username?: string } } };
    const user = json.data?.user;
    const openId = user?.open_id ?? token.open_id;
    if (!openId) throw new Error("TikTok did not return the authorized account.");
    return [
      {
        targetRef: String(openId),
        label: user?.display_name || "TikTok account",
        handle: user?.username ? `@${user.username}` : null,
        token: access,
        refreshToken: token.refresh_token ?? null,
        expiresAt: expiryFrom(token.expires_in),
      },
    ];
  }

  throw new Error("This platform does not support one-click connect yet.");
}
