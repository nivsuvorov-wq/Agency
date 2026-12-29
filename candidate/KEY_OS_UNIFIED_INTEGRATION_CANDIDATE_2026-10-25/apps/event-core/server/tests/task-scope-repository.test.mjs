import test from 'node:test';
import assert from 'node:assert/strict';
import { createTaskScopeRepository, TASK_VISIBILITY_POLICY, isFirstSliceTaskStatusTransitionAllowed } from '../src/task-scope-repository.mjs';

const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const taskId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const principal = { userId: agentId, role: 'agent', active: true };

test('owner-approved task read predicate is executor OR current lead owner', async () => {
  let captured;
  const repo = createTaskScopeRepository({ async query(sql, values) { captured = { sql, values }; return { rows: [{ id: taskId }] }; } });
  const before = { createdAt: '2026-10-20T10:00:00.000Z', id: taskId };
  const rows = await repo.listAssignedTasks(principal, { limit: 20, before });
  assert.equal(rows[0].id, taskId);
  const projection = captured.sql.split('FROM key_tasks AS t')[0];
  assert.equal(TASK_VISIBILITY_POLICY, 'task_assignee_or_lead_owner');
  assert.match(captured.sql, /JOIN key_leads AS l ON l\.lead_id = t\.lead_id/);
  assert.match(captured.sql, /\(t\.assigned_to = \$1::uuid OR l\.responsible_user_id = \$1::uuid\)/);
  assert.match(captured.sql, /ORDER BY t\.created_at DESC, t\.id DESC/);
  assert.doesNotMatch(projection, /t\.(?:title|description|contact_id|lead_id|interaction_id|assigned_to|created_by|updated_at)/, 'task list projection must expose only UI fields plus the pagination timestamp');
  assert.match(captured.sql, /SELECT t\.id, 'follow_up'::text AS task_type,\s*t\.due_at, t\.priority, t\.status, t\.created_at/);
  assert.match(captured.sql, /'follow_up'::text AS task_type/);
  assert.match(captured.sql, /\(t\.created_at, t\.id\) < \(\$3::timestamptz, \$4::uuid\)/);
  assert.deepEqual(captured.values, [agentId, 20, before.createdAt, taskId]);
});

test('single task read applies the same OR visibility rule', async () => {
  let captured;
  const repo = createTaskScopeRepository({ async query(sql, values) { captured = { sql, values }; return { rows: [{ id: taskId }] }; } });
  const row = await repo.getAssignedTask(principal, taskId);
  const projection = captured.sql.split('FROM key_tasks AS t')[0];
  assert.equal(row.id, taskId);
  assert.match(captured.sql, /\(t\.assigned_to = \$2::uuid OR l\.responsible_user_id = \$2::uuid\)/);
  assert.doesNotMatch(projection, /t\.(?:title|description|contact_id|lead_id|interaction_id|assigned_to|created_by|created_at|updated_at)/, 'task detail projection must expose only UI-consumed fields');
  assert.match(captured.sql, /SELECT t\.id, 'follow_up'::text AS task_type,\s*t\.due_at, t\.priority, t\.status/);
  assert.match(captured.sql, /'follow_up'::text AS task_type/);
  assert.deepEqual(captured.values, [taskId, agentId]);
});

