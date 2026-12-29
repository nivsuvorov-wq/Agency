import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorkflowTriggerOutboxRepository } from '../src/crm-workflow-trigger-outbox-repository.mjs';

const auditRow = {
  id: '9223372036854775807',
  event_type: 'lead.created.manual',
  entity_type: 'lead',
  entity_id: '11111111-1111-4111-8111-111111111111',
  occurred_at: new Date('2026-12-10T10:00:00.000Z'),
  after_state: { source: 'Avito', status: 'new' }
};
function fakeClient({ audit = auditRow, existing = null, insertRow = null } = {}) {
  const calls = [];
  return {
    calls,
    release() {},
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.includes('INSERT INTO key_workflow_trigger_outbox')) {
        return insertRow ? { rowCount: 1, rows: [insertRow] } : { rowCount: 0, rows: [] };
      }
      if (sql.includes('FROM key_audit_event_runtime_projection')) return { rowCount: audit ? 1 : 0, rows: audit ? [audit] : [] };
      if (sql.includes('FROM key_workflow_trigger_outbox')) return { rowCount: existing ? 1 : 0, rows: existing ? [existing] : [] };
      throw new Error('unexpected_sql');
    }
  };
}
test('requires caller transaction client; never falls back to pool', async () => {
  const repo = createWorkflowTriggerOutboxRepository();
  await assert.rejects(repo.appendFromAuditEvent({ auditEventId: '1' }), e => e.code === 'workflow_outbox_transaction_client_required');
});
test('preserves PostgreSQL BIGINT source ID as decimal string', async () => {
  const client = fakeClient({ insertRow: { id: 'outbox-id', source_event_id: auditRow.id, delivery_status: 'pending', queue_job_id: null, event_fingerprint: 'a'.repeat(64) } });
  const result = await createWorkflowTriggerOutboxRepository().appendFromAuditEvent({ auditEventId: auditRow.id, transactionClient: client });
  assert.equal(result.created, true);
  assert.equal(client.calls[0].params[0], auditRow.id);
});
test('derives occurrence fields and minimal payload from canonical audit row', async () => {
  const client = fakeClient({ insertRow: { id: 'outbox-id', source_event_id: auditRow.id, delivery_status: 'pending', queue_job_id: null, event_fingerprint: 'a'.repeat(64) } });
  await createWorkflowTriggerOutboxRepository().appendFromAuditEvent({ auditEventId: auditRow.id, transactionClient: client });
  const insert = client.calls.find(x => x.sql.includes('INSERT INTO key_workflow_trigger_outbox'));
  assert.equal(insert.params[1], 'lead.created.manual');
  assert.equal(insert.params[2], 'lead');
  assert.deepEqual(JSON.parse(insert.params[4]), { source: 'Avito', status: 'new' });
});
test('rejects source audit event not found', async () => {
  const client = fakeClient({ audit: null });
  await assert.rejects(createWorkflowTriggerOutboxRepository().appendFromAuditEvent({ auditEventId: '1', transactionClient: client }), e => e.code === 'workflow_outbox_source_audit_event_not_found');
});
test('rejects non-trigger audit events instead of copying every audit row', async () => {
  const client = fakeClient({ audit: { ...auditRow, event_type: 'task.reassigned' } });
  await assert.rejects(createWorkflowTriggerOutboxRepository().appendFromAuditEvent({ auditEventId: '1', transactionClient: client }), e => e.code === 'unsupported_workflow_trigger_type');
});
test('idempotent duplicate returns existing row only when fingerprint matches', async () => {
  const client = fakeClient({ existing: { id: 'outbox-id', source_event_id: auditRow.id, delivery_status: 'pending', queue_job_id: null, event_fingerprint: 'placeholder' } });
  const eventClient = fakeClient({ insertRow: { id: 'seed-outbox', source_event_id: auditRow.id, delivery_status: 'pending', queue_job_id: null, event_fingerprint: 'seed' } });
  const repo = createWorkflowTriggerOutboxRepository();
  const seed = await repo.appendFromAuditEvent({ auditEventId: auditRow.id, transactionClient: eventClient });
  const fingerprint = eventClient.calls.find(x => x.sql.includes('INSERT INTO key_workflow_trigger_outbox')).params[5];
  client.calls.length = 0;
  client.query = async (sql, params) => {
    client.calls.push({ sql, params });
    if (sql.includes('INSERT INTO key_workflow_trigger_outbox')) return { rowCount: 0, rows: [] };
    if (sql.includes('FROM key_audit_event_runtime_projection')) return { rowCount: 1, rows: [auditRow] };
    if (sql.includes('FROM key_workflow_trigger_outbox')) return { rowCount: 1, rows: [{ ...client.existing, event_fingerprint: fingerprint }] };
    throw new Error('unexpected_sql');
  };
  client.existing = { id: 'outbox-id', source_event_id: auditRow.id, delivery_status: 'pending', queue_job_id: null };
  const duplicate = await repo.appendFromAuditEvent({ auditEventId: auditRow.id, transactionClient: client });
  assert.equal(duplicate.created, false);
  assert.equal(duplicate.outbox.event_fingerprint, fingerprint);
});
test('rejects mismatched duplicate fingerprint', async () => {
  const client = fakeClient({ existing: { id: 'outbox-id', source_event_id: auditRow.id, delivery_status: 'pending', queue_job_id: null, event_fingerprint: 'b'.repeat(64) } });
  await assert.rejects(createWorkflowTriggerOutboxRepository().appendFromAuditEvent({ auditEventId: auditRow.id, transactionClient: client }), e => e.code === 'workflow_outbox_idempotency_conflict');
});
test('rejects malformed or out-of-range BIGINT IDs', async () => {
  const repo = createWorkflowTriggerOutboxRepository();
  for (const id of ['0', '-1', '01', '9223372036854775808', 42]) {
    await assert.rejects(repo.appendFromAuditEvent({ auditEventId: id, transactionClient: fakeClient() }), e => e.code === 'invalid_workflow_outbox_audit_event_id');
  }
});

