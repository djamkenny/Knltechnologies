import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { resolveTarget } from '@/lib/business.functions';
import { requireAdminScope } from '@/lib/account-scope.server';
import type { AdIds } from './meta-ads';
import { adRequestInputSchema, scopedCampaignInsights, summariseAdPerformance, type AdRequest, type ClientAdRequest } from './meta-ad-requests';

export const getMyAdRequests = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({}).passthrough().parse(input ?? {}))
  .handler(async ({ context }) => {
    const { assertUserModule } = await import('./business-modules.server');
    await assertUserModule(context.supabase, context.userId, 'marketing');
    const target = await resolveTarget(context.supabase, context.userId, {});
    const [requestsResult, storesResult] = await Promise.all([
      context.supabase.from('meta_ad_requests').select('*').eq('partner_id', target.partnerId).order('created_at', { ascending: false }).limit(100),
      context.supabase.from('storefronts').select('id,handle,display_name').eq('user_id', context.userId).eq('published', true).order('display_name').limit(20),
    ]);
    if (requestsResult.error) throw new Error('Could not load your ad requests.');
    if (storesResult.error) throw new Error('Could not load your store listings.');
    const stores = storesResult.data ?? [];
    const storeIds = stores.map(store => store.id);
    const listingsResult = storeIds.length
      ? await context.supabase.from('store_services').select('id,store_id,title,description,image_url,price,currency').in('store_id', storeIds).eq('active', true).not('image_url', 'is', null).order('title').limit(200)
      : { data: [], error: null };
    if (listingsResult.error) throw new Error('Could not load your store listings.');
    const storeMap = new Map(stores.map(store => [store.id, store]));
    const listings = (listingsResult.data ?? []).flatMap(listing => {
      const store = storeMap.get(listing.store_id);
      return store && listing.image_url ? [{ id: listing.id, title: listing.title, description: listing.description, image_url: listing.image_url, price: Number(listing.price), currency: listing.currency ?? 'GHS', store: store.display_name }] : [];
    });

    const requests = (requestsResult.data ?? []) as unknown as AdRequest[];
    const draftIds = requests.flatMap(request => request.draft_id ? [request.draft_id] : []);
    let drafts: { id: string; remote_ids: unknown }[] = [];
    if (draftIds.length) {
      // This admin-only table is read only after the caller's own request IDs are resolved.
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const result = await supabaseAdmin.from('meta_ads_drafts').select('id,remote_ids').in('id', draftIds);
      if (result.error) throw new Error('Could not verify campaign ownership.');
      drafts = result.data ?? [];
    }
    const campaignByDraft = new Map(drafts.flatMap(draft => {
      const campaign = (draft.remote_ids as AdIds).campaign;
      return campaign ? [[draft.id, campaign] as const] : [];
    }));
    const campaignIds = [...new Set(campaignByDraft.values())];
    let reportRows: import('./meta-ads').AdInsight[] = [];
    let reportComplete = true;
    let reportError: string | null = null;
    let currency = 'USD';
    if (campaignIds.length) {
      try {
        const api = await import('./meta-ads.server');
        const account = await api.readAccount();
        currency = account.currency;
        const report = await api.readReports(account, 30);
        reportRows = scopedCampaignInsights(campaignIds, report.insights);
        reportComplete = report.complete;
        if (!report.complete) reportError = 'Some campaign results are temporarily unavailable.';
      } catch {
        reportComplete = false;
        reportError = 'Campaign results are temporarily unavailable.';
      }
    }
    const clientRequests: ClientAdRequest[] = requests.map(request => {
      const campaignId = request.draft_id ? campaignByDraft.get(request.draft_id) : undefined;
      const ownRows = campaignId ? reportRows.filter(row => row.campaign_id === campaignId) : [];
      return { ...request, budget_ghs: Number(request.budget_ghs), performance: campaignId ? summariseAdPerformance(ownRows, currency, reportComplete) : null };
    });
    return { requests: clientRequests, listings, reportError };
  });

export const createAdRequest = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => adRequestInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import('./business-modules.server');
    await assertUserModule(context.supabase, context.userId, 'marketing');
    const target = await resolveTarget(context.supabase, context.userId, {});
    const stores = await context.supabase.from('storefronts').select('id,handle,display_name').eq('user_id', context.userId).eq('published', true);
    if (stores.error) throw new Error('Could not verify your storefront.');
    const storeIds = (stores.data ?? []).map(store => store.id);
    if (!storeIds.length) throw new Error('Publish your storefront before requesting an ad.');
    const listing = await context.supabase.from('store_services').select('id,store_id,title,image_url').eq('id', data.listingId).in('store_id', storeIds).eq('active', true).maybeSingle();
    const store = (stores.data ?? []).find(row => row.id === listing.data?.store_id);
    if (!listing.data || !store || !listing.data.image_url) throw new Error('Choose a live listing with a product image from your own store.');
    const { trustedImageUrl } = await import('./meta-ads.server');
    trustedImageUrl(listing.data.image_url);
    const row = {
      partner_id: target.partnerId,
      created_by: context.userId,
      listing_id: listing.data.id,
      product_title: listing.data.title,
      store_name: store.display_name,
      destination: `https://knlmall.knltechnologies.com/market/${encodeURIComponent(store.handle)}/listing/${listing.data.id}`,
      image_url: listing.data.image_url,
      message: data.message,
      headline: data.headline,
      description: data.description,
      budget_ghs: data.budgetGhs,
      duration_days: data.durationDays,
      country: data.country,
      age_min: data.ageMin,
      age_max: data.ageMax,
      notes: data.notes,
      status: 'pending',
    };
    const result = await context.supabase.from('meta_ad_requests').insert(row).select('id').single();
    if (result.error) throw new Error('Your request could not be sent. Please try again.');
    return { id: result.data.id };
  });

export const cancelAdRequest = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), confirmed: z.literal(true) }).parse(input))
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import('./business-modules.server');
    await assertUserModule(context.supabase, context.userId, 'marketing');
    const target = await resolveTarget(context.supabase, context.userId, {});
    const result = await context.supabase.from('meta_ad_requests').update({ status: 'cancelled' }).eq('id', data.id).eq('partner_id', target.partnerId).eq('created_by', context.userId).eq('status', 'pending').is('draft_id', null).select('id').maybeSingle();
    if (result.error || !result.data) throw new Error('Only your own waiting request can be cancelled.');
    return { ok: true };
  });

export const reviewAdRequest = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), action: z.enum(['decline', 'reopen']) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const result = data.action === 'decline'
      ? await context.supabase.from('meta_ad_requests').update({ status: 'declined' }).eq('id', data.id).eq('status', 'pending').is('draft_id', null).select('id').maybeSingle()
      : await context.supabase.from('meta_ad_requests').update({ status: 'pending' }).eq('id', data.id).eq('status', 'declined').is('draft_id', null).select('id').maybeSingle();
    if (result.error || !result.data) throw new Error('This request has already moved to campaign preparation.');
    return { ok: true };
  });
