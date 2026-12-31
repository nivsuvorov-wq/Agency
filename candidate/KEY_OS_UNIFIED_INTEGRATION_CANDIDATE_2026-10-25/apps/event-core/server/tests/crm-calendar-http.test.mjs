import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmHttpHandler } from '../src/crm-http.mjs';

const agentId = '11111111-1111-4111-8111-111111111111';
const managerId = '22222222-2222-4222-8222-222222222222';
const leadId = '33333333-3333-4333-8333-333333333333';
const eventId = '44444444-4444-4444-8444-444444444444';
const from = '2026-12-01T00:00:00.000Z';
const to = '2026-12-08T00:00:00.000Z';

function harness({ role = 'agent', calendarRepository = {}, authorizeAction } = {}) {
  const calls = [];
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => ({ userId: role === 'manager' ? managerId : agentId, role, active: true }),
    leadRepository: {},
    taskRepository: {},
    calendarEventRepository: {
      async list(principal, options) { calls.push(['list', principal, options]); return [{ id: eventId }]; },
      async create(principal, input) { calls.push(['create', principal, input]); return { id: eventId, ...input }; },
      async update(principal, id, input) { calls.push(['update', principal, id, input]); return { id, ...input }; },
      async recordAttendance(principal, id, input) { calls.push(['attendance', principal, id, input]); return { id, ...input }; },
      async respond(principal, id, input) { calls.push(['respond', principal, id, input]); return { eventId: id, ...input }; },
      ...calendarRepository
    },
    authorizeAction: authorizeAction || (async (_principal, action) => [
      'calendar.read', 'calendar.event.create', 'calendar.event.update', 'calendar.event.attendance.record',
      'calendar.event.respond'
    ].includes(action)),
    verifyMutationRequest: async () => true
  });
  return { handler, calls };
}

test('calendar list validates bounded date range and delegates role scope to repository', async () => {
  const { handler, calls } = harness();
  const response = await handler({ method: 'GET', url: '/api/crm/calendar/events?from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(to) });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.items, [{ id: eventId }]);
  assert.equal(calls[0][0], 'list');
  assert.equal(calls[0][2].from, from);
  assert.equal(calls[0][2].to, to);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/calendar/events?from=bad&to=' + encodeURIComponent(to) })).status, 400);
});

test('manager can create a showing through CSRF and named-action authorization', async () => {
  const { handler, calls } = harness({ role: 'manager' });
  const body = { leadId, startsAt: from, endsAt: to, title: 'Показ объекта', eventPurpose: 'showing', propertyIds: ['55555555-5555-4555-8555-555555555555'], requestId: 'showing-create-1' };
  const response = await handler({ method: 'POST', url: '/api/crm/calendar/events', body, requestId: 'showing-create-1' });
  assert.equal(response.status, 201);
  assert.equal(calls[0][0], 'create');
  assert.equal(calls[0][2].eventPurpose, 'showing');
  assert.equal(calls[0][2].propertyIds.length, 1);
});

test('agent attendance and attendee response are explicit protected commands', async () => {
  const { handler, calls } = harness();
  const attendance = await handler({
    method: 'POST', url: '/api/crm/calendar/events/' + eventId + '/attendance',
    requestId: 'attendance-1',
    body: { expectedVersion: 2, attendanceResult: 'held', requestId: 'attendance-1' }
  });
  assert.equal(attendance.status, 200);
  assert.equal(calls[0][0], 'attendance');
  const response = await handler({
    method: 'POST', url: '/api/crm/calendar/events/' + eventId + '/response',
    requestId: 'response-1',
    body: { response: 'accepted', requestId: 'response-1' }
  });
  assert.equal(response.status, 200);
  assert.equal(calls[1][0], 'respond');
});

test('calendar mutations fail closed when CSRF or named-action authorization fails', async () => {
  const { handler } = harness({ authorizeAction: async () => false });
  const denied = await handler({
    method: 'POST', url: '/api/crm/calendar/events', requestId: 'denied-1',
    body: { leadId, startsAt: from, endsAt: to, title: 'Показ', requestId: 'denied-1' }
  });
  assert.equal(denied.status, 403);
});

test('agent cannot request another calendar and manager filter is passed through', async () => {
  const agent = harness();
  const denied = await agent.handler({
    method: 'GET',
    url: '/api/crm/calendar/events?from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(to) + '&assigneeId=' + managerId
  });
  assert.equal(denied.status, 403);
  assert.equal(agent.calls.length, 0);

  const manager = harness({ role: 'manager' });
  const allowed = await manager.handler({
    method: 'GET',
    url: '/api/crm/calendar/events?from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(to) + '&assigneeId=' + agentId
  });
  assert.equal(allowed.status, 200);
  assert.equal(manager.calls[0][2].assigneeId, agentId);
});

test('calendar update requires explicit capabilities for assignment and terminal status', async () => {
  const allowed = new Set(['calendar.event.update']);
  const { handler, calls } = harness({ authorizeAction: async (_principal, action) => allowed.has(action) });
  const base = { expectedVersion: 1, requestId: 'update-1', title: 'Изменённый показ' };
  const ordinary = await handler({ method: 'PATCH', url: '/api/crm/calendar/events/' + eventId, body: base });
  assert.equal(ordinary.status, 200);
  assert.equal(calls.length, 1);

  const assignment = await handler({
    method: 'PATCH', url: '/api/crm/calendar/events/' + eventId,
    body: { ...base, requestId: 'update-2', responsibleAgentId: agentId }
  });
  assert.equal(assignment.status, 403);
  const completion = await handler({
    method: 'PATCH', url: '/api/crm/calendar/events/' + eventId,
    body: { ...base, requestId: 'update-3', status: 'completed' }
  });
  assert.equal(completion.status, 403);
});
