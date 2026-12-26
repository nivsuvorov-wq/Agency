import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmRepository } from '../src/crm-repository.mjs';
import { normalizePhoneKey } from '../src/repository.mjs';

function mockPool({ failTask = false, failAuditAt = 0, priorInteraction = null,
  leadOwnerId = 'b8b0d1e2-1234-4234-9234-123456789abc', leadExists = true,
  leadStatus = 'in_progress' } = {}) {
  const calls = [];
  let interactionCount = 0;
  let taskCount = 0;
  let auditCount = 0;
  const client = {
    async query(sql, values = []) {
      calls.push({ sql: String(sql), values });
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rowCount: null, rows: [] };
      if (String(sql).includes('pg_advisory_xact_lock')) return { rowCount: 1, rows: [] };
      if (String(sql).includes('FROM key_interactions i')) {
        return {
          rowCount: priorInteraction ? 1 : 0,
          rows: priorInteraction ? [priorInteraction] : []
        };
      }
      if (String(sql).includes('FROM key_contacts WHERE id=$1 FOR UPDATE')) {
        return { rowCount: 1, rows: [{ id: values[0] }] };
      }
      if (String(sql).includes('FROM key_leads') && String(sql).includes('FOR UPDATE')) {
        return {
          rowCount: leadExists ? 1 : 0,
          rows: leadExists ? [{ lead_id: values[0], responsible_user_id: leadOwnerId, status: leadStatus }] : []
        };
      }
      if (String(sql).includes('FROM key_users WHERE id=$1 AND active=true')) {
        return { rowCount: 1, rows: [{ id: values[0] }] };
      }
      if (String(sql).includes('INSERT INTO key_interactions')) {
        interactionCount += 1;
        return { rowCount: 1, rows: [{ id: `interaction-${interactionCount}` }] };
      }
      if (String(sql).includes('INSERT INTO key_tasks')) {
        if (failTask) throw new Error('simulated_task_insert_failure');
        taskCount += 1;
        return { rowCount: 1, rows: [{ id: `task-${taskCount}` }] };
      }
      if (String(sql).includes('INSERT INTO key_audit_events')) {
        auditCount += 1;
        if (failAuditAt === auditCount) throw new Error('simulated_audit_insert_failure');
        return { rowCount: 1, rows: [] };
      }
      throw new Error(`Unexpected SQL in test: ${sql}`);
    },
    release() {}
  };
  return {
    calls,
    get interactionCount() { return interactionCount; },
    get taskCount() { return taskCount; },
    get auditCount() { return auditCount; },
    async connect() { return client; }
  };
}

const command = {
  contactId: 'a8b0d1e2-1234-4234-9234-123456789abc',
  leadId: 'c8b0d1e2-1234-4234-9234-123456789abc',
  actorId: 'b8b0d1e2-1234-4234-9234-123456789abc',
  idempotencyKey: 'call-2026-001',
  channel: 'phone',
  direction: 'outbound',
  occurredAt: '2026-10-21T12:00:00.000Z',
  outcome: 'connected',
  notes: 'Discussed preferred property',
  nextTask: {
    title: 'Send shortlist',
    description: 'Send supporting materials',
    dueAt: '2026-10-22T12:00:00.000Z',
    assignedTo: 'b8b0d1e2-1234-4234-9234-123456789abc',
    priority: 'normal'
  }
};

test('CRM command rejects tasks without a lead before opening a database connection', async () => {
  const pool = mockPool();
  const repo = createCrmRepository(pool);
  await assert.rejects(
    repo.recordInteractionAndCreateTask({ ...command, leadId: undefined }),
    error => error?.code === 'KEY_CRM_VALIDATION_ERROR' && /invalid_lead_id/.test(error.message)
  );
  assert.equal(pool.calls.length, 0, 'standalone tasks are denied before database access');
});

test('CRM command validates input before opening a database connection', async () => {
  const pool = mockPool();
  const repo = createCrmRepository(pool);
  await assert.rejects(
    repo.recordInteractionAndCreateTask({ ...command, channel: 'carrier-pigeon' }),
    (error) => error?.code === 'KEY_CRM_VALIDATION_ERROR'
  );
  assert.equal(pool.calls.length, 0);
});