test('task status mutation is separate from read visibility and requires explicit assignee policy', async () => {
  const calls = [];
  const pool = {
    async query(sql, values) { calls.push({ sql, values }); return { rows: [] }; },
    async connect() {
      return {
        async query(sql, values) {
          calls.push({ sql, values });
          if (/FROM key_users/.test(sql)) return { rowCount: 1, rows: [{ id: agentId, role: 'agent', active: true }] };
          if (/SELECT t\.id, t\.contact_id/.test(sql)) return { rows: [{ id: taskId, status: 'open', assignment_version: 4, task_type: 'follow_up' }] };
          if (/UPDATE key_tasks/.test(sql)) return { rows: [{ id: taskId, status: 'completed', assignment_version: 5, task_type: 'follow_up' }] };
          return { rows: [], rowCount: 1 };
        },
        release() { calls.push({ sql: 'RELEASE', values: [] }); }
      };
    }
  };
  const readOnlyRepo = createTaskScopeRepository(pool);
  await assert.rejects(readOnlyRepo.updateAssignedTaskStatus(principal, taskId, 'completed'), /explicit_task_status_mutation_policy_required/);
  assert.equal(calls.length, 0, 'no mutation query may run without an explicit mutation policy');

  const noTransitionPolicy = createTaskScopeRepository(pool, { statusMutationPolicy: 'task_assignee' });
  await assert.rejects(noTransitionPolicy.updateAssignedTaskStatus(principal, taskId, 'completed'), /explicit_task_status_transition_policy_required/);
  assert.equal(calls.length, 0, 'missing transition policy must fail before opening a transaction');

  const repo = createTaskScopeRepository(pool, {
    statusMutationPolicy: 'task_assignee',
    statusTransitionPolicy: async transition => transition.fromStatus === 'open' && transition.toStatus === 'completed'
  });
  const updated = await repo.updateAssignedTaskStatus(principal, taskId, 'completed', { requestId: 'req-123' });
  assert.equal(updated.status, 'completed');
  const actorLock = calls.findIndex(call => /FROM key_users/.test(call.sql));
  const selectIndex = calls.findIndex(call => /FOR UPDATE OF t/.test(call.sql));
  const select = calls[selectIndex];
  assert.ok(actorLock >= 0 && selectIndex > actorLock, 'active actor must be locked before task row');
  assert.ok(select, 'status mutation must lock the task');
  assert.match(select.sql, /t\.assignment_version/ , 'locked read must obtain the current shared task version');
  assert.doesNotMatch(select.sql, /t\.title/, 'status mutation must not read the free-text task title');
  assert.match(select.sql, /'follow_up'::text AS task_type/);
  assert.match(select.sql, /t\.assigned_to = \$2::uuid/, 'status mutation is assignee-only, not OR visibility');
  assert.doesNotMatch(select.sql, /responsible_user_id/, 'lead-owner read access must not silently grant write access');
  assert.deepEqual(select.values, [taskId, agentId]);
  const update = calls.find((call) => /UPDATE key_tasks/.test(call.sql));
  assert.match(update.sql, /t\.assignment_version = \$4/);
  assert.doesNotMatch(update.sql, /t\.title/, 'status mutation response must not return the free-text task title');
  assert.match(update.sql, /'follow_up'::text AS task_type/);
  assert.match(update.sql, /t\.assignment_version = \$4/);
  assert.deepEqual(update.values, [taskId, agentId, 'completed', 4]);
  const audit = calls.find((call) => /INSERT INTO key_audit_events/.test(call.sql));
  assert.ok(audit, 'status mutation must write an audit event');
  assert.deepEqual(audit.values, [agentId, taskId, JSON.stringify({ status: 'open', assignmentVersion: 4 }), JSON.stringify({ status: 'completed', assignmentVersion: 5 }), 'req-123']);
  assert.ok(calls.findIndex((call) => /INSERT INTO key_audit_events/.test(call.sql)) < calls.findIndex((call) => call.sql === 'COMMIT'));
});

test('task status mutation rejects a stale principal after employee deactivation before task access', async () => {
  const calls = [];
  const repo = createTaskScopeRepository({
    async query() { return { rows: [] }; },
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ sql, values });
          if (/FROM key_users/.test(sql)) return { rowCount: 0, rows: [] };
          return { rowCount: 0, rows: [] };
        },
        release() {}
      };
    }
  }, {
    statusMutationPolicy: 'task_assignee',
    statusTransitionPolicy: async () => true
  });
  await assert.rejects(repo.updateAssignedTaskStatus(principal, taskId, 'completed'),
    error => error?.status === 403);
  assert.ok(calls.some(call => /FROM key_users/.test(call.sql)));
  assert.equal(calls.some(call => /FROM key_tasks/.test(call.sql)), false);
  assert.equal(calls.some(call => /UPDATE key_tasks/.test(call.sql)), false);
  assert.equal(calls.some(call => /INSERT INTO key_audit_events/.test(call.sql)), false);
});

