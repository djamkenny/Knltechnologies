/**
 * Server-only LinkedIn publishing through the Lovable connector gateway.
 *
 * The workspace LinkedIn connection is authorized once by KnL; the gateway
 * injects the OAuth access token, so no LinkedIn token ever reaches the app
 * or the browser.
 */

const GATEWAY = "https://connector-gateway.lovable.dev/linkedin";

export interface GatewayMember {
  urn: string;
  name: string;
  picture: string | null;
}

function keys(): { lovable: string; connection: string } | null {
  const lovable = process.env["LOVABLE_API_KEY"];
  const connection = process.env["LINKEDIN_API_KEY"];
  if (!lovable || !connection) return null;
  return { lovable, connection };
}

export function isLinkedInGatewayConfigured(): boolean {
  return keys() !== null;
}

async function call(
  path: string,
  init: { method: "GET" | "POST"; body?: unknown } = { method: "GET" },
): Promise<{ status: number; json: Record<string, unknown>; text: string; headers: Headers }> {
  const k = keys();
  if (!k) throw new Error("LinkedIn is not connected for this workspace.");
  const res = await fetch(`${GATEWAY}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${k.lovable}`,
      "X-Connection-Api-Key": k.connection,
      ...(init.body ? { "content-type": "application/json" } : {}),
      "x-restli-protocol-version": "2.0.0",
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
    signal: AbortSignal.timeout(25_000),
  });
  const text = await res.text().catch(() => "");
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = {};
  }
  return { status: res.status, json, text, headers: res.headers };
}

/** Identity of the LinkedIn member whose account authorized the connection. */
export async function fetchGatewayMember(): Promise<GatewayMember> {
  const { status, json, text } = await call("/v2/userinfo");
  if (status < 200 || status >= 300)
    throw new Error(`LinkedIn responded ${status}: ${text.slice(0, 240)}`);
  const sub = String(json["sub"] ?? "");
  if (!sub) throw new Error("LinkedIn did not return a member id.");
  return {
    urn: `urn:li:person:${sub}`,
    name: String(json["name"] ?? "LinkedIn member"),
    picture: (json["picture"] as string | undefined) ?? null,
  };
}

export interface GatewayPost {
  message: string;
  link?: string | null;
  title?: string;
}

/**
 * Publish a share as the given author URN — either the connected member
 * (`urn:li:person:…`) or an organization page (`urn:li:organization:…`).
 */
export async function publishViaGateway(
  authorUrn: string,
  post: GatewayPost,
): Promise<{ ok: boolean; detail: string; url: string | null }> {
  if (!isLinkedInGatewayConfigured())
    return {
      ok: false,
      detail: "LinkedIn is not connected for this workspace yet.",
      url: null,
    };

  // LinkedIn rejects anything that isn't an exact person/organization URN with
  // "403: Field Value validation failed [/author]", so normalise it here.
  let author = authorUrn.trim();
  if (/^\d+$/.test(author)) author = `urn:li:organization:${author}`;
  if (author.startsWith("urn:li:organization:"))
    author = `urn:li:organization:${author.replace(/\D/g, "")}`;
  if (!/^urn:li:(person|organization):[A-Za-z0-9_-]+$/.test(author)) {
    try {
      author = (await fetchGatewayMember()).urn;
    } catch (err) {
      return { ok: false, detail: (err as Error).message, url: null };
    }
  }


  const link = (post.link ?? "").trim();
  const body = {
    author,
    lifecycleState: "PUBLISHED",
    specificContent: {
      "com.linkedin.ugc.ShareContent": {
        shareCommentary: { text: post.message.slice(0, 2900) },
        shareMediaCategory: link ? "ARTICLE" : "NONE",
        ...(link
          ? {
              media: [
                {
                  status: "READY",
                  originalUrl: link,
                  ...(post.title ? { title: { text: post.title.slice(0, 200) } } : {}),
                },
              ],
            }
          : {}),
      },
    },
    visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
  };

  try {
    const { status, json, text, headers } = await call("/v2/ugcPosts", {
      method: "POST",
      body,
    });
    if (status < 200 || status >= 300) {
      const message =
        (json["message"] as string | undefined) ??
        (json["error"] as string | undefined) ??
        text.slice(0, 240) ??
        `LinkedIn responded ${status}`;
      const isOrg = author.startsWith("urn:li:organization:");
      if (status === 403 && isOrg)
        return {
          ok: false,
          detail:
            "LinkedIn refused posting as this company page. The connection needs organization posting rights (w_organization_social) and the authorized member must be an admin of the page.",
          url: null,
        };
      if (status === 403 || /author/i.test(message))
        return {
          ok: false,
          detail: `LinkedIn rejected the author (${author}): ${message}`,
          url: null,
        };
      return { ok: false, detail: `LinkedIn ${status}: ${message}`, url: null };
    }

    const id = headers.get("x-restli-id") ?? String(json["id"] ?? "");
    return {
      ok: true,
      detail: "Published to LinkedIn",
      url: id ? `https://www.linkedin.com/feed/update/${id}` : null,
    };
  } catch (err) {
    return { ok: false, detail: (err as Error).message, url: null };
  }
}
