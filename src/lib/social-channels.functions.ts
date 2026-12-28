import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertPartnerAccess, resolveCallerScope } from "@/lib/account-scope.server";
import type { SocialChannel, SocialPublication } from "@/lib/social-channels";

/** Connected pages plus the publish log for the signed-in account. */
export const listSocialChannels = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<{ channels: SocialChannel[]; publications: SocialPublication[] }> => {
      const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase,context.userId,"social");
    const scope = await resolveCallerScope(context.supabase, context.userId);
      if (!scope.partnerId) return { channels: [], publications: [] };

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const [{ data: channels }, { data: pubs }, { data: secrets }] = await Promise.all([
        supabaseAdmin
          .from("social_channels")
          .select("*")
          .eq("partner_id", scope.partnerId)
          .order("created_at", { ascending: true }),
        supabaseAdmin
          .from("social_publications")
          .select("*")
          .eq("partner_id", scope.partnerId)
          .order("created_at", { ascending: false })
          .limit(50),
        supabaseAdmin.from("social_channel_secrets").select("channel_id, social_channels!inner(partner_id)").eq("social_channels.partner_id", scope.partnerId),
      ]);

      const withCreds = new Set(
        ((secrets ?? []) as { channel_id: string }[]).map((s) => s.channel_id),
      );
      return {
        channels: ((channels ?? []) as unknown as SocialChannel[]).map((c) => ({
          ...c,
          has_credentials: withCreds.has(c.id),
        })),
        publications: (pubs ?? []) as unknown as SocialPublication[],
      };
    },
  );

const channelSchema = z.object({
  id: z.string().uuid().nullable().default(null),
  platform: z.string().min(1).max(30),
  account_label: z.string().min(2).max(120),
  handle: z.string().max(120).default(""),
  target_ref: z.string().max(200).default(""),
  publish_mode: z.enum(["engine", "publisher", "webhook"]).default("engine"),
  webhook_url: z.string().max(500).default(""),
  token: z.string().max(4000).default(""),
  status: z.enum(["connected", "disabled"]).default("connected"),
});

/** Connect a page, or update an existing connection. */
export const saveSocialChannel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => channelSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase,context.userId,"social");
    const scope = await resolveCallerScope(context.supabase, context.userId);
    if (!scope.partnerId) return { ok: false, error: "No account is linked to your profile yet." };

    if (data.publish_mode === "webhook" && !data.webhook_url.trim().startsWith("http")) {
      return { ok: false, error: "Add the full webhook address, starting with https://" };
    }
    if (data.publish_mode !== "webhook" && !data.target_ref.trim()) {
      return { ok: false, error: "Add the page or account ID the engine should publish to." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const row = {
      partner_id: scope.partnerId,
      platform: data.platform,
      account_label: data.account_label.trim(),
      handle: data.handle.trim() || null,
      target_ref: data.target_ref.trim() || null,
      publish_mode: data.publish_mode,
      webhook_url: data.webhook_url.trim() || null,
      status: data.status,
      last_error: null,
      created_by: context.userId,
    };

    let channelId = data.id;
    if (channelId) {
      const { data: existing } = await supabaseAdmin
        .from("social_channels")
        .select("partner_id")
        .eq("id", channelId)
        .maybeSingle();
      if (!existing) return { ok: false, error: "Channel not found" };
      const denied = assertPartnerAccess(scope, (existing.partner_id as string | null) ?? null);
      if (denied) return { ok: false, error: denied };
      const { error } = await supabaseAdmin
        .from("social_channels")
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .update(row as any)
        .eq("id", channelId);
      if (error) return { ok: false, error: error.message };
    } else {
      const { data: inserted, error } = await supabaseAdmin
        .from("social_channels")
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .insert(row as any)
        .select("id")
        .maybeSingle();
      if (error) return { ok: false, error: error.message };
      channelId = (inserted as { id?: string } | null)?.id ?? null;
    }

    if (channelId && data.token.trim()) {
      await supabaseAdmin
        .from("social_channel_secrets")
        .upsert(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          { channel_id: channelId, credentials: { token: data.token.trim() } } as any,
          { onConflict: "channel_id" },
        );
      const { saveUserSocialCredential } = await import("@/lib/user-social-credentials.server");
      await saveUserSocialCredential({
        userId: context.userId,
        partnerId: scope.partnerId,
        provider: data.platform,
        profileName: data.account_label.trim(),
        platformAccountId: data.target_ref.trim(),
        accessToken: data.token.trim(),
      });
    }


    return { ok: true, error: null, id: channelId };
  });

