import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');

test('marketing UI separates observed UTM values from reviewed campaign associations', () => {
  assert.match(app, /Лиды с наблюдаемыми UTM/);
  assert.match(app, /Наблюдаемые UTM-когорты/);
  assert.match(app, /Кампании с проверенной UTM-связкой/);
  assert.match(app, /data-marketing-utm-mapping-form/);
  assert.match(app, /data-utm-review-fill/);
  assert.match(app, /utm-observations/);
  assert.match(app, /utm-mappings/);
  assert.doesNotMatch(app, /Доля UTM-атрибуции/);
  assert.match(app, /Наличие UTM означает только наблюдение/);
});

test('marketing UI uses canonical campaign IDs for campaign spend association', () => {
  assert.match(app, /x\.campaign_id===item\.campaign_id/);
  assert.match(app, /name="campaignId"/);
  assert.match(app, /campaign_attributed_leads/);
  assert.match(app, /canonicalCampaignFinancials/);
  assert.match(app, /reconciled_allocated_marketing_cash_cost/);
  assert.match(app, /Раздельные показатели, не прибыль и не ROMI/);
  assert.doesNotMatch(app, /source_channel_leads/);
  assert.doesNotMatch(app, /utm_campaign_leads/);
  assert.doesNotMatch(app, /exact_source_channel_and_utm_campaign/);
});
