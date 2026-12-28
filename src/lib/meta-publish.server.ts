/**
 * Server-only Meta Graph API publishing.
 *
 * Facebook Pages: a single POST to /{page-id}/feed.
 * Instagram: the 3-step container workflow —
 *   1. POST /{ig-user-id}/media          → creates an un-cached media container
 *   2. GET  /{container-id}?fields=status_code → poll until FINISHED
 *   3. POST /{ig-user-id}/media_publish  → publishes the container
 *
 * Tokens never leave the server: they are read from the service-role
 * `social_channel_secrets` table by the caller and passed in here.
 */

const GRAPH_VERSION = process.env['META_GRAPH_VERSION'] ?? "v21.0";
const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;

export interface MetaResult {
  ok: boolean;
  detail: string;
  url: string | null;
}

interface GraphError {
  error?: { message?: string; code?: number; error_subcode?: number };
}

async function graph<T>(
  path: string,
  init: { method: "GET" | "POST"; token: string; params?: Record<string, string> },
): Promise<{ ok: boolean; data: T | null; error: string | null }> {
  const url = new URL(`${GRAPH}${path}`);
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(init.params ?? {})) {
    if (v === "" || v === undefined) continue;
    if (init.method === "GET") url.searchParams.set(k, v);
    else body.set(k, v);
  }
  if (init.method === "POST") body.set("access_token", init.token);
  else url.searchParams.set("access_token", init.token);

  try {
    const res = await fetch(url.toString(), {
      method: init.method,
      headers:
        init.method === "POST"
          ? { "Content-Type": "application/x-www-form-urlencoded" }
          : { Accept: "application/json" },
      body: init.method === "POST" ? body.toString() : null,
      signal: AbortSignal.timeout(20_000),
    });
    const text = await res.text();
    let json: unknown = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    if (!res.ok) {
      const message = (json as GraphError)?.error?.message ?? text.slice(0, 200);
      return { ok: false, data: null, error: message || `Graph responded ${res.status}` };
    }
    return { ok: true, data: json as T, error: null };
  } catch (err) {
    return { ok: false, data: null, error: (err as Error).message };
  }
}

export interface MetaPost {
  message: string;
  link?: string | null;
  imageUrl?: string | null;
  videoUrl?: string | null;
}

/** Publish a text (or link/photo) post to a Facebook Page feed. */
export async function publishToFacebookPage(
  pageId: string,
  token: string,
  post: MetaPost,
): Promise<MetaResult> {
  if (!pageId) return { ok: false, detail: "This channel has no Facebook Page ID.", url: null };
  if (!token) return { ok: false, detail: "No page access token is stored for this page.", url: null };

  const image = (post.imageUrl ?? "").trim();
  const video = (post.videoUrl ?? "").trim();
  const path = video
    ? `/${pageId}/videos`
    : image
      ? `/${pageId}/photos`
      : `/${pageId}/feed`;
  const params: Record<string, string> = video
    ? { file_url: video, description: post.message }
    : image
      ? { url: image, caption: post.message }
      : { message: post.message, ...(post.link ? { link: post.link } : {}) };

  const res = await graph<{ id?: string; post_id?: string }>(path, {
    method: "POST",
    token,
    params,
  });
  if (!res.ok) return { ok: false, detail: res.error ?? "Facebook rejected the post.", url: null };

  const id = res.data?.post_id ?? res.data?.id ?? null;
  return {
    ok: true,
    detail: "Published to Facebook",
    url: id ? `https://www.facebook.com/${id}` : null,
  };
}

const POLL_ATTEMPTS = 12;
const POLL_DELAY_MS = 2_500;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Run the 3-step Instagram container workflow and return the permalink. */
export async function publishToInstagram(
  igUserId: string,
  token: string,
  post: MetaPost,
): Promise<MetaResult> {
  if (!igUserId)
    return { ok: false, detail: "This channel has no Instagram business account ID.", url: null };
  if (!token) return { ok: false, detail: "No access token is stored for this account.", url: null };

  const image = (post.imageUrl ?? "").trim();
  const video = (post.videoUrl ?? "").trim();
  if (!image && !video)
    return {
      ok: false,
      detail: "Instagram requires an image or a video — add one to this post.",
      url: null,
    };

  // 1. Create the media container (a video becomes a Reel).
  const created = await graph<{ id?: string }>(`/${igUserId}/media`, {
    method: "POST",
    token,
    params: video
      ? { media_type: "REELS", video_url: video, caption: post.message }
      : { image_url: image, caption: post.message },
  });
  if (!created.ok || !created.data?.id)
    return {
      ok: false,
      detail: created.error ?? "Instagram did not return a media container.",
      url: null,
    };
  const containerId = created.data.id;

  // 2. Poll the container until it finishes processing.
  let status = "IN_PROGRESS";
  let lastError: string | null = null;
  for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt += 1) {
    await wait(POLL_DELAY_MS);
    const check = await graph<{ status_code?: string; status?: string }>(`/${containerId}`, {
      method: "GET",
      token,
      params: { fields: "status_code,status" },
    });
    if (!check.ok) {
      lastError = check.error;
      continue;
    }
    status = check.data?.status_code ?? "IN_PROGRESS";
    if (status === "FINISHED") break;
    if (status === "ERROR" || status === "EXPIRED") {
      return {
        ok: false,
        detail: `Instagram could not process the media (${status}). ${check.data?.status ?? ""}`.trim(),
        url: null,
      };
    }
  }
  if (status !== "FINISHED")
    return {
      ok: false,
      detail: lastError
        ? `Instagram media never finished processing: ${lastError}`
        : "Instagram media is still processing — try publishing again shortly.",
      url: null,
    };

  // 3. Publish the finished container.
  const published = await graph<{ id?: string }>(`/${igUserId}/media_publish`, {
    method: "POST",
    token,
    params: { creation_id: containerId },
  });
  if (!published.ok || !published.data?.id)
    return {
      ok: false,
      detail: published.error ?? "Instagram rejected the publish step.",
      url: null,
    };

  const permalink = await graph<{ permalink?: string }>(`/${published.data.id}`, {
    method: "GET",
    token,
    params: { fields: "permalink" },
  });

  return {
    ok: true,
    detail: "Published to Instagram",
    url: permalink.data?.permalink ?? null,
  };
}
