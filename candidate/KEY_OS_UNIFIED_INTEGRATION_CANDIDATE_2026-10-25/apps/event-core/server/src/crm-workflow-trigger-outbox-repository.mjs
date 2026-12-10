import {
  buildWorkflowTriggerOutboxEvent,
  buildWorkflowTriggerOutboxDispatchCommand
} from './crm-workflow-trigger-outbox-contract.mjs';

const EVENT_ID = /^[1-9][0-9]{0,18}$/;
const MAX_BIGINT = '9223372036854775807';

function invalid(code) { const error = new TypeError(code); error.code = code; return error; }
function assertTransactionClient(value) {
  if (!value || typeof value.query !== 'function' || typeof value.release !== 'function') {
    throw invalid('workflow_outbox_transaction_client_required');
  }
  return value;
}
function normalizeAuditId(value) {
  if (typeof value !== 'string' || !EVENT_ID.test(value) ||
      (value.length === MAX_BIGINT.length && value > MAX_BIGINT)) {
    throw invalid('invalid_workflow_outbox_audit_event_id');
  }
  return value;
}
function assertQueuePayloadSize(event) {
  const payload = {
    schemaVersion: 1,
    occurrenceId: event.occurrenceId,
    eventFingerprint: event.eventFingerprint,
    occurrence: event.occurrence
  };
  if (Buffer.byteLength(JSON.stringify(payload), 'utf8') > 32768) {
    throw invalid('workflow_trigger_queue_payload_too_large');
  }
}

/**
 * Persists one outbox occurrence derived from the canonical audit row.
 * transactionClient MUST be the same PostgreSQL client/transaction that
 * inserted the domain mutation and audit event. No pool fallback is allowed.
 */
