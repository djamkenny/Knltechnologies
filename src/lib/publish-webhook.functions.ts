import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";
import { z } from "zod";

export interface PublishWebhookState {
  url: string;
  source: "override" | "environment" | "none";
}

/** Read the automation publishing webhook (operator override, else env). */
export const getPublishWebhook = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PublishWebhookState> => {
    await requireAdminScope(context.supabase, context.userId);
    const { automationPublishOverride, automationPublishEnvEndpoint } = await import(
      "./automation-publish.server"
    );
    const override = await automationPublishOverride();
    if (override) return { url: override, source: "override" };
    const env = automationPublishEnvEndpoint();
    return env ? { url: env, source: "environment" } : { url: "", source: "none" };
  });

/** Save (or clear) the automation publishing webhook URL. */
export const setPublishWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ url: z.string().max(500) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const next = data.url.trim();
    if (next.length > 0) {
      const parsed = new URL(next);
      if (parsed.protocol !== "https:") throw new Error("Webhook URL must use https");
    }

    const { PLATFORM_SETTINGS_ID } = await import("./engine.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("engine_settings")
      .select("thresholds, routing, messaging")
      .eq("id", PLATFORM_SETTINGS_ID)
      .maybeSingle();

    const routing = { ...((existing?.routing ?? {}) as Record<string, unknown>) };
    if (next.length > 0) routing["publish_webhook_url"] = next;
    else delete routing["publish_webhook_url"];

    const { error } = await supabaseAdmin.from("engine_settings").upsert(
      {
        id: PLATFORM_SETTINGS_ID,
        thresholds: (existing?.thresholds ?? {}) as never,
        routing: routing as never,
        messaging: (existing?.messaging ?? {}) as never,
      },
      { onConflict: "id" },
    );
    if (error) throw new Error(error.message);
    return { ok: true, url: next };
  });

/** Send a sample publish payload to the configured workflow. */
export const testPublishWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        caption: z.string().max(2000).optional(),
        mediaUrl: z.string().max(500).optional(),
        targetPlatform: z.string().max(40).optional(),
        targetAccountId: z.string().max(120).optional(),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { automationPublishEndpoint, publishViaAutomation } = await import(
      "./automation-publish.server"
    );
    const endpoint = await automationPublishEndpoint();
    const payload = {
      caption: data.caption?.trim() || "KnL Engine test payload — publishing workflow check.",
      mediaUrl: data.mediaUrl?.trim() || null,
      targetPlatform: data.targetPlatform?.trim() || "facebook",
      targetAccountId: data.targetAccountId?.trim() || "test-account-id",
      userAccessToken: "TEST_TOKEN_NOT_A_REAL_CREDENTIAL",
      postId: `test-${Date.now()}`,
      userId: context.userId,
    };
    const res = await publishViaAutomation(payload);
    return {
      ok: res.ok,
      detail: res.detail,
      url: endpoint ?? "",
      payload: JSON.stringify({ ...payload, userAccessToken: "•••" }, null, 2),
    };
  });
