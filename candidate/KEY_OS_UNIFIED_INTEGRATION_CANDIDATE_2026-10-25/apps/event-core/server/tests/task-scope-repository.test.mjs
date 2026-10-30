import test from 'node:test';
import assert from 'node:assert/strict';
import { createTaskScopeRepository } from '../src/task-scope-repository.mjs';

const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const taskId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const principal = { userId: agentId, role: 'agent', active: true };

test('task list is bounded and joins assigned lead in SQL', async () => {
  let captured;
  const repo = createTaskScopeRepository({ async query(sql, values) { captured = { sql, values }; return { rows: [{ id: taskId }] }; } }, { visibilityPolicy: 'lead_owner' });
  const before = { createdAt: '2026-10-20T10:00:00.000Z', id: taskId };
  const rows = await repo.listAssignedTasks(principal, { limit: 20, before });
  assert.equal(rows[0].id, taskId);
  assert.match(captured.sql, /JOIN key_leads AS l ON l\.lead_id = t\.lead_id/);
  assert.match(captured.sql, /l\.responsible_user_id = \$1::uuid/);
  assert.match(captured.sql, /ORDER BY t\.created_at DESC, t\.id DESC/);
  assert.match(captured.sql, /\(t\.created_at, t\.id\) < \(\$3::timestamptz, \$4::uuid\)/);
  assert.deepEqual(captured.values, [agentId, 20, before.createdAt, taskId]);
});

test('single task read is actor-scoped; status update requires transactional audit', async () => {
  const calls = [];
  const pool = {
    async query(sql, values) { calls.push({ sql, values }); return { rows: [] }; },
    async connect() {
      return {
        async query(sql, values) {
          calls.push({ sql, values });
          if (/SELECT t\.id, t\.contact_id/.test(sql)) return { rows: [{ id: taskId, status: 'open', title: 'Follow up' }] };
          if (/UPDATE key_tasks/.test(sql)) return { rows: [{ id: taskId, status: 'completed', title: 'Follow up' }] };
          return { rows: [], rowCount: 1 };
        },
        release() { calls.push({ sql: 'RELEASE', values: [] }); }
      };
    }
  };
  const repo = createTaskScopeRepository(pool, { visibilityPolicy: 'lead_owner' });
  assert.equal(await repo.getAssignedTask(principal, taskId), null);
  assert.match(calls[0].sql, /t\.id = \$1::uuid AND l\.responsible_user_id = \$2::uuid/);
  assert.deepEqual(calls[0].values, [taskId, agentId]);
  const updated = await repo.updateAssignedTaskStatus(principal, taskId, 'completed', { requestId: 'req-123' });
  assert.equal(updated.status, 'completed');
  const select = calls.find((call) => /FOR UPDATE OF t/.test(call.sql));
  assert.ok(select, 'status mutation must lock the actor-scoped task');
  assert.deepEqual(select.values, [taskId, agentId]);
  const audit = calls.find((call) => /INSERT INTO key_audit_events/.test(call.sql));
  assert.ok(audit, 'status mutation must write an audit event');
  assert.deepEqual(audit.values, [agentId, taskId, JSON.stringify({ status: 'open' }), JSON.stringify({ status: 'completed' }), 'req-123']);
  assert.ok(calls.findIndex((call) => /INSERT INTO key_audit_events/.test(call.sql)) < calls.findIndex((call) => call.sql === 'COMMIT'));
});

test('status mutation fails closed when transaction support is unavailable', async () => {
  const repo = createTaskScopeRepository({ async query() { return { rows: [] }; } }, { visibilityPolicy: 'lead_owner' });
  await assert.rejects(repo.updateAssignedTaskStatus(principal, taskId, 'completed'), /transaction_capable_pool_required/);
});

test('audit failure rolls back the task status mutation', async () => {
  const calls = [];
  const repo = createTaskScopeRepository({
    async query() { return { rows: [] }; },
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
          if (/SELECT t\.id, t\.contact_id/.test(sql)) return { rows: [{ id: taskId, status: 'open' }] };
          if (/UPDATE key_tasks/.test(sql)) return { rows: [{ id: taskId, status: 'completed' }] };
          if (/INSERT INTO key_audit_events/.test(sql)) throw new Error('audit storage unavailable');
          return { rows: [] };
        },
        release() { calls.push('RELEASE'); }
      };
    }
  }, { visibilityPolicy: 'lead_owner' });
  await assert.rejects(repo.updateAssignedTaskStatus(principal, taskId, 'completed'), /audit storage unavailable/);
  assert.ok(calls.includes('ROLLBACK'));
  assert.ok(!calls.includes('COMMIT'));
  assert.ok(calls.includes('RELEASE'));
});

