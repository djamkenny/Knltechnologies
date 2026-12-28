import { z } from 'zod';
import { adCountries, type AdInsight } from './meta-ads';

export const adRequestInputSchema = z.object({
  listingId: z.string().uuid(),
  message: z.string().trim().min(1).max(2000),
  headline: z.string().trim().min(1).max(100),
  description: z.string().trim().max(100).default(''),
  budgetGhs: z.number().positive().max(1_000_000),
  durationDays: z.union([z.literal(7), z.literal(14), z.literal(30)]),
  country: z.string().refine(value => adCountries.some(([code]) => code === value), 'Choose a supported market'),
  ageMin: z.number().int().min(18).max(65),
  ageMax: z.number().int().min(18).max(65),
  notes: z.string().trim().max(1000).default(''),
  confirmed: z.literal(true),
}).refine(value => value.ageMax >= value.ageMin, 'Maximum age must be at least the minimum');

export type AdRequestStatus = 'pending' | 'in_preparation' | 'ready' | 'active' | 'declined' | 'cancelled';
export interface AdRequest {
  id: string;
  partner_id: string;
  created_by: string;
  listing_id: string | null;
  draft_id: string | null;
  product_title: string;
  store_name: string;
  destination: string;
  image_url: string;
  message: string;
  headline: string;
  description: string;
  budget_ghs: number;
  duration_days: number;
  country: string;
  age_min: number;
  age_max: number;
  notes: string;
  status: AdRequestStatus;
  created_at: string;
  updated_at: string;
}
export interface AdminAdRequest extends AdRequest { partner_name: string }
export interface AdRequestListing {
  id: string;
  title: string;
  description: string | null;
  image_url: string;
  price: number;
  currency: string;
  store: string;
}
export interface AdPerformance {
  spend: number;
  impressions: number;
  clicks: number;
  currency: string;
  complete: boolean;
}
export interface ClientAdRequest extends AdRequest { performance: AdPerformance | null }

export const adRequestStatusLabel: Record<AdRequestStatus, string> = {
  pending: 'Waiting for KnL review',
  in_preparation: 'Being prepared',
  ready: 'Prepared — paused',
  active: 'Activated by KnL',
  declined: 'Not approved',
  cancelled: 'Cancelled',
};

/** Restrict report rows to campaign IDs already resolved from the caller's own requests. */
export function scopedCampaignInsights(campaignIds: string[], insights: AdInsight[]) {
  const allowed = new Set(campaignIds);
  return insights.filter(row => Boolean(row.campaign_id && allowed.has(row.campaign_id)));
}

export function summariseAdPerformance(insights: AdInsight[], currency: string, complete: boolean): AdPerformance {
  return {
    spend: insights.reduce((sum, row) => sum + Number(row.spend ?? 0), 0),
    impressions: insights.reduce((sum, row) => sum + Number(row.impressions ?? 0), 0),
    clicks: insights.reduce((sum, row) => sum + Number(row.inline_link_clicks ?? 0), 0),
    currency,
    complete,
  };
}
