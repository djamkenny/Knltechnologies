import { z } from 'zod';

// Confirmed project selections. Never reuse the organic-posting credentials here.
export const metaAdsAccount = {
  id: '1659846572535550', pageId: '102666552405862',
  name: 'Mall Solution', pageName: 'Knl Technologies', version: 'v26.0',
  billingUrl: 'https://business.facebook.com/billing_hub/payment_settings/?asset_id=1659846572535550',
  managerUrl: 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=1659846572535550',
};

export const adCountries = [
  ['GH', 'Ghana'], ['NG', 'Nigeria'], ['KE', 'Kenya'], ['ZA', 'South Africa'],
  ['US', 'United States'], ['CA', 'Canada'], ['GB', 'United Kingdom'],
] as const;

export const adBriefSchema = z.object({
  name: z.string().trim().min(3).max(100),
  listingId: z.string().uuid().nullable().default(null),
  destination: z.string().url().refine(v => v.startsWith('https://'), 'Use an HTTPS destination'),
  imageUrl: z.string().url().refine(v => v.startsWith('https://'), 'Use an HTTPS image'),
  message: z.string().trim().min(1).max(2000),
  headline: z.string().trim().min(1).max(100),
  description: z.string().trim().max(100).default(''),
  dailyBudget: z.number().positive().max(100000),
  currency: z.string().length(3),
  country: z.string().refine(v => adCountries.some(([code]) => code === v), 'Choose a supported market'),
  ageMin: z.number().int().min(18).max(65),
  ageMax: z.number().int().min(18).max(65),
  endTime: z.string().datetime(),
  declaration: z.enum(['NONE', 'CREDIT', 'EMPLOYMENT', 'HOUSING', 'ISSUES_ELECTIONS_POLITICS']),
  certified: z.boolean(),
}).refine(v => v.ageMax >= v.ageMin, 'Maximum age must be at least the minimum');

export type AdBrief = z.infer<typeof adBriefSchema>;
export interface AdIds { campaign?: string; adset?: string; creative?: string; ad?: string; imageHash?: string }
export interface AdDraft { id: string; brief: AdBrief; remote_ids: AdIds; state: string; last_error: string | null; updated_at: string }
export interface AdProduct { id: string; title: string; description: string | null; image_url: string | null; price: number; currency: string; store: string; destination: string }
export interface AdCampaign { id: string; name: string; objective: string; status: string; effective_status: string; daily_budget?: string }
export interface AdInsight { campaign_id?: string; date_start?: string; spend?: string; impressions?: string; reach?: string; inline_link_clicks?: string; ctr?: string; cpc?: string }
export interface AdAccount { name: string; currency: string; timezone_name: string; account_status: number; balance?: string; amount_spent?: string; spend_cap?: string; funding_source_details?: { id?: string; display_string?: string } }
export interface AdsOverview { account: AdAccount | null; campaigns: AdCampaign[]; insights: AdInsight[]; daily: AdInsight[]; drafts: AdDraft[]; products: AdProduct[]; requests: import('./meta-ad-requests').AdminAdRequest[]; errors: string[]; complete: boolean; reportAt: string | null }

export function moneyMinor(amount: number, currency: string) {
  const decimals = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  return Math.round(amount * 10 ** decimals);
}
export function moneyMajor(amount: string | undefined, currency: string) {
  return Number(amount ?? 0) / moneyMinor(1, currency);
}
export function campaignBody(brief: AdBrief) {
  if (brief.declaration !== 'NONE') throw new Error('Use Meta Ads Manager for regulated advertising and its required targeting.');
  if (!brief.certified) throw new Error('Confirm the business advertising certification first.');
  return { name: brief.name, objective: 'OUTCOME_TRAFFIC', status: 'PAUSED', special_ad_categories: [], daily_budget: moneyMinor(brief.dailyBudget, brief.currency), bid_strategy: 'LOWEST_COST_WITHOUT_CAP' };
}
export function adsetBody(brief: AdBrief, campaignId: string) {
  return { name: `${brief.name} · Website clicks`, campaign_id: campaignId, status: 'PAUSED', billing_event: 'IMPRESSIONS', destination_type: 'WEBSITE', optimization_goal: 'LINK_CLICKS', end_time: brief.endTime,
    targeting: { geo_locations: { countries: [brief.country] }, age_min: brief.ageMin, age_max: brief.ageMax, publisher_platforms: ['facebook'], facebook_positions: ['feed'], targeting_automation: { advantage_audience: 0 } } };
}