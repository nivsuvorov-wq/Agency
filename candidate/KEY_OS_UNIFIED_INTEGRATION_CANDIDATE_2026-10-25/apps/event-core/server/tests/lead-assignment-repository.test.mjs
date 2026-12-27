import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createLeadAssignmentRepository, createLeadAssignmentRuntime } from '../src/lead-assignment-repository.mjs';

const managerId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const agentA = 'b8b0d1e2-1234-4234-9234-123456789abc';
const agentB = 'c8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'd8b0d1e2-1234-4234-9234-123456789abc';
const taskId = 'e8b0d1e2-1234-4234-9234-123456789abc';
const principal = { userId: managerId, role: 'manager', active: true, authMethod: 'server-session', sessionIdHash: 'a'.repeat(64) };
const initial = {
  leadId, targetAgentId: agentA, expectedCurrentAssigneeId: null,
  expectedLeadVersion: 1, requestId: 'assign-1'
};
const policies = {
  authorize: async ({ actor, action }) => actor.active && actor.role === 'manager' &&
    ['lead.assign', 'lead.reassign'].includes(action),
  isEligibleTaskRecipient: async ({ recipient }) => recipient.active && recipient.role === 'agent'
};

function fakePool(handler) {
  const calls = [];
  return {
    calls,
    async connect() {
      return {
        async query(sql, values) {
          calls.push({ sql, values });
          return handler(sql, values, calls);
        },
        release() { calls.push({ sql: 'RELEASE', values: [] }); }
      };
    }
  };
}
function userRows(ids) {
  return ids.map((id) => ({
    id, role: id === managerId ? 'manager' : 'agent', active: true
  }));
}

test('construction requires transaction support and explicit fail-closed policies', () => {
  assert.throws(() => createLeadAssignmentRepository({ query: async () => ({ rows: [] }) }), /transaction_capable_pool_required/);
  const pool = { connect: async () => ({ query: async () => ({ rows: [] }), release() {} }) };
  assert.throws(() => createLeadAssignmentRepository(pool), /explicit_assignment_authorization_policy_required/);
  assert.throws(() => createLeadAssignmentRepository(pool, { authorize: async () => true }), /explicit_task_recipient_policy_required/);
});

test('invalid input is rejected before opening a transaction', async () => {
  let connects = 0;
  const repo = createLeadAssignmentRepository({ async connect() { connects++; throw new Error('unexpected'); } }, policies);
  await assert.rejects(repo.assignLead(principal, { ...initial, leadId: 'bad' }), /invalid_lead_id/);
  await assert.rejects(repo.assignLead(principal, { ...initial, expectedLeadVersion: 0 }), /invalid_expected_lead_version/);
  await assert.rejects(repo.assignLead(principal, { ...initial, requestId: ' ' }), /invalid_request_id/);
  await assert.rejects(repo.assignLead(principal, {
    ...initial, expectedCurrentAssigneeId: agentA, targetAgentId: agentB
  }), /invalid_reassignment_reason/);
  assert.equal(connects, 0);
});

test('initial assignment requires no reason and cannot include a task handoff map', async () => {
  let connects = 0;
  const repo = createLeadAssignmentRepository({ async connect() { connects++; throw new Error('unexpected'); } }, policies);
  await assert.rejects(repo.assignLead(principal, {
    ...initial, taskHandoffs: [{
      taskId, expectedAssigneeId: agentA, expectedVersion: 1, newAssigneeId: agentB
    }]
  }), /initial_assignment_task_handoffs/);
  assert.equal(connects, 0);
});

test('duplicate task IDs are rejected before database access', async () => {
  let connects = 0;
  const repo = createLeadAssignmentRepository({ async connect() { connects++; throw new Error('unexpected'); } }, policies);
  const item = { taskId, expectedAssigneeId: agentA, expectedVersion: 1, newAssigneeId: agentB };
  await assert.rejects(repo.assignLead(principal, {
    ...initial, expectedCurrentAssigneeId: agentA, targetAgentId: agentB,
    reason: 'Coverage handoff', taskHandoffs: [item, item]
  }), /invalid_duplicate_task_id/);
  assert.equal(connects, 0);
});

