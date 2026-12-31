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
      if (query === 'BEGIN' || query === 'ROLLBACK' || query === 'COMMIT' || query.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 0 };
      if (query.includes('FROM key_calendar_event_command_idempotency')) return { rows: [], rowCount: 0 };
      if (query.includes('INSERT INTO key_calendar_event_command_idempotency')) return { rows: [], rowCount: 1 };
      if (query.includes('SELECT lead_id,contact_id,responsible_user_id FROM key_leads')) {
        return { rows: [{ lead_id: leadId, contact_id: null, responsible_user_id: agentId }], rowCount: 1 };
      }
      if (query.includes("SELECT id FROM key_users WHERE id=$1::uuid AND role='agent' AND active=true")) {
        return { rows: [{ id: agentId }], rowCount: 1 };
      }
      if (query.includes('SELECT p.id') && query.includes('FROM key_properties p')) {
        if (stopAfterInventoryResolution) throw new Error('test_stop_after_inventory_resolution');
        return { rows: propertyExists ? [{ id: propertyId }] : [], rowCount: propertyExists ? 1 : 0 };
      }
      if (query.includes('SELECT id FROM key_users WHERE id=ANY($1::uuid[])')) {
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

test('showing creation requires canonical availability and locks selected inventory rows', async () => {
  const f = fixture({ stopAfterInventoryResolution: true });
  const repository = createCrmCalendarEventRepository(f.pool);
  await assert.rejects(
    repository.create(principal, command),
    error => error.message === 'test_stop_after_inventory_resolution'
  );
  const inventoryLookup = f.calls.find(call => call.sql.includes('FROM key_properties p'));
  assert.ok(inventoryLookup, 'property identity is resolved');
  assert.match(inventoryLookup.sql, /external_availability='available'/);
  assert.match(inventoryLookup.sql, /pr\.status IN \('active','completed'\) AND d\.status='active'/);
  assert.match(inventoryLookup.sql, /FOR SHARE OF p,pr,d/);
  assert.equal(f.calls.some(call => call.sql.includes('key_calendar_event_properties') && /SELECT e\\.id/.test(call.sql)), false);
});

test('showing creation rejects a property id that no longer resolves', async () => {
  const f = fixture({ propertyExists: false });
  const repository = createCrmCalendarEventRepository(f.pool);
  await assert.rejects(
    repository.create(principal, command),
    error => error.status === 400 && error.message === 'unknown_or_unavailable_property'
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

test('showing PATCH rejects explicitly clearing its final property', async () => {
  const calls = [];
  const old = {
    id: '55555555-5555-4555-8555-555555555555',
    lead_id: leadId,
    version: 1,
    event_purpose: 'showing',
    status: 'scheduled',
    responsible_agent_id: agentId,
    lead_responsible_user_id: agentId,
    created_by: managerId,
    starts_at: new Date('2026-12-20T10:00:00.000Z'),
    ends_at: new Date('2026-12-20T11:00:00.000Z'),
    title: 'Показ объекта',
    description: '',
    location: ''
  };
  const client = {
    async query(sql) {
      const query = String(sql);
      calls.push(query);
      if (query === 'BEGIN' || query === 'ROLLBACK' || query === 'COMMIT' || query.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 0 };
      if (query.includes('FROM key_calendar_event_command_idempotency')) return { rows: [], rowCount: 0 };
      if (query.includes('INSERT INTO key_calendar_event_command_idempotency')) return { rows: [], rowCount: 1 };
      if (query.includes('SELECT e.*,l.responsible_user_id AS lead_responsible_user_id FROM key_calendar_events')) return { rows: [old], rowCount: 1 };
      if (query.includes('SELECT clock_timestamp() AS now')) return { rows: [{ now: new Date('2026-12-19T10:00:00.000Z') }], rowCount: 1 };
      if (query.includes('SELECT user_id FROM key_calendar_event_attendees')) return { rows: [], rowCount: 0 };
      if (query.includes('FROM key_calendar_event_properties ep')) return { rows: [], rowCount: 0 };
      throw new Error('unexpected_query: ' + query);
    },
    release() {}
  };
  const repository = createCrmCalendarEventRepository({ async connect() { return client; } });
  await assert.rejects(
    repository.update(principal, old.id, { expectedVersion: 1, propertyIds: [], requestId: 'showing-clear-final-property' }),
    error => error.status === 400 && error.message === 'showing_requires_property'
  );
  assert.equal(calls.includes('COMMIT'), false);
  assert.equal(calls.at(-1), 'ROLLBACK');
});

test('showing PATCH replaces concrete lot links and audits before and after target sets', async () => {
  const secondPropertyId = '55555555-5555-4555-8555-555555555555';
  const eventId = '66666666-6666-4666-8666-666666666666';
  const old = {
    id: eventId, lead_id: leadId, version: 3, event_purpose: 'showing', status: 'scheduled',
    responsible_agent_id: agentId, lead_responsible_user_id: agentId, created_by: managerId,
    starts_at: new Date('2026-12-20T10:00:00.000Z'),
    ends_at: new Date('2026-12-20T11:00:00.000Z'),
    title: 'Показ квартир', description: '', location: ''
  };
  const calls = [];
  let propertyRead = 0;
  let updated = false;
  const client = {
    async query(sql, params = []) {
      const query = String(sql);
      calls.push({ query, params });
      if (query === 'BEGIN' || query === 'ROLLBACK' || query === 'COMMIT' || query.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 0 };
      if (query.includes('FROM key_calendar_event_command_idempotency')) return { rows: [], rowCount: 0 };
      if (query.includes('INSERT INTO key_calendar_event_command_idempotency')) return { rows: [], rowCount: 1 };
      if (query.includes('SELECT e.*,l.responsible_user_id AS lead_responsible_user_id FROM key_calendar_events')) return { rows: [old], rowCount: 1 };
      if (query.includes('SELECT clock_timestamp() AS now')) return { rows: [{ now: new Date('2026-12-19T10:00:00.000Z') }], rowCount: 1 };
      if (query.includes('SELECT user_id FROM key_calendar_event_attendees')) return { rows: [], rowCount: 0 };
      if (query.includes('FROM key_calendar_event_properties ep')) {
        propertyRead++;
        return { rows: propertyRead === 1 ? [{ id: propertyId }] : [{ id: propertyId }, { id: secondPropertyId }], rowCount: propertyRead === 1 ? 1 : 2 };
      }
      if (query.includes('SELECT p.id') && query.includes('FROM key_properties p')) {
        return { rows: [{ id: propertyId }, { id: secondPropertyId }], rowCount: 2 };
      }
      if (query.startsWith('UPDATE key_calendar_events')) {
        updated = true;
        return { rows: [{ ...old, version: 4 }], rowCount: 1 };
      }
      if (query.includes('SELECT user_id FROM key_calendar_event_attendees')) return { rows: [], rowCount: 0 };
      if (query.startsWith('INSERT INTO key_audit_events')) return { rows: [], rowCount: 1 };
      if (query.startsWith('UPDATE key_calendar_event_properties SET removed_at=now()') || query.startsWith('INSERT INTO key_calendar_event_properties')) return { rows: [], rowCount: 1 };
      throw new Error('unexpected_query: ' + query);
    },
    release() {}
  };
  const repository = createCrmCalendarEventRepository({ async connect() { return client; } });
  const result = await repository.update(principal, eventId, {
    expectedVersion: 3,
    propertyIds: [propertyId, secondPropertyId],
    requestId: 'showing-target-replacement'
  });

  assert.equal(updated, true);
  assert.deepEqual(result.properties.map(row => row.id), [propertyId, secondPropertyId]);
  const audit = calls.find(call => call.query.startsWith('INSERT INTO key_audit_events'));
  assert.ok(audit);
  assert.match(audit.params[2], /"propertyIds":\["44444444-4444-4444-8444-444444444444"\]/);
  assert.match(audit.params[3], /"propertyIds":\["44444444-4444-4444-8444-444444444444","55555555-5555-4555-8555-555555555555"\]/);
  assert.equal(calls.at(-1).query, 'COMMIT');
});

test('scheduled showing can be completed after its end with a status-only PATCH', async () => {
  const eventId = '77777777-7777-4777-8777-777777777777';
  const property = { id: propertyId, project_id: '88888888-8888-4888-8888-888888888888', project_name: 'ЖК Тест', unit_number: '42', building: '1', section: 'А', status: 'available' };
  const old = {
    id: eventId, lead_id: leadId, version: 5, event_purpose: 'showing', status: 'scheduled',
    responsible_agent_id: agentId, lead_responsible_user_id: agentId, created_by: managerId,
    starts_at: new Date('2026-12-10T10:00:00.000Z'),
    ends_at: new Date('2026-12-10T11:00:00.000Z'),
    title: 'Показ квартиры', description: '', location: '', attendance_result: null
  };
  const calls = [];
  const client = {
    async query(sql, params = []) {
      const query = String(sql);
      calls.push({ query, params });
      if (query === 'BEGIN' || query === 'ROLLBACK' || query === 'COMMIT' || query.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 0 };
      if (query.includes('FROM key_calendar_event_command_idempotency')) return { rows: [], rowCount: 0 };
      if (query.includes('INSERT INTO key_calendar_event_command_idempotency')) return { rows: [], rowCount: 1 };
      if (query.includes('SELECT e.*,l.responsible_user_id AS lead_responsible_user_id FROM key_calendar_events')) return { rows: [old], rowCount: 1 };
      if (query.includes('SELECT clock_timestamp() AS now')) return { rows: [{ now: new Date('2026-12-10T12:00:00.000Z') }], rowCount: 1 };
      if (query.includes('SELECT user_id FROM key_calendar_event_attendees')) return { rows: [], rowCount: 0 };
      if (query.includes('FROM key_calendar_event_properties ep')) return { rows: [property], rowCount: 1 };
      if (query.startsWith('UPDATE key_calendar_events')) return { rows: [{ ...old, status: 'completed', version: 6 }], rowCount: 1 };
      if (query.startsWith('INSERT INTO key_audit_events')) return { rows: [], rowCount: 1 };
      throw new Error('unexpected_query: ' + query);
    },
    release() {}
  };
  const repository = createCrmCalendarEventRepository({ async connect() { return client; } });
  const result = await repository.update(principal, eventId, {
    expectedVersion: 5, status: 'completed', requestId: 'showing-complete-after-end'
  });
  assert.equal(result.status, 'completed');
  assert.equal(result.version, 6);
  assert.deepEqual(result.properties.map(row => row.id), [propertyId]);
  const audit = calls.find(call => call.query.startsWith('INSERT INTO key_audit_events'));
  assert.ok(audit);
  assert.match(audit.params[3], /"status":"completed"/);
  assert.equal(calls.at(-1).query, 'COMMIT');
});