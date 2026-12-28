import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scopedCampaignInsights, summariseAdPerformance } from './meta-ad-requests';

test('client reporting excludes every campaign not resolved from their own requests', () => {
  const rows = scopedCampaignInsights(['own-campaign'], [
    { campaign_id: 'own-campaign', spend: '4.50', impressions: '100', inline_link_clicks: '7' },
    { campaign_id: 'another-client', spend: '99', impressions: '9000', inline_link_clicks: '500' },
  ]);
  assert.deepEqual(rows.map(row => row.campaign_id), ['own-campaign']);
  assert.deepEqual(summariseAdPerformance(rows, 'USD', true), { spend: 4.5, impressions: 100, clicks: 7, currency: 'USD', complete: true });
});

test('partial campaign reports stay marked unavailable instead of looking complete', () => {
  assert.equal(summariseAdPerformance([], 'USD', false).complete, false);
});
