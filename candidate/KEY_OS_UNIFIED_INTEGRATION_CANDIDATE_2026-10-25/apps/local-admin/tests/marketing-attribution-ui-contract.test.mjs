import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
const marketingRepository = await readFile(
  new URL('../../event-core/server/src/crm-marketing-analytics-repository.mjs', import.meta.url),
  'utf8'
);

test('first-slice CRM UI keeps deferred marketing analytics out of the active workspace', () => {
  assert.match(app, /Authenticated Event Core workspace/);
  assert.match(app, /renderCrmWorkspace/);
  assert.doesNotMatch(app, /data-marketing-(?:utm-mapping|campaign|spend)-form/);
  assert.doesNotMatch(app, /Кампании с проверенной UTM-связкой/);
  assert.doesNotMatch(app, /canonicalCampaignFinancials/);
  assert.doesNotMatch(app, /reconciled_allocated_marketing_cash_cost/);
});

test('deferred marketing analytics repository remains present and keeps observation metrics distinct', () => {
  assert.match(marketingRepository, /source_channel_leads/);
  assert.match(marketingRepository, /utm_campaign_leads/);
  assert.match(marketingRepository, /exact_source_channel_and_utm_campaign/);
  assert.doesNotMatch(marketingRepository, /campaign_attributed_leads/);
});
