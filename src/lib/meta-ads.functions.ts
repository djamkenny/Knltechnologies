import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { requireAdminScope } from '@/lib/account-scope.server';
import { adBriefSchema, campaignBody, adsetBody, metaAdsAccount, moneyMinor, type AdDraft, type AdIds, type AdsOverview, type AdBrief } from './meta-ads';
import type { AdminAdRequest } from './meta-ad-requests';

export const getAdsOverview = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ days: z.union([z.literal(7), z.literal(30)]) }).parse(input))
  .handler(async ({ data, context }): Promise<AdsOverview> => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin: sb } = await import('@/integrations/supabase/client.server');
    const api = await import('./meta-ads.server');
    const [drafts, products, stores, requests, partners] = await Promise.all([
      context.supabase.from('meta_ads_drafts').select('*').order('updated_at', { ascending: false }).limit(100),
      sb.from('store_services').select('id,store_id,title,description,image_url,price,currency').eq('active', true).order('title').limit(500),
      sb.from('storefronts').select('id,handle,display_name').eq('published', true).order('display_name').limit(500),
      context.supabase.from('meta_ad_requests').select('*').order('created_at', { ascending: false }).limit(200),
      context.supabase.from('partners').select('id,name').order('name').limit(500),
    ]);
    const errors: string[] = [];
    if (drafts.error) throw new Error(drafts.error.message);
    if (requests.error) throw new Error(requests.error.message);
    if (products.error) errors.push('Product library is unavailable.');
    if (stores.error) errors.push('Store library is unavailable.');
    const storeMap = new Map((stores.data ?? []).map(s => [s.id, s]));
    const partnerMap = new Map((partners.data ?? []).map(partner => [partner.id, partner.name]));
    let account: AdsOverview['account'] = null;
    let campaigns: AdsOverview['campaigns'] = [];
    let insights: AdsOverview['insights'] = [];
    let daily: AdsOverview['daily'] = [];
    let complete = true;
    let reportAt: string | null = null;
    try {
      account = await api.readAccount();
      const inventory = await api.readCampaigns();
      campaigns = inventory.rows;
      complete = inventory.complete;
      const reports = await api.readReports(account, data.days);
      insights = reports.insights; daily = reports.daily; reportAt = reports.at;
      complete = complete && reports.complete;
      if (reports.error) errors.push(reports.error);
    } catch (error) { complete = false; errors.push(error instanceof Error ? error.message : 'Meta is unavailable.'); }
    return {
      account, campaigns, insights, daily, errors, complete, reportAt,
      drafts: (drafts.data ?? []) as unknown as AdDraft[],
      requests: (requests.data ?? []).map(request => ({ ...request, budget_ghs: Number(request.budget_ghs), partner_name: partnerMap.get(request.partner_id) ?? 'Client account' })) as unknown as AdminAdRequest[],
      products: (products.data ?? []).flatMap(p => {
        const store = storeMap.get(p.store_id);
        return store ? [{ id: p.id, title: p.title, description: p.description, image_url: p.image_url, price: Number(p.price), currency: p.currency ?? 'GHS', store: store.display_name,
          destination: `https://knlmall.knltechnologies.com/market/${encodeURIComponent(store.handle)}/listing/${p.id}` }] : [];
      }),
    };
  });

export const saveAdDraft = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid().nullable(), brief: adBriefSchema, requestId: z.string().uuid().nullable().default(null) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { trustedImageUrl } = await import('./meta-ads.server');
    trustedImageUrl(data.brief.imageUrl);
    if (data.requestId) {
      const linked = await context.supabase.from('meta_ad_requests').select('id,draft_id,status').eq('id', data.requestId).single();
      if (!linked.data || ['declined', 'cancelled'].includes(linked.data.status)) throw new Error('Reopen or review this request before preparing a campaign.');
      if (linked.data.draft_id && linked.data.draft_id !== data.id) throw new Error('This request already has a linked campaign draft. Open that draft instead.');
    }
    const brief = JSON.parse(JSON.stringify(data.brief));
    const result = data.id
      ? await context.supabase.from('meta_ads_drafts').update({ brief }).eq('id', data.id).eq('state', 'draft').select('id').single()
      : await context.supabase.from('meta_ads_drafts').insert({ created_by: context.userId, brief }).select('id').single();
    if (result.error) throw new Error('The draft could not be saved; prepared campaigns cannot be edited.');
    if (data.requestId) {
      const linked = await context.supabase.from('meta_ad_requests').update({ draft_id: result.data.id, status: 'in_preparation' }).eq('id', data.requestId);
      if (linked.error) throw new Error('The draft was saved, but the request could not be linked. Refresh before continuing.');
    }
    return result.data;
  });

