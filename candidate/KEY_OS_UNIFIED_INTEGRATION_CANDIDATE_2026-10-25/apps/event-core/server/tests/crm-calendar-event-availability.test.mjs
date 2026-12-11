import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmCalendarEventRepository } from '../src/crm-calendar-event-repository.mjs';

const managerId = '11111111-1111-4111-8111-111111111111';
const agentId = '22222222-2222-4222-8222-222222222222';
const leadId = '33333333-3333-4333-8333-333333333333';
const propertyId = '44444444-4444-4444-8444-444444444444';

function fixture({ propertyStatus = 'available', propertyRows = 1, overlapRows = 0 } = {}) {
  const calls = [];
  const client = {
    async query(sql, params = []) {
      calls.push({ sql: String(sql), params });
      if (sql === 'BEGIN' || sql === 'ROLLBACK' || sql === 'COMMIT') return { rows: [], rowCount: 0 };
      if (String(sql).includes('SELECT lead_id,contact_id,responsible_user_id FROM key_leads')) {
        return { rows: [{ lead_id: leadId, contact_id: null, responsible_user_id: agentId }], rowCount: 1 };
      }
      if (String(sql).includes("SELECT id FROM key_users WHERE id=$1::uuid AND role='agent' AND active=true")) {
        return { rows: [{ id: agentId }], rowCount: 1 };
      }
      if (String(sql).includes('SELECT p.id,p.status')) {
        return { rows: propertyRows ? [{ id: propertyId, status: propertyStatus }] : [], rowCount: propertyRows };
      }
      if (String(sql).includes('SELECT e.id,ep.property_id')) {
        return { rows: overlapRows ? [{ id: '66666666-6666-4666-8666-666666666666', property_id: propertyId }] : [], rowCount: overlapRows };
      }
      throw new Error('unexpected_query: ' + String(sql));
    },
    release() {}
  };
  return {
    calls,
    pool: { async connect() { return client; } }
  };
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

for (const status of ['reserved', 'sold', 'off_market']) {
  test('showing creation rejects property status ' + status, async () => {
    const f = fixture({ propertyStatus: status });
    const repository = createCrmCalendarEventRepository(f.pool);
    await assert.rejects(
      repository.create(principal, command),
      error => error.status === 409 && error.code === 'KEY_CRM_CONFLICT' && error.message === 'property_not_available'
    );
    assert.equal(f.calls.some(call => call.sql.includes('INSERT INTO key_calendar_events')), false);
    assert.equal(f.calls.some(call => call.sql.includes('FOR UPDATE OF p,pr')), true);
    assert.equal(f.calls.at(-1).sql, 'ROLLBACK');
  });
}

test('showing creation rejects an overlapping scheduled showing for the same property', async () => {
  const f = fixture({ overlapRows: 1 });
  const repository = createCrmCalendarEventRepository(f.pool);
  await assert.rejects(
    repository.create(principal, command),
    error => error.status === 409 && error.code === 'KEY_CRM_CONFLICT' && error.message === 'showing_time_slot_conflict'
  );
  assert.equal(f.calls.some(call => call.sql.includes('INSERT INTO key_calendar_events')), false);
  assert.equal(f.calls.some(call => call.sql.includes("e.starts_at < $3::timestamptz AND e.ends_at > $2::timestamptz")), true);
  assert.equal(f.calls.at(-1).sql, 'ROLLBACK');
});

test('showing creation rejects a property id that no longer resolves', async () => {
  const f = fixture({ propertyRows: 0 });
  const repository = createCrmCalendarEventRepository(f.pool);
  await assert.rejects(
    repository.create(principal, command),
    error => error.status === 400 && error.message === 'unknown_property'
  );
  assert.equal(f.calls.some(call => call.sql.includes('INSERT INTO key_calendar_events')), false);
  assert.equal(f.calls.at(-1).sql, 'ROLLBACK');
});


test('scheduled showing relink rejects an unavailable replacement property', async () => {
  const calls = [];
  const eventId = '55555555-5555-4555-8555-555555555555';
  const client = {
    async query(sql, params = []) {
      const query = String(sql);
      calls.push({ sql: query, params });
      if (query === 'BEGIN' || query === 'ROLLBACK' || query === 'COMMIT') return { rows: [], rowCount: 0 };
      if (query.includes('SELECT e.* FROM key_calendar_events')) {
        return { rows: [{
          id: eventId, lead_id: leadId, event_purpose: 'showing', status: 'scheduled',
          responsible_agent_id: agentId, created_by: managerId, version: 1,
          starts_at: new Date('2026-12-20T10:00:00.000Z'),
          ends_at: new Date('2026-12-20T11:00:00.000Z'),
          title: 'Показ объекта', description: '', location: '', attendance_result: null
        }], rowCount: 1 };
      }
      if (query.includes('SELECT clock_timestamp() AS now')) {
        return { rows: [{ now: new Date('2026-12-11T10:00:00.000Z') }], rowCount: 1 };
      }
      if (query.includes('SELECT user_id FROM key_calendar_event_attendees')) return { rows: [], rowCount: 0 };
      if (query.includes('SELECT p.id,p.project_id,pr.name AS project_name')) return { rows: [], rowCount: 0 };
      if (query.includes('SELECT p.id,p.status')) {
        return { rows: [{ id: propertyId, status: 'available' }], rowCount: 1 };
      }
      if (query.includes('SELECT e.id,ep.property_id')) {
        return { rows: [{ id: '66666666-6666-4666-8666-666666666666', property_id: propertyId }], rowCount: 1 };
      }
      throw new Error('unexpected_query: ' + query);
    },
    release() {}
  };
  const repository = createCrmCalendarEventRepository({ async connect() { return client; } });
  await assert.rejects(
    repository.update(principal, eventId, { expectedVersion: 1, propertyIds: [propertyId] }),
    error => error.status === 409 && error.code === 'KEY_CRM_CONFLICT' && error.message === 'showing_time_slot_conflict'
  );
  assert.equal(calls.some(call => call.sql.includes('UPDATE key_calendar_events SET')), false);
  assert.equal(calls.some(call => call.sql.includes('DELETE FROM key_calendar_event_properties')), false);
  assert.equal(calls.at(-1).sql, 'ROLLBACK');
});
