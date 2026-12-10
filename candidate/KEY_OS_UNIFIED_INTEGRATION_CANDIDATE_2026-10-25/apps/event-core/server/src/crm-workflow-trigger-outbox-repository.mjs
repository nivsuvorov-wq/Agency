import {
  buildWorkflowTriggerOutboxEvent
} from './crm-workflow-trigger-outbox-contract.mjs';

const EVENT_ID = /^[1-9][0-9]{0,18}$/;
const MAX_BIGINT = '9223372036854775807';

function invalid(code) { const error = new TypeError(code); error.code = code; return error; }
function normalizeAuditId(value) {
  if (typeof value !== 'string' || !EVENT_ID.test(value) ||
      (value.length === MAX_BIGINT.length && value > MAX_BIGINT)) {
    throw invalid('invalid_workflow_outbox_audit_event_id');
  }
  return value;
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
      if (!transactionClient || typeof transactionClient.query !== 'function') {
        throw invalid('workflow_outbox_transaction_client_required');
      }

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

      const inserted = await transactionClient.query(
        `INSERT INTO key_workflow_trigger_outbox
           (source_event_id, event_type, entity_type, entity_id, occurred_at, payload, event_fingerprint)
         VALUES ($1::bigint, $2, $3, $4::uuid, $5::timestamptz, $6::jsonb, $7)
         ON CONFLICT (source_event_id) DO NOTHING
         RETURNING id, source_event_id::text AS source_event_id, delivery_status,
                   queue_job_id, event_fingerprint`,
        [id, event.eventType, event.entityType, event.entityId, event.occurredAt,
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
    }
  };
}
