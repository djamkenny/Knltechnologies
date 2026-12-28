import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { TIKTOK_SCOPES, validateTikTokPost, type TikTokCreator } from './tiktok-rules';

const GATEWAY = 'https://connector-gateway.lovable.dev';

export const startTikTokConnect = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { assertUserModule } = await import('./business-modules.server');
  await assertUserModule(context.supabase, context.userId, 'social');
  const { requireScope } = await import('./account-scope.server');
  const scope = await requireScope(context.supabase, context.userId);
  if (!scope.partnerId) throw new Error('No business account is linked to your login.');
  const clientAPIKey = process.env['TIKTOK_APP_USER_CONNECTOR_CLIENT_API_KEY'];
  if (!clientAPIKey) throw new Error('TikTok setup is not complete.');
  const request = getRequest();
  const url = new URL(request.url);
  const forwarded = url.hostname === 'localhost' ? request.headers.get('x-forwarded-host') : null;
  const returnUrl = new URL('/api/public/tiktok/return', forwarded ? `https://${forwarded}` : url.origin).toString();
  const { getConnectionKeyForUser } = await import('./app-user-connections.server');
  const connectionAPIKey = await getConnectionKeyForUser(context.userId, 'tiktok');
  const { authorizeAppUserOAuth } = await import('@/integrations/lovable/appUserConnector');
  return authorizeAppUserOAuth({ gatewayBaseUrl: GATEWAY, connectorId: 'tiktok', appUserId: context.userId, clientAPIKey, returnUrl, ...(connectionAPIKey ? { connectionAPIKey } : {}), credentialsConfiguration: { scopes: TIKTOK_SCOPES } });
});

export const completeTikTokConnect = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ code: z.string().min(1).max(4096) }).parse(input))
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import('./business-modules.server');
    await assertUserModule(context.supabase, context.userId, 'social');
    const { exchangeAppUserOAuthCode } = await import('@/integrations/lovable/appUserConnector');
    const result = await exchangeAppUserOAuthCode(GATEWAY, data.code);
    if (result.connectorId !== 'tiktok') throw new Error('Incorrect provider returned from consent.');
    const { saveConnectionKeyForUser } = await import('./app-user-connections.server');
    await saveConnectionKeyForUser(context.userId, 'tiktok', result.connectionAPIKey);
    return { ok: true };
  });

export const getTikTokAccount = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }): Promise<{ configured: boolean; connected: boolean; reconnectRequired?: boolean; creator?: TikTokCreator; jobs?: { id: string; status: string; detail: string | null; created_at: string }[] }> => {
  const configured = Boolean(process.env['TIKTOK_APP_USER_CONNECTOR_CLIENT_API_KEY']);
  const { assertUserModule } = await import('./business-modules.server');
  await assertUserModule(context.supabase, context.userId, 'social');
  const { getConnectionKeyForUser } = await import('./app-user-connections.server');
  const key = await getConnectionKeyForUser(context.userId, 'tiktok');
  if (!key) return { configured, connected: false };
  const { creatorInfo } = await import('./tiktok.server');
  const creator = await creatorInfo(key);
  if (!creator) return { configured, connected: false, reconnectRequired: true };
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: jobs, error } = await supabaseAdmin.from('tiktok_publish_jobs').select('id,status,detail,created_at').eq('user_id', context.userId).order('created_at', { ascending: false }).limit(10);
  if (error) throw error;
  return { configured, connected: true, creator, jobs: jobs ?? [] };
});

export const disconnectTikTok = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { getConnectionKeyForUser } = await import('./app-user-connections.server');
  const key = await getConnectionKeyForUser(context.userId, 'tiktok');
  if (key) {
    const { disconnectAppUser } = await import('@/integrations/lovable/appUserConnector');
    await disconnectAppUser({ gatewayBaseUrl: GATEWAY, connectorId: 'tiktok', connectionAPIKey: key });
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from('app_user_connections').delete().eq('user_id', context.userId).eq('connector_id', 'tiktok');
    if (error) throw error;
  }
  return { ok: true };
});