test('enqueues pending outbox events through existing queue repository and same transaction client', async () => {
  const { buildWorkflowTriggerOutboxEvent } = await import('../src/crm-workflow-trigger-outbox-contract.mjs');
  const event = buildWorkflowTriggerOutboxEvent({
    sourceKind: 'audit_event', sourceEventId: '42', eventType: 'lead.created.manual',
    entityType: 'lead', entityId: auditRow.entity_id,
    occurredAt: '2026-12-10T10:00:00.000Z', afterState: auditRow.after_state
  });
  const calls = [];
  const tx = { release() {}, async query(sql, params) {
    calls.push({ sql, params });
    if (sql.includes('FROM key_workflow_trigger_outbox') && sql.includes('FOR UPDATE SKIP LOCKED')) {
      return { rowCount: 1, rows: [{
        id: '22222222-2222-4222-8222-222222222222', source_event_id: '42', event_schema_version: 1,
        event_type: 'lead.created.manual', entity_type: 'lead', entity_id: auditRow.entity_id,
        occurred_at: new Date('2026-12-10T10:00:00.000Z'), payload: auditRow.after_state,
        event_fingerprint: event.eventFingerprint
      }] };
    }
    if (sql.includes('UPDATE key_workflow_trigger_outbox')) return { rowCount: 1, rows: [{ id: params[0], queue_job_id: params[1], delivery_status: 'enqueued' }] };
    throw new Error('unexpected_sql');
  }};
  let enqueueArgs;
  const queueRepository = { async enqueue(args) {
    enqueueArgs = args;
    return { created: true, job: { id: '33333333-3333-4333-8333-333333333333' } };
  }};
  const result = await createWorkflowTriggerOutboxRepository().enqueuePending({ transactionClient: tx, queueRepository, limit: 5 });
  assert.equal(result.enqueued, 1);
  assert.equal(enqueueArgs.queryable, tx);
  assert.equal(enqueueArgs.jobType, 'crm.workflow.trigger.dispatch.v1');
  assert.equal(enqueueArgs.idempotencyKey, 'workflow-trigger:audit_event:42');
  assert.equal(calls.some(call => call.sql.includes('FOR UPDATE SKIP LOCKED')), true);
  assert.equal(calls.some(call => call.sql.includes("delivery_status = 'enqueued'")), true);
});
test('rolls back by propagating queue failure before delivery marker update', async () => {
  const { buildWorkflowTriggerOutboxEvent } = await import('../src/crm-workflow-trigger-outbox-contract.mjs');
  const event = buildWorkflowTriggerOutboxEvent({
    sourceKind: 'audit_event', sourceEventId: '42', eventType: 'lead.created.manual',
    entityType: 'lead', entityId: auditRow.entity_id,
    occurredAt: '2026-12-10T10:00:00.000Z', afterState: auditRow.after_state
  });
  const calls = [];
  const tx = { release() {}, async query(sql) {
    calls.push(sql);
    if (sql.includes('FOR UPDATE SKIP LOCKED')) return { rowCount: 1, rows: [{
      id: '22222222-2222-4222-8222-222222222222', source_event_id: '42', event_schema_version: 1,
      event_type: 'lead.created.manual', entity_type: 'lead', entity_id: auditRow.entity_id,
      occurred_at: new Date('2026-12-10T10:00:00.000Z'), payload: auditRow.after_state,
      event_fingerprint: event.eventFingerprint
    }] };
    throw new Error('delivery_marker_must_not_be_written');
  }};
  await assert.rejects(createWorkflowTriggerOutboxRepository().enqueuePending({
    transactionClient: tx, queueRepository: { enqueue: async () => { throw new Error('queue_unavailable'); } }
  }), /queue_unavailable/);
  assert.equal(calls.some(sql => sql.includes('UPDATE key_workflow_trigger_outbox')), false);
});
test('rejects a tampered pending event before queue insertion', async () => {
  const tx = { release() {}, async query(sql) {
    if (sql.includes('FOR UPDATE SKIP LOCKED')) return { rowCount: 1, rows: [{
      id: '22222222-2222-4222-8222-222222222222', source_event_id: '42', event_schema_version: 1,
      event_type: 'lead.created.manual', entity_type: 'lead', entity_id: auditRow.entity_id,
      occurred_at: new Date('2026-12-10T10:00:00.000Z'), payload: { status: 'tampered' },
      event_fingerprint: 'a'.repeat(64)
    }] };
    throw new Error('unexpected_sql');
  }};
  let enqueueCalled = false;
  await assert.rejects(createWorkflowTriggerOutboxRepository().enqueuePending({
    transactionClient: tx, queueRepository: { enqueue: async () => { enqueueCalled = true; } }
  }), e => e.code === 'workflow_outbox_event_fingerprint_mismatch');
  assert.equal(enqueueCalled, false);
});
test('rejects invalid dispatch batch bounds', async () => {
  const repo = createWorkflowTriggerOutboxRepository();
  await assert.rejects(repo.enqueuePending({ transactionClient: fakeClient(), queueRepository: { enqueue() {} }, limit: 51 }),
    e => e.code === 'invalid_workflow_outbox_batch_limit');
});

