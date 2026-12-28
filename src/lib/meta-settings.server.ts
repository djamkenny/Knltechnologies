/**
 * Server-only access to the platform-wide Meta API configuration.
 * The row lives in the service-role-only `meta_platform_settings` table, so
 * these values never reach the browser except through the admin panel.
 */

export interface MetaSettings {
  appId: string;
  appSecret: string;
  longLivedToken: string;
  facebookPageId: string;
  instagramUserId: string;
  updatedAt: string | null;
}

export async function loadMetaSettings(): Promise<MetaSettings | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("meta_platform_settings")
    .select("*")
    .eq("id", "default")
    .maybeSingle();

  const row = data as {
    app_id?: string;
    app_secret?: string;
    long_lived_token?: string;
    facebook_page_id?: string;
    instagram_user_id?: string;
    updated_at?: string;
  } | null;
  if (!row) return null;

  return {
    appId: (row.app_id ?? "").trim(),
    appSecret: (row.app_secret ?? "").trim(),
    longLivedToken: (row.long_lived_token ?? "").trim(),
    facebookPageId: (row.facebook_page_id ?? "").trim(),
    instagramUserId: (row.instagram_user_id ?? "").trim(),
    updatedAt: row.updated_at ?? null,
  };
}

export const META_NOT_CONFIGURED =
  "Meta publishing is not configured yet — an administrator must add the Meta API settings in Admin → Meta API.";