test('CRM command rejects a former lead owner before contact access or any writes', async () => {
  const pool = mockPool({ leadOwnerId: 'c8b0d1e2-1234-4234-9234-123456789abc' });
  const repo = createCrmRepository(pool);
  await assert.rejects(
    repo.recordInteractionAndCreateTask(command),
    error => error?.code === 'KEY_CRM_PERMISSION_DENIED' && error.status === 403
  );
  const sql = pool.calls.map(call => call.sql);
  const leadLock = sql.findIndex(entry => entry.includes('FROM key_leads') && entry.includes('FOR UPDATE'));
  assert.ok(leadLock > 0, 'the lead must be locked before checking its current owner');
  assert.equal(sql.some(entry => entry.includes('FROM key_contacts')), false,
    'former owner is rejected before contact access');
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_interactions')), false);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_tasks')), false);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_audit_events')), false);
  assert.ok(sql.includes('ROLLBACK'));
  assert.equal(sql.includes('COMMIT'), false);
});

test('CRM command rejects a missing lead before contact access or writes', async () => {
  const pool = mockPool({ leadExists: false });
  const repo = createCrmRepository(pool);
  await assert.rejects(
    repo.recordInteractionAndCreateTask(command),
    error => error?.code === 'KEY_CRM_VALIDATION_ERROR' && /lead_not_found_for_contact/.test(error.message)
  );
  const sql = pool.calls.map(call => call.sql);
  assert.equal(sql.some(entry => entry.includes('FROM key_contacts')), false);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_interactions')), false);
  assert.ok(sql.includes('ROLLBACK'));
});

test('CRM command refuses interaction and new task creation for a closed lead until manager reopens it', async () => {
  const pool = mockPool({ leadStatus: 'closed' });
  const repo = createCrmRepository(pool);
  await assert.rejects(
    repo.recordInteractionAndCreateTask(command),
    error => error?.code === 'KEY_CRM_LEAD_CLOSED' && error.status === 409
  );
  const sql = pool.calls.map(call => call.sql);
  assert.ok(sql.some(entry => entry.includes('FROM key_leads') && entry.includes('FOR UPDATE')),
    'closed state must be read while holding the same lead-row lock used by status transitions');
  assert.equal(sql.some(entry => entry.includes('FROM key_contacts')), false,
    'closed lead must be rejected before contact access');
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_interactions')), false);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_tasks')), false);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_audit_events')), false);
  assert.ok(sql.includes('ROLLBACK'));
  assert.equal(sql.includes('COMMIT'), false);
});

test('CRM command creates interaction and next task inside one transaction', async () => {
  const pool = mockPool();
  const repo = createCrmRepository(pool);
  const result = await repo.recordInteractionAndCreateTask(command);
  assert.equal(result.duplicate, false);
  assert.equal(result.interactionId, 'interaction-1');
  assert.equal(result.taskId, 'task-1');
  const sql = pool.calls.map((call) => call.sql);
  assert.equal(sql[0], 'BEGIN');
  assert.ok(sql.some((entry) => entry.includes('INSERT INTO key_interactions')));
  assert.ok(sql.some((entry) => entry.includes('INSERT INTO key_tasks')));
  assert.equal(sql.filter((entry) => entry.includes('INSERT INTO key_audit_events')).length, 2);
  assert.equal(sql.at(-1), 'COMMIT');
  const leadLockIndex = sql.findIndex(entry => entry.includes('FROM key_leads') && entry.includes('FOR UPDATE'));
  const contactLockIndex = sql.findIndex(entry => entry.includes('FROM key_contacts WHERE id=$1 FOR UPDATE'));
  const interactionInsertIndex = sql.findIndex(entry => entry.includes('INSERT INTO key_interactions'));
  assert.ok(leadLockIndex > 0 && contactLockIndex > leadLockIndex && interactionInsertIndex > contactLockIndex,
    'lead ownership must be locked and checked before contact lock and domain writes');
  assert.ok(sql.findIndex((entry) => entry.includes('INSERT INTO key_interactions')) <
    sql.findIndex((entry) => entry.includes('INSERT INTO key_tasks')));
  assert.ok(sql.findIndex((entry) => entry.includes('INSERT INTO key_tasks')) <
    sql.findIndex((entry) => entry.includes('INSERT INTO key_audit_events')));
  const auditCalls = pool.calls.filter((call) => call.sql.includes('INSERT INTO key_audit_events'));
  assert.equal(auditCalls[0].values[1], 'interaction-1');
  assert.equal(auditCalls[1].values[1], 'task-1');
  assert.ok(auditCalls.every((call) => call.values[3] === command.idempotencyKey));
  assert.ok(auditCalls.every((call) => !call.values[2].includes(command.notes)));
  assert.ok(auditCalls.every((call) => !call.values[2].includes(command.nextTask.title)));
  assert.ok(auditCalls.every((call) => !call.values[2].includes(command.outcome)));
  assert.ok(auditCalls.every((call) => !call.values[2].includes(command.nextTask.description)));
});