test('re-reads canonical persisted audit row before outbox insert', async () => {
  const client = fakeClient({ insertRow: {
    id: '22222222-2222-4222-8222-222222222222', source_event_id: auditRow.id,
    delivery_status: 'pending', queue_job_id: null, event_fingerprint: 'a'.repeat(64)
  }});
  const result = await createWorkflowTriggerOutboxRepository().appendAuditOccurrence({
    auditEvent: {
      id: auditRow.id, event_type: auditRow.event_type, entity_type: auditRow.entity_type,
      entity_id: auditRow.entity_id, occurred_at: auditRow.occurred_at, after_state: auditRow.after_state
    },
    transactionClient: client
  });
  assert.equal(result.created, true);
  const auditRead = client.calls.find(call => call.sql.includes('FROM key_audit_event_runtime_projection'));
  assert.ok(auditRead.sql.includes("to_char(occurred_at AT TIME ZONE 'UTC'"),
    'fingerprint timestamp must originate from a canonical UTC database representation');
  const insert = client.calls.find(call => call.sql.includes('INSERT INTO key_workflow_trigger_outbox'));
  assert.ok(insert.sql.includes('SELECT a.id, a.event_type, a.entity_type, a.entity_id, a.occurred_at, a.after_state'));
  assert.ok(insert.sql.includes('AND a.after_state = $5::jsonb'));
  assert.equal(insert.params.length, 6);
});

test('rejects oversized audit payload before inserting outbox row', async () => {
  const client = fakeClient({ audit: {
    ...auditRow, after_state: { description: 'x'.repeat(40000) }
  }});
  await assert.rejects(
    createWorkflowTriggerOutboxRepository().appendFromAuditEvent({ auditEventId: auditRow.id, transactionClient: client }),
    e => e.code === 'workflow_trigger_queue_payload_too_large'
  );
  assert.equal(client.calls.some(call => call.sql.includes('INSERT INTO key_workflow_trigger_outbox')), false);
});

test('appendAuditOccurrence rejects numeric source IDs rather than coercing them', async () => {
  await assert.rejects(
    createWorkflowTriggerOutboxRepository().appendAuditOccurrence({
      auditEvent: { ...auditRow, id: 42 },
      transactionClient: fakeClient()
    }),
    e => e.code === 'invalid_workflow_outbox_audit_event_id'
  );
});

test('fails closed on an unsupported persisted outbox event schema version', async () => {
  const tx = { release() {}, async query(sql) {
    if (sql.includes('FOR UPDATE SKIP LOCKED')) return { rowCount: 1, rows: [{
      id: '22222222-2222-4222-8222-222222222222', source_event_id: '42',
      event_schema_version: 2, event_type: 'lead.created.manual', entity_type: 'lead',
      entity_id: auditRow.entity_id, occurred_at: auditRow.occurred_at,
      payload: auditRow.after_state, event_fingerprint: 'a'.repeat(64)
    }] };
    throw new Error('unexpected_sql');
  }};
  let enqueueCalled = false;
  await assert.rejects(createWorkflowTriggerOutboxRepository().enqueuePending({
    transactionClient: tx, queueRepository: { enqueue: async () => { enqueueCalled = true; } }
  }), e => e.code === 'unsupported_workflow_outbox_event_schema_version');
  assert.equal(enqueueCalled, false);
});
