import { createHash } from 'node:crypto';
import { normalizeWorkflowTriggerOccurrence, buildWorkflowTriggerDispatchCommand } from './crm-workflow-trigger-dispatch-contract.mjs';
import { createBackgroundJobRepository } from './background-job-repository.mjs';
import { WORKFLOW_EXECUTION_JOB_TYPE } from './crm-workflow-execution-repository-contract.mjs';

function invalid(code) { const error = new TypeError(code); error.code = code; return error; }
function assertQueryable(value, code) {
  if (!value || typeof value.query !== 'function') throw invalid(code);
  return value;
}
function deterministicUuid(hex) {
  const bytes = Buffer.from(hex.slice(0, 32), 'hex');
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const value = bytes.toString('hex');
  return `${value.slice(0,8)}-${value.slice(8,12)}-${value.slice(12,16)}-${value.slice(16,20)}-${value.slice(20)}`;
}
function mapExecution(row, created) {
  return Object.freeze({
    created,
    executionId: row.id,
    executionKey: row.execution_key,
    workflowId: row.workflow_id,
    workflowVersionId: row.workflow_version_id,
    workflowVersion: row.workflow_version,
    triggerOccurrenceId: row.trigger_occurrence_id,
    triggerEventType: row.trigger_event_type,
    activationRevision: Number(row.activation_revision),
    plan: row.plan,
    planFingerprint: row.plan_fingerprint,
    status: row.status,
    revision: Number(row.revision),
    initialJobId: row.initial_job_id,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at
  });
}

/**
 * Persists one logical trigger execution and its initial queue handoff.
 * Caller owns BEGIN/COMMIT; every write uses the supplied transactionClient.
 * This repository creates durable queued records only; it does not run jobs.
 */
