/** Server-only connector operations. Import only inside server handlers. */
function requireApiKey() {
  const key = process.env['LOVABLE_API_KEY'];
  if (!key) throw new Error('TikTok connection service is not configured.');
  return key;
}
export interface AppUserOAuthAuthorizeParams {
  gatewayBaseUrl: string; connectorId: string; appUserId: string;
  clientAPIKey: string; returnUrl: string; connectionAPIKey?: string;
  credentialsConfiguration?: Record<string, unknown>;
}
async function checked(res: Response) {
  const text = await res.text();
  if (!res.ok) {
    console.error(`Connector request failed [${res.status}]: ${text}`);
    throw new Error(`TikTok connection failed [${res.status}]: ${text}`);
  }
  return (text ? JSON.parse(text) : {}) as Record<string, unknown>;
}
export async function authorizeAppUserOAuth(p: AppUserOAuthAuthorizeParams) {
  const headers: Record<string, string> = { Authorization: `Bearer ${requireApiKey()}`, 'Content-Type': 'application/json', 'X-Client-Api-Key': p.clientAPIKey };
  if (p.connectionAPIKey) headers['X-Connection-Api-Key'] = p.connectionAPIKey;
  const body = await checked(await fetch(`${p.gatewayBaseUrl}/api/v1/app-users/oauth2/authorize`, {
    method: 'POST', headers,
    body: JSON.stringify({ connector_id: p.connectorId, app_user_id: p.appUserId, return_url: p.returnUrl, credentials_configuration: p.credentialsConfiguration }),
  }));
  if (typeof body['authorization_url'] !== 'string') throw new Error('Missing TikTok authorization URL.');
  return { authorizationUrl: body['authorization_url'], sessionId: String(body['session_id'] ?? '') };
}
export async function exchangeAppUserOAuthCode(gatewayBaseUrl: string, code: string) {
  const body = await checked(await fetch(`${gatewayBaseUrl}/api/v1/app-users/oauth2/exchange`, {
    method: 'POST', headers: { Authorization: `Bearer ${requireApiKey()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ code }),
  }));
  if (typeof body['api_key'] !== 'string' || typeof body['connector_id'] !== 'string') throw new Error('Missing TikTok connection credential.');
  return { connectionAPIKey: body['api_key'], connectorId: body['connector_id'] };
}
export interface CallAsAppUserParams {
  gatewayBaseUrl: string; connectionAPIKey: string; connectorId: string; path: string; init?: RequestInit; requiredScopes?: string[];
}
export async function callAsAppUser(p: CallAsAppUserParams) {
  const headers = new Headers(p.init?.headers);
  headers.set('Authorization', `Bearer ${requireApiKey()}`);
  headers.set('X-Connection-Api-Key', p.connectionAPIKey);
  if (p.requiredScopes?.length) headers.set('X-Lovable-Required-Scopes', p.requiredScopes.join(' '));
  return fetch(`${p.gatewayBaseUrl}/${p.connectorId}${p.path.startsWith('/') ? p.path : '/' + p.path}`, { ...p.init, headers });
}
export async function appUserReconnectRequired(res: Response) {
  if (res.status !== 401) return false;
  const body = await res.clone().json().catch(() => null) as { type?: unknown; title?: unknown } | null;
  if (typeof body?.type === 'string' && body.type.startsWith('credential_')) return true;
  // The stored per-user key no longer exists on the gateway: the user must connect again.
  return typeof body?.title === 'string' && /credential not found/i.test(body.title);
}
export async function disconnectAppUser(p: { gatewayBaseUrl: string; connectionAPIKey: string; connectorId: string }) {
  await checked(await fetch(`${p.gatewayBaseUrl}/api/v1/app-users/connection`, {
    method: 'DELETE', headers: { Authorization: `Bearer ${requireApiKey()}`, 'X-Connection-Api-Key': p.connectionAPIKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ connector_id: p.connectorId }),
  }));
}