test('locked transition policy denies forbidden transitions without updating or auditing', async () => {
  const calls = [];
  const repo = createTaskScopeRepository({
    async query() { return { rows: [] }; },
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
          if (/FROM key_users/.test(sql)) return { rowCount: 1, rows: [{ id: agentId, role: 'agent', active: true }] };
          if (/SELECT t\.id, t\.contact_id/.test(sql)) return { rows: [{ id: taskId, status: 'cancelled' }] };
          return { rows: [] };
        },
        release() { calls.push('RELEASE'); }
      };
    }
  }, { statusMutationPolicy: 'task_assignee', statusTransitionPolicy: async transition => transition.fromStatus === 'open' && transition.toStatus === 'completed' });
  await assert.rejects(repo.updateAssignedTaskStatus(principal, taskId, 'completed'), error => error?.status === 403);
  assert.ok(calls.some(sql => /FOR UPDATE OF t/.test(sql)), 'transition must be checked after locking the current task row');
  assert.ok(!calls.some(sql => /UPDATE key_tasks/.test(sql)), 'forbidden transition must not update task');
  assert.ok(!calls.some(sql => /INSERT INTO key_audit_events/.test(sql)), 'forbidden transition must not write audit');
  assert.ok(calls.includes('ROLLBACK'));
});

test('status mutation fails closed when transaction support is unavailable', async () => {
  const repo = createTaskScopeRepository({ async query() { return { rows: [] }; } }, {
    statusMutationPolicy: 'task_assignee', statusTransitionPolicy: async () => true
  });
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
          if (/FROM key_users/.test(sql)) return { rowCount: 1, rows: [{ id: agentId, role: 'agent', active: true }] };
          if (/SELECT t\.id, t\.contact_id/.test(sql)) return { rows: [{ id: taskId, status: 'open' }] };
          if (/UPDATE key_tasks/.test(sql)) return { rows: [{ id: taskId, status: 'completed' }] };
          if (/INSERT INTO key_audit_events/.test(sql)) throw new Error('audit storage unavailable');
          return { rows: [] };
        },
        release() { calls.push('RELEASE'); }
      };
    }
  }, {
    statusMutationPolicy: 'task_assignee', statusTransitionPolicy: async () => true
  });
  await assert.rejects(repo.updateAssignedTaskStatus(principal, taskId, 'completed'), /audit storage unavailable/);
  assert.ok(calls.includes('ROLLBACK'));
  assert.ok(!calls.includes('COMMIT'));
  assert.ok(calls.includes('RELEASE'));
});

test('unapproved roles, invalid IDs, bad limits, and invalid statuses fail before database access', async () => {
  let calls = 0;
  const pool = { async query() { calls++; return { rows: [] }; }, async connect() { calls++; throw new Error('should not connect'); } };
  const repo = createTaskScopeRepository(pool, { statusMutationPolicy: 'task_assignee' });
  await assert.rejects(repo.listAssignedTasks({ ...principal, role: 'manager' }), e => e.status === 403);
  await assert.rejects(repo.getAssignedTask(principal, 'bad-id'), e => e.status === 403);
  await assert.rejects(repo.listAssignedTasks(principal, { limit: 101 }), e => e.status === 403);
  await assert.rejects(repo.listAssignedTasks(principal, { before: taskId }), e => e.status === 403);
  await assert.rejects(repo.updateAssignedTaskStatus(principal, taskId, 'deleted'), e => e.status === 403);
  assert.equal(calls, 0);
});

test('two agents are independently authorized as task executor or linked lead owner', async () => {
  const firstAgent = 'a8b0d1e2-1234-4234-9234-123456789abc';
  const secondAgent = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const seen = [];
  const repo = createTaskScopeRepository({
    async query(sql, values) {
      seen.push({ sql, values });
      return { rows: [] };
    }
  });
  await repo.listAssignedTasks({ userId: firstAgent, role: 'agent', active: true });
  await repo.listAssignedTasks({ userId: secondAgent, role: 'agent', active: true });
  assert.deepEqual(seen.map(x => x.values[0]), [firstAgent, secondAgent]);
  assert.ok(seen.every(x => /\(t\.assigned_to = \$1::uuid OR l\.responsible_user_id = \$1::uuid\)/.test(x.sql)));
});