export const prepareAdCampaign = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), confirmed: z.literal(true) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const api = await import('./meta-ads.server');
    const draft = await context.supabase.from('meta_ads_drafts').select('*').eq('id', data.id).single();
    if (!draft.data || draft.data.state !== 'draft') throw new Error('This campaign is already prepared or needs a review in Meta.');
    const brief = adBriefSchema.parse(draft.data.brief);
    const payload = campaignBody(brief);
    if (new Date(brief.endTime).getTime() < Date.now() + 3600000) throw new Error('Choose a stop time at least one hour from now.');
    const account = await api.readAccount();
    if (account.currency !== brief.currency) throw new Error('The account currency changed. Save the budget again.');
    if (account.account_status !== 1 || !account.funding_source_details?.id) throw new Error('Add an active payment method in Meta billing before creating ads.');
    const page = await api.metaGraph<{ is_published?: boolean }>(metaAdsAccount.pageId, { fields: 'id,is_published' });
    if (!page.is_published) throw new Error('Publish the selected Facebook Page before creating ads.');
    api.trustedImageUrl(brief.imageUrl);
    const destination = await fetch(brief.destination, { method: 'HEAD', signal: AbortSignal.timeout(10000), redirect: 'manual' });
    if (!destination.ok) throw new Error('The destination is unavailable or redirects. Use its final published HTTPS link.');
    // Claim once: a second click/request cannot replay a partially successful chain.
    const claim = await context.supabase.from('meta_ads_drafts').update({ state: 'creating', last_error: null }).eq('id', data.id).eq('state', 'draft').select('id').maybeSingle();
    if (claim.error || !claim.data) throw new Error('Campaign preparation is already in progress.');
    const ids: AdIds = {};
    const retain = async () => {
      const saved = await context.supabase.from('meta_ads_drafts').update({ remote_ids: JSON.parse(JSON.stringify(ids)) }).eq('id', data.id);
      if (saved.error) throw new Error('Meta created an object but its reference could not be saved. Review Meta before trying anything again.');
    };
    try {
      ids.imageHash = await api.uploadAdImage(brief.imageUrl); await retain();
      ids.campaign = (await api.metaGraph<{ id: string }>(`act_${metaAdsAccount.id}/campaigns`, payload, 'POST')).id; await retain();
      ids.adset = (await api.metaGraph<{ id: string }>(`act_${metaAdsAccount.id}/adsets`, adsetBody(brief, ids.campaign), 'POST')).id; await retain();
      ids.creative = (await api.metaGraph<{ id: string }>(`act_${metaAdsAccount.id}/adcreatives`, {
        name: brief.name, object_story_spec: { page_id: metaAdsAccount.pageId, link_data: { link: brief.destination, message: brief.message, name: brief.headline, description: brief.description, image_hash: ids.imageHash, call_to_action: { type: 'LEARN_MORE', value: { link: brief.destination } } } },
      }, 'POST')).id; await retain();
      ids.ad = (await api.metaGraph<{ id: string }>(`act_${metaAdsAccount.id}/ads`, { name: brief.name, adset_id: ids.adset, creative: { creative_id: ids.creative }, status: 'PAUSED' }, 'POST')).id; await retain();
      const ad = await api.metaGraph<{ status: string; creative: { id: string } }>(ids.ad, { fields: 'id,status,creative{id}' });
      const adset = await api.metaGraph<{ status: string; end_time: string; optimization_goal: string; targeting: { geo_locations?: { countries?: string[] }; publisher_platforms?: string[] } }>(ids.adset, { fields: 'id,status,end_time,optimization_goal,targeting' });
      if (ad.status !== 'PAUSED' || ad.creative.id !== ids.creative || adset.status !== 'PAUSED' || new Date(adset.end_time).getTime() !== new Date(brief.endTime).getTime() || adset.optimization_goal !== 'LINK_CLICKS' || adset.targeting.geo_locations?.countries?.[0] !== brief.country || adset.targeting.publisher_platforms?.join(',') !== 'facebook') throw new Error('Meta settings need review before activation.');
      const saved = await context.supabase.from('meta_ads_drafts').update({ state: 'ready' }).eq('id', data.id);
      if (saved.error) throw new Error('The prepared campaign could not be marked ready. Review it in Meta.');
      const linked = await context.supabase.from('meta_ad_requests').update({ status: 'ready' }).eq('draft_id', data.id);
      if (linked.error) console.error('Prepared campaign request status could not be updated:', linked.error.message);
      return { ok: true, error: null };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Preparation stopped. Review Meta before retrying.';
      await context.supabase.from('meta_ads_drafts').update({ state: 'needs_review', remote_ids: JSON.parse(JSON.stringify(ids)), last_error: message }).eq('id', data.id);
      return { ok: false, error: message };
    }
  });

