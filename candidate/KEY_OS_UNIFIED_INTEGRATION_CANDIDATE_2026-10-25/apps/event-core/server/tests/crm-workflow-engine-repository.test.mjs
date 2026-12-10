import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmWorkflowEngineRepository } from '../src/crm-workflow-engine-repository.mjs';

const principal = {
  userId: '11111111-1111-4111-8111-111111111111',
  role: 'manager',
  active: true
};
const workflowId = '22222222-2222-4222-8222-222222222222';
const validInput = overrides => ({
  name: ' New lead notification ',
  triggerEventType: 'lead.created.manual',
  actionType: 'notify_manager',
  notificationTitle: ' New lead ',
  notificationMessage: ' Check the lead ',
  enabled: true,
  conditions: { source: ' Avito ', minEventAgeMinutes: 5 },
  requestId: 'request-create-001',
  ...overrides
});
const row = (input, version = 1) => ({
  id: workflowId,
  name: input.name.trim(),
  trigger_event_type: input.triggerEventType,
  action_type: input.actionType,
  notification_title: input.notificationTitle.trim(),
  notification_message: input.notificationMessage.trim(),
  conditions: { source: 'Avito', minEventAgeMinutes: 5 },
  enabled: input.enabled,
  version,
  created_at: '2026-12-10T10:00:00.000Z',
  updated_at: '2026-12-10T10:00:00.000Z'
});

function createPool({ duplicate = false, existing = null, beforeVersion = 3, failOnAudit = false, failOnWorkflowInsert = false } = {}) {
  const calls = [];
  let stored = existing;
  let version = beforeVersion;
  const client = {
    async query(sql, values = []) {
      const normalized = sql.replace(/\s+/g, ' ').trim();
      calls.push({ sql: normalized, values });
      if (failOnAudit && normalized.startsWith('INSERT INTO key_audit_events')) throw new Error('audit_write_failed');
      if (failOnWorkflowInsert && normalized.startsWith('INSERT INTO key_crm_workflows')) throw new Error('postgres_write_failed');
      if (normalized === 'BEGIN' || normalized === 'COMMIT' || normalized === 'ROLLBACK') {
        return { rowCount: 0, rows: [] };
      }
      if (normalized.startsWith('INSERT INTO key_crm_workflows')) {
        if (duplicate) return { rowCount: 0, rows: [] };
        stored = row({
          name: values[0], triggerEventType: values[1], actionType: values[2],
          notificationTitle: values[3], notificationMessage: values[4], enabled: values[6]
        });
        stored.conditions = JSON.parse(values[5]);
        return { rowCount: 1, rows: [stored] };
      }
      if (normalized.startsWith('SELECT id,name,trigger_event_type')) {
        return { rowCount: stored ? 1 : 0, rows: stored ? [stored] : [] };
      }
      if (normalized.startsWith('INSERT INTO key_audit_events')) {
        return { rowCount: 1, rows: [] };
      }
      if (normalized.startsWith('SELECT * FROM key_crm_workflows')) {
        return { rowCount: 1, rows: [{
          id: workflowId, name: 'Old name', trigger_event_type: 'lead.created.manual',
          action_type: 'notify_manager', notification_title: 'Old title',
          notification_message: 'Old message', conditions: {}, enabled: true, version
        }] };
      }
      if (normalized.startsWith('UPDATE key_crm_workflows')) {
        version += 1;
        const updated = {
          ...row({
            name: values[1], triggerEventType: values[2], actionType: values[3],
            notificationTitle: values[4], notificationMessage: values[5], enabled: values[7]
          }, version),
          conditions: JSON.parse(values[6])
        };
        return { rowCount: 1, rows: [updated] };
      }
      throw new Error('unexpected_sql: ' + normalized);
    },
    release() {}
  };
  return {
    calls,
    client,
    pool: {
      async connect() { return client; },
      async query() { throw new Error('unexpected_pool_query'); }
    }
  };
}

test('create preserves legacy persistence shape and keeps requestId as idempotency key', async () => {
  const { pool, calls } = createPool();
  const result = await createCrmWorkflowEngineRepository(pool).create(principal, validInput());
  assert.equal(result.name, 'New lead notification');
  assert.equal(result.trigger_event_type, 'lead.created.manual');
  assert.deepEqual(result.conditions, { source: 'Avito', minEventAgeMinutes: 5 });
  const insert = calls.find(call => call.sql.startsWith('INSERT INTO key_crm_workflows'));
  assert.ok(insert);
  assert.equal(insert.values[8], 'request-create-001');
  assert.equal(insert.values[5], JSON.stringify({ source: 'Avito', minEventAgeMinutes: 5 }));
  assert.ok(calls.some(call => call.sql.startsWith('INSERT INTO key_audit_events')));
});

