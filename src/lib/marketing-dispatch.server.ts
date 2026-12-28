/**
 * Server-only dispatch of a marketing/awareness post to the connected pages of
 * an account. Shared by the manual marketing studio and the awareness engine so
 * both behave identically and record the same publication rows.
 */
import { platformLabel } from "@/lib/social";

export type MediaMode = "text" | "image" | "video" | "all";

export interface DispatchResult {
  ok: boolean;
  sent: number;
  results: { channel: string; ok: boolean; detail: string; url: string | null }[];
  error: string | null;
}

function specOf(row: { spec?: unknown }): Record<string, string> {
  return (row.spec ?? {}) as Record<string, string>;
}

async function patchSpec(id: string, patch: Record<string, string>) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("content_items").select("spec").eq("id", id).maybeSingle();
  const spec = { ...((data?.spec ?? {}) as Record<string, string>), ...patch };
  await supabaseAdmin
    .from("content_items")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .update({ spec } as any)
    .eq("id", id);
}

/** Send one content item to every (or the selected) connected page. */
export async function dispatchPost(opts: {
  partnerId: string;
  contentId: string;
  ownerId: string;
  media: MediaMode;
  channelIds?: string[];
}): Promise<DispatchResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const fail = (error: string): DispatchResult => ({ ok: false, sent: 0, results: [], error });

  const { data: postRow } = await supabaseAdmin
    .from("content_items")
    .select("id, partner_id, title, body, spec")
    .eq("id", opts.contentId)
    .eq("partner_id", opts.partnerId)
    .maybeSingle();
  const post = postRow as Record<string, unknown> | null;
  if (!post) return fail("Post not found");
  if (!post['body']) return fail("This post has no content yet.");
  const spec = specOf(post as { spec?: unknown });

  let query = supabaseAdmin.from("social_channels").select("*").eq("partner_id", opts.partnerId);
  if (opts.channelIds?.length) query = query.in("id", opts.channelIds);
  const { data: channels } = await query;
  const rows = (channels ?? []) as unknown as {
    id: string;
    platform: string;
    account_label: string;
    target_ref: string | null;
    publish_mode: string;
    webhook_url: string | null;
    status: string;
  }[];
  if (rows.length === 0)
    return fail("No pages are connected on this account yet — connect them first.");

  const { data: secretRows } = await supabaseAdmin
    .from("social_channel_secrets")
    .select("channel_id, credentials")
    .in("channel_id", rows.map((r) => r.id));
  const secrets = new Map(
    ((secretRows ?? []) as { channel_id: string; credentials: Record<string, unknown> }[]).map((s) => [
      s.channel_id,
      s.credentials ?? {},
    ]),
  );

  const { publishToChannel } = await import("@/lib/social-publish.server");
  const results: DispatchResult["results"] = [];

  const imageUrl = (spec['image_url'] as string | undefined) || null;
  const videoUrl = (spec['video_url'] as string | undefined) || null;

  const variants: { label: string; image: string | null; video: string | null }[] = [];
  if (opts.media === "text") variants.push({ label: "text", image: null, video: null });
  if (opts.media === "image") {
    if (!imageUrl) return fail("This post has no image yet — generate one first.");
    variants.push({ label: "image", image: imageUrl, video: null });
  }
  if (opts.media === "video") {
    if (!videoUrl) return fail("This post has no video yet — generate one first.");
    variants.push({ label: "video", image: null, video: videoUrl });
  }
  if (opts.media === "all") {
    if (imageUrl) variants.push({ label: "image", image: imageUrl, video: null });
    if (videoUrl) variants.push({ label: "video", image: null, video: videoUrl });
    if (variants.length === 0) variants.push({ label: "text", image: null, video: null });
  }

  for (const channel of rows) {
    if (channel.status === "disabled") {
      results.push({ channel: channel.account_label, ok: false, detail: "Page is paused", url: null });
      continue;
    }
    for (const variant of variants) {
      const outcome = await publishToChannel(
        {
          channelId: channel.id,
          platform: channel.platform,
          accountLabel: channel.account_label,
          targetRef: channel.target_ref,
          publishMode: channel.publish_mode,
          webhookUrl: channel.webhook_url,
          credentials: {
            ...(secrets.get(channel.id) ?? {}),
            ...(variant.video ? { video_url: variant.video } : {}),
          },
        },
        {
          id: post['id'] as string,
          title: (post['title'] as string) ?? "",
          body: post['body'] as string,
          link: spec['link'] ?? "",
          hashtags: spec['hashtags'] ?? "",
          imageUrl: variant.image,
          videoUrl: variant.video,
          scheduledFor: null,
          partnerId: opts.partnerId,
          userId: opts.ownerId,
        },
      );

      await supabaseAdmin.from("social_publications").insert({
        partner_id: opts.partnerId,
        content_id: post['id'],
        channel_id: channel.id,
        platform: channel.platform,
        status: outcome.ok ? "queued" : "failed",
        external_url: outcome.url,
        error: outcome.ok ? null : outcome.detail,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any);

      const suffix = variants.length > 1 ? ` — ${variant.label}` : "";
      results.push({
        channel: `${channel.account_label} (${platformLabel(channel.platform)})${suffix}`,
        ok: outcome.ok,
        detail: outcome.detail,
        url: outcome.url,
      });
    }
  }

  const sent = results.filter((r) => r.ok).length;
  if (sent > 0) {
    const links = results
      .filter((r) => r.ok && r.url)
      .map((r) => ({ channel: r.channel, url: r.url as string }));
    let prior: { channel: string; url: string }[] = [];
    try {
      prior = JSON.parse(spec['published_links'] ?? "[]") as { channel: string; url: string }[];
    } catch {
      prior = [];
    }
    const merged = [...prior, ...links].filter(
      (l, i, all) => all.findIndex((x) => x.url === l.url) === i,
    );
    await patchSpec(post['id'] as string, { published_links: JSON.stringify(merged) });
    await supabaseAdmin
      .from("content_items")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update({ status: "published", published_at: new Date().toISOString() } as any)
      .eq("id", post['id'] as string);
  }

  return {
    ok: sent > 0,
    sent,
    results,
    error: sent > 0 ? null : (results.find((r) => !r.ok)?.detail ?? "No page accepted the post."),
  };
}
