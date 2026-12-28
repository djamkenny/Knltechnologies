import { metaAdsAccount, type AdAccount, type AdCampaign, type AdInsight } from './meta-ads';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/meta_ads';
export async function metaGraph<T>(path: string, params: Record<string, unknown> = {}, method: 'GET' | 'POST' = 'GET'): Promise<T> {
  const key = process.env['LOVABLE_API_KEY'];
  const connection = process.env['META_ADS_API_KEY'];
  if (!key || !connection) throw new Error('The Meta ads connection is not available. Reconnect it in project settings.');
  const url = new URL(`${GATEWAY_URL}/${metaAdsAccount.version}/${path}`);
  if (method === 'GET') for (const [k, v] of Object.entries(params)) url.searchParams.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
  const response = await fetch(url, {
    method, headers: { Authorization: `Bearer ${key}`, 'X-Connection-Api-Key': connection, 'Content-Type': 'application/json' },
    ...(method === 'POST' ? { body: JSON.stringify(params) } : {}),
    signal: AbortSignal.timeout(25000), redirect: 'manual',
  });
  const text = await response.text();
  let json: { error?: { message?: string; error_user_msg?: string } };
  try { json = JSON.parse(text); } catch { throw new Error(`Meta returned an unreadable response (${response.status}).`); }
  if (!response.ok || json.error) {
    console.error(`Meta ads request failed [${response.status}]: ${text}`);
    throw new Error(`Meta (${response.status}): ${json.error?.error_user_msg || json.error?.message || 'The connection could not complete this request.'}`);
  }
  return json as T;
}

export async function metaList<T>(path: string, params: Record<string, unknown>, maxPages = 5) {
  const rows: T[] = [];
  let after: string | undefined;
  for (let page = 0; page < maxPages; page++) {
    const response = await metaGraph<{ data: T[]; paging?: { next?: string; cursors?: { after?: string } } }>(path, { ...params, limit: 100, ...(after ? { after } : {}) });
    rows.push(...response.data);
    if (!response.paging?.next) return { rows, complete: true };
    after = response.paging.cursors?.after;
    if (!after) break;
  }
  return { rows, complete: false };
}

export function accountDates(timeZone: string, days: number) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const value = (type: string) => parts.find(p => p.type === type)?.value ?? '';
  const until = `${value('year')}-${value('month')}-${value('day')}`;
  const start = new Date(`${until}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - days + 1);
  return { since: start.toISOString().slice(0, 10), until };
}

export async function readAccount() {
  return metaGraph<AdAccount>(`act_${metaAdsAccount.id}`, { fields: 'id,name,currency,timezone_name,account_status,balance,amount_spent,spend_cap,funding_source_details' });
}

export async function readCampaigns() {
  return metaList<AdCampaign>(`act_${metaAdsAccount.id}/campaigns`, { fields: 'id,name,objective,status,effective_status,daily_budget', filtering: [{ field: 'effective_status', operator: 'NOT_IN', value: ['ARCHIVED', 'DELETED'] }] });
}

export async function readReports(account: AdAccount, days: number) {
  const { supabaseAdmin: sb } = await import('@/integrations/supabase/client.server');
  const range = accountDates(account.timezone_name, days);
  const cacheKey = `${metaAdsAccount.id}:${range.since}:${range.until}:clicks-v1`;
  const cached = await sb.from('meta_ads_report_cache').select('response,updated_at').eq('cache_key', cacheKey).gt('expires_at', new Date().toISOString()).maybeSingle();
  if (cached.data) return { ...(cached.data.response as unknown as { insights: AdInsight[]; daily: AdInsight[]; complete: boolean; error?: string }), at: cached.data.updated_at };
  const at = new Date().toISOString();
  let result: { insights: AdInsight[]; daily: AdInsight[]; complete: boolean; error?: string };
  const insights: AdInsight[] = [];
  try {
    const campaigns = await metaList<AdInsight>(`act_${metaAdsAccount.id}/insights`, { fields: 'campaign_id,spend,impressions,reach,inline_link_clicks', level: 'campaign', time_range: range });
    insights.push(...campaigns.rows);
    const daily = await metaList<AdInsight>(`act_${metaAdsAccount.id}/insights`, { fields: 'spend,impressions,inline_link_clicks', time_increment: 1, time_range: range });
    result = { insights, daily: daily.rows, complete: campaigns.complete && daily.complete };
  } catch (error) {
    // Retain partial results and cache the failure; never loop on provider quotas.
    result = { insights, daily: [], complete: false, error: error instanceof Error ? error.message : 'Reports are temporarily unavailable.' };
  }
  await sb.from('meta_ads_report_cache').upsert({ cache_key: cacheKey, response: JSON.parse(JSON.stringify(result)), expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString() });
  return { ...result, at };
}

export function trustedImageUrl(value: string) {
  const url = new URL(value);
  const supabaseUrl = process.env['SUPABASE_URL'];
  const allowed = ['knlmall.knltechnologies.com', 'oasis-lead-signal-priority.lovable.app', ...(supabaseUrl ? [new URL(supabaseUrl).hostname] : [])];
  if (url.protocol !== 'https:' || url.port || url.username || url.password || !allowed.includes(url.hostname)) throw new Error('Choose an image hosted in your KnL media library.');
  return url;
}

export async function uploadAdImage(value: string) {
  const response = await fetch(trustedImageUrl(value), { signal: AbortSignal.timeout(20000), redirect: 'manual' });
  if (!response.ok || !/^image\/(jpeg|png)/i.test(response.headers.get('content-type') ?? '')) throw new Error('The image must be an accessible JPEG or PNG.');
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > 10 * 1024 * 1024) throw new Error('Choose an image smaller than 10 MB.');
  const image = await metaGraph<{ images: Record<string, { hash: string }> }>(`act_${metaAdsAccount.id}/adimages`, { bytes: Buffer.from(bytes).toString('base64') }, 'POST');
  const hash = Object.values(image.images)[0]?.hash;
  if (!hash) throw new Error('Meta did not return an image reference. Check the media library before retrying.');
  return hash;
}