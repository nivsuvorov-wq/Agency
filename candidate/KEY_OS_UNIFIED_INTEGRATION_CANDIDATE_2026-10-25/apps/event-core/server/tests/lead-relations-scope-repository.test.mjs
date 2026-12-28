import test from 'node:test';
import assert from 'node:assert/strict';
import { createLeadRelationsScopeRepository } from '../src/lead-relations-scope-repository.mjs';

const leadId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const userId = 'a8b0d1e2-1234-4234-9234-123456789abc';

function harness(role) {
  const calls = [];
  const pool = {
    async query(sql, values) {
      calls.push({ sql: String(sql), values });
      if (String(sql).includes('SELECT c.id')) {
        return { rows: [{ id: 'd8b0d1e2-1234-4234-9234-123456789abc',
          name: role === 'agent' ? 'Assigned contact' : null,
          phone: role === 'agent' ? '+7 900 000-00-01' : null,
          email: role === 'agent' ? 'assigned@example.test' : null }] };
      }
      if (String(sql).includes('FROM key_tasks AS t')) {
        return { rows: [{ id: 'e8b0d1e2-1234-4234-9234-123456789abc',
          task_type: 'follow_up', status: 'open', due_at: null, priority: 'normal',
          assigned_to: userId, assignee_name: 'Assigned Agent' }] };
      }
      return { rows: [] };
    }
  };
  return { calls, repository: createLeadRelationsScopeRepository(pool) };
}

test('agent lead relations resolve canonical contact points and keep all query scopes assigned', async () => {
  const { calls, repository } = harness('agent');
  const result = await repository.getLeadRelations({ userId, role: 'agent', active: true }, leadId);
  assert.equal(result.contact.phone, '+7 900 000-00-01');
  assert.equal(result.contact.email, 'assigned@example.test');
  assert.match(calls[0].sql, /key_contact_identity_roots roots/);
  assert.match(calls[0].sql, /key_contact_identity_point_values phone_points/);
  assert.match(calls[0].sql, /key_contact_identity_point_values email_points/);
  assert.match(calls[0].sql, /l\.responsible_user_id = \$2::uuid/);
  assert.deepEqual(calls[0].values, [leadId, userId, 'agent']);
  assert.equal(result.tasks.length, 1);
  assert.equal(result.tasks[0].task_type, 'follow_up');
  assert.equal(Object.hasOwn(result.tasks[0], 'title'), false);
  assert.equal(Object.hasOwn(result.tasks[0], 'description'), false);
  const taskCall = calls.find(call => call.sql.includes('FROM key_tasks AS t'));
  assert.ok(taskCall, 'agent task summary query must execute');
  assert.match(taskCall.sql, /t\.assigned_to = \$2::uuid OR l\.responsible_user_id = \$2::uuid/);
  assert.doesNotMatch(taskCall.sql, /t\.(?:title|description)/);
  assert.deepEqual(taskCall.values, [leadId, userId]);
  assert.deepEqual(calls.filter(call => call !== taskCall && !call.sql.includes('SELECT c.id')).map(call => call.values), [[leadId, userId], [leadId, userId]]);
});

test('manager lead relations do not expose contact name, phone or email', async () => {
  const { calls, repository } = harness('manager');
  const result = await repository.getLeadRelations({ userId, role: 'manager', active: true }, leadId);
  assert.equal(result.contact.name, null);
  assert.equal(result.contact.phone, null);
  assert.equal(result.contact.email, null);
  assert.match(calls[0].sql, /CASE WHEN \$3='agent' THEN c\.name ELSE NULL END/);
  assert.match(calls[0].sql, /CASE WHEN \$3='agent' THEN COALESCE\(phone_points/);
  assert.deepEqual(calls[0].values, [leadId, userId, 'manager']);
  assert.deepEqual(result.tasks, [], 'manager task summaries are not authorized');
  assert.equal(calls.some(call => call.sql.includes('FROM key_tasks AS t')), false,
    'manager requests must not query task summaries');
  assert.deepEqual(calls.slice(1).map(call => call.values), [[leadId], [leadId]]);
});
