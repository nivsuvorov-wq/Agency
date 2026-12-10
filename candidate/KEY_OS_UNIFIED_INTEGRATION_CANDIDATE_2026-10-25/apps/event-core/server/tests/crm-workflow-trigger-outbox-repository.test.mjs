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
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.includes('FROM key_audit_events')) return { rowCount: audit ? 1 : 0, rows: audit ? [audit] : [] };
      if (sql.includes('INSERT INTO key_workflow_trigger_outbox')) {
        return insertRow ? { rowCount: 1, rows: [insertRow] } : { rowCount: 0, rows: [] };
      }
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
  assert.deepEqual(JSON.parse(insert.params[5]), { source: 'Avito', status: 'new' });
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
  const eventClient = fakeClient();
  const repo = createWorkflowTriggerOutboxRepository();
  const seed = await repo.appendFromAuditEvent({ auditEventId: auditRow.id, transactionClient: eventClient });
  const fingerprint = eventClient.calls.find(x => x.sql.includes('INSERT INTO key_workflow_trigger_outbox')).params[6];
  client.calls.length = 0;
  client.query = async (sql, params) => {
    client.calls.push({ sql, params });
    if (sql.includes('FROM key_audit_events')) return { rowCount: 1, rows: [auditRow] };
    if (sql.includes('INSERT INTO key_workflow_trigger_outbox')) return { rowCount: 0, rows: [] };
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