test('CRM command records an interaction with an explicit no-next-action reason and no task', async () => {
  const pool = mockPool();
  const result = await createCrmRepository(pool).recordInteractionAndCreateTask({
    ...command, nextTask: undefined, outcome: undefined,
    noNextActionReason: 'Клиент самостоятельно вернётся после согласования'
  });
  assert.equal(result.duplicate, false);
  assert.equal(result.interactionId, 'interaction-1');
  assert.equal(result.taskId, null);
  const sql = pool.calls.map(call => call.sql);
  assert.ok(sql.some(entry => entry.includes('INSERT INTO key_interactions')));
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_tasks')), false);
  assert.equal(sql.filter(entry => entry.includes('INSERT INTO key_audit_events')).length, 1);
  const insert = pool.calls.find(call => call.sql.includes('INSERT INTO key_interactions'));
  assert.equal(insert.values[6], 'Клиент самостоятельно вернётся после согласования');
  assert.equal(sql.at(-1), 'COMMIT');
});

test('CRM command rejects an interaction without a task or explicit no-next-action reason before DB access', async () => {
  const pool = mockPool();
  await assert.rejects(
    createCrmRepository(pool).recordInteractionAndCreateTask({ ...command, nextTask: undefined }),
    error => error?.code === 'KEY_CRM_VALIDATION_ERROR' &&
      /next_task_or_no_next_action_reason_required/.test(error.message)
  );
  assert.equal(pool.calls.length, 0);
});

test('CRM command replays a no-task interaction only when its explicit reason and audit are intact', async () => {
  const prior = {
    interaction_id: 'interaction-existing', task_id: null,
    contact_id: command.contactId, lead_id: command.leadId,
    channel: command.channel, direction: command.direction,
    outcome: 'Клиент самостоятельно вернётся после согласования',
    notes: command.notes, occurred_at: new Date(command.occurredAt),
    task_contact_id: null, task_lead_id: null, task_created_by: null,
    task_title: null, task_description: null, assigned_to: null,
    due_at: null, priority: null,
    interaction_audit_count: 1, task_audit_count: 0
  };
  const pool = mockPool({ priorInteraction: prior });
  const result = await createCrmRepository(pool).recordInteractionAndCreateTask({
    ...command, nextTask: undefined, outcome: undefined,
    noNextActionReason: 'Клиент самостоятельно вернётся после согласования'
  });
  assert.equal(result.duplicate, true);
  assert.equal(result.interactionId, 'interaction-existing');
  assert.equal(result.taskId, null);
  assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_interactions')), false);
  assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_tasks')), false);
});

test('UUID case variants normalize before actor and task-assignee comparison', async () => {
  const pool = mockPool();
  const repo = createCrmRepository(pool);
  const result = await repo.recordInteractionAndCreateTask({
    ...command,
    nextTask: { ...command.nextTask, assignedTo: command.actorId.toUpperCase() }
  });
  assert.equal(result.duplicate, false);
  const taskInsert = pool.calls.find(call => call.sql.includes('INSERT INTO key_tasks'));
  assert.equal(taskInsert.values[5], command.actorId, 'persisted assignee must use canonical lowercase UUID');
});

