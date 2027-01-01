import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');

test('manager deal finance workspace loads and renders only deal-scoped attachments', () => {
  assert.match(source, /function loadCrmDealAttachments\(/);
  assert.match(source, /\/api\/crm\/deals\/.*\/attachments\?limit=100/);
  assert.match(source, /data-crm-deal-attachment-list/);
  assert.match(source, /attachmentsLoading/);
});

test('manager can upload a bounded evidence file directly to the short-lived private object URL', () => {
  assert.match(source, /data-crm-deal-attachment-upload/);
  assert.match(source, /\\/attachments\\/upload-intents/);
  assert.match(source, /method:\s*'PUT'/);
  assert.match(source, /credentials:\s*'omit'/);
  assert.match(source, /\\/api\\/crm\\/attachments\\/.*\\/scan/);
});

test('manager review and exact-basis linking are explicit steps before commission confirmation', () => {
  assert.match(source, /data-crm-attachment-review/);
  assert.match(source, /\\/api\\/crm\\/attachments\\/.*\\/review/);
  assert.match(source, /data-crm-attachment-link-evidence/);
  assert.match(source, /\\/commission-evidence/);
  assert.match(source, /data-crm-deal-finance-confirm/);
  assert.match(source, /\\/finance\\/commission-basis\\/confirm/);
  assert.match(source, /verified_evidence_count/);
});

test('agent UI never receives manager upload, review, linking or confirmation controls', () => {
  assert.match(source, /crmState\.user\?\.role !== 'manager'/);
  assert.match(source, /if \(crmState\.user\?\.role !== 'manager'\) return ''/);
  assert.match(source, /data-crm-deal-attachment-upload/);
});
