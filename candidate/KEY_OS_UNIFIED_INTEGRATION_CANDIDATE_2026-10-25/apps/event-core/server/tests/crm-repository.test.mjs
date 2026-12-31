import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmRepository } from '../src/crm-repository.mjs';
import { normalizePhoneKey } from '../src/repository.mjs';

function mockPool({ failTask = false, failAuditAt = 0, priorInteraction = null,
  leadOwnerId = 'b8b0d1e2-1234-4234-9234-123456789abc', leadExists = true, actorActive = true, showingEvent = null, linkedEventInteraction = null } = {}) {
  const calls = [];
  let interactionCount = 0;
  let taskCount = 0;
  let auditCount = 0;
  const client = {
    async query(sql, values = []) {
      calls.push({ sql: String(sql), values });
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rowCount: null, rows: [] };
      if (String(sql).includes('pg_advisory_xact_lock')) return { rowCount: 1, rows: [] };
      if (String(sql).includes('FROM key_calendar_events') && String(sql).includes('FOR UPDATE')) {
        return { rowCount: showingEvent ? 1 : 0, rows: showingEvent ? [showingEvent] : [] };
      }
      if (String(sql).includes('FROM key_interactions WHERE calendar_event_id=$1::uuid FOR UPDATE')) {
        return { rowCount: linkedEventInteraction ? 1 : 0, rows: linkedEventInteraction ? [linkedEventInteraction] : [] };
      }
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
          rows: leadExists ? [{ lead_id: values[0], responsible_user_id: leadOwnerId }] : []
        };
      }
      if (String(sql).includes('FROM key_users WHERE id=$1 AND active=true FOR SHARE')) {
        return { rowCount: actorActive ? 1 : 0, rows: actorActive ? [{ id: values[0] }] : [] };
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

test('interaction replay after lead reassignment is denied before prior receipt lookup', async () => {
  const pool = mockPool({
    leadOwnerId: 'c8b0d1e2-1234-4234-9234-123456789abc',
    priorInteraction: {
      interaction_id: 'interaction-existing',
      task_id: 'task-existing'
    }
  });
  const repo = createCrmRepository(pool);
  await assert.rejects(
    repo.recordInteractionAndCreateTask(command),
    error => error?.code === 'KEY_CRM_PERMISSION_DENIED' && error.status === 403
  );
  const sql = pool.calls.map(call => call.sql);
  assert.ok(sql.some(entry => entry.includes('FROM key_leads') && entry.includes('FOR UPDATE')));
  assert.equal(sql.some(entry => entry.includes('FROM key_interactions i')), false,
    'former owner must not retrieve an interaction replay result after reassignment');
  assert.equal(sql.some(entry => entry.includes('FROM key_contacts')), false);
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

test('CRM command rejects an inactive employee before lead lookup, replay lookup or writes', async () => {
  const pool = mockPool({ actorActive: false });
  const repo = createCrmRepository(pool);
  await assert.rejects(
    repo.recordInteractionAndCreateTask(command),
    error => error?.code === 'KEY_CRM_PERMISSION_DENIED' && error.status === 403
  );
  const sql = pool.calls.map(call => call.sql);
  assert.ok(sql.some(entry => entry.includes('FROM key_users') && entry.includes('FOR SHARE')));
  assert.equal(sql.some(entry => entry.includes('FROM key_leads')), false);
  assert.equal(sql.some(entry => entry.includes('FROM key_interactions i')), false);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_interactions')), false);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_tasks')), false);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_audit_events')), false);
});

