import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const deferred = new URL('../sql/deferred/', import.meta.url);
const original = await readFile(new URL('pr151/056_deal_signed_contract_evidence.sql', deferred), 'utf8');
const aligned = await readFile(new URL('pr154/071_deal_lifecycle_schema_alignment.sql', deferred), 'utf8');
const retention = await readFile(new URL('pr154/072_signed_contract_evidence_attachment_retention.sql', deferred), 'utf8');
const validation = await readFile(new URL('pr154/073_signed_contract_evidence_database_validation.sql', deferred), 'utf8');

test('schema alignment preserves the original signed-contract evidence requirement', () => {
  const requiredEvidence = /to_status\s*=\s*'contract_signed'\s+AND\s+evidence_attachment_id\s+IS\s+NOT\s+NULL\s+AND\s+signed_at\s+IS\s+NOT\s+NULL/i;
  assert.match(original, requiredEvidence);
  assert.match(aligned, requiredEvidence);
  assert.match(aligned, /DROP CONSTRAINT IF EXISTS key_deal_lifecycle_from_status_ck[\s\S]*ADD CONSTRAINT key_deal_lifecycle_from_status_ck/);
  assert.match(aligned, /Required clean, manager-reviewed deal attachment/);
  assert.doesNotMatch(aligned, /Optional clean, available deal attachment/);
});

test('database validation requires an active manager and approved clean evidence for contract signing', () => {
  assert.match(validation, /actor_role\s+IS\s+DISTINCT\s+FROM\s+'manager'/);
  assert.match(validation, /actor_active\s+IS\s+DISTINCT\s+FROM\s+true/);
  assert.match(validation, /NEW\.evidence_attachment_id\s+IS\s+NULL/);
  assert.match(validation, /a\.state\s*=\s*'available'/);
  assert.match(validation, /a\.scan_result\s*=\s*'clean'/);
  assert.match(validation, /a\.review_status\s*=\s*'approved'/);
  assert.match(validation, /a\.reviewed_by\s+IS\s+NOT\s+NULL/);
  assert.match(validation, /a\.reviewed_at\s+IS\s+NOT\s+NULL/);
  assert.match(validation, /CREATE OR REPLACE FUNCTION key_deal_signed_evidence_attachment_insert_guard\(\)[\s\S]*AS \\$signed_guard\\\$/);
  assert.match(validation, /CREATE TRIGGER key_deal_signed_evidence_attachment_insert_guard_trigger[\s\S]*BEFORE INSERT ON key_crm_attachments/);
  assert.match(validation, /NEW\.review_status\s+IS\s+DISTINCT\s+FROM\s+'not_ready'/);
  assert.match(validation, /NEW\.reviewed_by\s+IS\s+NOT\s+NULL/);
  assert.match(validation, /NEW\.reviewed_at\s+IS\s+NOT\s+NULL/);
  assert.match(validation, /NEW\.review_note\s+IS\s+NOT\s+NULL/);
  assert.match(validation, /FOR SHARE/);
});

test('signed-contract evidence retention freezes manager review metadata after linking', () => {
  for (const field of ['review_status', 'reviewed_by', 'reviewed_at', 'review_note']) {
    assert.match(retention, new RegExp('NEW\\.' + field + '\\s+IS\\s+DISTINCT\\s+FROM\\s+OLD\\.' + field));
  }
});