test('initial assignment updates only canonical assignee, appends history/audit and commits receipt', async () => {
  const pool = fakePool((sql, values) => {
    if (/SELECT id, role, active/.test(sql)) return { rows: userRows([managerId, agentA]), rowCount: 2 };
    if (/SELECT payload_hash, result/.test(sql)) return { rows: [], rowCount: 0 };
    if (/SELECT lead_id, responsible_user_id/.test(sql)) {
      return { rows: [{ lead_id: leadId, responsible_user_id: null, assignment_version: 1 }], rowCount: 1 };
    }
    if (/UPDATE key_leads/.test(sql)) return { rows: [{ assignment_version: 2 }], rowCount: 1 };
    return { rows: [], rowCount: 1 };
  });
  const repo = createLeadAssignmentRepository(pool, policies);
  const result = await repo.assignLead(principal, initial);
  assert.equal(result.assigneeId, agentA);
  assert.equal(result.leadVersion, 2);
  assert.ok(pool.calls.some((call) => /INSERT INTO key_lead_assignments/.test(call.sql)));
  assert.ok(pool.calls.some((call) => /INSERT INTO key_audit_events/.test(call.sql)));
  assert.ok(pool.calls.some((call) => /INSERT INTO key_lead_assignment_commands/.test(call.sql)));
  assert.ok(pool.calls.some((call) => call.sql === 'COMMIT'));
  assert.ok(pool.calls.some((call) => /responsible_user_id = \$2::uuid/.test(call.sql)));
  assert.doesNotMatch(pool.calls.map((call) => call.sql).join('\n'), /SET\s+responsible_id\s*=|SELECT\s+responsible_id/i);
});

test('same-agent assignment is a no-op with no assignment history or audit writes', async () => {
  const pool = fakePool((sql) => {
    if (/SELECT id, role, active/.test(sql)) return { rows: userRows([managerId, agentA]), rowCount: 2 };
    if (/SELECT payload_hash, result/.test(sql)) return { rows: [], rowCount: 0 };
    if (/SELECT lead_id, responsible_user_id/.test(sql)) {
      return { rows: [{ lead_id: leadId, responsible_user_id: agentA, assignment_version: 2 }], rowCount: 1 };
    }
    return { rows: [], rowCount: 1 };
  });
  const repo = createLeadAssignmentRepository(pool, policies);
  const result = await repo.assignLead(principal, {
    ...initial, targetAgentId: agentA, expectedCurrentAssigneeId: agentA,
    expectedLeadVersion: 2, requestId: 'same-agent'
  });
  assert.equal(result.noOp, true);
  assert.ok(pool.calls.some((call) => /INSERT INTO key_lead_assignment_commands/.test(call.sql)));
  assert.ok(!pool.calls.some((call) => /INSERT INTO key_lead_assignments|INSERT INTO key_task_assignments|INSERT INTO key_audit_events|UPDATE key_leads|UPDATE key_tasks/.test(call.sql)));
});

test('reassignment locks the exact task set and appends task history for changed recipients only', async () => {
  const task2 = 'f8b0d1e2-1234-4234-9234-123456789abc';
  const pool = fakePool((sql) => {
    if (/SELECT id, role, active/.test(sql)) return { rows: userRows([managerId, agentA, agentB]), rowCount: 3 };
    if (/SELECT payload_hash, result/.test(sql)) return { rows: [], rowCount: 0 };
    if (/SELECT lead_id, responsible_user_id/.test(sql)) {
      return { rows: [{ lead_id: leadId, responsible_user_id: agentA, assignment_version: 2 }], rowCount: 1 };
    }
    if (/SELECT id, assigned_to, assignment_version/.test(sql)) return { rows: [
      { id: taskId, assigned_to: agentA, assignment_version: 1 },
      { id: task2, assigned_to: agentB, assignment_version: 4 }
    ], rowCount: 2 };
    if (/UPDATE key_leads/.test(sql)) return { rows: [{ assignment_version: 3 }], rowCount: 1 };
    if (/UPDATE key_tasks/.test(sql)) return { rows: [{ id: taskId }], rowCount: 1 };
    return { rows: [], rowCount: 1 };
  });
  const repo = createLeadAssignmentRepository(pool, policies);
  const result = await repo.assignLead(principal, {
    leadId, targetAgentId: agentB, expectedCurrentAssigneeId: agentA,
    expectedLeadVersion: 2, requestId: 'reassign-1', reason: 'Coverage change',
    taskHandoffs: [
      { taskId, expectedAssigneeId: agentA, expectedVersion: 1, newAssigneeId: agentB },
      { taskId: task2, expectedAssigneeId: agentB, expectedVersion: 4, newAssigneeId: agentB }
    ]
  });
  assert.equal(result.changedTaskIds.length, 1);
  assert.deepEqual(result.changedTaskIds, [taskId]);
  assert.equal(pool.calls.filter((call) => /INSERT INTO key_task_assignments/.test(call.sql)).length, 1);
  assert.equal(pool.calls.filter((call) => /INSERT INTO key_audit_events/.test(call.sql)).length, 2);
  const lock = pool.calls.find((call) => /FROM key_users/.test(call.sql));
  assert.deepEqual(lock.values[0], [managerId, agentB].sort());
  assert.ok(pool.calls.findIndex((call) => /FROM key_users/.test(call.sql)) < pool.calls.findIndex((call) => /FROM key_leads/.test(call.sql)));
  assert.ok(pool.calls.findIndex((call) => /FROM key_leads/.test(call.sql)) < pool.calls.findIndex((call) => /FROM key_tasks/.test(call.sql)));
});

