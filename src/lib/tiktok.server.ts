import { TIKTOK_SCOPES, type TikTokCreator } from './tiktok-rules';
import { appUserReconnectRequired, callAsAppUser } from '@/integrations/lovable/appUserConnector';
export async function tiktokCall(key: string, path: string, body: Record<string, unknown>) {
  const res = await callAsAppUser({ gatewayBaseUrl: 'https://connector-gateway.lovable.dev', connectorId: 'tiktok', connectionAPIKey: key, path, requiredScopes: TIKTOK_SCOPES, init: { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } });
  if (await appUserReconnectRequired(res)) return null;
  const text = await res.text();
  if (!res.ok) {
    console.error(`TikTok failed [${res.status}]: ${text}`);
    throw new Error(`TikTok [${res.status}]: ${text}`);
  }
  const result = JSON.parse(text) as { error?: { code?: string; message?: string }; data?: Record<string, unknown> };
  if (result.error?.code && result.error.code !== 'ok') {
    console.error(`TikTok [${res.status}]: ${text}`);
    throw new Error(`TikTok [${res.status}]: ${result.error.message ?? result.error.code}`);
  }
  return result.data ?? {};
}
export async function creatorInfo(key: string): Promise<TikTokCreator | null> {
  const data = await tiktokCall(key, '/post/publish/creator_info/query/', {});
  if (!data) return null;
  return { nickname: String(data['creator_nickname'] ?? ''), username: String(data['creator_username'] ?? ''), avatar: String(data['creator_avatar_url'] ?? ''), privacyOptions: Array.isArray(data['privacy_level_options']) ? data['privacy_level_options'].filter((p): p is string => typeof p === 'string') : [], commentDisabled: Boolean(data['comment_disabled']), duetDisabled: Boolean(data['duet_disabled']), stitchDisabled: Boolean(data['stitch_disabled']), maxDuration: Number(data['max_video_post_duration_sec'] ?? 0) };
}