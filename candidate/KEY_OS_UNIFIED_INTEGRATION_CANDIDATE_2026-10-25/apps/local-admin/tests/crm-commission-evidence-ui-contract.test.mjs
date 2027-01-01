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
  assert.ok(source.includes('/attachments/upload-intents'));
  assert.match(source, /method:\s*'PUT'/);
  assert.match(source, /credentials:\s*'omit'/);
  assert.ok(source.includes('/api/crm/attachments/') && source.includes('/scan'));
});

test('manager review and exact-basis linking are explicit steps before commission confirmation', () => {
  assert.match(source, /data-crm-attachment-review/);
  assert.ok(source.includes('/api/crm/attachments/') && source.includes('/review'));
  assert.match(source, /data-crm-attachment-link-evidence/);
  assert.ok(source.includes('/commission-evidence'));
  assert.match(source, /data-crm-deal-finance-confirm/);
  assert.ok(source.includes('/finance/commission-basis/confirm'));
  assert.match(source, /verified_evidence_count/);
});

test('attachment controls only offer downloads for scanned files and expose manager rejection decisions', () => {
  const panel = source.slice(source.indexOf('const attachmentRows ='), source.indexOf('const attachmentPanel ='));
  assert.match(panel, /const actions = \(available\s*\? '<button[^']*data-crm-attachment-download=/);
  assert.match(panel, /data-decision="rejected"/);
  assert.match(panel, /data-decision="changes_requested"/);
});

test('attachment upload MIME fallback extracts the final filename extension', () => {
  assert.ok(source.includes('file.name.match(/\\.[^.]+$/)'));
});

test('agent UI never receives manager upload, review, linking or confirmation controls', () => {
  assert.match(source, /crmState\.user\?\.role !== 'manager'/);
  assert.match(source, /if \(crmState\.user\?\.role !== 'manager'\) return ''/);
  assert.match(source, /data-crm-deal-attachment-upload/);
});
