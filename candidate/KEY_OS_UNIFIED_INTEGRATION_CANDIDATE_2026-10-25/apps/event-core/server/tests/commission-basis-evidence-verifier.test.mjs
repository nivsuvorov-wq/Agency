import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyCommissionBasisEvidence } from '../src/commission-basis-evidence-verifier.mjs';

const basisId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const dealId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function clientWith(rows) {
  const calls = [];
  return {
    calls,
    async query(sql, values) { calls.push({ sql, values }); return { rows }; }
  };
}

test('commission receipt evidence requires a live, same-deal, clean and manager-approved attachment', async () => {
  const client = clientWith([{ attachment_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' }]);
  assert.equal(await verifyCommissionBasisEvidence({
    client, basis: { id: basisId, evidence_refs: ['attachment:cccccccc-cccc-4ccc-8ccc-cccccccccccc'] }, deal: { id: dealId }
  }), true);
  assert.equal(client.calls.length, 1);
  assert.deepEqual(client.calls[0].values, [basisId, dealId, ['attachment:cccccccc-cccc-4ccc-8ccc-cccccccccccc']]);
  assert.doesNotMatch(client.calls[0].sql, /FOR SHARE|FOR UPDATE/, 'basis-row lock held by finance repository serializes this immutable evidence read');
  for (const fragment of [
    'key_finance_commission_basis_evidence',
    'key_crm_attachments',
    'key_finance_commission_basis_evidence_revocations',
    "a.parent_type='deal'",
    "a.state='available'",
    "a.scan_result='clean'",
    'a.sha256_hex IS NOT NULL',
    'a.scanned_at IS NOT NULL',
    "a.review_status='approved'",
    'a.reviewed_by IS NOT NULL',
    'a.reviewed_at IS NOT NULL',
    "('attachment:' || e.attachment_id::text)=ANY($3::text[])",
  ]) assert.ok(client.calls[0].sql.includes(fragment), 'verifier query must include ' + fragment);
});

test('missing, revoked, malformed or unavailable evidence fails closed', async () => {
  const empty = clientWith([]);
  assert.equal(await verifyCommissionBasisEvidence({ client: empty, basis: { id: basisId, evidence_refs: ['attachment:cccccccc-cccc-4ccc-8ccc-cccccccccccc'] }, deal: { id: dealId } }), false);
  assert.equal(await verifyCommissionBasisEvidence({ client: empty, basis: {}, deal: { id: dealId } }), false);
  assert.equal(await verifyCommissionBasisEvidence({ client: empty, basis: { id: basisId }, deal: {} }), false);
  const broken = { async query() { throw new Error('database_unavailable'); } };
  assert.equal(await verifyCommissionBasisEvidence({ client: broken, basis: { id: basisId }, deal: { id: dealId } }), false);
});

test('finance repository supplies the persisted commission basis id to the verifier', () => {
  const source = readFileSync(new URL('../src/finance-repository.mjs', import.meta.url), 'utf8');
  assert.ok(source.includes('SELECT id, expected_commission_confirmed, evidence_refs, partner_terms_version_ref'), 'verifier input query must select the commission basis primary key');
});