export const changeAdCampaign = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ draftId: z.string().uuid(), action: z.enum(['pause', 'activate', 'budget']), dailyBudget: z.number().positive().max(100000).optional(), confirmed: z.literal(true) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const draft = await context.supabase.from('meta_ads_drafts').select('*').eq('id', data.draftId).eq('state', 'ready').single();
    if (!draft.data) throw new Error('Only campaigns prepared by this dashboard can be changed here.');
    const ids = draft.data.remote_ids as AdIds;
    const brief = draft.data.brief as unknown as AdBrief;
    if (!ids.campaign || !ids.adset || !ids.ad) throw new Error('This campaign is incomplete. Review it in Meta.');
    const api = await import('./meta-ads.server');
    const account = await api.readAccount();
    const campaign = await api.metaGraph<{ account_id: string; status: string; daily_budget?: string }>(ids.campaign, { fields: 'account_id,status,daily_budget' });
    if (campaign.account_id !== metaAdsAccount.id) throw new Error('This campaign belongs to another ad account.');
    if (data.action === 'budget') {
      if (!data.dailyBudget || !campaign.daily_budget) throw new Error('This campaign does not use a campaign daily budget.');
      await api.metaGraph(ids.campaign, { daily_budget: moneyMinor(data.dailyBudget, account.currency) }, 'POST');
      const verified = await api.metaGraph<{ daily_budget: string }>(ids.campaign, { fields: 'daily_budget' });
      if (Number(verified.daily_budget) !== moneyMinor(data.dailyBudget, account.currency)) throw new Error('Budget update could not be verified. Refresh before retrying.');
      const saved = await context.supabase.from('meta_ads_drafts').update({ brief: JSON.parse(JSON.stringify({ ...brief, dailyBudget: data.dailyBudget, currency: account.currency })) }).eq('id', data.draftId);
      if (saved.error) throw new Error('Meta budget changed, but the local brief needs refresh.');
    } else if (data.action === 'pause') {
      await api.metaGraph(ids.campaign, { status: 'PAUSED' }, 'POST');
      const verified = await api.metaGraph<{ status: string }>(ids.campaign, { fields: 'status' });
      if (verified.status !== 'PAUSED') throw new Error('Pause could not be verified. Refresh before retrying.');
      const linked = await context.supabase.from('meta_ad_requests').update({ status: 'ready' }).eq('draft_id', data.draftId);
      if (linked.error) console.error('Paused campaign request status could not be updated:', linked.error.message);
    } else {
      if (account.account_status !== 1 || !account.funding_source_details?.id) throw new Error('Meta billing is not ready.');
      const adset = await api.metaGraph<{ campaign_id: string; end_time: string }>(ids.adset, { fields: 'campaign_id,status,end_time' });
      const ad = await api.metaGraph<{ adset_id: string }>(ids.ad, { fields: 'adset_id,status' });
      if (adset.campaign_id !== ids.campaign || ad.adset_id !== ids.adset || new Date(adset.end_time).getTime() <= Date.now()) throw new Error('The campaign is incomplete or its stop time has passed. Review it in Meta.');
      // Enable children first while the campaign remains paused.
      for (const id of [ids.ad, ids.adset, ids.campaign]) {
        await api.metaGraph(id, { status: 'ACTIVE' }, 'POST');
        const check = await api.metaGraph<{ status: string }>(id, { fields: 'status' });
        if (check.status !== 'ACTIVE') throw new Error('Activation is partial. Refresh and review the campaign in Meta.');
      }
      const linked = await context.supabase.from('meta_ad_requests').update({ status: 'active' }).eq('draft_id', data.draftId);
      if (linked.error) console.error('Activated campaign request status could not be updated:', linked.error.message);
    }
    return { ok: true };
  });

export const getAdPreview = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ draftId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const draft = await context.supabase.from('meta_ads_drafts').select('remote_ids').eq('id', data.draftId).eq('state', 'ready').single();
    const ids = draft.data?.remote_ids as AdIds | undefined;
    if (!ids?.ad) throw new Error('Prepare the campaign before requesting its Meta preview.');
    const { metaGraph } = await import('./meta-ads.server');
    const preview = await metaGraph<{ data: { body: string }[] }>(`${ids.ad}/previews`, { ad_format: 'DESKTOP_FEED_STANDARD' });
    const html = preview.data[0]?.body ?? '';
    const src = html.match(/src=["']([^"']+)["']/)?.[1]?.replaceAll('&amp;', '&');
    if (!src || !src.startsWith('https://www.facebook.com/')) throw new Error('Meta did not return a usable preview. Open Ads Manager.');
    return { url: src };
  });