test('CRM idempotency key reuse with a different payload conflicts without writes', async () => {
  const pool = mockPool({
    priorInteraction: {
      interaction_id: 'interaction-existing',
      task_id: 'task-existing',
      contact_id: command.contactId,
      lead_id: command.leadId,
      channel: command.channel,
      direction: command.direction,
      outcome: command.outcome,
      notes: command.notes,
      occurred_at: new Date(command.occurredAt),
      task_contact_id: command.contactId,
      task_lead_id: command.leadId,
      task_created_by: command.actorId,
      task_title: command.nextTask.title,
      task_description: command.nextTask.description,
      assigned_to: command.nextTask.assignedTo,
      due_at: new Date(command.nextTask.dueAt),
      priority: command.nextTask.priority,
      interaction_audit_count: 1,
      task_audit_count: 1
    }
  });
  const repo = createCrmRepository(pool);
  await assert.rejects(
    repo.recordInteractionAndCreateTask({ ...command, outcome: 'different outcome' }),
    error => error?.code === 'KEY_CRM_IDEMPOTENCY_CONFLICT' && error.status === 409
  );
  const sql = pool.calls.map(call => call.sql);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_interactions')), false);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_tasks')), false);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_audit_events')), false);
  assert.ok(sql.includes('ROLLBACK'));
  assert.equal(sql.includes('COMMIT'), false);
});

test('CRM replay rejects persisted task/contact/lead/creator relationship drift', async () => {
  const base = {
    interaction_id: 'interaction-existing',
    task_id: 'task-existing',
    contact_id: command.contactId,
    lead_id: command.leadId,
    channel: command.channel,
    direction: command.direction,
    outcome: command.outcome,
    notes: command.notes,
    occurred_at: new Date(command.occurredAt),
    task_contact_id: command.contactId,
    task_lead_id: command.leadId,
    task_created_by: command.actorId,
    task_title: command.nextTask.title,
    task_description: command.nextTask.description,
    assigned_to: command.nextTask.assignedTo,
    due_at: new Date(command.nextTask.dueAt),
    priority: command.nextTask.priority,
    interaction_audit_count: 1,
    task_audit_count: 1
  };
  for (const drift of [
    { task_contact_id: 'c8b0d1e2-1234-4234-9234-123456789abc' },
    { task_lead_id: 'd8b0d1e2-1234-4234-9234-123456789abc' },
    { task_created_by: 'c8b0d1e2-1234-4234-9234-123456789abc' }
  ]) {
    const pool = mockPool({ priorInteraction: { ...base, ...drift } });
    const repo = createCrmRepository(pool);
    await assert.rejects(
      repo.recordInteractionAndCreateTask(command),
      error => error?.code === 'KEY_CRM_IDEMPOTENCY_CONFLICT' && error.status === 409
    );
    assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_interactions')), false);
    assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_tasks')), false);
    assert.ok(pool.calls.some(call => call.sql === 'ROLLBACK'));
  }
});

test('CRM replay audit verification is scoped to the exact interaction and task entities', async () => {
  const pool = mockPool({
    leadStatus: 'closed',
    priorInteraction: {
      interaction_id: 'interaction-existing',
      task_id: 'task-existing',
      contact_id: command.contactId,
      lead_id: command.leadId,
      channel: command.channel,
      direction: command.direction,
      outcome: command.outcome,
      notes: command.notes,
      occurred_at: new Date(command.occurredAt),
      task_contact_id: command.contactId,
      task_lead_id: command.leadId,
      task_created_by: command.actorId,
      task_title: command.nextTask.title,
      task_description: command.nextTask.description,
      assigned_to: command.nextTask.assignedTo,
      due_at: new Date(command.nextTask.dueAt),
      priority: command.nextTask.priority,
      interaction_audit_count: 1,
      task_audit_count: 1
    }
  });
  const repo = createCrmRepository(pool);
  const result = await repo.recordInteractionAndCreateTask(command);
  assert.equal(result.duplicate, true);
  const priorQuery = pool.calls.find(call => call.sql.includes('FROM key_interactions i'));
  assert.match(priorQuery.sql, /a\.entity_type='interaction' AND a\.entity_id=i\.id/);
  assert.match(priorQuery.sql, /a\.entity_type='task' AND a\.entity_id=t\.id/);
});