test('create returns the existing record for an identical idempotent request', async () => {
  const input = validInput();
  const { pool, calls } = createPool({ duplicate: true, existing: row(input) });
  const result = await createCrmWorkflowEngineRepository(pool).create(principal, input);
  assert.equal(result.duplicate, true);
  assert.equal(result.id, workflowId);
  assert.ok(calls.some(call => call.sql.startsWith('SELECT id,name,trigger_event_type')));
  assert.ok(!calls.some(call => call.sql.startsWith('INSERT INTO key_audit_events')));
});

test('create rejects a conflicting reuse of the idempotency key', async () => {
  const input = validInput();
  const { pool } = createPool({ duplicate: true, existing: row(input) });
  await assert.rejects(
    createCrmWorkflowEngineRepository(pool).create(principal, validInput({ notificationTitle: 'Different title' })),
    error => error.message === 'workflow_idempotency_conflict' && error.status === 409
  );
});

test('update increments the persisted version and writes the legacy audit event', async () => {
  const { pool, calls } = createPool({ beforeVersion: 3 });
  const result = await createCrmWorkflowEngineRepository(pool).update(
    principal, workflowId, validInput({ name: 'Updated workflow' })
  );
  assert.equal(result.version, 4);
  const update = calls.find(call => call.sql.startsWith('UPDATE key_crm_workflows'));
  assert.ok(update);
  assert.match(update.sql, /version=version\+1/);
  assert.ok(calls.some(call => call.sql.startsWith('INSERT INTO key_audit_events')));
});

test('repository rejects unsupported actions before opening a transaction', async () => {
  let connections = 0;
  const pool = {
    async connect() { connections += 1; throw new Error('must_not_connect'); },
    async query() { throw new Error('must_not_query'); }
  };
  await assert.rejects(
    createCrmWorkflowEngineRepository(pool).create(principal, validInput({ actionType: 'send_email' })),
    error => error.message === 'invalid_workflow_definition' && error.status === 400
  );
  assert.equal(connections, 0);
});


test('create returns a controlled conflict when an idempotency key has no visible record', async () => {
  const { pool, calls } = createPool({ duplicate: true, existing: null });
  await assert.rejects(
    createCrmWorkflowEngineRepository(pool).create(principal, validInput()),
    error => error.message === 'workflow_idempotency_record_missing' && error.status === 409
  );
  assert.ok(calls.some(call => call.sql === 'ROLLBACK'));
  assert.ok(!calls.some(call => call.sql === 'COMMIT'));
});

test('create rolls back the definition when the audit write fails', async () => {
  const { pool, calls } = createPool({ failOnAudit: true });
  await assert.rejects(
    createCrmWorkflowEngineRepository(pool).create(principal, validInput()),
    error => error.message === 'audit_write_failed'
  );
  assert.ok(calls.some(call => call.sql.startsWith('INSERT INTO key_crm_workflows')));
  assert.ok(calls.some(call => call.sql.startsWith('INSERT INTO key_audit_events')));
  assert.ok(calls.some(call => call.sql === 'ROLLBACK'));
  assert.ok(!calls.some(call => call.sql === 'COMMIT'));
});

test('create propagates PostgreSQL write errors and rolls back the transaction', async () => {
  const { pool, calls } = createPool({ failOnWorkflowInsert: true });
  await assert.rejects(
    createCrmWorkflowEngineRepository(pool).create(principal, validInput()),
    error => error.message === 'postgres_write_failed'
  );
  assert.ok(calls.some(call => call.sql === 'BEGIN'));
  assert.ok(calls.some(call => call.sql === 'ROLLBACK'));
  assert.ok(!calls.some(call => call.sql === 'COMMIT'));
});


test('update returns null and rolls back when the workflow does not exist', async () => {
  const { pool, calls } = createPool();
  const client = {
    async query(sql, values = []) {
      const normalized = sql.replace(/\\s+/g, ' ').trim();
      calls.push({ sql: normalized, values });
      if (normalized === 'BEGIN' || normalized === 'ROLLBACK') return { rowCount: 0, rows: [] };
      if (normalized.startsWith('SELECT * FROM key_crm_workflows')) return { rowCount: 0, rows: [] };
      throw new Error('unexpected_sql: ' + normalized);
    },
    release() {}
  };
  pool.connect = async () => client;
  const result = await createCrmWorkflowEngineRepository(pool).update(principal, workflowId, validInput());
  assert.equal(result, null);
  assert.ok(calls.some(call => call.sql === 'ROLLBACK'));
  assert.ok(!calls.some(call => call.sql === 'COMMIT'));
});

test('update rolls back when its audit write fails', async () => {
  const { pool, calls } = createPool({ failOnAudit: true, beforeVersion: 3 });
  await assert.rejects(
    createCrmWorkflowEngineRepository(pool).update(principal, workflowId, validInput()),
    error => error.message === 'audit_write_failed'
  );
  assert.ok(calls.some(call => call.sql.startsWith('UPDATE key_crm_workflows')));
  assert.ok(calls.some(call => call.sql.startsWith('INSERT INTO key_audit_events')));
  assert.ok(calls.some(call => call.sql === 'ROLLBACK'));
  assert.ok(!calls.some(call => call.sql === 'COMMIT'));
});
