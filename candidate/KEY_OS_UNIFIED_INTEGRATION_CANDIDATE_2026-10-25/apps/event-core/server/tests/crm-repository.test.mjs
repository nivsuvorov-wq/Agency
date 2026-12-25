import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmRepository } from '../src/crm-repository.mjs';
import { normalizePhoneKey } from '../src/repository.mjs';

function mockPool({ failTask = false, failAuditAt = 0, priorInteraction = null,
  leadOwnerId = 'b8b0d1e2-1234-4234-9234-123456789abc', leadExists = true, calendarEvent = null } = {}) {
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
      if (String(sql).includes('FROM key_calendar_events') && String(sql).includes('FOR UPDATE')) {
        return { rowCount: calendarEvent ? 1 : 0, rows: calendarEvent ? [calendarEvent] : [] };
      }
      if (String(sql).includes('SELECT clock_timestamp() AS now')) {
        return { rowCount: 1, rows: [{ now: new Date('2026-12-14T12:00:00.000Z') }] };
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


test('held showing feedback binds the exact completed showing and creates the next task atomically', async () => {
  const calendarEventId = 'd8b0d1e2-1234-4234-9234-123456789abc';
  const pool = mockPool({
    calendarEvent: {
      id: calendarEventId, lead_id: command.leadId, contact_id: command.contactId,
      event_purpose: 'showing', status: 'completed', attendance_result: 'held',
      ends_at: new Date('2026-12-14T11:00:00.000Z'), responsible_agent_id: command.actorId
    }
  });
  const repo = createCrmRepository(pool);
  const result = await repo.recordInteractionAndCreateTask({
    ...command, channel: 'meeting', outcome: 'interested', calendarEventId
  });
  assert.equal(result.duplicate, false);
  const eventLock = pool.calls.find(call => call.sql.includes('FROM key_calendar_events') && call.sql.includes('FOR UPDATE'));
  assert.deepEqual(eventLock.values, [calendarEventId, command.leadId, command.contactId]);
  const insert = pool.calls.find(call => call.sql.includes('INSERT INTO key_interactions'));
  assert.match(insert.sql, /calendar_event_id/);
  assert.equal(insert.values[9], calendarEventId);
  assert.equal(pool.calls.at(-1).sql, 'COMMIT');
});

test('held showing feedback is denied unless the exact showing is completed, held, ended and assigned to actor', async () => {
  const calendarEventId = 'd8b0d1e2-1234-4234-9234-123456789abc';
  for (const override of [
    { event_purpose: 'meeting' },
    { status: 'scheduled' },
    { attendance_result: 'buyer_no_show' },
    { responsible_agent_id: 'c8b0d1e2-1234-4234-9234-123456789abc' },
    { ends_at: new Date('2026-12-14T13:00:00.000Z') }
  ]) {
    const pool = mockPool({
      calendarEvent: {
        id: calendarEventId, lead_id: command.leadId, contact_id: command.contactId,
        event_purpose: 'showing', status: 'completed', attendance_result: 'held',
        ends_at: new Date('2026-12-14T11:00:00.000Z'), responsible_agent_id: command.actorId,
        ...override
      }
    });
    const repo = createCrmRepository(pool);
    await assert.rejects(
      repo.recordInteractionAndCreateTask({ ...command, channel: 'meeting', outcome: 'interested', calendarEventId }),
      error => error?.code === 'KEY_CRM_PERMISSION_DENIED'
    );
    assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_interactions')), false);
    assert.ok(pool.calls.some(call => call.sql === 'ROLLBACK'));
  }
});

test('showing feedback accepts only the constrained buyer reaction vocabulary', async () => {
  const repo = createCrmRepository(mockPool());
  await assert.rejects(
    repo.recordInteractionAndCreateTask({ ...command, calendarEventId: 'd8b0d1e2-1234-4234-9234-123456789abc', channel: 'meeting', outcome: 'free-form' }),
    error => error?.code === 'KEY_CRM_VALIDATION_ERROR' && error.message === 'invalid_showing_feedback_outcome'
  );
});


test('held showing feedback exact replay includes the same calendar event identity', async () => {
  const calendarEventId = 'd8b0d1e2-1234-4234-9234-123456789abc';
  const feedbackCommand = { ...command, channel: 'meeting', outcome: 'interested', calendarEventId };
  const priorInteraction = {
    interaction_id: 'interaction-existing', task_id: 'task-existing',
    contact_id: command.contactId, lead_id: command.leadId, channel: 'meeting',
    direction: command.direction, outcome: 'interested', notes: command.notes,
    calendar_event_id: calendarEventId, occurred_at: new Date(command.occurredAt),
    task_contact_id: command.contactId, task_lead_id: command.leadId,
    task_created_by: command.actorId, task_title: command.nextTask.title,
    task_description: command.nextTask.description, assigned_to: command.nextTask.assignedTo,
    due_at: new Date(command.nextTask.dueAt), priority: command.nextTask.priority,
    interaction_audit_count: 1, task_audit_count: 1
  };
  const pool = mockPool({
    calendarEvent: {
      id: calendarEventId, lead_id: command.leadId, contact_id: command.contactId,
      event_purpose: 'showing', status: 'completed', attendance_result: 'held',
      ends_at: new Date('2026-12-14T11:00:00.000Z'), responsible_agent_id: command.actorId
    },
    priorInteraction
  });
  const result = await createCrmRepository(pool).recordInteractionAndCreateTask(feedbackCommand);
  assert.equal(result.duplicate, true);
  assert.equal(result.interactionId, 'interaction-existing');
  assert.equal(result.taskId, 'task-existing');
  assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_interactions')), false);
  assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_tasks')), false);
});
