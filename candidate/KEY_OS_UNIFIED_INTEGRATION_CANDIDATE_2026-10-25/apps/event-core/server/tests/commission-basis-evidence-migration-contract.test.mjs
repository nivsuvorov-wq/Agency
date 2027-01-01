import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = name => readFileSync(new URL(`../sql/deferred/pr154/${name}`, import.meta.url), 'utf8');
const commissionEvidence = migration('067_commission_basis_attachment_evidence.sql');
const retention = migration('068_commission_evidence_attachment_retention.sql');

function functionBody(sql, name) {
  const marker = `CREATE OR REPLACE FUNCTION ${name}()`;
  const start = sql.indexOf(marker);
  assert.notEqual(start, -1, `missing function ${name}`);
  const end = sql.indexOf('$$;', start);
  assert.notEqual(end, -1, `unterminated function ${name}`);
  return sql.slice(start, end);
}

test('commission basis evidence requires manager-approved clean attachment on the same deal', () => {
  const body = functionBody(commissionEvidence, 'key_finance_commission_basis_evidence_validate');
  assert.match(body, /a\.parent_type='deal'/);
  assert.match(body, /a\.parent_id=basis_deal_id/);
  assert.match(body, /a\.state='available'/);
  assert.match(body, /a\.scan_result='clean'/);
  assert.match(body, /a\.sha256_hex IS NOT NULL/);
  assert.match(body, /a\.scanned_at IS NOT NULL/);
  assert.match(body, /a\.review_status='approved'/);
  assert.match(body, /a\.reviewed_by IS NOT NULL/);
  assert.match(body, /a\.reviewed_at IS NOT NULL/);
});

test('retention revalidates manager approval and prevents post-link review mutation', () => {
  const validator = functionBody(retention, 'key_finance_commission_basis_evidence_validate');
  assert.match(validator, /a\.review_status='approved'/);
  assert.match(validator, /a\.reviewed_by IS NOT NULL/);
  assert.match(validator, /a\.reviewed_at IS NOT NULL/);

  const guard = functionBody(retention, 'key_finance_commission_evidence_attachment_guard');
  assert.match(guard, /NEW\.review_status IS DISTINCT FROM 'approved'/);
  assert.match(guard, /NEW\.reviewed_by IS DISTINCT FROM OLD\.reviewed_by/);
  assert.match(guard, /NEW\.reviewed_at IS DISTINCT FROM OLD\.reviewed_at/);
  assert.match(guard, /NEW\.review_note IS DISTINCT FROM OLD\.review_note/);
});
