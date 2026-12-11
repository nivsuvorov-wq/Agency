import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmCalendarEventRepository } from '../src/crm-calendar-event-repository.mjs';

const managerId = '11111111-1111-4111-8111-111111111111';
const agentId = '22222222-2222-4222-8222-222222222222';
const leadId = '33333333-3333-4333-8333-333333333333';
const propertyId = '44444444-4444-4444-8444-444444444444';

function fixture({ propertyExists = true, stopAfterInventoryResolution = false } = {}) {
  const calls = [];
  const client = {
    async query(sql, params = []) {
      const query = String(sql);
      calls.push({ sql: query, params });
      if (query === 'BEGIN' || query === 'ROLLBACK' || query === 'COMMIT') return { rows: [], rowCount: 0 };
      if (query.includes('SELECT lead_id,contact_id,responsible_user_id FROM key_leads')) {
        return { rows: [{ lead_id: leadId, contact_id: null, responsible_user_id: agentId }], rowCount: 1 };
      }
      if (query.includes("SELECT id FROM key_users WHERE id=$1::uuid AND role='agent' AND active=true")) {
        return { rows: [{ id: agentId }], rowCount: 1 };
      }
      if (query.includes('SELECT p.id') && query.includes('FROM key_properties p')) {
        return { rows: propertyExists ? [{ id: propertyId }] : [], rowCount: propertyExists ? 1 : 0 };
      }
      if (query.includes('SELECT id FROM key_users WHERE id=ANY($1::uuid[])')) {
        if (stopAfterInventoryResolution) throw new Error('test_stop_after_inventory_resolution');
        return { rows: [{ id: managerId }, { id: agentId }], rowCount: 2 };
      }
      throw new Error('unexpected_query: ' + query);
    },
    release() {}
  };
  return { calls, pool: { async connect() { return client; } } };
}

const command = {
  leadId,
  startsAt: '2026-12-20T10:00:00.000Z',
  endsAt: '2026-12-20T11:00:00.000Z',
  title: 'Показ объекта',
  eventPurpose: 'showing',
  propertyIds: [propertyId],
  requestId: 'showing-availability-test'
};
const principal = { userId: managerId, role: 'manager', active: true };

test('showing creation resolves property identity without reading status or enforcing overlap', async () => {
  const f = fixture({ stopAfterInventoryResolution: true });
  const repository = createCrmCalendarEventRepository(f.pool);
  await assert.rejects(
    repository.create(principal, command),
    error => error.message === 'test_stop_after_inventory_resolution'
  );
  const inventoryLookup = f.calls.find(call => call.sql.includes('FROM key_properties p'));
  assert.ok(inventoryLookup, 'property identity is resolved');
  assert.equal(/status|FOR UPDATE/i.test(inventoryLookup.sql), false);
  assert.equal(f.calls.some(call => call.sql.includes('key_calendar_event_properties') && /SELECT e\\.id/.test(call.sql)), false);
});

test('showing creation rejects a property id that no longer resolves', async () => {
  const f = fixture({ propertyExists: false });
  const repository = createCrmCalendarEventRepository(f.pool);
  await assert.rejects(
    repository.create(principal, command),
    error => error.status === 400 && error.message === 'unknown_property'
  );
  assert.equal(f.calls.some(call => call.sql.includes('INSERT INTO key_calendar_events')), false);
  assert.equal(f.calls.at(-1).sql, 'ROLLBACK');
});

test('showing creation rejects an empty property list before opening a transaction', async () => {
  let connected = false;
  const repository = createCrmCalendarEventRepository({
    async connect() {
      connected = true;
      throw new Error('unexpected_connection');
    }
  });
  await assert.rejects(
    repository.create(principal, { ...command, propertyIds: [] }),
    error => error.status === 400 && error.message === 'showing_requires_property'
  );
  assert.equal(connected, false);
});