test('CRM idempotent replay requires exactly one audit event of each expected type', async () => {
  for (const priorInteraction of [
    { interaction_audit_count: 1, task_audit_count: 0 },
    { interaction_audit_count: 2, task_audit_count: 0 },
    { interaction_audit_count: 1, task_audit_count: 2 }
  ]) {
    const pool = mockPool({
      priorInteraction: {
        interaction_id: 'interaction-existing',
        task_id: 'task-existing',
        ...priorInteraction
      }
    });
    const repo = createCrmRepository(pool);
    await assert.rejects(
      repo.recordInteractionAndCreateTask(command),
      /idempotent_command_audit_incomplete/
    );
    const sql = pool.calls.map((call) => call.sql);
    assert.ok(sql.some((entry) => entry.includes('FROM key_interactions i')));
    assert.equal(sql.some((entry) => entry.includes('FROM key_contacts')), false,
      'a replay with an invalid audit pair must fail before further resource reads');
    assert.equal(sql.some((entry) => entry.includes('INSERT INTO key_interactions')), false);
    assert.equal(sql.some((entry) => entry.includes('INSERT INTO key_tasks')), false);
    assert.equal(sql.some((entry) => entry.includes('INSERT INTO key_audit_events')), false);
    assert.ok(sql.includes('ROLLBACK'));
    assert.equal(sql.includes('COMMIT'), false);
  }
});

test('CRM command rolls back interaction and task if either audit append fails', async () => {
  const pool = mockPool({ failAuditAt: 2 });
  const repo = createCrmRepository(pool);
  await assert.rejects(
    repo.recordInteractionAndCreateTask(command),
    /simulated_audit_insert_failure/
  );
  const sql = pool.calls.map((call) => call.sql);
  assert.ok(sql.some((entry) => entry.includes('INSERT INTO key_interactions')));
  assert.ok(sql.some((entry) => entry.includes('INSERT INTO key_tasks')));
  assert.equal(pool.auditCount, 2, 'the second audit append is attempted and fails');
  assert.ok(sql.includes('ROLLBACK'));
  assert.equal(sql.includes('COMMIT'), false, 'the transaction must not commit without both audit events');
});

test('CRM command rejects cross-user task assignment until delegation policy is approved', async () => {
  const pool = mockPool();
  const repo = createCrmRepository(pool);
  await assert.rejects(
    repo.recordInteractionAndCreateTask({
      ...command,
      nextTask: { ...command.nextTask, assignedTo: 'c8b0d1e2-1234-4234-9234-123456789abc' }
    }),
    error => error?.code === 'KEY_CRM_VALIDATION_ERROR' && /cross_user_task_assignment_not_approved/.test(error.message)
  );
  assert.equal(pool.calls.length, 0, 'cross-user task assignment is rejected before opening a transaction');
  assert.equal(pool.interactionCount, 0);
  assert.equal(pool.taskCount, 0);
});


test('CRM command rolls back the interaction if next-task insertion fails', async () => {
  const pool = mockPool({ failTask: true });
  const repo = createCrmRepository(pool);
  await assert.rejects(
    repo.recordInteractionAndCreateTask(command),
    /simulated_task_insert_failure/
  );
  const sql = pool.calls.map((call) => call.sql);
  assert.ok(sql.some((entry) => entry.includes('INSERT INTO key_interactions')));
  assert.ok(sql.includes('ROLLBACK'));
  assert.equal(pool.taskCount, 0);
});


test('phone identity normalization matches Russian 7/8/10-digit forms without collapsing unrelated formats', () => {
  assert.equal(normalizePhoneKey('+7 (900) 123-45-67'), '9001234567');
  assert.equal(normalizePhoneKey('8 900 123-45-67'), '9001234567');
  assert.equal(normalizePhoneKey('9001234567'), '9001234567');
  assert.equal(normalizePhoneKey(''), '');
  assert.equal(normalizePhoneKey('letters only'), '');
  assert.equal(normalizePhoneKey('12345'), '12345');
  assert.equal(normalizePhoneKey('+7 900 123-45-67 доб. 123'), '79001234567123');
  assert.equal(normalizePhoneKey('+1 900 123-45-67'), '19001234567');
});


test('Russian phone variants share one contact identity key', () => {
  const keys = ['+7 (900) 123-45-67', '8 900 123-45-67', '9001234567'].map(normalizePhoneKey);
  assert.deepEqual(keys, ['9001234567', '9001234567', '9001234567']);
});


