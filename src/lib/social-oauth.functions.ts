import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireScope } from "@/lib/account-scope.server";
import { socialOAuthProviders } from "@/lib/social-oauth";

/** Which platforms can be connected with one click on this deployment. */
export const getSocialOAuthStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<{ platform: string; configured: boolean }[]> => {
    const { isProviderConfigured } = await import("@/lib/social-oauth.server");
    return Promise.all(
      socialOAuthProviders.map(async (p) => ({
        platform: p.id,
        configured: p.id === 'tiktok' ? Boolean(process.env['TIKTOK_APP_USER_CONNECTOR_CLIENT_API_KEY']) : await isProviderConfigured(p.id),
      })),
    );
  });

/** Begin the authorization handshake and hand the browser the provider URL. */
export const startSocialOAuth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ platform: z.enum(["facebook", "instagram", "linkedin", "x", "tiktok"]) }).parse(input),
  )
  .handler(async ({ data, context }): Promise<{ ok: boolean; url?: string; error?: string }> => {
    if (data.platform === 'tiktok') return { ok: false, error: 'Use Connect TikTok in the TikTok account section.' };
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase,context.userId,"social");
    const scope = await requireScope(context.supabase, context.userId);
    if (!scope.partnerId) return { ok: false, error: "No account is linked to your profile yet." };

    const {
      providerConfig,
      buildAuthorizeUrl,
      newPkcePair,
      newState,
      oauthRedirectUri,
    } = await import("@/lib/social-oauth.server");

    const config = await providerConfig(data.platform);
    if (!config)
      return {
        ok: false,
        error: "One-click connect is not configured for this platform yet.",
      };

    const state = newState();
    const pkce = config.usePkce ? newPkcePair() : null;
    const redirectUri = oauthRedirectUri(data.platform, new URL(getRequest().url).origin);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("social_oauth_states").insert({
      state,
      platform: data.platform,
      partner_id: scope.partnerId,
      user_id: context.userId,
      code_verifier: pkce?.verifier ?? null,
      redirect_uri: redirectUri,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);
    if (error) return { ok: false, error: error.message };

    return {
      ok: true,
      url: buildAuthorizeUrl(data.platform, config, state, pkce?.challenge ?? null, redirectUri),
    };
  });
