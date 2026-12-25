import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const appSource = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');

test('agent lead workspace loads and renders the selected lead interaction history', () => {
  assert.match(appSource, /function loadLeadInteractions\(leadId\)/);
  assert.match(appSource, /\/api\/crm\/leads\/[^\n]*\/interactions\?limit=50/);
  assert.match(appSource, /function renderLeadInteractionHistory\(lead\)/);
  assert.match(appSource, /renderLeadInteractionHistory\(selected\)/);
  assert.match(appSource, /crmState\.user\?\.role === 'agent'\) loadLeadInteractions/);
});

test('interaction history UI does not render free-text notes or outcome', () => {
  const start = appSource.indexOf('function renderLeadInteractionHistory(lead)');
  const end = appSource.indexOf('async function loadBuyerMatching(leadId)', start);
  assert.ok(start >= 0 && end > start);
  const renderer = appSource.slice(start, end);
  assert.doesNotMatch(renderer, /notes|outcome/);
  assert.match(renderer, /actor_name/);
  assert.match(renderer, /occurred_at/);
});