test('CRM command rejects malformed resource UUIDs before opening a database connection', async () => {
  const pool = mockPool();
  const repo = createCrmRepository(pool);
  for (const invalid of [
    { contactId: 'not-a-uuid' },
    { actorId: 'not-a-uuid' },
    { leadId: 'not-a-uuid' },
    { nextTask: { ...command.nextTask, assignedTo: 'not-a-uuid' } }
  ]) {
    await assert.rejects(
      repo.recordInteractionAndCreateTask({ ...command, ...invalid }),
      (error) => error?.code === 'KEY_CRM_VALIDATION_ERROR'
    );
  }
  assert.equal(pool.calls.length, 0, 'invalid UUIDs must be rejected before database access');
});


function interactionHistoryPool({ leadOwnerId = command.actorId, active = true } = {}) {
  const calls = [];
  const client = {
    async query(sql, values = []) {
      const statement = String(sql);
      calls.push({ sql: statement, values });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(statement)) return { rowCount: null, rows: [] };
      if (statement.includes('FROM key_leads') && statement.includes('FOR SHARE')) {
        return { rowCount: 1, rows: [{ lead_id: values[0], responsible_user_id: leadOwnerId }] };
      }
      if (statement.includes('FROM key_users WHERE id=$1 AND active=true')) {
        return { rowCount: active ? 1 : 0, rows: active ? [{ id: values[0] }] : [] };
      }
      if (statement.includes('FROM key_interactions') && statement.includes('WHERE lead_id=$1')) {
        return {
          rowCount: 1,
          rows: [{
            id: 'd8b0d1e2-1234-4234-9234-123456789abc',
            channel: 'phone',
            direction: 'outbound',
            occurred_at: new Date('2026-10-21T12:00:00.000Z'),
            outcome: 'connected',
            notes: 'Discussed preferred property',
            created_at: new Date('2026-10-21T12:01:00.000Z')
          }]
        };
      }
      throw new Error('unexpected_interaction_history_query: ' + statement);
    },
    release() {}
  };
  return { calls, connect: async () => client };
}

test('interaction history reads lock and recheck the currently assigned active agent', async () => {
  const pool = interactionHistoryPool();
  const repo = createCrmRepository(pool);
  const items = await repo.listInteractionsForAssignedLead({
    leadId: command.leadId, actorId: command.actorId, limit: 20
  });
  assert.deepEqual(items, [{
    id: 'd8b0d1e2-1234-4234-9234-123456789abc',
    channel: 'phone',
    direction: 'outbound',
    occurredAt: new Date('2026-10-21T12:00:00.000Z'),
    outcome: 'connected',
    notes: 'Discussed preferred property',
    createdAt: new Date('2026-10-21T12:01:00.000Z')
  }]);
  assert.ok(pool.calls.some(call => call.sql.includes('FROM key_leads') && call.sql.includes('FOR SHARE')),
    'lead ownership must be locked while history is read');
  assert.ok(pool.calls.some(call => call.sql.includes('ORDER BY occurred_at DESC, id DESC')),
    'history must be returned newest first');
  assert.equal(pool.calls.at(-1).sql, 'COMMIT');
});

test('interaction history returns no data to a former assignee or inactive employee', async () => {
  const former = interactionHistoryPool({ leadOwnerId: 'c8b0d1e2-1234-4234-9234-123456789abc' });
  const formerItems = await createCrmRepository(former).listInteractionsForAssignedLead({
    leadId: command.leadId, actorId: command.actorId
  });
  assert.equal(formerItems, null);
  assert.equal(former.calls.some(call => call.sql.includes('FROM key_interactions')), false);
  assert.equal(former.calls.at(-1).sql, 'ROLLBACK');

  const inactive = interactionHistoryPool({ active: false });
  const inactiveItems = await createCrmRepository(inactive).listInteractionsForAssignedLead({
    leadId: command.leadId, actorId: command.actorId
  });
  assert.equal(inactiveItems, null);
  assert.equal(inactive.calls.some(call => call.sql.includes('FROM key_interactions')), false);
  assert.equal(inactive.calls.at(-1).sql, 'ROLLBACK');
});

