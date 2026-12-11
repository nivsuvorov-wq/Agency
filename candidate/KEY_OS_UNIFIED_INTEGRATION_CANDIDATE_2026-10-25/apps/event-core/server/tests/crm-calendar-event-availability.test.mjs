import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmCalendarEventRepository } from '../src/crm-calendar-event-repository.mjs';

const managerId = '11111111-1111-4111-8111-111111111111';
const agentId = '22222222-2222-4222-8222-222222222222';
const leadId = '33333333-3333-4333-8333-333333333333';
const propertyId = '44444444-4444-4444-8444-444444444444';

function fixture({ propertyStatus = 'available', projectStatus = 'active', propertyRows = 1 } = {}) {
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
      if (String(sql).includes('SELECT p.id,p.status,pr.status AS project_status')) {
        return {
          rows: propertyRows ? [{ id: propertyId, status: propertyStatus, project_status: projectStatus }] : [],
          rowCount: propertyRows
        };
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

test('showing creation rejects a project that is not bookable', async () => {
  const f = fixture({ propertyStatus: 'available', projectStatus: 'paused' });
  const repository = createCrmCalendarEventRepository(f.pool);
  await assert.rejects(
    repository.create(principal, command),
    error => error.status === 409 && error.code === 'KEY_CRM_CONFLICT' && error.message === 'project_not_bookable'
  );
  assert.equal(f.calls.some(call => call.sql.includes('INSERT INTO key_calendar_events')), false);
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