export function createWorkflowTriggerOutboxRepository() {
  return {
    async appendFromAuditEvent({ auditEventId, transactionClient }) {
      const id = normalizeAuditId(auditEventId);
      assertTransactionClient(transactionClient);

      const audit = await transactionClient.query(
        `SELECT id::text AS id, event_type, entity_type, entity_id::text AS entity_id,
                occurred_at, after_state
         FROM key_audit_events
         WHERE id = $1::bigint`,
        [id]
      );
      if (!audit.rowCount) throw invalid('workflow_outbox_source_audit_event_not_found');
      const row = audit.rows[0];
      const event = buildWorkflowTriggerOutboxEvent({
        sourceKind: 'audit_event',
        sourceEventId: row.id,
        eventType: row.event_type,
        entityType: row.entity_type,
        entityId: row.entity_id,
        occurredAt: row.occurred_at instanceof Date ? row.occurred_at.toISOString() : row.occurred_at,
        afterState: row.after_state ?? {}
      });
      assertQueuePayloadSize(event);

      const inserted = await transactionClient.query(
        `INSERT INTO key_workflow_trigger_outbox
           (source_event_id, event_type, entity_type, entity_id, occurred_at, payload, event_fingerprint)
         SELECT a.id, a.event_type, a.entity_type, a.entity_id, a.occurred_at, a.after_state, $6
         FROM key_audit_events a
         WHERE a.id = $1::bigint
           AND a.event_type = $2
           AND a.entity_type = $3
           AND a.entity_id = $4::uuid
           AND a.after_state = $5::jsonb
         ON CONFLICT (source_event_id) DO NOTHING
         RETURNING id, source_event_id::text AS source_event_id, delivery_status,
                   queue_job_id, event_fingerprint`,
        [id, event.eventType, event.entityType, event.entityId,
          JSON.stringify(event.occurrence.afterState), event.eventFingerprint]
      );
      if (inserted.rowCount === 1) return { created: true, outbox: inserted.rows[0] };

      const existing = await transactionClient.query(
        `SELECT id, source_event_id::text AS source_event_id, delivery_status,
                queue_job_id, event_fingerprint
         FROM key_workflow_trigger_outbox
         WHERE source_event_id = $1::bigint`,
        [id]
      );
      const prior = existing.rows[0];
      if (!prior || prior.event_fingerprint !== event.eventFingerprint) {
        throw invalid('workflow_outbox_idempotency_conflict');
      }
      return { created: false, outbox: prior };
    },


    /**
     * Appends from the exact RETURNING projection of the audit INSERT. The
     * INSERT...SELECT equality predicate proves the supplied envelope matches
     * the persisted immutable audit row; no second source of event data exists.
     */
    async appendAuditOccurrence({ auditEvent, transactionClient }) {
      if (!transactionClient || typeof transactionClient.query !== 'function') {
        throw invalid('workflow_outbox_transaction_client_required');
      }
      if (!auditEvent || typeof auditEvent !== 'object') throw invalid('invalid_workflow_outbox_audit_event');
      const id = normalizeAuditId(String(auditEvent.id ?? ''));
      const event = buildWorkflowTriggerOutboxEvent({
        sourceKind: 'audit_event',
        sourceEventId: id,
        eventType: auditEvent.event_type,
        entityType: auditEvent.entity_type,
        entityId: auditEvent.entity_id,
        occurredAt: auditEvent.occurred_at instanceof Date ? auditEvent.occurred_at.toISOString() : auditEvent.occurred_at,
        afterState: auditEvent.after_state ?? {}
      });
      assertQueuePayloadSize(event);
      const inserted = await transactionClient.query(
        `INSERT INTO key_workflow_trigger_outbox
           (source_event_id, event_type, entity_type, entity_id, occurred_at, payload, event_fingerprint)
         SELECT a.id, a.event_type, a.entity_type, a.entity_id, a.occurred_at, a.after_state, $6
         FROM key_audit_events a
         WHERE a.id = $1::bigint
           AND a.event_type = $2
           AND a.entity_type = $3
           AND a.entity_id = $4::uuid
           AND a.after_state = $5::jsonb
         ON CONFLICT (source_event_id) DO NOTHING
         RETURNING id, source_event_id::text AS source_event_id, delivery_status,
                   queue_job_id, event_fingerprint`,
        [id, event.eventType, event.entityType, event.entityId,
          JSON.stringify(event.occurrence.afterState), event.eventFingerprint]
      );
      if (inserted.rowCount === 1) return { created: true, outbox: inserted.rows[0] };
      const existing = await transactionClient.query(
        `SELECT id, source_event_id::text AS source_event_id, delivery_status,
                queue_job_id, event_fingerprint
         FROM key_workflow_trigger_outbox
         WHERE source_event_id = $1::bigint`,
        [id]
      );
      const prior = existing.rows[0];
      if (!prior || prior.event_fingerprint !== event.eventFingerprint) {
        throw invalid('workflow_outbox_source_audit_mismatch_or_idempotency_conflict');
      }
      return { created: false, outbox: prior };
    },

    /**
     * Enqueues a bounded batch through the existing background-job repository.
     * Caller owns BEGIN/COMMIT and MUST pass the same transaction client to
     * both this method and queueRepository.enqueue().
     */
    async enqueuePending({ transactionClient, queueRepository, limit = 20 }) {
      if (!transactionClient || typeof transactionClient.query !== 'function') {
        throw invalid('workflow_outbox_transaction_client_required');
      }
      if (!queueRepository || typeof queueRepository.enqueue !== 'function') {
        throw invalid('workflow_outbox_queue_repository_required');
      }
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
        throw invalid('invalid_workflow_outbox_batch_limit');
      }
      const pending = await transactionClient.query(
        `SELECT id::text AS id, source_event_id::text AS source_event_id,
                event_type, entity_type, entity_id::text AS entity_id,
                occurred_at, payload, event_fingerprint
         FROM key_workflow_trigger_outbox
         WHERE delivery_status = 'pending'
         ORDER BY created_at ASC, id ASC
         LIMIT $1
         FOR UPDATE SKIP LOCKED`,
        [limit]
      );
      const results = [];
      for (const row of pending.rows) {
        const event = buildWorkflowTriggerOutboxEvent({
          sourceKind: 'audit_event',
          sourceEventId: row.source_event_id,
          eventType: row.event_type,
          entityType: row.entity_type,
          entityId: row.entity_id,
          occurredAt: row.occurred_at instanceof Date ? row.occurred_at.toISOString() : row.occurred_at,
          afterState: row.payload ?? {}
        });
        if (event.eventFingerprint !== row.event_fingerprint) {
          throw invalid('workflow_outbox_event_fingerprint_mismatch');
        }
        const command = buildWorkflowTriggerOutboxDispatchCommand({
          outboxRowId: row.id,
          event
        });
        const queued = await queueRepository.enqueue({
          jobType: command.queue.jobType,
          payload: command.queue.payload,
          payloadVersion: command.queue.payloadVersion,
          idempotencyKey: command.queue.idempotencyKey,
          queryable: transactionClient
        });
        const marked = await transactionClient.query(
          `UPDATE key_workflow_trigger_outbox
           SET delivery_status = 'enqueued', queue_job_id = $2::uuid, enqueued_at = now()
           WHERE id = $1::uuid AND delivery_status = 'pending'
           RETURNING id, queue_job_id, delivery_status`,
          [row.id, queued.job.id]
        );
        if (marked.rowCount !== 1) throw invalid('workflow_outbox_delivery_state_conflict');
        results.push({ outboxId: row.id, queueJobId: queued.job.id, queueCreated: queued.created });
      }
      return { scanned: pending.rowCount, enqueued: results.length, deliveries: results };
    }
  };
}