test('interaction history rejects invalid limits before acquiring a database connection', async () => {
  let connections = 0;
  const repo = createCrmRepository({ connect: async () => { connections += 1; throw new Error('must_not_connect'); } });
  await assert.rejects(repo.listInteractionsForAssignedLead({
    leadId: command.leadId, actorId: command.actorId, limit: 101
  }), error => error?.code === 'KEY_CRM_VALIDATION_ERROR' && /invalid_interaction_limit/.test(error.message));
  assert.equal(connections, 0);
});

  
test('interaction history uses a stable compound cursor over occurred_at and id', async () => {
  const before = {
    occurredAt: '2026-10-21T12:00:00.000Z',
    interactionId: 'd8b0d1e2-1234-4234-9234-123456789abc'
  };
  const pool = interactionHistoryPool();
  await createCrmRepository(pool).listInteractionsForAssignedLead({
    leadId: command.leadId, actorId: command.actorId, limit: 20, before
  });
  const query = pool.calls.find(call => call.sql.includes('FROM key_interactions'));
  assert.match(query.sql, /\(occurred_at,\s*id\)\s*<\s*\(\$2::timestamptz,\s*\$3::uuid\)/);
  assert.deepEqual(query.values, [command.leadId, before.occurredAt, before.interactionId, 20]);
});

test('interaction history rejects malformed cursors before acquiring a database connection', async () => {
  let connections = 0;
  const repo = createCrmRepository({ connect: async () => { connections += 1; throw new Error('must_not_connect'); } });
  await assert.rejects(repo.listInteractionsForAssignedLead({
    leadId: command.leadId,
    actorId: command.actorId,
    before: { occurredAt: 'not-a-date', interactionId: 'not-a-uuid' }
  }), error => error?.code === 'KEY_CRM_VALIDATION_ERROR' && /invalid_interaction_cursor/.test(error.message));
  assert.equal(connections, 0);
});

function qualificationPool({ ownerId = command.actorId, status = 'pending', reason = '', leadExists = true, failAudit = false } = {}) {
  const calls = [];
  const state = { status, reason, auditCount: 0 };
  const client = {
    async query(sql, values = []) {
      const statement = String(sql);
      calls.push({ sql: statement, values });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(statement)) return { rowCount: null, rows: [] };
      if (statement.includes('FROM key_leads') && statement.includes('FOR UPDATE')) {
        return leadExists ? { rowCount: 1, rows: [{
          lead_id: values[0], responsible_user_id: ownerId,
          qualification_status: state.status, disqualification_reason: state.reason
        }] } : { rowCount: 0, rows: [] };
      }
      if (statement.includes('FROM key_users WHERE id=$1 AND active=true')) {
        return { rowCount: 1, rows: [{ id: values[0] }] };
      }
      if (statement.includes('UPDATE key_leads')) {
        state.status = values[1];
        state.reason = values[2];
        return { rowCount: 1, rows: [{
          lead_id: values[0], qualification_status: state.status,
          disqualification_reason: state.reason
        }] };
      }
      if (statement.includes('INSERT INTO key_audit_events')) {
        state.auditCount += 1;
        if (failAudit) throw new Error('simulated_qualification_audit_failure');
        return { rowCount: 1, rows: [] };
      }
      throw new Error('unexpected_qualification_sql: ' + statement);
    },
    release() {}
  };
  return { calls, state, connect: async () => client };
}

const qualificationCommand = {
  leadId: command.leadId,
  actorId: command.actorId,
  role: 'agent',
  qualificationStatus: 'disqualified',
  disqualificationReason: 'Запрос не соответствует профилю агентства',
  requestId: 'qualification-request-001'
};

