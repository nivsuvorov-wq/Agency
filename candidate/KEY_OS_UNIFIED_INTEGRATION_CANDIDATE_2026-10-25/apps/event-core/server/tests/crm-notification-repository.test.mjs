import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmNotificationRepository } from '../src/crm-notification-repository.mjs';

const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const managerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const principal = { userId: agentId, role: 'agent', active: true };

function poolHarness() {
  const calls = [];
  return {
    calls,
    pool: {
      async query(sql, params = []) {
        calls.push({ sql, params });
        if (sql.includes('INSERT INTO key_notification_receipts')) {
          return { rows: [{ notification_key: params[1], read_at: '2026-12-12T00:00:00.000Z' }] };
        }
        return { rows: [] };
      }
    }
  };
}

test('notification list binds agent identity to personal and assignment-derived sources', async () => {
  const { pool, calls } = poolHarness();
  const repository = createCrmNotificationRepository(pool);
  await repository.list(principal, { limit: 37 });

  const by = fragment => calls.find(call => call.sql.includes(fragment));
  assert.deepEqual(by("a.event_type IN ('lead.assigned','lead.reassigned')").params, [agentId, 37]);
  assert.deepEqual(by("a.event_type='task.reassigned'").params, [agentId, 37]);
  assert.match(by("a.event_type='task.reassigned'").sql, /a\.after_state->>'assignedTo'=\$1 OR a\.after_state->>'previousAssigneeId'=\$1/);
  assert.deepEqual(by("n.recipient_id=$1::uuid").params, [agentId, 37]);
  assert.deepEqual(by("x.user_id=$1::uuid").params, [agentId, 37]);
  assert.deepEqual(by("SELECT notification_key FROM key_notification_receipts").params, [agentId]);
  assert.deepEqual(by("t.assigned_to=$1::uuid").params, [agentId, 37]);
  assert.deepEqual(by("($2::boolean=true OR t.assigned_to=$1::uuid)").params, [agentId, false, 37]);
  assert.deepEqual(by("($2::boolean=true OR l.responsible_user_id=$1::uuid)").params, [agentId, false, 37]);
  assert.equal(calls.some(call => call.sql.includes("a.event_type='task.status_changed'")), false);
});

test('manager list enables only the explicit team-wide notification predicates', async () => {
  const { pool, calls } = poolHarness();
  const repository = createCrmNotificationRepository(pool);
  await repository.list({ userId: managerId, role: 'manager', active: true }, { limit: 25 });

  const by = fragment => calls.find(call => call.sql.includes(fragment));
  assert.deepEqual(by("($2::boolean=true OR t.assigned_to=$1::uuid)").params, [managerId, true, 25]);
  assert.deepEqual(by("($2::boolean=true OR l.responsible_user_id=$1::uuid)").params, [managerId, true, 25]);
  assert.deepEqual(by("($2::boolean=true OR e.responsible_agent_id=$1::uuid)").params, [managerId, true, 25]);
  assert.ok(calls.some(call => call.sql.includes("a.event_type='task.status_changed'") && call.sql.includes("u.role='agent'")));
  assert.deepEqual(by("SELECT notification_key FROM key_notification_receipts").params, [managerId]);
});

test('markRead stores receipts under the authenticated actor, never a caller-selected actor', async () => {
  const { pool, calls } = poolHarness();
  const repository = createCrmNotificationRepository(pool);
  const result = await repository.markRead(principal, 'task-due:task-1:123');

  assert.equal(result.notification_key, 'task-due:task-1:123');
  assert.match(calls[0].sql, /INSERT INTO key_notification_receipts\(actor_id,notification_key\)/);
  assert.deepEqual(calls[0].params, [agentId, 'task-due:task-1:123']);
  assert.match(calls[0].sql, /ON CONFLICT\(actor_id,notification_key\)/);
});

test('notification repository rejects invalid principals and list limits before querying', async () => {
  const { pool, calls } = poolHarness();
  const repository = createCrmNotificationRepository(pool);
  await assert.rejects(() => repository.list({ ...principal, active: false }), /forbidden/);
  await assert.rejects(() => repository.list({ ...principal, role: 'admin' }), /forbidden/);
  await assert.rejects(() => repository.list(principal, { limit: 101 }), /invalid_notification/);
  assert.equal(calls.length, 0);
});
