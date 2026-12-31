import test from 'node:test';
test('deal command rejects a missing or malformed canonical property identity before connecting', async () => {
  let connectCalls = 0;
  const repository = createDealRepository({
    async connect() {
      connectCalls += 1;
      throw new Error('database_must_not_be_touched_for_invalid_property');
    }
  }, { authorizeCreateDeal: () => true });

  await assert.rejects(
    repository.createDeal({
      actorId: 'a8b0d1e2-1234-4234-9234-123456789abc',
      leadId: '00000000-0000-4000-8000-000000000001',
      bookingAgentId: '00000000-0000-4000-8000-000000000002',
      propertyId: 'not-a-uuid',
      idempotencyKey: 'deal-command-invalid-property',
      bookedAt: '2026-11-01T10:00:00.000Z'
    }),
    error => error?.code === 'KEY_CRM_VALIDATION_ERROR' && error.message === 'invalid_property_id'
  );
  assert.equal(connectCalls, 0);
});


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
    error => error?.code === 'KEY_CRM_VALIDATION_ERROR'
  );
  assert.equal(connectCalls, 0);
});

function dealPool({ property = { id: propertyId, project_id: projectId }, prior = null } = {}) {
  const calls = [];
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK' || sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 0 };
      if (sql.includes('FROM key_users WHERE id=$1 FOR SHARE')) {
        const id = values[0];
        return { rows: [id === managerId ? { id, role: 'manager', active: true } : { id, role: 'agent', active: true }], rowCount: 1 };
      }
      if (sql.includes('FROM key_properties WHERE id=$1')) return { rows: property ? [property] : [], rowCount: property ? 1 : 0 };
      if (sql.includes('FROM key_deals d')) return { rows: prior ? [prior] : [], rowCount: prior ? 1 : 0 };
      if (sql.includes('FROM key_leads')) return { rows: [{ lead_id: leadId, contact_id: contactId, responsible_user_id: agentId }], rowCount: 1 };
      if (sql.includes('INSERT INTO key_deals')) return { rows: [{ id: dealId, lead_id: leadId, contact_id: contactId, booking_agent_id: agentId, booked_at: new Date(bookedAt), project_id: projectId, property_id: propertyId }], rowCount: 1 };
      throw new Error('unexpected_sql: ' + sql);
    },
    release() {}
  };
  return { calls, pool: { async connect() { return client; } } };
}
const managerId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const agentId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const dealId = 'd8b0d1e2-1234-4234-9234-123456789abc';
const propertyId = 'e8b0d1e2-1234-4234-9234-123456789abc';
const projectId = 'f8b0d1e2-1234-4234-9234-123456789abc';
const contactId = 'c8b0d1e2-1234-4234-9234-123456789abd';
const bookedAt = '2026-12-31T12:00:00.000Z';

test('confirmed booking persists canonical project/property IDs with the trusted actor and audit trigger contract', async () => {
  const f = dealPool();
  const repository = createDealRepository(f.pool, { authorizeCreateDeal: async ({ actor, lead, bookingAgent }) =>
    actor.role === 'manager' && lead.responsibleUserId === bookingAgent.id });
  const result = await repository.createDeal({ actorId: managerId, leadId, bookingAgentId: agentId, propertyId, bookedAt, idempotencyKey: 'booking-1' });
  assert.equal(result.propertyId, propertyId);
  assert.equal(result.projectId, projectId);
  const insert = f.calls.find(call => call.sql.includes('INSERT INTO key_deals'));
  assert.match(insert.sql, /project_id, property_id/);
  assert.deepEqual(insert.values.slice(6), [projectId, propertyId, managerId, 'booking-1']);
});

test('confirmed booking refuses an unknown canonical property and rolls back without inserting', async () => {
  const f = dealPool({ property: null });
  const repository = createDealRepository(f.pool, { authorizeCreateDeal: () => true });
  await assert.rejects(repository.createDeal({ actorId: managerId, leadId, bookingAgentId: agentId, propertyId, bookedAt, idempotencyKey: 'booking-missing-property' }),
    error => error?.message === 'property_not_found');
  assert.equal(f.calls.some(call => call.sql.includes('INSERT INTO key_deals')), false);
  assert.ok(f.calls.some(call => call.sql === 'ROLLBACK'));
});

test('confirmed booking replay returns the immutable prior deal and changed property key conflicts', async () => {
  const prior = { id: dealId, lead_id: leadId, contact_id: contactId, booking_agent_id: agentId, booked_at: new Date(bookedAt),
    project_id: projectId, property_id: propertyId, project_ref: null, property_ref: null, audit_count: 1 };
  const f = dealPool({ prior });
  const repository = createDealRepository(f.pool, { authorizeCreateDeal: () => true });
  const replay = await repository.createDeal({ actorId: managerId, leadId, bookingAgentId: agentId, propertyId, bookedAt, idempotencyKey: 'booking-1' });
  assert.equal(replay.duplicate, true);
  assert.equal(f.calls.some(call => call.sql.includes('INSERT INTO key_deals')), false);
  const otherProperty = 'f8b0d1e2-1234-4234-9234-123456789abd';
  const conflictPool = dealPool({ prior });
  const conflictRepo = createDealRepository(conflictPool.pool, { authorizeCreateDeal: () => true });
  await assert.rejects(conflictRepo.createDeal({ actorId: managerId, leadId, bookingAgentId: agentId, propertyId: otherProperty, bookedAt, idempotencyKey: 'booking-1' }),
    error => error?.status === 409);
});