export const publishTikTokVideo = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ videoUrl: z.string().url().max(2048), caption: z.string().max(2200), privacy: z.string().min(1), consent: z.literal(true), allowComment: z.boolean(), allowDuet: z.boolean(), allowStitch: z.boolean(), branded: z.boolean(), ownBrand: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import('./business-modules.server');
    await assertUserModule(context.supabase, context.userId, 'social');
    const { requireScope } = await import('./account-scope.server');
    const scope = await requireScope(context.supabase, context.userId);
    if (!scope.partnerId) throw new Error('No business account linked.');
    const { getConnectionKeyForUser } = await import('./app-user-connections.server');
    const key = await getConnectionKeyForUser(context.userId, 'tiktok');
    if (!key) throw new Error('Connect your TikTok account first.');
    const { creatorInfo, tiktokCall } = await import('./tiktok.server');
    const creator = await creatorInfo(key);
    if (!creator) return { ok: false, reconnectRequired: true };
    validateTikTokPost(data.videoUrl, data.privacy, data.consent, creator.privacyOptions);
    if (data.branded && data.privacy === 'SELF_ONLY') throw new Error('Branded content cannot be private on TikTok.');
    const body = await tiktokCall(key, '/post/publish/video/init/', { post_info: { title: data.caption, privacy_level: data.privacy, disable_comment: creator.commentDisabled || !data.allowComment, disable_duet: creator.duetDisabled || !data.allowDuet, disable_stitch: creator.stitchDisabled || !data.allowStitch, brand_content_toggle: data.branded, brand_organic_toggle: data.ownBrand }, source_info: { source: 'PULL_FROM_URL', video_url: data.videoUrl } });
    if (!body) return { ok: false, reconnectRequired: true };
    const publishId = body['publish_id'];
    if (typeof publishId !== 'string') throw new Error('TikTok did not accept the video.');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from('tiktok_publish_jobs').insert({ user_id: context.userId, partner_id: scope.partnerId, publish_id: publishId, status: 'PROCESSING' });
    if (error) throw error;
    return { ok: true };
  });

export const checkTikTokVideo = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: job, error } = await supabaseAdmin.from('tiktok_publish_jobs').select('publish_id').eq('id', data.id).eq('user_id', context.userId).maybeSingle();
    if (error || !job) throw new Error('Video not found in your account.');
    const { getConnectionKeyForUser } = await import('./app-user-connections.server');
    const key = await getConnectionKeyForUser(context.userId, 'tiktok');
    if (!key) throw new Error('Reconnect TikTok to check this video.');
    const { tiktokCall } = await import('./tiktok.server');
    const result = await tiktokCall(key, '/post/publish/status/fetch/', { publish_id: job.publish_id });
    if (!result) return { reconnectRequired: true };
    const status = String(result['status'] ?? 'PROCESSING');
    const detail = typeof result['fail_reason'] === 'string' ? result['fail_reason'] : null;
    const { error: updateError } = await supabaseAdmin.from('tiktok_publish_jobs').update({ status, detail }).eq('id', data.id).eq('user_id', context.userId);
    if (updateError) throw updateError;
    return { status };
  });
export const publishTikTokPhotos = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ imageUrls: z.array(z.string().url().max(2048)).min(1).max(35), title: z.string().max(90), caption: z.string().max(4000), privacy: z.string().min(1), consent: z.literal(true), allowComment: z.boolean(), branded: z.boolean(), ownBrand: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import('./business-modules.server');
    await assertUserModule(context.supabase, context.userId, 'social');
    const { requireScope } = await import('./account-scope.server');
    const scope = await requireScope(context.supabase, context.userId);
    if (!scope.partnerId) throw new Error('No business account linked.');
    const { getConnectionKeyForUser } = await import('./app-user-connections.server');
    const key = await getConnectionKeyForUser(context.userId, 'tiktok');
    if (!key) throw new Error('Connect your TikTok account first.');
    const { creatorInfo, tiktokCall } = await import('./tiktok.server');
    const creator = await creatorInfo(key);
    if (!creator) return { ok: false, reconnectRequired: true };
    for (const u of data.imageUrls) validateTikTokPost(u, data.privacy, data.consent, creator.privacyOptions);
    if (data.branded && data.privacy === 'SELF_ONLY') throw new Error('Branded content cannot be private on TikTok.');
    const body = await tiktokCall(key, '/post/publish/content/init/', {
      media_type: 'PHOTO', post_mode: 'DIRECT_POST',
      post_info: { title: data.title, description: data.caption, privacy_level: data.privacy, disable_comment: creator.commentDisabled || !data.allowComment, auto_add_music: true, brand_content_toggle: data.branded, brand_organic_toggle: data.ownBrand },
      source_info: { source: 'PULL_FROM_URL', photo_cover_index: 0, photo_images: data.imageUrls },
    });
    if (!body) return { ok: false, reconnectRequired: true };
    const publishId = body['publish_id'];
    if (typeof publishId !== 'string') throw new Error('TikTok did not accept the photos.');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from('tiktok_publish_jobs').insert({ user_id: context.userId, partner_id: scope.partnerId, publish_id: publishId, status: 'PROCESSING' });
    if (error) throw error;
    return { ok: true };
  });
