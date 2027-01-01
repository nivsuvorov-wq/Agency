import { createHash } from 'node:crypto';
import { normalizeWorkflowTriggerOccurrence } from './crm-workflow-trigger-dispatch-contract.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const JOB_TYPE = 'crm.workflow.trigger.dispatch.v1';
const MAX_QUEUE_PAYLOAD_BYTES = 32768;

function invalid(code) { const error = new TypeError(code); error.code = code; return error; }
function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}
function sha256(value) { return createHash('sha256').update(value, 'utf8').digest('hex'); }

/**
 * Builds the immutable logical outbox event from a canonical Event Core
 * occurrence. The caller must persist it in the same DB transaction as the
 * domain mutation and audit event; this function performs no I/O.
 */
export function buildWorkflowTriggerOutboxEvent(input) {
  const occurrence = normalizeWorkflowTriggerOccurrence(input);
  const canonicalOccurrence = stableJson(occurrence);
  return Object.freeze({
    schemaVersion: 1,
    occurrenceId: occurrence.occurrenceId,
    sourceKind: occurrence.sourceKind,
    sourceEventId: occurrence.sourceEventId,
    eventType: occurrence.eventType,
    entityType: occurrence.entityType,
    entityId: occurrence.entityId,
    occurredAt: occurrence.occurredAt,
    eventFingerprint: sha256(canonicalOccurrence),
    occurrence
  });
}

/**
 * Produces a declarative, transaction-bound delivery command. The existing
 * background-job repository must receive the same transaction queryable.
 * Queue insertion and the outbox delivery marker therefore commit or roll
 * back together; no second queue or independent delivery lease is introduced.
 */
export function buildWorkflowTriggerOutboxDispatchCommand(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('invalid_workflow_outbox_dispatch');
  const allowed = new Set(['outboxRowId', 'event']);
  if (Object.keys(input).some(key => !allowed.has(key))) throw invalid('unsupported_workflow_outbox_dispatch_field');
  if (typeof input.outboxRowId !== 'string' || !UUID.test(input.outboxRowId)) throw invalid('invalid_workflow_outbox_row_id');
  const event = input.event;
  if (!event || event.schemaVersion !== 1 || typeof event.occurrenceId !== 'string' ||
      typeof event.eventFingerprint !== 'string' || !/^[a-f0-9]{64}$/.test(event.eventFingerprint)) {
    throw invalid('invalid_workflow_outbox_event');
  }
  const sourceOccurrence = event.occurrence;
  if (!sourceOccurrence || typeof sourceOccurrence !== 'object' || Array.isArray(sourceOccurrence)) {
    throw invalid('invalid_workflow_outbox_event');
  }
  // The canonical occurrence includes derived schemaVersion/occurrenceId fields.
  // Re-project only the original input contract before normalizing it again.
  const normalized = buildWorkflowTriggerOutboxEvent({
    sourceKind: sourceOccurrence.sourceKind,
    sourceEventId: sourceOccurrence.sourceEventId,
    eventType: sourceOccurrence.eventType,
    entityType: sourceOccurrence.entityType,
    entityId: sourceOccurrence.entityId,
    occurredAt: sourceOccurrence.occurredAt,
    afterState: sourceOccurrence.afterState
  });
  if (normalized.occurrenceId !== event.occurrenceId || normalized.eventFingerprint !== event.eventFingerprint) {
    throw invalid('workflow_outbox_event_fingerprint_mismatch');
  }
  const payload = {
    schemaVersion: 1,
    occurrenceId: normalized.occurrenceId,
    eventFingerprint: normalized.eventFingerprint,
    occurrence: normalized.occurrence
  };
  if (Buffer.byteLength(JSON.stringify(payload), 'utf8') > MAX_QUEUE_PAYLOAD_BYTES) {
    throw invalid('workflow_trigger_queue_payload_too_large');
  }
  return Object.freeze({
    outboxRowId: input.outboxRowId.toLowerCase(),
    occurrenceId: normalized.occurrenceId,
    eventFingerprint: normalized.eventFingerprint,
    queue: Object.freeze({
      jobType: JOB_TYPE,
      payloadVersion: 1,
      idempotencyKey: `workflow-trigger:${normalized.occurrenceId}`,
      payload: Object.freeze(payload)
    }),
    transactionSteps: Object.freeze([
      'lock_pending_outbox_row',
      'verify_immutable_event_fingerprint',
      'enqueue_existing_background_job_with_same_transaction_queryable',
      'verify_idempotent_queue_payload_on_conflict',
      'mark_outbox_row_enqueued_with_job_id',
      'commit'
    ])
  });
}

export const WORKFLOW_TRIGGER_OUTBOX_JOB_TYPE = JOB_TYPE;