test('changed idempotency payload conflicts; exact replay returns stored result', async () => {
  const stored = { payload_hash: 'x', result: { noOp: true, leadId, assigneeId: agentA } };
  const pool = fakePool((sql) => {
    if (/SELECT id, role, active/.test(sql)) return { rows: userRows([managerId, agentA]), rowCount: 2 };
    if (/SELECT payload_hash, result/.test(sql)) return { rows: [stored], rowCount: 1 };
    return { rows: [], rowCount: 1 };
  });
  const repo = createLeadAssignmentRepository(pool, policies);
  await assert.rejects(repo.assignLead(principal, initial), (error) => error.code === 'KEY_ASSIGNMENT_IDEMPOTENCY_CONFLICT');
});

test('authorization denial and recipient-policy denial roll back before domain writes', async () => {
  const pool = fakePool((sql) => {
    if (/SELECT id, role, active/.test(sql)) return { rows: userRows([managerId, agentA, agentB]), rowCount: 3 };
    if (/SELECT payload_hash, result/.test(sql)) return { rows: [], rowCount: 0 };
    if (/SELECT lead_id, responsible_user_id/.test(sql)) {
      return { rows: [{ lead_id: leadId, responsible_user_id: agentA, assignment_version: 2 }], rowCount: 1 };
    }
    if (/SELECT id, assigned_to, assignment_version/.test(sql)) return { rows: [{
      id: taskId, assigned_to: agentA, assignment_version: 1
    }], rowCount: 1 };
    return { rows: [], rowCount: 1 };
  });
  const noPermission = createLeadAssignmentRepository(pool, { ...policies, authorize: async () => false });
  await assert.rejects(noPermission.assignLead(principal, initial), (error) => error.code === 'lead_assignment_permission_denied');
  const noRecipient = createLeadAssignmentRepository(pool, { ...policies, isEligibleTaskRecipient: async () => false });
  await assert.rejects(noRecipient.assignLead(principal, {
    leadId, targetAgentId: agentB, expectedCurrentAssigneeId: agentA,
    expectedLeadVersion: 2, requestId: 'bad-recipient', reason: 'Coverage change',
    taskHandoffs: [{ taskId, expectedAssigneeId: agentA, expectedVersion: 1, newAssigneeId: agentB }]
  }), (error) => error.code === 'KEY_ASSIGNMENT_TASK_RECIPIENT_NOT_ELIGIBLE');
  assert.ok(pool.calls.some((call) => call.sql === 'ROLLBACK'));
  assert.ok(!pool.calls.some((call) => /UPDATE key_leads|UPDATE key_tasks/.test(call.sql)));
});

