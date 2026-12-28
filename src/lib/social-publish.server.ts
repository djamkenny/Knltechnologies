import { publicMediaUrl } from "@/lib/media-origin";
/**
 * Server-only dispatch of an approved social post to a connected page.
 *
 * Two delivery modes:
 *  - engine  → the automated pipeline receives the post plus the channel's
 *              stored credential and performs the platform API call.
 *  - webhook → the post is POSTed straight to a URL the account owns.
 */

export interface ChannelDispatch {
  channelId: string;
  platform: string;
  accountLabel: string;
  targetRef: string | null;
  publishMode: string;
  webhookUrl: string | null;
  credentials: Record<string, unknown>;
}

export interface PostDispatch {
  id: string;
  title: string;
  body: string;
  link: string;
  hashtags: string;
  imageUrl?: string | null;
  videoUrl?: string | null;
  scheduledFor: string | null;
  partnerId: string;
  /** Publishing user — their stored credential is used when available. */
  userId?: string | null;
}

/** Social platforms fetch media over the public web — never send relative paths. */
function absoluteMediaUrl(url: string | null | undefined): string | null {
  return publicMediaUrl(url, process.env["PUBLIC_APP_URL"]);
}

export async function publishToChannel(
  channel: ChannelDispatch,
  post: PostDispatch,
): Promise<{ ok: boolean; detail: string; url: string | null }> {
  // TikTok requires creator-specific audience selection and explicit consent.
  // Never fall through to shared credentials or an unattended publisher.
  if (channel.platform === 'tiktok') return { ok: false, detail: 'Publish this video from Social Media → TikTok to choose your audience and confirm consent.', url: null };
  if (post.partnerId) {
    const { modulesForPartner } = await import("./business-modules.server");
    const modules = await modulesForPartner(post.partnerId);
    if (!modules.enabled.includes("social")) return { ok:false, detail:"Social Media is disabled or unavailable for this account.", url:null };
  }
  // Normalize media before any delivery mode uses it.
  post = { ...post, imageUrl: absoluteMediaUrl(post.imageUrl), videoUrl: absoluteMediaUrl(post.videoUrl) };
  // Direct platform publishing when we hold a token — no third-party hop.
  const creds = channel.credentials as { token?: unknown; video_url?: unknown };
  let token = String(creds.token ?? "");
  let target = channel.targetRef ?? "";
  const isMeta = channel.platform === "facebook" || channel.platform === "instagram";

  // Instagram cannot accept a text-only post — fail fast with a clear reason.
  if (channel.platform === "instagram" && !post.imageUrl && !post.videoUrl) {
    return {
      ok: false,
      detail:
        "Instagram needs an image or a video — this post was sent as text only. Re-send it as Text + image, Text + video, or Everything.",
      url: null,
    };
  }

  // Prefer the publishing user's own stored credential for this platform.
  if (post.userId) {
    const { getUserSocialCredential } = await import("@/lib/user-social-credentials.server");
    const cred = await getUserSocialCredential(
      post.userId,
      channel.platform,
      channel.targetRef ?? null,
    );
    if (cred?.access_token) {
      token = cred.access_token;
      target = target || cred.platform_account_id;
    }
  }

  // Dedicated social publisher pipeline (Facebook, LinkedIn, TikTok).
  if (channel.publishMode === "publisher") {
    const { publishViaSocialPublisher } = await import("@/lib/social-publisher.server");
    return publishViaSocialPublisher({
      caption: [post.body, post.hashtags].filter(Boolean).join("\n\n"),
      mediaUrl: post.videoUrl ?? post.imageUrl ?? null,
      targetPlatform: channel.platform,
      targetAccountId: target,
      userAccessToken: token,
    });
  }

  // When an automation workflow is configured it performs the platform calls,
  // receiving the user's own account id and token in the payload.
  const { automationPublishEndpoint, publishViaAutomation } = await import(
    "@/lib/automation-publish.server"
  );
  // Facebook/Instagram publish directly with the user's own Page token; the
  // external workflow is only tried for other platforms, and a failure there
  // falls through to direct publishing instead of failing the post.
  const directMeta = channel.platform === "facebook" || channel.platform === "instagram";
  if (!directMeta && channel.publishMode === "engine" && token && target && (await automationPublishEndpoint())) {
    const viaAutomation = await publishViaAutomation({
      caption: [post.body, post.hashtags].filter(Boolean).join("\n\n"),
      mediaUrl: post.videoUrl ?? post.imageUrl ?? null,
      mediaType: post.videoUrl ? "video" : post.imageUrl ? "image" : "text",
      targetPlatform: channel.platform,
      targetAccountId: target,
      userAccessToken: token,
      postId: post.id,
      userId: post.userId ?? undefined,
      partnerId: post.partnerId,
      scheduledFor: post.scheduledFor,
      link: post.link || null,
    });
    if (viaAutomation.ok) return viaAutomation;
  }



  // Meta credentials fall back to the admin-managed platform configuration.
  if (channel.publishMode === "engine" && isMeta && (!token || !target)) {
    const { loadMetaSettings, META_NOT_CONFIGURED } = await import("@/lib/meta-settings.server");
    const settings = await loadMetaSettings();
    if (!settings || !settings.longLivedToken)
      return { ok: false, detail: META_NOT_CONFIGURED, url: null };
    token = token || settings.longLivedToken;
    target =
      target ||
      (channel.platform === "facebook" ? settings.facebookPageId : settings.instagramUserId);
    if (!target)
      return {
        ok: false,
        detail:
          channel.platform === "facebook"
            ? "No Facebook Page ID is configured — set one in Admin → Meta API."
            : "No Instagram account ID is configured — set one in Admin → Meta API.",
        url: null,
      };
  }

  // LinkedIn: prefer the KnL-managed workspace connection (no tokens stored).
  if (channel.publishMode === "engine" && channel.platform === "linkedin" && !token) {
    const { isLinkedInGatewayConfigured, publishViaGateway } = await import(
      "@/lib/linkedin-gateway.server"
    );
    if (isLinkedInGatewayConfigured()) {
      const message = [post.body, post.hashtags].filter(Boolean).join("\n\n");
      return publishViaGateway(target, {
        message,
        link: post.link || null,
        title: post.title,
      });
    }
  }


  const isManaged =
    channel.platform === "linkedin" ||
    channel.platform === "x";
  if (channel.publishMode === "engine" && isManaged && (!token || !target)) {
    const { loadPlatformSettings, notConfigured } = await import(
      "@/lib/platform-settings.server"
    );
    const settings = await loadPlatformSettings(channel.platform);
    if (!settings || !settings.accessToken)
      return { ok: false, detail: notConfigured(channel.platform), url: null };
    token = token || settings.accessToken;
    target = target || settings.targetRef;
    if (!target)
      return {
        ok: false,
        detail: `No publishing target is configured for ${channel.platform} — set one in Admin → Channel APIs.`,
        url: null,
      };
  }

  if (channel.publishMode === "engine" && token) {
    const message = [post.body, post.hashtags].filter(Boolean).join("\n\n");
    if (channel.platform === "facebook") {

      const { publishToFacebookPage } = await import("@/lib/meta-publish.server");
      return publishToFacebookPage(target, token, {
        message,
        link: post.link || null,
        imageUrl: post.imageUrl ?? null,
        videoUrl: post.videoUrl ?? null,
      });
    }
    if (channel.platform === "instagram") {
      const { publishToInstagram } = await import("@/lib/meta-publish.server");
      return publishToInstagram(target, token, {
        message,
        imageUrl: post.imageUrl ?? null,
        videoUrl: post.videoUrl ?? null,
      });
    }
    if (channel.platform === "linkedin") {
      const { publishToLinkedIn } = await import("@/lib/platform-publish.server");
      return publishToLinkedIn(target, token, {
        message,
        link: post.link || null,
        title: post.title,
      });
    }
    if (channel.platform === "x") {
      const { publishToX } = await import("@/lib/platform-publish.server");
      return publishToX(target, token, { message, link: post.link || null });
    }
  }



  const payload = {
    version: "1.0",
    kind: "social.publish",
    post: {
      id: post.id,
      title: post.title,
      body: post.body,
      link: post.link || null,
      hashtags: post.hashtags || null,
      scheduled_for: post.scheduledFor,
    },
    channel: {
      id: channel.channelId,
      platform: channel.platform,
      account: channel.accountLabel,
      target_ref: channel.targetRef,
    },
    account: { partner_id: post.partnerId },
    credentials: channel.publishMode === "engine" ? channel.credentials : undefined,
    callback_hint: "POST /api/public/engine/content-result with the content id",
  };

  if (channel.publishMode === "webhook") {
    const url = (channel.webhookUrl ?? "").trim();
    if (!url.startsWith("http")) {
      return { ok: false, detail: "This channel has no valid webhook address.", url: null };
    }
    return post_(url, payload);
  }

  const { contentEngineEndpoint } = await import("@/lib/content.server");
  const engine = contentEngineEndpoint();
  if (!engine) {
    return {
      ok: false,
      detail: "The automation engine endpoint is not configured yet — ask KnL to finish setup.",
      url: null,
    };
  }
  return post_(engine, payload);
}

async function post_(
  url: string,
  payload: Record<string, unknown>,
): Promise<{ ok: boolean; detail: string; url: string | null }> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20_000),
    });
    const text = await res.text().catch(() => "");
    if (!res.ok) {
      return { ok: false, detail: `Publisher responded ${res.status} ${text.slice(0, 200)}`, url: null };
    }
    let external: string | null = null;
    try {
      const json = JSON.parse(text) as { url?: string; permalink?: string };
      external = json.url ?? json.permalink ?? null;
    } catch {
      external = null;
    }
    return { ok: true, detail: "Sent to the publisher", url: external };
  } catch (err) {
    return { ok: false, detail: (err as Error).message, url: null };
  }
}
