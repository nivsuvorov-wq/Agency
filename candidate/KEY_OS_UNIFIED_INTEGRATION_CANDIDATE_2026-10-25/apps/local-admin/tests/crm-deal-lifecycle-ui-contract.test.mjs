import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');

test('booking workspace exposes the canonical lifecycle and manager-only signed-contract milestone', () => {
  assert.match(source, /crmDealLifecycleLabels/);
  assert.match(source, /documents_handed_to_developer/);
  assert.match(source, /data-crm-deal-lifecycle-form/);
  assert.match(source, /\/api\/crm\/deals\/.*\/lifecycle/);
  assert.match(source, /toStatus === 'contract_signed' && crmState\.user\?\.role !== 'manager'/);
  assert.match(source, /crmCommandRequestId\(form, command, 'deal-lifecycle:'/);
  assert.match(source, /loadCrmDealLifecycle\(dealId\)/);
});


test('signed deal finance panel is manager-only and records only provisional expected commission', () => {
  assert.match(source, /function loadCrmDealFinance\(/);
  assert.match(source, /function renderDealFinance\(/);
  assert.match(source, /data-crm-deal-finance-form/);
  assert.match(source, /expectedCommissionConfirmed:\s*false/);
  assert.match(source, /evidenceRefs:\s*\[\]/);
  assert.match(source, /не является фактическим поступлением/);
  assert.match(source, /crmState\.user\?\.role !== 'manager'/);
  assert.match(source, /\/finance\/commission-basis/);
});

test('deal finance panel records immutable commission receipts and exposes one-way evidence reconciliation', () => {
  assert.match(source, /data-crm-deal-finance-receipt-form/);
  assert.match(source, /data-crm-deal-finance-reconcile-form/);
  assert.match(source, /commission-receipts/);
  assert.match(source, /reconciliation_status/);
  assert.match(source, /Каждое частичное поступление/);
  assert.match(source, /не является подтверждением полной комиссии/);
});


test('commission receipts are unavailable until a manager confirms a documentary commission basis', () => {
  assert.match(source, /data-crm-deal-finance-confirm-form/);
  assert.match(source, /managerAttestation:\s*true/);
  assert.match(source, /finance\/commission-basis\/confirm/);
  assert.match(source, /basis\?\.expected_commission_confirmed === true/);
  assert.match(source, /typeof basis\.partner_terms_version_ref === 'string'/);
  assert.match(source, /Фактические поступления доступны только после подтверждения основания комиссии/);
  assert.match(source, /KEY OS не проверяет подлинность документа автоматически/);
  assert.match(source, /maxlength="80"/);
  assert.match(source, /safeReference/);
});