export function createWorkflowExecutionRepository(pool, { workflowVersionRepository, backgroundJobRepository } = {}) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('workflow_execution_repository_queryable_required');
  if (!workflowVersionRepository || typeof workflowVersionRepository.getVersionById !== 'function') {
    throw new TypeError('workflow_execution_version_repository_required');
  }
  const queue = backgroundJobRepository || createBackgroundJobRepository(pool);

  return {
    async createExecutionAndEnqueue(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('invalid_workflow_execution_create_input');
      const allowed = new Set(['workflowId','occurrence','transactionClient','priority','maxAttempts']);
      if (Object.keys(input).some(key => !allowed.has(key))) throw invalid('unsupported_workflow_execution_create_field');
      const db = assertQueryable(input.transactionClient, 'workflow_execution_transaction_client_required');
      if (typeof input.workflowId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.workflowId)) {
        throw invalid('invalid_workflow_id');
      }
      const workflowId = input.workflowId.toLowerCase();
      const requested = normalizeWorkflowTriggerOccurrence(input.occurrence);

      // Read the canonical audit row; never trust a caller-provided event snapshot.
      const source = await db.query(
        `SELECT id, actor_id, event_type, entity_type, entity_id, after_state, occurred_at
         FROM key_audit_events WHERE id=$1::bigint FOR SHARE`,
        [requested.sourceEventId]
      );
      if (!source.rowCount) throw invalid('workflow_trigger_source_event_not_found');
      const event = source.rows[0];
      if (event.event_type !== requested.eventType || event.entity_type !== requested.entityType ||
          String(event.entity_id).toLowerCase() !== requested.entityId) {
        throw invalid('workflow_trigger_source_event_mismatch');
      }
      if (!event.actor_id) throw invalid('workflow_trigger_source_actor_missing');
      const occurrence = normalizeWorkflowTriggerOccurrence({
        sourceKind: 'audit_event',
        sourceEventId: String(event.id),
        eventType: event.event_type,
        entityType: event.entity_type,
        entityId: event.entity_id,
        occurredAt: event.occurred_at instanceof Date ? event.occurred_at.toISOString() : event.occurred_at,
        afterState: event.after_state || {}
      });

      // Lock the current activation projection. An activation switch cannot race
      // between version selection and the durable execution insert.
      const active = await db.query(
        `SELECT s.active_workflow_version_id, s.activation_revision
         FROM key_crm_workflow_activation_state s
         WHERE s.workflow_id=$1::uuid
         FOR SHARE`,
        [workflowId]
      );
      if (!active.rowCount || !active.rows[0].active_workflow_version_id) {
        throw invalid('workflow_not_active');
      }
      const activation = active.rows[0];
      const activationRevision = Number(activation.activation_revision);
      if (!Number.isSafeInteger(activationRevision) || activationRevision < 1) {
        throw invalid('workflow_activation_revision_unreadable');
      }
      const version = await workflowVersionRepository.getVersionById({
        workflowVersionId: activation.active_workflow_version_id,
        queryable: db
      });
      if (!version || version.artifact.workflowId !== workflowId) throw invalid('workflow_activation_version_integrity_failure');
      const resolution = {
        status: 'selected',
        workflowId,
        workflowVersionId: activation.active_workflow_version_id,
        workflowVersion: version.versionNumber,
        artifact: version.artifact
      };
      const provisional = buildWorkflowTriggerDispatchCommand({
        occurrence,
        activationResolution: resolution,
        executionId: deterministicUuid(createHash('sha256').update(
          `${workflowId}\\0${activation.active_workflow_version_id}\\0${occurrence.occurrenceId}`, 'utf8'
        ).digest('hex'))
      });
      if (!provisional.dispatchable) throw invalid('workflow_trigger_not_dispatchable');
      const execution = provisional.execution;
      const queueCommand = {
        jobType: WORKFLOW_EXECUTION_JOB_TYPE,
        payload: {
          schemaVersion: 1,
          executionId: execution.executionId,
          executionKey: execution.executionKey,
          workflowVersionId: execution.workflowVersionId,
          planFingerprint: execution.plan.planFingerprint
        },
        payloadVersion: 1,
        priority: input.priority ?? 0,
        maxAttempts: input.maxAttempts ?? 5,
        idempotencyKey: execution.executionKey,
        correlationId: null,
        queryable: db
      };
      const queued = await queue.enqueue(queueCommand);
      if (!queued?.job?.id) throw invalid('workflow_execution_queue_handoff_failed');

      const inserted = await db.query(
        `INSERT INTO key_crm_workflow_executions
           (id, execution_key, workflow_id, workflow_version_id, workflow_version,
            source_event_id, trigger_occurrence_id, trigger_event_type,
            activation_revision, plan, plan_fingerprint, source_snapshot,
            initial_job_id, created_by)
         VALUES ($1::uuid,$2,$3::uuid,$4::uuid,$5,$6::bigint,$7,$8,$9,
                 $10::jsonb,$11,$12::jsonb,$13::uuid,$14::uuid)
         ON CONFLICT (execution_key) DO NOTHING
         RETURNING id, execution_key, workflow_id, workflow_version_id, workflow_version,
                   source_event_id, trigger_occurrence_id, trigger_event_type,
                   activation_revision, plan, plan_fingerprint, source_snapshot,
                   status, revision, initial_job_id, created_at`,
        [
          execution.executionId, execution.executionKey, workflowId, execution.workflowVersionId,
          execution.workflowVersion, occurrence.sourceEventId, occurrence.occurrenceId,
          occurrence.eventType, Number(activation.activation_revision),
          JSON.stringify(execution.plan), execution.plan.planFingerprint,
          JSON.stringify(occurrence.afterState), queued.job.id, event.actor_id
        ]
      );
      if (inserted.rowCount) {
        await db.query(
          `INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
           VALUES ($1::uuid,'workflow.execution.queued','workflow_execution',$2::uuid,
                   '{}'::jsonb,$3::jsonb,$4,now())`,
          [event.actor_id, execution.executionId, JSON.stringify({
            workflowId, workflowVersionId: execution.workflowVersionId,
            triggerOccurrenceId: occurrence.occurrenceId,
            planFingerprint: execution.plan.planFingerprint,
            activationRevision: Number(activation.activation_revision),
            queueJobId: queued.job.id
          }), occurrence.occurrenceId]
        );
        return mapExecution(inserted.rows[0], true);
      }

      // A concurrent/replayed dispatch must resolve to the exact same durable
      // execution and queue job. A mismatched activation or queue payload fails closed.
      const prior = await db.query(
        `SELECT id, execution_key, workflow_id, workflow_version_id, workflow_version,
                source_event_id, trigger_occurrence_id, trigger_event_type,
                activation_revision, plan, plan_fingerprint, source_snapshot,
                status, revision, initial_job_id, created_at
         FROM key_crm_workflow_executions
         WHERE execution_key=$1 FOR UPDATE`,
        [execution.executionKey]
      );
      const row = prior.rows[0];
      if (!row || row.initial_job_id !== queued.job.id ||
          row.workflow_id !== workflowId ||
          row.workflow_version_id !== execution.workflowVersionId ||
          String(row.source_event_id) !== occurrence.sourceEventId ||
          row.plan_fingerprint !== execution.plan.planFingerprint) {
        throw invalid('workflow_execution_idempotency_conflict');
      }
      return mapExecution(row, false);
    },

    async getExecution({ executionId, queryable = pool }) {
      const db = assertQueryable(queryable, 'workflow_execution_queryable_required');
      const result = await db.query(
        `SELECT id, execution_key, workflow_id, workflow_version_id, workflow_version,
                source_event_id, trigger_occurrence_id, trigger_event_type,
                activation_revision, plan, plan_fingerprint, source_snapshot,
                status, revision, initial_job_id, created_at
         FROM key_crm_workflow_executions WHERE id=$1::uuid`,
        [executionId]
      );
      return result.rows[0] ? mapExecution(result.rows[0], false) : null;
    }
  };
}
