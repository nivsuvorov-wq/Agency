import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(new URL('../sql/043_commission_evidence_attachments.sql', import.meta.url), 'utf8');

function functionBody(name) {
  const marker = `CREATE OR REPLACE FUNCTION ${name}()`;
  const start = sql.indexOf(marker);
  assert.notEqual(start, -1, `missing function ${name}`);
  const tail = sql.slice(start);
  const asIndex = tail.indexOf(' AS ');
  assert.notEqual(asIndex, -1, `missing AS delimiter for ${name}`);
  const delimiterStart = tail.indexOf('$', asIndex + 4);
  const delimiterEnd = tail.indexOf('$', delimiterStart + 1);
  assert.ok(delimiterStart >= 0 && delimiterEnd > delimiterStart, `missing dollar quote delimiter for ${name}`);
  const delimiter = tail.slice(delimiterStart, delimiterEnd + 1);
  const end = sql.indexOf(delimiter + ';', start);
  assert.notEqual(end, -1, `unterminated function ${name}`);
  return sql.slice(start, end);
}

test('043 installs private attachment scan states and explicit manager review metadata', () => {
  assert.match(sql, /state IN \('pending','quarantined','scanning','available','rejected','deleted'\)/);
  assert.match(sql, /review_status text NOT NULL DEFAULT 'not_ready'/);
  assert.match(sql, /CHECK \(state <> 'available' OR review_status <> 'not_ready'\)/);
  assert.match(sql, /CREATE INDEX IF NOT EXISTS key_crm_attachments_review_queue_idx/);
  assert.match(sql, /CREATE TRIGGER key_crm_attachment_manager_review_guard_trigger/);
  assert.match(sql, /BEFORE INSERT OR UPDATE OF review_status ON key_crm_attachments/);
  assert.match(sql, /crm_attachment_review_insert_must_start_not_ready/);
  const review = functionBody('key_crm_attachment_manager_review_guard');
  assert.match(review, /reviewer_role IS DISTINCT FROM 'manager'/);
  assert.match(review, /reviewer_active IS DISTINCT FROM true/);
  assert.match(review, /OLD\.review_status='not_ready'/);
  assert.match(review, /NEW\.review_status NOT IN \('approved','rejected','changes_requested'\)/);
});

test('commission evidence links require manager-approved clean bytes on the same deal', () => {
  const validate = functionBody('key_finance_commission_basis_evidence_validate');
  for (const predicate of [
    /a\.parent_type='deal'/, /a\.parent_id=basis_deal_id/, /a\.state='available'/,
    /a\.scan_result='clean'/, /a\.sha256_hex IS NOT NULL/, /a\.scanned_at IS NOT NULL/,
    /a\.review_status='approved'/, /a\.reviewed_by IS NOT NULL/, /a\.reviewed_at IS NOT NULL/
  ]) assert.match(validate, predicate);
  assert.match(sql, /commission_basis_id uuid NOT NULL/);
  assert.match(sql, /UNIQUE INDEX IF NOT EXISTS key_finance_commission_basis_evidence_link_idempotency_uq/);
  assert.match(sql, /commission_basis_evidence_manager_required/);
});

test('basis confirmation requires active reviewed evidence and an active manager', () => {
  const confirm = functionBody('key_finance_commission_basis_confirmation_guard');
  assert.match(confirm, /commission_basis_confirmation_manager_required/);
  assert.match(confirm, /commission_basis_confirmation_requires_reviewed_attachment/);
  assert.match(confirm, /r\.attachment_id IS NULL/);
  assert.match(confirm, /a\.review_status='approved'/);
  assert.match(sql, /CREATE TRIGGER key_finance_commission_basis_confirmation_guard_trigger/);
  const updateGuard = functionBody('key_finance_commission_basis_before_update');
  assert.match(updateGuard, /actor_role IS DISTINCT FROM 'manager'/);
  assert.match(updateGuard, /actor_active IS DISTINCT FROM true/);
  assert.match(updateGuard, /active evidence exists/);
});

test('revocation is manager-only, append-only, and removes stale confirmation', () => {
  const revoke = functionBody('key_finance_commission_basis_evidence_revoke_validate');
  assert.match(revoke, /actor_role IS DISTINCT FROM 'manager'/);
  assert.match(revoke, /actor_active IS DISTINCT FROM true/);
  assert.match(sql, /CREATE TRIGGER key_finance_commission_basis_evidence_revocation_no_mutation_trigger/);
  const unconfirm = functionBody('key_finance_commission_basis_unconfirm_after_evidence_revocation');
  assert.match(unconfirm, /expected_commission_confirmed=false/);
  assert.match(unconfirm, /last_request_id=NEW\.request_id/);
});

test('linked attachment identity, integrity and manager decision cannot be rewritten', () => {
  const guard = functionBody('key_finance_commission_evidence_attachment_guard');
  for (const field of [
    'parent_type','parent_id','storage_key','original_filename','detected_media_type',
    'uploaded_by','idempotency_key','created_at','state','scan_result','review_status',
    'reviewed_by','reviewed_at','review_note','sha256_hex','scanned_at','byte_size'
  ]) assert.match(guard, new RegExp(`NEW\\.${field} IS DISTINCT FROM`));
  assert.match(guard, /commission_basis_evidence_attachment_retention_required/);
});

test('migration does not require every commission basis to be confirmed on insert', () => {
  assert.doesNotMatch(sql, /key_finance_commission_basis_must_be_confirmed_ck/);
  assert.doesNotMatch(sql, /CHECK\s*\(\s*expected_commission_confirmed\s*=\s*true/i);
});
