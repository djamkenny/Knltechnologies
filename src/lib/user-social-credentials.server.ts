/**
 * Server-only store of per-user social credentials.
 *
 * Rows live in `public.user_social_credentials`, which no browser client can
 * read (RLS denies every authenticated request); only service-role backend
 * code touches it. Access tokens never leave the server.
 */

export interface UserSocialCredential {
  id: string;
  user_id: string;
  partner_id: string | null;
  provider: string;
  profile_name: string;
  platform_account_id: string;
  access_token: string;
  refresh_token: string | null;
  expires_at: string | null;
  status: string;
}

export interface SaveUserCredentialInput {
  userId: string;
  partnerId?: string | null;
  provider: string;
  profileName?: string;
  platformAccountId: string;
  accessToken: string;
  refreshToken?: string | null;
  expiresAt?: string | null;
}

/** Insert or refresh the signed-in user's credential for one platform account. */
export async function saveUserSocialCredential(
  input: SaveUserCredentialInput,
): Promise<{ ok: boolean; error: string | null }> {
  if (!input.userId || !input.provider || !input.accessToken) {
    return { ok: false, error: "Missing user, provider or token." };
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("user_social_credentials").upsert(
    {
      user_id: input.userId,
      partner_id: input.partnerId ?? null,
      provider: input.provider,
      profile_name: input.profileName ?? "",
      platform_account_id: input.platformAccountId || "",
      access_token: input.accessToken,
      refresh_token: input.refreshToken ?? null,
      expires_at: input.expiresAt ?? null,
      status: "connected",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any,
    { onConflict: "user_id,provider,platform_account_id" },
  );
  return { ok: !error, error: error?.message ?? null };
}

/** The token this user should publish with on a given platform. */
export async function getUserSocialCredential(
  userId: string,
  provider: string,
  platformAccountId?: string | null,
): Promise<UserSocialCredential | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let query = supabaseAdmin
    .from("user_social_credentials")
    .select("*")
    .eq("user_id", userId)
    .eq("provider", provider)
    .eq("status", "connected");
  if (platformAccountId) query = query.eq("platform_account_id", platformAccountId);
  const { data } = await query.order("updated_at", { ascending: false }).limit(1);
  const row = ((data ?? []) as unknown as UserSocialCredential[])[0];
  return row ?? null;
}

/** Safe listing for UI: never returns the raw token. */
export async function listUserSocialCredentials(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_social_credentials")
    .select("id, provider, profile_name, platform_account_id, expires_at, status, updated_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  return (data ?? []) as unknown as {
    id: string;
    provider: string;
    profile_name: string;
    platform_account_id: string;
    expires_at: string | null;
    status: string;
    updated_at: string;
  }[];
}
