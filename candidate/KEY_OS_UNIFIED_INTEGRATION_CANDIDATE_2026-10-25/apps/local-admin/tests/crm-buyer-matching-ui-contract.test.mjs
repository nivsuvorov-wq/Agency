import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const ui = await readFile(new URL('../public/crm-ui.js', import.meta.url), 'utf8');
const proxy = await readFile(new URL('../src/event-core-auth-proxy.mjs', import.meta.url), 'utf8');
const index = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');

test('authenticated CRM workspace exposes buyer requirements only for purchase leads', () => {
  assert.match(index, /crm-ui\.js/);
  assert.match(ui, /lead\.request_type === 'purchase' \? crmBuyerMatchingPanel\(lead\) : ''/);
  assert.match(ui, /id="crmBuyerRequirementForm"/);
  assert.match(ui, /crmLoadBuyerMatching\(id\)/);
});

test('buyer requirements use the existing bounded BFF routes and no parallel data layer', () => {
  assert.match(proxy, /\/buyer-matching\$.*methods: new Set\(\['GET'\]\)/);
  assert.match(proxy, /\/buyer-requirement\$.*methods: new Set\(\['POST'\]\)/);
  assert.match(proxy, /\/shortlist\$.*methods: new Set\(\['POST'\]\)/);
  assert.match(proxy, /\/shortlist\/\(' \+ CRM_UUID \+ '\)\$.*methods: new Set\(\['PATCH'\]\)/);
  assert.match(ui, /\/buyer-matching/);
  assert.match(ui, /\/buyer-requirement/);
  assert.match(ui, /\/shortlist/);
});

test('requirement edits preserve explicit unknowns and distinguish buyer preference from financial approval', () => {
  assert.match(ui, /mortgagePreferred: mortgage === '' \? null : mortgage === 'true'/);
  assert.match(ui, /propertyTypeExplicit/);
  assert.match(ui, /criterionImportance/);
  assert.match(ui, /не подтверждение платёжеспособности/);
  assert.match(ui, /не заявка и не одобрение банка/);
  assert.doesNotMatch(ui, /financialReadiness|purchaseProbability|solvencyScore/i);
});

test('buyer matching requests cannot publish stale results into a different lead or workspace', () => {
  assert.match(ui, /buyerMatchingRequestSequence/);
  assert.match(ui, /requestSequence !== crmState\.buyerMatchingRequestSequence/);
  assert.match(ui, /crmState\.selectedLead\?\.lead_id !== leadId/);
  assert.match(ui, /crmState\.view !== 'leads'/);
});

test('shortlist writes remain explicit commands and matching does not reserve inventory', () => {
  assert.match(ui, /method: 'POST', body: JSON\.stringify\(\{ propertyId, requestId: crypto\.randomUUID\(\) \}\)/);
  assert.match(ui, /method: 'PATCH', body: JSON\.stringify\(\{ status: select\.value, requestId: crypto\.randomUUID\(\) \}\)/);
  assert.match(ui, /Подбор не резервирует объект/);
});

test('shortlist mutations cannot replace the matching state after navigation to another lead', () => {
  for (const name of ['crmAddBuyerProperty', 'crmUpdateBuyerShortlistStatus']) {
    const start = ui.indexOf('async function ' + name + '(');
    const end = ui.indexOf('\n}\n', start);
    assert.ok(start >= 0 && end > start, name + ' must exist');
    const body = ui.slice(start, end);
    assert.match(body, /const selectionSequence = crmState\.selectedLeadRequestSequence/);
    assert.match(body, /if \(!isCurrent\(\)\) return/);
    assert.match(body, /if \(isCurrent\(\)\)/);
  }
});