test('lead qualification updates the assigned agent lead and appends an audit event atomically', async () => {
  const pool = qualificationPool();
  const result = await createCrmRepository(pool).updateLeadQualification(qualificationCommand);
  assert.deepEqual(result, {
    lead_id: command.leadId,
    qualification_status: 'disqualified',
    disqualification_reason: qualificationCommand.disqualificationReason,
    changed: true
  });
  const sql = pool.calls.map(call => call.sql);
  assert.equal(sql[0], 'BEGIN');
  assert.ok(sql.some(entry => entry.includes('FROM key_leads') && entry.includes('FOR UPDATE')));
  assert.ok(sql.some(entry => entry.includes('UPDATE key_leads')));
  assert.ok(sql.some(entry => entry.includes('INSERT INTO key_audit_events')));
  assert.equal(sql.at(-1), 'COMMIT');
  const audit = pool.calls.find(call => call.sql.includes('INSERT INTO key_audit_events'));
  assert.ok(audit.sql.includes("'lead.qualification_changed', $2, $3::uuid"));
  assert.equal(audit.values[1], 'lead');
  assert.equal(audit.values[2], command.leadId);
  assert.equal(audit.values[3], JSON.stringify({ qualificationStatus: 'pending', disqualificationReason: '' }));
  assert.equal(audit.values[4], JSON.stringify({
    qualificationStatus: 'disqualified',
    disqualificationReason: qualificationCommand.disqualificationReason
  }));
  assert.equal(audit.values[5], qualificationCommand.requestId);
});

test('lead qualification denies a former assignee before update or audit', async () => {
  const pool = qualificationPool({ ownerId: 'c8b0d1e2-1234-4234-9234-123456789abc' });
  const result = await createCrmRepository(pool).updateLeadQualification(qualificationCommand);
  assert.equal(result, null);
  const sql = pool.calls.map(call => call.sql);
  assert.ok(sql.some(entry => entry.includes('FOR UPDATE')));
  assert.equal(sql.some(entry => entry.includes('UPDATE key_leads')), false);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_audit_events')), false);
  assert.equal(sql.at(-1), 'ROLLBACK');
});

test('manager can correct qualification for an agency lead without changing operational status', async () => {
  const pool = qualificationPool({ ownerId: 'c8b0d1e2-1234-4234-9234-123456789abc', status: 'disqualified', reason: 'Wrong initial assessment' });
  const result = await createCrmRepository(pool).updateLeadQualification({
    ...qualificationCommand,
    role: 'manager',
    qualificationStatus: 'qualified',
    disqualificationReason: ''
  });
  assert.equal(result.qualification_status, 'qualified');
  assert.equal(result.disqualification_reason, '');
  assert.equal(result.changed, true);
  assert.ok(pool.calls.some(call => call.sql.includes('UPDATE key_leads') && call.sql.includes('qualification_status')));
  const update = pool.calls.find(call => call.sql.includes('UPDATE key_leads'));
  assert.ok(update.sql.includes('SET qualification_status=$2'));
  assert.equal(update.sql.includes(', status='), false,
    'qualification command must not mutate operational lead status');
});

test('lead qualification validates state and reason before acquiring a database connection', async () => {
  let connections = 0;
  const repo = createCrmRepository({ connect: async () => { connections += 1; throw new Error('must_not_connect'); } });
  for (const invalid of [
    { qualificationStatus: 'unknown', disqualificationReason: '' },
    { qualificationStatus: 'disqualified', disqualificationReason: '' },
    { qualificationStatus: 'qualified', disqualificationReason: 'stale reason' },
    { qualificationStatus: 'disqualified', disqualificationReason: 'x'.repeat(501) }
  ]) {
    await assert.rejects(repo.updateLeadQualification({ ...qualificationCommand, ...invalid }),
      error => error?.code === 'KEY_CRM_VALIDATION_ERROR');
  }
  assert.equal(connections, 0);
});

test('qualification audit failure rolls back the state change', async () => {
  const pool = qualificationPool({ failAudit: true });
  await assert.rejects(
    createCrmRepository(pool).updateLeadQualification(qualificationCommand),
    /simulated_qualification_audit_failure/
  );
  const sql = pool.calls.map(call => call.sql);
  assert.ok(sql.includes('ROLLBACK'));
  assert.equal(sql.includes('COMMIT'), false);
});

test('repeating the current qualification is a no-op and does not append another audit event', async () => {
  const pool = qualificationPool({
    status: 'disqualified',
    reason: qualificationCommand.disqualificationReason
  });
  const result = await createCrmRepository(pool).updateLeadQualification(qualificationCommand);
  assert.equal(result.changed, false);
  assert.equal(pool.state.auditCount, 0);
  assert.equal(pool.calls.some(call => call.sql.includes('UPDATE key_leads')), false);
});
