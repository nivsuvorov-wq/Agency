import test from 'node:test';
import assert from 'node:assert/strict';
import { createCommissionBasisEvidenceRepository, verifyCommissionBasisEvidence } from '../src/commission-basis-evidence-repository.mjs';

const managerId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const agentId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const dealId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const basisId = 'd8b0d1e2-1234-4234-9234-123456789abc';
const attachmentId = 'e8b0d1e2-1234-4234-9234-123456789abc';
const manager = { userId: managerId, role: 'manager', active: true };
const agent = { userId: agentId, role: 'agent', active: true };

function fixture({ existingLink = null, activeEvidence = true, confirmed = false, revoked = false } = {}) {
  const calls = [];
  const state = { confirmed, evidence: activeEvidence ? [{ attachment_id: attachmentId }] : [], revocations: revoked ? [{ attachment_id: attachmentId }] : [] };
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };
      if (sql.includes('pg_advisory_xact_lock')) return { rowCount: 1, rows: [] };
      if (sql.includes('FROM key_finance_commission_bases') && sql.includes('FOR UPDATE')) return { rowCount: 1, rows: [{ id: basisId, deal_id: dealId, expected_commission_confirmed: state.confirmed, evidence_refs: [], version: 1, last_request_id: 'basis-create-01' }] };
      if (sql.includes('FROM key_finance_commission_basis_evidence WHERE linked_by')) return existingLink ? { rowCount: 1, rows: [existingLink] } : { rowCount: 0, rows: [] };
      if (sql.includes('FROM key_finance_commission_basis_evidence e LEFT JOIN')) return { rowCount: 0, rows: [] };
      if (sql.includes('FROM key_finance_commission_basis_evidence e') && sql.includes('JOIN key_finance_commission_bases')) return { rowCount: state.evidence.length, rows: state.evidence };
      if (sql.includes('FROM key_finance_commission_basis_evidence WHERE commission_basis_id')) return { rowCount: state.evidence.length, rows: state.evidence };
      if (sql.includes('FROM key_finance_commission_basis_evidence_revocations WHERE revoked_by')) return { rowCount: 0, rows: [] };
      if (sql.includes('FROM key_finance_commission_basis_evidence_revocations WHERE commission_basis_id')) return { rowCount: state.revocations.length, rows: state.revocations };
      if (sql.includes('INSERT INTO key_finance_commission_basis_evidence ')) return { rowCount: 1, rows: [{ commission_basis_id: basisId, attachment_id: attachmentId, linked_by: managerId, link_request_id: values[3], idempotency_key: values[4] }] };
      if (sql.includes('INSERT INTO key_finance_commission_basis_evidence_revocations')) return { rowCount: 1, rows: [{ commission_basis_id: basisId, attachment_id: attachmentId, revoked_by: managerId }] };
      if (sql.includes('UPDATE key_finance_commission_bases')) { state.confirmed = true; return { rowCount: 1, rows: [{ id: basisId, expected_commission_confirmed: true, evidence_refs: values[1], version: 2 }] }; }
      throw new Error('unexpected_sql:' + sql);
    },
    release() {}
  };
  const pool = {
    async connect() { return client; },
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (sql.includes('commission_basis_evidence')) return { rowCount: state.evidence.length, rows: state.evidence.map(row => ({ ...row, revoked: state.revocations.some(r => r.attachment_id === row.attachment_id) })) };
      throw new Error('unexpected_pool_sql:' + sql);
    }
  };
  return { repository: createCommissionBasisEvidenceRepository(pool), pool, client, calls, state };
}

test('manager can link reviewed evidence with an idempotency key and retry safely', async () => {
  const f = fixture();
  const input = { dealId, basisId, attachmentId, idempotencyKey: 'commission-link-01', requestId: 'commission-link-request-01' };
  const result = await f.repository.link(manager, input);
  assert.equal(result.duplicate, false);
  assert.equal(result.attachmentId, attachmentId);
  assert.ok(f.calls.some(call => call.sql.includes('INSERT INTO key_finance_commission_basis_evidence')));
  const retry = fixture({ existingLink: { commission_basis_id: basisId, attachment_id: attachmentId, link_request_id: input.requestId } });
  const duplicate = await retry.repository.link(manager, input);
  assert.equal(duplicate.duplicate, true);
});

test('only an active manager can link commission evidence', async () => {
  const f = fixture();
  await assert.rejects(f.repository.link(agent, { dealId, basisId, attachmentId, idempotencyKey: 'commission-link-02', requestId: 'commission-link-request-02' }), error => error.status === 403);
});

test('manager confirmation requires active reviewed evidence and updates basis evidence references', async () => {
  const f = fixture();
  const result = await f.repository.confirm(manager, { dealId, basisId, requestId: 'commission-confirm-01' });
  assert.equal(result.confirmed, true);
  assert.ok(f.calls.some(call => call.sql.includes('UPDATE key_finance_commission_bases') && call.values[1].includes('attachment:' + attachmentId)));
});

test('confirmation remains fail-closed when there is no active evidence', async () => {
  const f = fixture({ activeEvidence: false });
  await assert.rejects(f.repository.confirm(manager, { dealId, basisId, requestId: 'commission-confirm-02' }), error => error.status === 409);
});

test('revocation is manager-only, idempotent and records an explicit reason', async () => {
  const f = fixture();
  const result = await f.repository.revoke(manager, {
    dealId, basisId, attachmentId, reason: 'Replacement supplied.',
    idempotencyKey: 'commission-revoke-01', requestId: 'commission-revoke-request-01'
  });
  assert.equal(result.revoked, true);
  assert.ok(f.calls.some(call => call.sql.includes('INSERT INTO key_finance_commission_basis_evidence_revocations')));
  await assert.rejects(f.repository.revoke(agent, {
    dealId, basisId, attachmentId, reason: 'No', idempotencyKey: 'commission-revoke-02', requestId: 'commission-revoke-request-02'
  }), error => error.status === 403);
});

test('financial verifier checks active clean same-deal manager-approved evidence', async () => {
  const calls = [];
  const client = { async query(sql, values) { calls.push({ sql, values }); return { rowCount: 1, rows: [{ present: 1 }] }; } };
  assert.equal(await verifyCommissionBasisEvidence({ client, deal: { id: dealId } }), true);
  assert.equal(calls[0].values[0], dealId);
  for (const predicate of ["review_status='approved'", "scan_result='clean'", "r.attachment_id IS NULL", "a.parent_id=b.deal_id"]) assert.ok(calls[0].sql.includes(predicate));
});
