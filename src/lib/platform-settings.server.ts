/**
 * Server-only access to the platform-wide publishing credentials for the
 * non-Meta channels (LinkedIn, X, TikTok). Stored in the service-role-only
 * `platform_api_settings` table, so values never reach a browser.
 */

export type ManagedPlatform = "linkedin" | "x" | "tiktok";

export const MANAGED_PLATFORMS: ManagedPlatform[] = ["linkedin", "x", "tiktok"];

export interface PlatformSettings {
  platform: string;
  clientId: string;
  clientSecret: string;
  accessToken: string;
  refreshToken: string;
  targetRef: string;
  updatedAt: string | null;
}

interface Row {
  platform?: string;
  client_id?: string;
  client_secret?: string;
  access_token?: string;
  refresh_token?: string;
  target_ref?: string;
  updated_at?: string;
}

function map(row: Row): PlatformSettings {
  return {
    platform: row.platform ?? "",
    clientId: (row.client_id ?? "").trim(),
    clientSecret: (row.client_secret ?? "").trim(),
    accessToken: (row.access_token ?? "").trim(),
    refreshToken: (row.refresh_token ?? "").trim(),
    targetRef: (row.target_ref ?? "").trim(),
    updatedAt: row.updated_at ?? null,
  };
}

export async function loadPlatformSettings(
  platform: string,
): Promise<PlatformSettings | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("platform_api_settings")
    .select("*")
    .eq("platform", platform)
    .maybeSingle();
  const row = data as Row | null;
  return row ? map(row) : null;
}

export async function loadAllPlatformSettings(): Promise<PlatformSettings[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("platform_api_settings").select("*");
  return ((data ?? []) as Row[]).map(map);
}

export function notConfigured(platform: string): string {
  const label =
    platform === "linkedin" ? "LinkedIn" : platform === "x" ? "X" : "TikTok";
  return `${label} publishing is not configured yet — an administrator must add the ${label} credentials in Admin → Channel APIs.`;
}