test('audit write failure rolls back lead assignment and does not commit a partial command', async () => {
  const pool = fakePool((sql) => {
    if (/SELECT id, role, active/.test(sql)) return { rows: userRows([managerId, agentA]), rowCount: 2 };
    if (/SELECT payload_hash, result/.test(sql)) return { rows: [], rowCount: 0 };
    if (/SELECT lead_id, responsible_user_id/.test(sql)) {
      return { rows: [{ lead_id: leadId, responsible_user_id: null, assignment_version: 1 }], rowCount: 1 };
    }
    if (/UPDATE key_leads/.test(sql)) return { rows: [{ assignment_version: 2 }], rowCount: 1 };
    if (/INSERT INTO key_lead_assignments/.test(sql)) return { rows: [], rowCount: 1 };
    if (/INSERT INTO key_audit_events/.test(sql)) throw new Error('audit storage unavailable');
    return { rows: [], rowCount: 1 };
  });
  const repo = createLeadAssignmentRepository(pool, policies);
  await assert.rejects(repo.assignLead(principal, initial), /audit storage unavailable/);
  assert.ok(pool.calls.some(call => /UPDATE key_leads/.test(call.sql)), 'lead write is attempted inside the transaction');
  assert.ok(pool.calls.some(call => /INSERT INTO key_lead_assignments/.test(call.sql)), 'history write is attempted inside the transaction');
  assert.ok(pool.calls.some(call => call.sql === 'ROLLBACK'), 'audit failure must roll back the transaction');
  assert.ok(!pool.calls.some(call => call.sql === 'COMMIT'), 'a partial assignment must never commit');
  assert.ok(!pool.calls.some(call => /INSERT INTO key_lead_assignment_commands/.test(call.sql)), 'no idempotency receipt may commit after audit failure');
  assert.ok(pool.calls.some(call => call.sql === 'RELEASE'));
});

