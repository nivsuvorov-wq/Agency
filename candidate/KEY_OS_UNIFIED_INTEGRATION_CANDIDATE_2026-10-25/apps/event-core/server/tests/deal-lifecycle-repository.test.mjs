import test from 'node:test';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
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


test('former booking agent can read lifecycle history but cannot transition the deal', async () => {
  const formerBookingAgent = {
    userId: 'b8b0d1e2-1234-4234-9234-123456789abc',
    role: 'agent',
    active: true
  };
  const currentOwnerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const calls = [];
  const client = {
    async query(sql) {
      calls.push(sql);
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };
      if (sql.includes('pg_advisory_xact_lock')) return { rowCount: 0, rows: [] };
      if (sql.includes('FROM key_deals d JOIN key_leads l')) {
        return { rowCount: 1, rows: [{
          id: dealId, lead_id: '33333333-3333-4333-8333-333333333333',
          property_id: null, booking_agent_id: formerBookingAgent.userId,
          responsible_user_id: currentOwnerId
        }] };
      }
      if (sql.includes('FROM key_deal_lifecycle_events e') && sql.includes('e.actor_id=$1::uuid')) {
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes('FROM key_deal_lifecycle_events e')) {
        return { rowCount: 1, rows: [{
          id: '44444444-4444-4444-8444-444444444444', deal_id: dealId,
          actor_id: formerBookingAgent.userId, from_status: 'contract_preparation',
          to_status: 'contract_signed', note: null, evidence_attachment_id: attachmentId,
          signed_at: '2026-12-12T10:00:00.000Z', created_at: '2026-12-12T10:01:00.000Z',
          actor_name: 'Former agent'
        }] };
      }
      throw new Error('unexpected_sql:' + sql);
    },
    release() {}
  };
  const pool = { connect: async () => client, query: async () => ({ rowCount: 0, rows: [] }) };
  const repository = createDealLifecycleRepository(pool, { authorizeConfirmSigned: async () => true });

  const events = await repository.list(formerBookingAgent, dealId);
  assert.equal(events.length, 1);
  assert.equal(events[0].to_status, 'contract_signed');

  await assert.rejects(
    repository.transition(formerBookingAgent, dealId, {
      idempotencyKey: 'former-agent-transition-1',
      toStatus: 'registration'
    }),
    error => error?.status === 403
  );
  assert.ok(calls.some(sql => sql.includes('booking_agent_id')));
  assert.ok(calls.some(sql => sql.includes('FOR UPDATE OF d,l')));
});


test('deal lifecycle never mutates developer-owned property inventory', async () => {
  const source = await readFile(new URL('../src/deal-lifecycle-repository.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /\bUPDATE\s+key_properties\b/i);
  assert.doesNotMatch(source, /\bINSERT\s+INTO\s+key_property_history\b/i);
  assert.doesNotMatch(source, /property\.lifecycle_status_changed/);
  assert.doesNotMatch(source, /booked_property_not_reserved/);
});
