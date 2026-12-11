import test from 'node:test';
import assert from 'node:assert/strict';
import { createDealLifecycleRepository } from '../src/deal-lifecycle-repository.mjs';

const manager = {
  userId: 'a8b0d1e2-1234-4234-9234-123456789abc',
  role: 'manager',
  active: true
};
const dealId = '11111111-1111-4111-8111-111111111111';
const attachmentId = '22222222-2222-4222-8222-222222222222';

test('deal lifecycle repository validates signed-contract evidence before database access', async () => {
  let connectCalls = 0;
  const pool = {
    async query() { throw new Error('database_must_not_be_touched'); },
    async connect() {
      connectCalls += 1;
      throw new Error('database_must_not_be_touched');
    }
  };
  const repository = createDealLifecycleRepository(pool, {
    authorizeConfirmSigned: async () => true
  });

  await assert.rejects(
    repository.transition(manager, dealId, {
      idempotencyKey: 'signed-contract-no-evidence',
      toStatus: 'contract_signed'
    }),
    error => error?.status === 422 && error.message === 'contract_signed_evidence_required'
  );
  await assert.rejects(
    repository.transition(manager, dealId, {
      idempotencyKey: 'signed-contract-bad-date',
      toStatus: 'contract_signed',
      evidenceAttachmentId: attachmentId,
      signedAt: 'not-a-timestamp'
    }),
    error => error?.status === 422 && error.message === 'invalid_signed_at'
  );
  await assert.rejects(
    repository.transition(manager, dealId, {
      idempotencyKey: 'non-signed-with-evidence',
      toStatus: 'documents_preparation',
      evidenceAttachmentId: attachmentId,
      signedAt: '2026-12-11T12:00:00.000Z'
    }),
    error => error?.status === 422 && error.message === 'unexpected_contract_evidence'
  );
  assert.equal(connectCalls, 0);
});

test('deal lifecycle repository requires a transaction-capable pool', () => {
  assert.throws(
    () => createDealLifecycleRepository({ query() {} }),
    /transaction_capable_pool_required/
  );
});
