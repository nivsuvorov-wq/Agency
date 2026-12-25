import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const app = await readFile(resolve(here, '../public/app.js'), 'utf8');

test('buyer requirements, explainable suggestions and shortlist are rendered only for purchase leads', () => {
  assert.match(app, /if \(selected\?\.request_type === 'purchase'\) detail \+= renderBuyerMatchingPanel\(selected\)/);
  assert.match(app, /async function loadBuyerMatching\(leadId\)[\s\S]*?\/buyer-matching/);
  assert.match(app, /function renderBuyerMatchingPanel\(lead\)[\s\S]*?id="buyerRequirementForm"/);
  assert.match(app, /data-bm-add=/);
  assert.match(app, /data-bm-shortlist-status=/);
  assert.match(app, /Почему объект в подборе/);
  assert.match(app, /неизвестные и неподдерживаемые критерии не считаются совпадением/i);
});

test('shortlist cannot be marked presented before showing evidence is available', () => {
  assert.match(app, /<option value="presented" disabled /);
  assert.match(app, /Показан · требуется подтверждение показа/);
});

test('buyer requirement and shortlist actions use the scoped Event Core routes', () => {
  assert.match(app, /\/buyer-requirement'.*method:'POST'/);
  assert.match(app, /\/shortlist'.*method:'POST'/);
  assert.match(app, /\/shortlist\/'.*method:'PATCH'/);
  assert.match(app, /await loadBuyerMatching\(leadId\)/);
});