test('repository never reads or writes legacy responsible_id', async () => {
  const source = await readFile(new URL('../src/lead-assignment-repository.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /responsible_id(?!_user_id)/);
});

test('manager handoff preview returns only allowlisted open-task fields', async () => {
  const dueAt = new Date('2026-11-01T10:00:00.000Z');
  const pool = fakePool((sql) => {
    if (/SELECT id, role, active/.test(sql)) return { rows: [{ id: managerId, role: 'manager', active: true }], rowCount: 1 };
    if (/SELECT lead_id, responsible_user_id, assignment_version/.test(sql)) {
      return { rows: [{ lead_id: leadId, responsible_user_id: agentA, assignment_version: 7 }], rowCount: 1 };
    }
    if (/SELECT id, assigned_to, due_at, priority, assignment_version/.test(sql)) {
      return { rows: [{
        id: taskId, assigned_to: agentB, due_at: dueAt, priority: 'high',
        assignment_version: 3, title: 'must not be returned', description: 'private notes'
      }], rowCount: 1 };
    }
    return { rows: [], rowCount: 1 };
  });
  const seenActions = [];
  const repo = createLeadAssignmentRepository(pool, {
    ...policies,
    authorize: async ({ action }) => { seenActions.push(action); return action === 'lead.reassign'; }
  });
  const preview = await repo.previewLeadReassignment(principal, leadId);
  assert.equal(preview.currentAssigneeId, agentA);
  assert.equal(preview.leadVersion, 7);
  assert.deepEqual(preview.tasks[0], {
    taskId, assignedTo: agentB, dueAt, priority: 'high', taskVersion: 3
  });
  assert.deepEqual(Object.keys(preview.tasks[0]).sort(), [
    'assignedTo', 'dueAt', 'priority', 'taskId', 'taskVersion'
  ]);
  assert.deepEqual(seenActions, ['lead.reassign']);
  assert.ok(pool.calls.some((call) => /FOR SHARE/.test(call.sql)));
  assert.ok(pool.calls.some((call) => call.sql === 'COMMIT'));
  assert.ok(!pool.calls.some((call) => /INSERT INTO key_audit_events|UPDATE key_tasks|UPDATE key_leads/.test(call.sql)));
});


test('initial assignment preview authorizes lead.assign for an unassigned lead', async () => {
  const pool = fakePool((sql) => {
    if (/SELECT id, role, active/.test(sql)) return { rows: [{ id: managerId, role: 'manager', active: true }], rowCount: 1 };
    if (/SELECT lead_id, responsible_user_id, assignment_version/.test(sql)) {
      return { rows: [{ lead_id: leadId, responsible_user_id: null, assignment_version: 1 }], rowCount: 1 };
    }
    if (/SELECT id, assigned_to, due_at, priority, assignment_version/.test(sql)) {
      return { rows: [], rowCount: 0 };
    }
    return { rows: [], rowCount: 1 };
  });
  const seenActions = [];
  const repo = createLeadAssignmentRepository(pool, {
    ...policies,
    authorize: async ({ action }) => { seenActions.push(action); return action === 'lead.assign'; }
  });
  const preview = await repo.previewLeadReassignment(principal, leadId);
  assert.equal(preview.currentAssigneeId, null);
  assert.equal(preview.leadVersion, 1);
  assert.deepEqual(preview.tasks, []);
  assert.deepEqual(seenActions, ['lead.assign']);
  assert.ok(pool.calls.some((call) => call.sql === 'COMMIT'));
});

test('handoff preview denies non-managers and missing action permission', async () => {
  let connects = 0;
  const pool = { async connect() { connects++; throw new Error('unexpected connection'); } };
  const repo = createLeadAssignmentRepository(pool, policies);
  await assert.rejects(repo.previewLeadReassignment({ ...principal, role: 'agent' }, leadId), (error) => error.status === 403);
  assert.equal(connects, 0);
  await assert.rejects(repo.previewLeadReassignment({ ...principal, authMethod: undefined }, leadId), /trusted_manager_session_required/);
  await assert.rejects(repo.assignLead({ ...principal, sessionIdHash: 'short' }, initial), /trusted_manager_session_required/);
  assert.equal(connects, 0);

  const deniedPool = fakePool((sql) => {
    if (/SELECT id, role, active/.test(sql)) return { rows: [{ id: managerId, role: 'manager', active: true }], rowCount: 1 };
    if (/SELECT lead_id, responsible_user_id, assignment_version/.test(sql)) {
      return { rows: [{ lead_id: leadId, responsible_user_id: agentA, assignment_version: 2 }], rowCount: 1 };
    }
    return { rows: [], rowCount: 1 };
  });
  const deniedRepo = createLeadAssignmentRepository(deniedPool, {
    ...policies, authorize: async () => false
  });
  await assert.rejects(deniedRepo.previewLeadReassignment(principal, leadId), (error) => error.code === 'lead_assignment_permission_denied');
  assert.ok(!deniedPool.calls.some((call) => /FROM key_tasks/.test(call.sql)), 'permission denial must precede task reads');
});


test('assignment runtime resolves trusted principal and uses the injected named D-05 action policy', async () => {
  let resolvedRequest;
  const authorizationCalls = [];
  const pool = fakePool((sql) => {
    if (/SELECT id, role, active/.test(sql)) return { rows: userRows([managerId, agentA]), rowCount: 2 };
    if (/SELECT payload_hash, result/.test(sql)) return { rows: [], rowCount: 0 };
    if (/SELECT lead_id, responsible_user_id/.test(sql)) {
      return { rows: [{ lead_id: leadId, responsible_user_id: null, assignment_version: 1 }], rowCount: 1 };
    }
    if (/UPDATE key_leads/.test(sql)) return { rows: [{ assignment_version: 2 }], rowCount: 1 };
    return { rows: [], rowCount: 1 };
  });
  const runtime = createLeadAssignmentRuntime({
    pool,
    authRuntime: {
      async resolvePrincipal(request) {
        resolvedRequest = request;
        return principal;
      },
      async authorizeAction(actor, action) {
        authorizationCalls.push({ actor, action });
        return actor.role === 'manager' && action === 'lead.assign';
      }
    },
    isEligibleTaskRecipient: async ({ recipient }) => recipient.active && recipient.role === 'agent'
  });
  const result = await runtime.assignLead({ headers: { cookie: 'opaque-session' } }, initial);
  assert.equal(resolvedRequest.headers.cookie, 'opaque-session');
  assert.equal(result.assigneeId, agentA);
  assert.deepEqual(authorizationCalls, [{
    actor: { userId: managerId, role: 'manager', active: true },
    action: 'lead.assign'
  }]);
});

test('assignment runtime requires trusted auth and explicit recipient policy', () => {
  assert.throws(() => createLeadAssignmentRuntime({
    pool: { connect: async () => ({ query: async () => ({ rows: [] }), release() {} }) }
  }), /complete_employee_auth_runtime_required/);
  assert.throws(() => createLeadAssignmentRuntime({
    pool: { connect: async () => ({ query: async () => ({ rows: [] }), release() {} }) },
    authRuntime: { resolvePrincipal: async () => principal, authorizeAction: async () => true }
  }), /explicit_task_recipient_policy_required/);
});