export const deleteSocialChannel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase,context.userId,"social");
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("social_channels")
      .select("partner_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!existing) return { ok: false, error: "Channel not found" };
    const denied = assertPartnerAccess(scope, (existing.partner_id as string | null) ?? null);
    if (denied) return { ok: false, error: denied };
    const { error } = await supabaseAdmin.from("social_channels").delete().eq("id", data.id);
    return { ok: !error, error: error?.message ?? null };
  });

/** Publish one approved post to one or more connected pages. */
export const publishPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        channel_ids: z.array(z.string().uuid()).min(1).max(10),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase,context.userId,"social");
    const scope = await resolveCallerScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: post } = await supabaseAdmin
      .from("content_items")
      .select("id, partner_id, title, body, spec, approved_at, scheduled_for")
      .eq("id", data.id)
      .maybeSingle();
    if (!post) return { ok: false, error: "Post not found" };
    const denied = assertPartnerAccess(scope, (post.partner_id as string | null) ?? null);
    if (denied) return { ok: false, error: denied };
    if (!post.approved_at) return { ok: false, error: "Approve the post before publishing it." };
    if (!post.body) return { ok: false, error: "This post has no content yet." };

    const partnerId = post.partner_id as string;
    const { data: channels } = await supabaseAdmin
      .from("social_channels")
      .select("*")
      .in("id", data.channel_ids)
      .eq("partner_id", partnerId);
    const rows = (channels ?? []) as unknown as {
      id: string;
      platform: string;
      account_label: string;
      target_ref: string | null;
      publish_mode: string;
      webhook_url: string | null;
      status: string;
    }[];
    if (rows.length === 0) return { ok: false, error: "No connected page matched." };

    const { data: secretRows } = await supabaseAdmin
      .from("social_channel_secrets")
      .select("channel_id, credentials")
      .in(
        "channel_id",
        rows.map((r) => r.id),
      );
    const secrets = new Map(
      ((secretRows ?? []) as { channel_id: string; credentials: Record<string, unknown> }[]).map(
        (s) => [s.channel_id, s.credentials ?? {}],
      ),
    );

    const { publishToChannel } = await import("@/lib/social-publish.server");
    const { logContentEvent } = await import("@/lib/content.server");
    const spec = (post.spec ?? {}) as Record<string, string>;

    const results: { channel: string; ok: boolean; detail: string }[] = [];
    for (const channel of rows) {
      if (channel.status === "disabled") {
        results.push({ channel: channel.account_label, ok: false, detail: "Channel is paused" });
        continue;
      }
      const outcome = await publishToChannel(
        {
          channelId: channel.id,
          platform: channel.platform,
          accountLabel: channel.account_label,
          targetRef: channel.target_ref,
          publishMode: channel.publish_mode,
          webhookUrl: channel.webhook_url,
          credentials: secrets.get(channel.id) ?? {},
        },
        {
          id: post.id as string,
          title: (post.title as string) ?? "",
          body: post.body as string,
          link: spec['link'] ?? "",
          hashtags: spec['hashtags'] ?? "",
          imageUrl: spec['image_url'] ?? spec['image'] ?? null,
          videoUrl: spec['video_url'] ?? spec['video'] ?? null,

          scheduledFor: (post.scheduled_for as string | null) ?? null,
          partnerId,
          userId: context.userId,
        },

      );

      await supabaseAdmin.from("social_publications").insert({
        partner_id: partnerId,
        content_id: post.id,
        channel_id: channel.id,
        platform: channel.platform,
        status: outcome.ok ? "queued" : "failed",
        external_url: outcome.url,
        error: outcome.ok ? null : outcome.detail,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any);

      await supabaseAdmin
        .from("social_channels")
        .update(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          {
            last_published_at: outcome.ok ? new Date().toISOString() : null,
            last_error: outcome.ok ? null : outcome.detail,
            status: outcome.ok ? "connected" : "error",
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
          } as any,
        )
        .eq("id", channel.id);

      await logContentEvent(
        post.id as string,
        outcome.ok ? "published" : "failed",
        outcome.ok
          ? `Sent to ${channel.account_label} (${channel.platform})`
          : `Publishing to ${channel.account_label} failed: ${outcome.detail}`,
        { level: outcome.ok ? "info" : "error", detail: { channel_id: channel.id } },
      );

      results.push({ channel: channel.account_label, ok: outcome.ok, detail: outcome.detail });
    }

    const sent = results.filter((r) => r.ok).length;
    if (sent > 0) {
      await supabaseAdmin
        .from("content_items")
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .update({ status: "published", published_at: new Date().toISOString() } as any)
        .eq("id", post.id);
    }

    return {
      ok: sent > 0,
      error:
        sent > 0
          ? null
          : (results.find((r) => !r.ok)?.detail ?? "None of the selected pages accepted the post."),
      sent,
      results,
    };
  });
