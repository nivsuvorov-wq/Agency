import test from 'node:test';
import assert from 'node:assert/strict';
import { createDealRepository } from '../src/deal-repository.mjs';

test('deal repository requires a transaction-capable pool and explicit creation policy', () => {
  assert.throws(
    () => createDealRepository({ query() {} }, { authorizeCreateDeal: () => true }),
    /transaction_capable_pool_required/
  );
  assert.throws(
    () => createDealRepository({ connect() {} }),
    /explicit_deal_creation_policy_required/
  );
});

test('deal command validates trusted identity references and booking data before connecting', async () => {
  let connectCalls = 0;
  const repository = createDealRepository({
    async connect() {
      connectCalls += 1;
      throw new Error('database_must_not_be_touched_for_invalid_input');
    }
  }, { authorizeCreateDeal: () => true });

  await assert.rejects(
    repository.createDeal({
      actorId: 'not-a-uuid',
      leadId: '00000000-0000-4000-8000-000000000001',
      bookingAgentId: '00000000-0000-4000-8000-000000000002',
      idempotencyKey: 'deal-command-1',
      bookedAt: '2026-11-01T10:00:00.000Z'
    }),
    error => error?.code === 'KEY_CRM_DEAL_VALIDATION_ERROR'
  );
  assert.equal(connectCalls, 0);
});
