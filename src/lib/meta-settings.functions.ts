import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";

export interface MetaSettingsView {
  app_id: string;
  facebook_page_id: string;
  instagram_user_id: string;
  has_app_secret: boolean;
  has_long_lived_token: boolean;
  updated_at: string | null;
}

const empty: MetaSettingsView = {
  app_id: "",
  facebook_page_id: "",
  instagram_user_id: "",
  has_app_secret: false,
  has_long_lived_token: false,
  updated_at: null,
};

/** Admin-only read. Secret values are never returned — only whether they exist. */
export const getMetaSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MetaSettingsView> => {
    await requireAdminScope(context.supabase, context.userId);
    const { loadMetaSettings } = await import("@/lib/meta-settings.server");
    const s = await loadMetaSettings();
    if (!s) return empty;
    return {
      app_id: s.appId,
      facebook_page_id: s.facebookPageId,
      instagram_user_id: s.instagramUserId,
      has_app_secret: s.appSecret.length > 0,
      has_long_lived_token: s.longLivedToken.length > 0,
      updated_at: s.updatedAt,
    };
  });

const schema = z.object({
  app_id: z.string().trim().max(64).default(""),
  app_secret: z.string().trim().max(512).default(""),
  long_lived_token: z.string().trim().max(4000).default(""),
  facebook_page_id: z.string().trim().max(64).default(""),
  instagram_user_id: z.string().trim().max(64).default(""),
});

/** Admin-only upsert. Blank secret fields keep the stored value. */
export const saveMetaSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data, context }): Promise<MetaSettingsView> => {
    await requireAdminScope(context.supabase, context.userId);
    const { loadMetaSettings } = await import("@/lib/meta-settings.server");
    const current = await loadMetaSettings();

    const row = {
      id: "default",
      app_id: data.app_id,
      app_secret: data.app_secret || current?.appSecret || "",
      long_lived_token: data.long_lived_token || current?.longLivedToken || "",
      facebook_page_id: data.facebook_page_id,
      instagram_user_id: data.instagram_user_id,
      updated_at: new Date().toISOString(),
    };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("meta_platform_settings")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .upsert(row as any, { onConflict: "id" });
    if (error) throw new Error(error.message);

    return {
      app_id: row.app_id,
      facebook_page_id: row.facebook_page_id,
      instagram_user_id: row.instagram_user_id,
      has_app_secret: row.app_secret.length > 0,
      has_long_lived_token: row.long_lived_token.length > 0,
      updated_at: row.updated_at,
    };
  });
