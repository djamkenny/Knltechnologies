import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";

export interface PlatformSettingsView {
  platform: string;
  client_id: string;
  target_ref: string;
  has_client_secret: boolean;
  has_access_token: boolean;
  has_refresh_token: boolean;
  updated_at: string | null;
}

const PLATFORMS = ["linkedin", "x", "tiktok"] as const;

function blank(platform: string): PlatformSettingsView {
  return {
    platform,
    client_id: "",
    target_ref: "",
    has_client_secret: false,
    has_access_token: false,
    has_refresh_token: false,
    updated_at: null,
  };
}

/** Admin-only read of every managed channel. Secrets are never returned. */
export const getPlatformSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PlatformSettingsView[]> => {
    await requireAdminScope(context.supabase, context.userId);
    const { loadAllPlatformSettings } = await import("@/lib/platform-settings.server");
    const rows = await loadAllPlatformSettings();
    return PLATFORMS.map((platform) => {
      const s = rows.find((r) => r.platform === platform);
      if (!s) return blank(platform);
      return {
        platform,
        client_id: s.clientId,
        target_ref: s.targetRef,
        has_client_secret: s.clientSecret.length > 0,
        has_access_token: s.accessToken.length > 0,
        has_refresh_token: s.refreshToken.length > 0,
        updated_at: s.updatedAt,
      };
    });
  });

const schema = z.object({
  platform: z.enum(PLATFORMS),
  client_id: z.string().trim().max(128).default(""),
  client_secret: z.string().trim().max(512).default(""),
  access_token: z.string().trim().max(4000).default(""),
  refresh_token: z.string().trim().max(4000).default(""),
  target_ref: z.string().trim().max(128).default(""),
});

/** Admin-only upsert. Blank secret fields keep the stored value. */
export const savePlatformSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data, context }): Promise<PlatformSettingsView> => {
    await requireAdminScope(context.supabase, context.userId);
    const { loadPlatformSettings } = await import("@/lib/platform-settings.server");
    const current = await loadPlatformSettings(data.platform);

    const row = {
      platform: data.platform,
      client_id: data.client_id,
      client_secret: data.client_secret || current?.clientSecret || "",
      access_token: data.access_token || current?.accessToken || "",
      refresh_token: data.refresh_token || current?.refreshToken || "",
      target_ref: data.target_ref,
      updated_at: new Date().toISOString(),
    };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("platform_api_settings")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .upsert(row as any, { onConflict: "platform" });
    if (error) throw new Error(error.message);

    return {
      platform: row.platform,
      client_id: row.client_id,
      target_ref: row.target_ref,
      has_client_secret: row.client_secret.length > 0,
      has_access_token: row.access_token.length > 0,
      has_refresh_token: row.refresh_token.length > 0,
      updated_at: row.updated_at,
    };
  });