test('unapproved roles, invalid IDs, bad limits, and invalid statuses fail before database access', async () => {
  let calls = 0;
  const repo = createTaskScopeRepository({ async query() { calls++; return { rows: [] }; } }, { visibilityPolicy: 'lead_owner' });
  await assert.rejects(repo.listAssignedTasks({ ...principal, role: 'manager' }), e => e.status === 403);
  await assert.rejects(repo.getAssignedTask(principal, 'bad-id'), e => e.status === 403);
  await assert.rejects(repo.listAssignedTasks(principal, { limit: 101 }), e => e.status === 403);
  await assert.rejects(repo.listAssignedTasks(principal, { before: taskId }), e => e.status === 403);
  await assert.rejects(repo.updateAssignedTaskStatus(principal, taskId, 'deleted'), e => e.status === 403);
  assert.equal(calls, 0);
});

test('two agents receive independently scoped task queries; no cross-agent fallback', async () => {
  const firstAgent = 'a8b0d1e2-1234-4234-9234-123456789abc';
  const secondAgent = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const seen = [];
  const repo = createTaskScopeRepository({
    async query(sql, values) {
      seen.push({ sql, values });
      return { rows: [] };
    }
  }, { visibilityPolicy: 'lead_owner' });
  assert.deepEqual(await repo.listAssignedTasks({ userId: firstAgent, role: 'agent', active: true }), []);
  assert.deepEqual(await repo.listAssignedTasks({ userId: secondAgent, role: 'agent', active: true }), []);
  assert.deepEqual(seen.map(x => x.values[0]), [firstAgent, secondAgent]);
  assert.ok(seen.every(x => /l\.responsible_user_id = \$1::uuid/.test(x.sql)));
});

test('task visibility policy must be explicit and allowlisted', () => {
  const pool = { async query() { return { rows: [] }; } };
  assert.throws(() => createTaskScopeRepository(pool), /explicit_task_visibility_policy_required/);
  assert.throws(() => createTaskScopeRepository(pool, { visibilityPolicy: 'all_tasks' }), /explicit_task_visibility_policy_required/);
});

test('visibility policy candidates compile to distinct SQL predicates', async () => {
  for (const [visibilityPolicy, expected] of [
    ['lead_owner', /l\.responsible_user_id = \$1::uuid/],
    ['task_assignee', /t\.assigned_to = \$1::uuid/],
    ['lead_owner_and_assignee', /l\.responsible_user_id = \$1::uuid AND t\.assigned_to = \$1::uuid/]
  ]) {
    let sql = '';
    const repo = createTaskScopeRepository({ async query(query) { sql = query; return { rows: [] }; } }, { visibilityPolicy });
    assert.equal(repo.visibilityPolicy, visibilityPolicy);
    await repo.listAssignedTasks(principal);
    assert.match(sql, expected);
    assert.match(sql, /JOIN key_leads AS l ON l\.lead_id = t\.lead_id/, 'all candidates exclude tasks without a linked lead');
  }
});

test('database failures propagate without unscoped fallback', async () => {
  const repo = createTaskScopeRepository({
    async query() { throw new Error('database unavailable'); },
    async connect() { throw new Error('database unavailable'); }
  }, { visibilityPolicy: 'lead_owner' });
  await assert.rejects(repo.listAssignedTasks(principal), /database unavailable/);
  await assert.rejects(repo.getAssignedTask(principal, taskId), /database unavailable/);
  await assert.rejects(repo.updateAssignedTaskStatus(principal, taskId, 'completed'), /database unavailable/);
});


test('task pagination uses a composite createdAt/id cursor', async () => {
  let captured;
  const repo = createTaskScopeRepository({ async query(sql, values) { captured = { sql, values }; return { rows: [] }; } }, { visibilityPolicy: 'lead_owner' });
  const before = { createdAt: '2026-10-20T10:00:00.000Z', id: taskId };
  await repo.listAssignedTasks(principal, { limit: 10, before });
  assert.match(captured.sql, /\(t\.created_at, t\.id\) < \(\$3::timestamptz, \$4::uuid\)/);
  assert.deepEqual(captured.values, [agentId, 10, before.createdAt, taskId]);
});