test('CRM command creates interaction and next task inside one transaction', async () => {
  const pool = mockPool();
  const repo = createCrmRepository(pool);
  const result = await repo.recordInteractionAndCreateTask(command);
  assert.equal(result.duplicate, false);
  assert.equal(result.interactionId, 'interaction-1');
  assert.equal(result.taskId, 'task-1');
  const sql = pool.calls.map((call) => call.sql);
  const replayLookup = pool.calls.find(call => call.sql.includes('FROM key_interactions i'));
  assert.match(replayLookup.sql, /NULL::uuid AS calendar_event_id/, 'legacy interaction commands must not require calendar migration 037');
  assert.equal(sql[0], 'BEGIN');
  const interactionInsert = pool.calls.find(call => call.sql.includes('INSERT INTO key_interactions'));
  assert.ok(interactionInsert);
  assert.doesNotMatch(interactionInsert.sql, /calendar_event_id/, 'legacy commands must not require calendar migration 037');
  assert.ok(sql.some((entry) => entry.includes('INSERT INTO key_tasks')));
  assert.equal(sql.filter((entry) => entry.includes('INSERT INTO key_audit_events')).length, 2);
  assert.equal(sql.at(-1), 'COMMIT');
  const actorLockIndex = sql.findIndex(entry => entry.includes('FROM key_users') && entry.includes('FOR SHARE'));
  const leadLockIndex = sql.findIndex(entry => entry.includes('FROM key_leads') && entry.includes('FOR UPDATE'));
  const contactLockIndex = sql.findIndex(entry => entry.includes('FROM key_contacts WHERE id=$1 FOR UPDATE'));
  assert.ok(actorLockIndex > 0 && leadLockIndex > actorLockIndex,
    'active actor must be locked before domain rows and replay lookup');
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
  assert.match(priorQuery.sql, /key_crm_interaction_replay_audit_counts/);
  assert.match(priorQuery.sql, /i\.actor_id, i\.idempotency_key, i\.id, t\.id/);
  assert.doesNotMatch(priorQuery.sql, /key_audit_event_runtime_projection|key_audit_events|after_state/);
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


test('manager lead activity projection is scoped and allowlists event families and fields', async () => {
  const calls = [];
  const pool = {
    async query(sql, values) {
      calls.push({ sql: String(sql), values });
      return { rows: [{ event_id: 'audit:1', event_type: 'interaction.recorded', title: 'Взаимодействие зафиксировано', channel: 'phone', direction: 'outbound', outcome: 'connected', task_status: null, occurred_at: '2026-12-26T10:00:00.000Z', actor_name: 'Manager' }] };
    }
  };
  const repository = createCrmRepository(pool);
  const manager = { userId: 'c8b0d1e2-1234-4234-9234-123456789abc', role: 'manager', active: true };
  const items = await repository.listLeadInteractionsForManager(manager, 'b8b0d1e2-1234-4234-9234-123456789abc', { limit: 25 });
  assert.equal(items.length, 1);
  assert.deepEqual(Object.keys(items[0]).sort(), ['actor_name', 'channel', 'direction', 'event_id', 'event_type', 'occurred_at', 'outcome', 'task_status', 'title']);
  assert.equal(Object.hasOwn(items[0], 'notes'), false);
  assert.deepEqual(calls[0].values, [manager.userId, 'b8b0d1e2-1234-4234-9234-123456789abc', 25]);
  assert.doesNotMatch(calls[0].sql, /i\.notes|u\.email|after_state->>?'(?:notes|title|description)'/);
  assert.match(calls[0].sql, /key_crm_lead_activity_events/);
  assert.doesNotMatch(calls[0].sql, /key_audit_event_runtime_projection|after_state|key_interactions|key_users/);
  assert.doesNotMatch(calls[0].sql, /FROM\s+key_audit_events\b/);
  for (const event of ['interaction.recorded','task.created','task.reassigned','task.status_changed','lead.assigned','lead.reassigned']) {
    assert.ok(calls[0].sql.includes(event), 'query includes '+event);
  }
  assert.match(calls[0].sql, /ORDER BY activity\.occurred_at DESC, activity\.id DESC/);
  await assert.rejects(
    repository.listLeadInteractionsForManager({ userId: manager.userId, role: 'admin', active: true }, 'b8b0d1e2-1234-4234-9234-123456789abc'),
    error => error.status === 403
  );
});

test('lead relation read keeps D-07 agent scope and excludes task summaries from managers', async () => {
  const leadId = 'b8b0d1e2-1234-4234-9234-123456789abc';
  const managerCalls = [];
  const managerPool = {
    async query(sql, values) {
      managerCalls.push({ sql: String(sql), values });
      return { rows: [{ lead_id: values[0], contact_id: values[2] === 'agent' ? 'f8b0d1e2-1234-4234-9234-123456789abc' : null, contact_name: null, contact_phone: null, contact_email: null, tasks: [] }] };
    }
  };
  const managerRepository = createCrmRepository(managerPool);
  const manager = { userId: 'c8b0d1e2-1234-4234-9234-123456789abc', role: 'manager', active: true };
  const managerItem = await managerRepository.listLeadRelations(manager, leadId);
  assert.equal(managerItem.contact_id, null, 'manager lead relations must not expose the linked contact identifier');
  assert.equal(managerItem.contact_name, null);
  assert.match(managerCalls[0].sql, /CASE WHEN \$3='agent' THEN l\.contact_id ELSE NULL END AS contact_id/);
  assert.equal(managerItem.contact_phone, null);
  assert.equal(managerItem.contact_email, null);
  assert.deepEqual(managerItem.tasks, []);
  assert.match(managerCalls[0].sql, /WHERE l\.lead_id=\$1::uuid\s+AND \(\$3='manager' OR l\.responsible_user_id=\$2::uuid\)/);
  assert.match(managerCalls[0].sql, /WHERE t\.lead_id=l\.lead_id AND \$3='agent' AND \(t\.assigned_to=\$2::uuid OR l\.responsible_user_id=\$2::uuid\)/);
  assert.doesNotMatch(managerCalls[0].sql, /\$3='manager' OR t\.assigned_to/);
  assert.match(managerCalls[0].sql, /key_contact_identity_roots roots/);
  assert.match(managerCalls[0].sql, /key_contact_identity_point_values phone_points/);
  assert.match(managerCalls[0].sql, /key_contact_identity_point_values email_points/);
  assert.deepEqual(managerCalls[0].values, [leadId, manager.userId, 'manager']);

  const agentCalls = [];
  const agentPool = {
    async query(sql, values) {
      agentCalls.push({ sql: String(sql), values });
      return { rows: [{ lead_id: values[0], contact_id: 'f8b0d1e2-1234-4234-9234-123456789abc', contact_name: 'Agent contact', contact_phone: '+79001234567', contact_email: 'agent-contact@example.test', tasks: [{ id: 'task-1', task_type: 'follow_up', status: 'open' }] }] };
    }
  };
  const agentRepository = createCrmRepository(agentPool);
  const agent = { userId: 'a8b0d1e2-1234-4234-9234-123456789abc', role: 'agent', active: true };
  const agentItem = await agentRepository.listLeadRelations(agent, leadId);
  assert.equal(agentItem.tasks.length, 1);
  assert.equal(agentItem.tasks[0].task_type, 'follow_up');
  assert.equal(Object.hasOwn(agentItem.tasks[0], 'title'), false, 'agent lead relations must not expose free-text task titles');
  assert.match(agentCalls[0].sql, /'task_type', 'follow_up'/);
  assert.doesNotMatch(agentCalls[0].sql, /t\.title/);
  assert.match(agentCalls[0].sql, /WHERE t\.lead_id=l\.lead_id AND \$3='agent' AND \(t\.assigned_to=\$2::uuid OR l\.responsible_user_id=\$2::uuid\)/);
  assert.deepEqual(agentCalls[0].values, [leadId, agent.userId, 'agent']);

  await assert.rejects(
    managerRepository.listLeadRelations({ userId: manager.userId, role: 'admin', active: true }, leadId),
    error => error.status === 403
  );
});


test('manager activity uses a fixed-purpose lead-scoped audit function', async () => {
  const managerId = 'b8b0d1e2-1234-4234-9234-123456789abc';
  const leadId = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const calls = [];
  const pool = {
    async query(sql, values) {
      calls.push({ sql: String(sql), values });
      return { rowCount: 0, rows: [] };
    }
  };
  const repository = createCrmRepository(pool);
  await repository.listLeadInteractionsForManager(
    { userId: managerId, role: 'manager', active: true }, leadId, { limit: 25 }
  );
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /key_crm_lead_activity_events/);
  assert.doesNotMatch(calls[0].sql, /key_audit_event_runtime_projection|after_state/);
  assert.deepEqual(calls[0].values, [managerId, leadId, 25]);
  await assert.rejects(
    repository.listLeadInteractionsForManager(
      { userId: managerId, role: 'agent', active: true }, leadId
    ),
    /manager_activity_read_required/
  );
  assert.equal(calls.length, 1, 'unauthorized principal must not reach the database function');
});


const showingEventId = 'd8b0d1e2-1234-4234-9234-123456789abc';
const showingEvent = {
  id: showingEventId,
  lead_id: command.leadId,
  contact_id: command.contactId,
  event_purpose: 'showing',
  status: 'completed',
  attendance_result: 'held',
  responsible_agent_id: command.actorId,
  window_ended: true
};

test('held showing follow-up links the interaction to its event and creates the next task atomically', async () => {
  const pool = mockPool({ showingEvent });
  const repo = createCrmRepository(pool);
  const result = await repo.recordInteractionAndCreateTask({
    ...command, calendarEventId: showingEventId, channel: 'meeting', direction: 'outbound',
    outcome: 'Client wants to compare two apartments'
  });
  assert.equal(result.duplicate, false);
  const sql = pool.calls.map(call => call.sql);
  const leadLock = sql.findIndex(entry => entry.includes('FROM key_leads') && entry.includes('FOR UPDATE'));
  const eventLock = sql.findIndex(entry => entry.includes('FROM key_calendar_events') && entry.includes('FOR UPDATE'));
  const priorLookup = sql.findIndex(entry => entry.includes('FROM key_interactions i'));
  const contactLock = sql.findIndex(entry => entry.includes('FROM key_contacts WHERE id=$1 FOR UPDATE'));
  assert.ok(leadLock > 0 && eventLock > leadLock && priorLookup > eventLock && contactLock > priorLookup,
    'lock order must be lead → showing → replay receipt → contact');
  const insert = pool.calls.find(call => call.sql.includes('INSERT INTO key_interactions'));
  assert.ok(insert.sql.includes('calendar_event_id'));
  assert.equal(insert.values.includes(showingEventId), true);
  const audit = pool.calls.filter(call => call.sql.includes('INSERT INTO key_audit_events'));
  assert.equal(audit.length, 2);
  assert.ok(audit[0].values[2].includes(showingEventId));
  assert.ok(audit[0].values[2].includes('calendarEventId'));
  assert.equal(pool.calls.at(-1).sql, 'COMMIT');
});

test('held showing follow-up rejects a non-held, mismatched or unended event before writes', async () => {
  const base = { ...showingEvent };
  for (const invalidEvent of [
    { ...base, attendance_result: 'buyer_no_show' },
    { ...base, status: 'scheduled' },
    { ...base, lead_id: 'e8b0d1e2-1234-4234-9234-123456789abc' },
    { ...base, contact_id: 'e8b0d1e2-1234-4234-9234-123456789abc' },
    { ...base, responsible_agent_id: 'e8b0d1e2-1234-4234-9234-123456789abc' },
    { ...base, window_ended: false }
  ]) {
    const pool = mockPool({ showingEvent: invalidEvent });
    const repo = createCrmRepository(pool);
    await assert.rejects(repo.recordInteractionAndCreateTask({
      ...command, calendarEventId: showingEventId, channel: 'meeting', outcome: 'Held showing follow-up'
    }));
    const sql = pool.calls.map(call => call.sql);
    assert.equal(sql.some(entry => entry.includes('INSERT INTO key_interactions')), false);
    assert.equal(sql.some(entry => entry.includes('INSERT INTO key_tasks')), false);
    assert.ok(sql.includes('ROLLBACK'));
  }
});

test('a showing cannot receive a second interaction and follow-up under a different idempotency key', async () => {
  const pool = mockPool({
    showingEvent,
    linkedEventInteraction: { id: 'interaction-existing', actor_id: command.actorId, idempotency_key: 'another-key' }
  });
  const repo = createCrmRepository(pool);
  await assert.rejects(repo.recordInteractionAndCreateTask({
    ...command, calendarEventId: showingEventId, channel: 'meeting', outcome: 'Another follow-up'
  }), error => error?.status === 409 && /calendar_event_followup_already_recorded/.test(error.message));
  const sql = pool.calls.map(call => call.sql);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_interactions')), false);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_tasks')), false);
  assert.ok(sql.includes('ROLLBACK'));
});