test('invalid status mutation policy is rejected at construction', () => {
  const pool = { async query() { return { rows: [] }; } };
  assert.throws(() => createTaskScopeRepository(pool, { statusMutationPolicy: 'lead_owner_or_assignee' }), /explicit_task_status_mutation_policy_required/);
});

test('database failures propagate without unscoped fallback', async () => {
  const repo = createTaskScopeRepository({
    async query() { throw new Error('database unavailable'); },
    async connect() { throw new Error('database unavailable'); }
  }, { statusMutationPolicy: 'task_assignee', statusTransitionPolicy: async () => true });
  await assert.rejects(repo.listAssignedTasks(principal), /database unavailable/);
  await assert.rejects(repo.getAssignedTask(principal, taskId), /database unavailable/);
  await assert.rejects(repo.updateAssignedTaskStatus(principal, taskId, 'completed'), /database unavailable/);
});

test('task pagination uses a composite createdAt/id cursor', async () => {
  let captured;
  const repo = createTaskScopeRepository({ async query(sql, values) { captured = { sql, values }; return { rows: [] }; } });
  const before = { createdAt: '2026-10-20T10:00:00.000Z', id: taskId };
  await repo.listAssignedTasks(principal, { limit: 10, before });
  assert.match(captured.sql, /\(t\.created_at, t\.id\) < \(\$3::timestamptz, \$4::uuid\)/);
  assert.deepEqual(captured.values, [agentId, 10, before.createdAt, taskId]);
});


test('owner-approved first-slice transition graph allows only open to completed/cancelled by agent', () => {
  const base = { actorId: agentId, role: 'agent', taskId };
  assert.equal(isFirstSliceTaskStatusTransitionAllowed({ ...base, fromStatus: 'open', toStatus: 'completed' }), true);
  assert.equal(isFirstSliceTaskStatusTransitionAllowed({ ...base, fromStatus: 'open', toStatus: 'cancelled' }), true);
  for (const transition of [
    { ...base, fromStatus: 'completed', toStatus: 'open' },
    { ...base, fromStatus: 'cancelled', toStatus: 'open' },
    { ...base, fromStatus: 'completed', toStatus: 'cancelled' },
    { ...base, fromStatus: 'cancelled', toStatus: 'completed' },
    { ...base, fromStatus: 'open', toStatus: 'completed', role: 'manager' },
    { ...base, fromStatus: 'open', toStatus: 'cancelled', role: 'admin' },
    { ...base, fromStatus: 'open', toStatus: 'open' },
    null
  ]) assert.equal(isFirstSliceTaskStatusTransitionAllowed(transition), false);
});


test('owner-approved transition graph is a hard repository guard even if injected policy is permissive', async () => {
  const calls = [];
  const repo = createTaskScopeRepository({
    async query() { return { rows: [] }; },
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
          if (/FROM key_users/.test(sql)) return { rowCount: 1, rows: [{ id: agentId, role: 'agent', active: true }] };
          if (/SELECT t\.id, t\.contact_id/.test(sql)) {
            return { rows: [{ id: taskId, status: 'completed', assignment_version: 7 }] };
          }
          return { rows: [] };
        },
        release() {}
      };
    }
  }, {
    statusMutationPolicy: 'task_assignee',
    statusTransitionPolicy: async () => true
  });
  await assert.rejects(repo.updateAssignedTaskStatus(principal, taskId, 'cancelled'), error => error?.status === 403);
  assert.ok(!calls.some(sql => /UPDATE key_tasks/.test(sql)), 'terminal task must not be reopened/cross-transitioned by a permissive callback');
  assert.ok(!calls.some(sql => /INSERT INTO key_audit_events/.test(sql)));
});
