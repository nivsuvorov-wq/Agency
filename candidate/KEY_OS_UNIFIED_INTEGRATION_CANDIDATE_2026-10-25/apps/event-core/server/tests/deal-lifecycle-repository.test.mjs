import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDealLifecycleRepository, DEAL_LIFECYCLE_STATUSES, DEAL_LIFECYCLE_TRANSITIONS } from '../src/deal-lifecycle-repository.mjs';

const manager = {
  userId: 'a8b0d1e2-1234-4234-9234-123456789abc',
  role: 'manager',
  active: true
};
const dealId = '11111111-1111-4111-8111-111111111111';
const attachmentId = '22222222-2222-4222-8222-222222222222';

test('deal lifecycle repository requires a signed date but allows no attachment', async () => {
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
      idempotencyKey: 'signed-contract-no-date',
      toStatus: 'contract_signed'
    }),
    error => error?.status === 422 && error.message === 'contract_signed_signed_at_required'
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
      idempotencyKey: 'signed-contract-future-date',
      toStatus: 'contract_signed',
      signedAt: new Date(Date.now() + 10 * 60 * 1000).toISOString()
    }),
    error => error?.status === 422 && error.message === 'future_signed_at'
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


test('developer handoff is required before contract preparation on new and legacy paths', () => {
  assert.deepEqual(DEAL_LIFECYCLE_TRANSITIONS.booking_confirmed, ['documents_requested','documents_preparation']);
  assert.deepEqual(DEAL_LIFECYCLE_TRANSITIONS.documents_preparation, ['documents_requested']);
  assert.deepEqual(DEAL_LIFECYCLE_TRANSITIONS.documents_requested, ['documents_received']);
  assert.deepEqual(DEAL_LIFECYCLE_TRANSITIONS.documents_received, ['mortgage_approval','documents_handed_to_developer']);
  assert.deepEqual(DEAL_LIFECYCLE_TRANSITIONS.mortgage_approval, ['documents_handed_to_developer']);
  assert.deepEqual(DEAL_LIFECYCLE_TRANSITIONS.documents_handed_to_developer, ['contract_preparation']);
  assert.ok(DEAL_LIFECYCLE_STATUSES.includes('documents_requested'));
  assert.ok(DEAL_LIFECYCLE_STATUSES.includes('documents_received'));
  assert.ok(DEAL_LIFECYCLE_STATUSES.includes('documents_handed_to_developer'));
  assert.equal(DEAL_LIFECYCLE_TRANSITIONS.documents_received.includes('contract_preparation'), false);
  assert.equal(DEAL_LIFECYCLE_TRANSITIONS.mortgage_approval.includes('contract_preparation'), false);
  assert.equal(Object.isFrozen(DEAL_LIFECYCLE_TRANSITIONS), true);
  assert.ok(Object.values(DEAL_LIFECYCLE_TRANSITIONS).every(Object.isFrozen));
});

test('former booking agent can read lifecycle history but cannot transition the deal after reassignment', async () => {
  const previousAgent = 'f4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
  const currentAgent = 'e4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
  const client = {
    async query(sql) {
      if (sql.includes('FROM key_deals d JOIN key_leads l')) {
        return { rows: [{ id: dealId, lead_id: '33333333-3333-4333-8333-333333333333', property_id: null, booking_agent_id: previousAgent, responsible_user_id: currentAgent }], rowCount: 1 };
      }
      if (sql.includes('FROM key_deal_lifecycle_events')) return { rows: [], rowCount: 0 };
      if (/^(BEGIN|COMMIT|ROLLBACK)$/.test(sql.trim())) return { rows: [], rowCount: 0 };
      if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 0 };
      throw new Error('unexpected_sql:' + sql);
    },
    release() {}
  };
  const repository = createDealLifecycleRepository({
    async query() { throw new Error('pool_query_not_expected'); },
    async connect() { return client; }
  }, { authorizeConfirmSigned: async () => true });
  assert.deepEqual(
    await repository.list({ userId: previousAgent, role: 'agent', active: true }, dealId),
    []
  );
  assert.deepEqual(
    await repository.list({ userId: currentAgent, role: 'agent', active: true }, dealId),
    []
  );
  await assert.rejects(
    repository.transition({ userId: previousAgent, role: 'agent', active: true }, dealId, {
      idempotencyKey: 'former-booking-agent-transition',
      toStatus: 'documents_preparation'
    }),
    error => error?.status === 403
  );
});


test('transaction repositories discard clients when rollback fails', () => {
  const root = new URL('../src/', import.meta.url);
  const files = [
    'deal-repository.mjs',
    'deal-lifecycle-repository.mjs',
    'deal-document-register-repository.mjs',
    'crm-attachment-repository.mjs'
  ];
  for (const file of files) {
    const source = readFileSync(new URL(file, root), 'utf8');
    assert.match(source, /client\.release\(discardClientError\)/, file + ' must discard a client after rollback failure');
    assert.match(source, /catch\s*\(rollbackError\)/, file + ' must detect rollback failure');
  }
});
