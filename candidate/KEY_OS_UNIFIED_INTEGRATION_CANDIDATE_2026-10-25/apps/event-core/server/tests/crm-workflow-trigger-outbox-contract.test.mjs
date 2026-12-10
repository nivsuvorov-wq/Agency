import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorkflowTriggerOutboxEvent,
  buildWorkflowTriggerOutboxDispatchCommand,
  WORKFLOW_TRIGGER_OUTBOX_JOB_TYPE
} from '../src/crm-workflow-trigger-outbox-contract.mjs';

const ROW_ID = '22222222-2222-4222-8222-222222222222';
const eventInput = (overrides = {}) => ({
  sourceKind: 'audit_event',
  sourceEventId: '42',
  eventType: 'lead.created.manual',
  entityType: 'lead',
  entityId: '11111111-1111-4111-8111-111111111111',
  occurredAt: '2026-12-10T10:00:00.000Z',
  afterState: { source: 'Avito', status: 'new' },
  ...overrides
});

test('builds immutable outbox event from canonical trigger occurrence', () => {
  const event = buildWorkflowTriggerOutboxEvent(eventInput());
  assert.equal(event.occurrenceId, 'audit_event:42');
  assert.match(event.eventFingerprint, /^[a-f0-9]{64}$/);
  assert.ok(Object.isFrozen(event));
});
test('event fingerprint is stable regardless of JSON object key order', () => {
  const a = buildWorkflowTriggerOutboxEvent(eventInput({ afterState: { source: 'Avito', status: 'new' } }));
  const b = buildWorkflowTriggerOutboxEvent(eventInput({ afterState: { status: 'new', source: 'Avito' } }));
  assert.equal(a.eventFingerprint, b.eventFingerprint);
});
test('different occurrence payloads have different fingerprints', () => {
  const a = buildWorkflowTriggerOutboxEvent(eventInput());
  const b = buildWorkflowTriggerOutboxEvent(eventInput({ afterState: { source: 'Site' } }));
  assert.notEqual(a.eventFingerprint, b.eventFingerprint);
});
test('dispatch command targets the existing queue with deterministic idempotency', () => {
  const event = buildWorkflowTriggerOutboxEvent(eventInput());
  const command = buildWorkflowTriggerOutboxDispatchCommand({ outboxRowId: ROW_ID, event });
  assert.equal(command.queue.jobType, WORKFLOW_TRIGGER_OUTBOX_JOB_TYPE);
  assert.equal(command.queue.idempotencyKey, 'workflow-trigger:audit_event:42');
  assert.equal(command.queue.payload.occurrenceId, event.occurrenceId);
});
test('dispatch command keeps queue payload bound to immutable fingerprint', () => {
  const event = buildWorkflowTriggerOutboxEvent(eventInput());
  const command = buildWorkflowTriggerOutboxDispatchCommand({ outboxRowId: ROW_ID, event });
  assert.equal(command.queue.payload.eventFingerprint, event.eventFingerprint);
});
test('dispatch transaction enqueues queue job and marks outbox in one transaction', () => {
  const command = buildWorkflowTriggerOutboxDispatchCommand({ outboxRowId: ROW_ID, event: buildWorkflowTriggerOutboxEvent(eventInput()) });
  assert.ok(command.transactionSteps.includes('enqueue_existing_background_job_with_same_transaction_queryable'));
  assert.ok(command.transactionSteps.includes('mark_outbox_row_enqueued_with_job_id'));
  assert.equal(command.transactionSteps.at(-1), 'commit');
});
test('rejects invalid outbox row identity', () => {
  assert.throws(() => buildWorkflowTriggerOutboxDispatchCommand({ outboxRowId: 'bad', event: buildWorkflowTriggerOutboxEvent(eventInput()) }), e => e.code === 'invalid_workflow_outbox_row_id');
});
test('rejects unsupported dispatch envelope fields', () => {
  assert.throws(() => buildWorkflowTriggerOutboxDispatchCommand({ outboxRowId: ROW_ID, event: buildWorkflowTriggerOutboxEvent(eventInput()), workerId: 'caller' }), e => e.code === 'unsupported_workflow_outbox_dispatch_field');
});
test('rejects event fingerprint tampering', () => {
  const event = { ...buildWorkflowTriggerOutboxEvent(eventInput()), eventFingerprint: 'a'.repeat(64) };
  assert.throws(() => buildWorkflowTriggerOutboxDispatchCommand({ outboxRowId: ROW_ID, event }), e => e.code === 'workflow_outbox_event_fingerprint_mismatch');
});
test('rejects queue payloads larger than the existing queue limit', () => {
  const event = buildWorkflowTriggerOutboxEvent(eventInput({ afterState: { description: 'x'.repeat(40000) } }));
  assert.throws(() => buildWorkflowTriggerOutboxDispatchCommand({ outboxRowId: ROW_ID, event }), e => e.code === 'workflow_trigger_queue_payload_too_large');
});
test('rejects an unsupported trigger before producing an outbox event', () => {
  assert.throws(() => buildWorkflowTriggerOutboxEvent(eventInput({ eventType: 'lead.deleted' })), e => e.code === 'unsupported_workflow_trigger_type');
});
test('does not expose caller-controlled queue type or idempotency key', () => {
  const command = buildWorkflowTriggerOutboxDispatchCommand({ outboxRowId: ROW_ID, event: buildWorkflowTriggerOutboxEvent(eventInput()) });
  assert.equal(command.queue.jobType, 'crm.workflow.trigger.dispatch.v1');
  assert.equal(command.queue.idempotencyKey, 'workflow-trigger:audit_event:42');
});
