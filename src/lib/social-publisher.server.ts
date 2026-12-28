/**
 * Server-only delivery to the external social publisher pipeline.
 * Handles Facebook, LinkedIn and TikTok using the pipeline's fixed schema.
 */

export const publisherPlatforms = ["facebook", "linkedin", "tiktok"];

export function socialPublisherUrl(): string {
  const env = process.env["N8N_SOCIAL_PUBLISHER_URL"];
  if (env?.trim().startsWith("http")) return env.trim();
  return "https://knlsale.app.n8n.cloud/webhook/social-publisher";
}

export interface PublisherRequest {
  caption: string;
  mediaUrl: string | null;
  targetPlatform: string;
  targetAccountId: string;
  userAccessToken: string;
}

export async function publishViaSocialPublisher(
  req: PublisherRequest,
): Promise<{ ok: boolean; detail: string; url: string | null }> {
  if (!publisherPlatforms.includes(req.targetPlatform)) {
    return {
      ok: false,
      detail: `The social publisher pipeline only supports Facebook, LinkedIn and TikTok.`,
      url: null,
    };
  }
  if (!req.targetAccountId) return { ok: false, detail: "No account ID on this page.", url: null };
  if (!req.userAccessToken) return { ok: false, detail: "No access token on this page.", url: null };
  if (!req.mediaUrl && req.targetPlatform === "tiktok")
    return { ok: false, detail: "TikTok needs a video — generate one first.", url: null };

  const payload = {
    caption: req.caption,
    mediaUrl: req.mediaUrl ?? "",
    targetPlatform: req.targetPlatform,
    targetAccountId: req.targetAccountId,
    userAccessToken: req.userAccessToken,
    privacyLevel: "PUBLIC_TO_EVERYONE",
    disableComment: false,
    disableDuet: false,
    disableStitch: false,
    brandContentToggle: false,
    brandOrganicToggle: false,
  };

  try {
    const res = await fetch(socialPublisherUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30_000),
    });
    const text = await res.text().catch(() => "");
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      /* raw text */
    }
    if (!res.ok) {
      const detail =
        typeof json['error'] === "string" ? (json['error'] as string) : text.slice(0, 200);
      return { ok: false, detail: detail || `Publisher responded ${res.status}`, url: null };
    }
    const url =
      typeof json['url'] === "string"
        ? (json['url'] as string)
        : typeof json['postUrl'] === "string"
          ? (json['postUrl'] as string)
          : null;
    return { ok: true, detail: "Sent to the social publisher", url };
  } catch (err) {
    return { ok: false, detail: (err as Error).message, url: null };
  }
}
