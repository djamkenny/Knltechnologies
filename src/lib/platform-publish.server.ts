/**
 * Server-only publishing for the non-Meta platforms.
 *
 * Tokens are read from the service-role `social_channel_secrets` table by the
 * caller and passed in here — they never reach the browser.
 */

export interface PlatformResult {
  ok: boolean;
  detail: string;
  url: string | null;
}

export interface PlatformPost {
  message: string;
  link?: string | null;
  imageUrl?: string | null;
  /** Public video URL — required by TikTok. */
  videoUrl?: string | null;
  title?: string;
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text().catch(() => "");
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { raw: text.slice(0, 300) };
  }
}

function describe(json: Record<string, unknown>, fallback: string): string {
  const err = json['error'];
  if (typeof err === "string") return err;
  if (err && typeof err === "object") {
    const e = err as Record<string, unknown>;
    return String(e['message'] ?? e['code'] ?? fallback);
  }
  return String(json['message'] ?? json['detail'] ?? json['raw'] ?? fallback);
}

/** Publish a text (or article/image) share to a LinkedIn member or organization. */
export async function publishToLinkedIn(
  authorUrn: string,
  token: string,
  post: PlatformPost,
): Promise<PlatformResult> {
  if (!authorUrn) return { ok: false, detail: "This channel has no LinkedIn author URN.", url: null };
  if (!token) return { ok: false, detail: "No access token is stored for this account.", url: null };

  const link = (post.link ?? "").trim();
  const media = link
    ? [
        {
          status: "READY",
          originalUrl: link,
          ...(post.title ? { title: { text: post.title.slice(0, 200) } } : {}),
        },
      ]
    : [];

  const body = {
    author: authorUrn,
    lifecycleState: "PUBLISHED",
    specificContent: {
      "com.linkedin.ugc.ShareContent": {
        shareCommentary: { text: post.message.slice(0, 2900) },
        shareMediaCategory: link ? "ARTICLE" : "NONE",
        ...(media.length ? { media } : {}),
      },
    },
    visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
  };

  try {
    const res = await fetch("https://api.linkedin.com/v2/ugcPosts", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        "x-restli-protocol-version": "2.0.0",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const json = await readJson(res);
    if (!res.ok) return { ok: false, detail: describe(json, `LinkedIn responded ${res.status}`), url: null };
    const id = res.headers.get("x-restli-id") ?? String(json['id'] ?? "");
    return {
      ok: true,
      detail: "Published to LinkedIn",
      url: id ? `https://www.linkedin.com/feed/update/${id}` : null,
    };
  } catch (err) {
    return { ok: false, detail: (err as Error).message, url: null };
  }
}

/** Publish a tweet with the authorized user's OAuth 2.0 token. */
export async function publishToX(
  userId: string,
  token: string,
  post: PlatformPost,
): Promise<PlatformResult> {
  if (!token) return { ok: false, detail: "No access token is stored for this account.", url: null };

  const link = (post.link ?? "").trim();
  const text = [post.message, link].filter(Boolean).join("\n\n").slice(0, 280);

  try {
    const res = await fetch("https://api.twitter.com/2/tweets", {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(20_000),
    });
    const json = await readJson(res);
    if (!res.ok) {
      const errs = json['errors'];
      const first = Array.isArray(errs) ? (errs[0] as Record<string, unknown> | undefined) : undefined;
      const detail = first
        ? String(first['detail'] ?? first['message'] ?? `X responded ${res.status}`)
        : describe(json, `X responded ${res.status}`);
      return { ok: false, detail, url: null };
    }
    const id = String((json['data'] as { id?: string } | undefined)?.id ?? "");
    return {
      ok: true,
      detail: "Published to X",
      url: id ? `https://x.com/${userId || "i"}/status/${id}` : null,
    };
  } catch (err) {
    return { ok: false, detail: (err as Error).message, url: null };
  }
}

const POLL_ATTEMPTS = 10;
const POLL_DELAY_MS = 3_000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * TikTok direct post: initialise a PULL_FROM_URL video publish, then poll the
 * publish status until it leaves processing.
 */
export async function publishToTikTok(
  _openId: string,
  token: string,
  post: PlatformPost,
): Promise<PlatformResult> {
  if (!token) return { ok: false, detail: "No access token is stored for this account.", url: null };
  const video = (post.videoUrl ?? "").trim();
  if (!video)
    return {
      ok: false,
      detail: "TikTok needs a public video link — add one to this post before publishing.",
      url: null,
    };

  const headers = {
    authorization: `Bearer ${token}`,
    "content-type": "application/json; charset=UTF-8",
  };

  try {
    const init = await fetch("https://open.tiktokapis.com/v2/post/publish/video/init/", {
      method: "POST",
      headers,
      body: JSON.stringify({
        post_info: {
          title: post.message.slice(0, 2200),
          privacy_level: "SELF_ONLY",
          disable_comment: false,
        },
        source_info: { source: "PULL_FROM_URL", video_url: video },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const initJson = await readJson(init);
    const initError = initJson['error'] as { code?: string; message?: string } | undefined;
    const publishId = (initJson['data'] as { publish_id?: string } | undefined)?.publish_id;
    if (!init.ok || !publishId || (initError?.code && initError.code !== "ok"))
      return {
        ok: false,
        detail: initError?.message || describe(initJson, "TikTok rejected the upload."),
        url: null,
      };

    for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt += 1) {
      await wait(POLL_DELAY_MS);
      const check = await fetch("https://open.tiktokapis.com/v2/post/publish/status/fetch/", {
        method: "POST",
        headers,
        body: JSON.stringify({ publish_id: publishId }),
        signal: AbortSignal.timeout(20_000),
      });
      const json = await readJson(check);
      const data = json['data'] as { status?: string; fail_reason?: string } | undefined;
      const status = data?.status ?? "PROCESSING";
      if (status === "PUBLISH_COMPLETE")
        return { ok: true, detail: "Published to TikTok", url: null };
      if (status === "FAILED")
        return {
          ok: false,
          detail: `TikTok could not publish the video${data?.fail_reason ? `: ${data.fail_reason}` : "."}`,
          url: null,
        };
    }
    return {
      ok: true,
      detail: "TikTok is still processing the video — it will appear shortly.",
      url: null,
    };
  } catch (err) {
    return { ok: false, detail: (err as Error).message, url: null };
  }
}
