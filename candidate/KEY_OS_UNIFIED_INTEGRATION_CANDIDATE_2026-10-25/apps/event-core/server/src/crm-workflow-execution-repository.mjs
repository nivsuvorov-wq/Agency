import { createHash } from 'node:crypto';
import { normalizeWorkflowTriggerOccurrence, buildWorkflowTriggerDispatchCommand } from './crm-workflow-trigger-dispatch-contract.mjs';
import { createBackgroundJobRepository } from './background-job-repository.mjs';
import { validateWorkflowWakeReceiptMatch } from './crm-workflow-wake-receipt-contract.mjs';
import { evaluateWorkflowCondition } from './crm-workflow-condition-evaluator.mjs';
import { buildWorkflowWakeReceiptIdentity } from './crm-workflow-wake-receipt-contract.mjs';
import { resolveWorkflowActionBinding } from './crm-workflow-action-provider-registry.mjs';
import {
  WORKFLOW_EXECUTION_JOB_TYPE,
  normalizeWorkflowExecutionLease,
  validateWorkflowExecutionLeaseFence,
  buildWorkflowRepositoryStepKey
} from './crm-workflow-execution-repository-contract.mjs';
import {
  validateWorkflowExecutionTransition,
  validateWorkflowStepTransition
} from './crm-workflow-execution-contract.mjs';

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

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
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
    sourceEventId: row.source_event_id === null || row.source_event_id === undefined ? null : String(row.source_event_id),
    sourceSnapshot: row.source_snapshot ?? null,
    triggerOccurredAt: row.trigger_occurred_at instanceof Date ? row.trigger_occurred_at.toISOString() : row.trigger_occurred_at ?? null,
    providerRegistryRevision: row.provider_registry_revision === null ? null : Number(row.provider_registry_revision),
    providerRegistryFingerprint: row.provider_registry_fingerprint,
    providerRegistrySnapshot: row.provider_registry_snapshot ?? null,
    status: row.status,
    revision: Number(row.revision),
    initialJobId: row.initial_job_id,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    startedAt: row.started_at instanceof Date ? row.started_at.toISOString() : row.started_at ?? null,
    finishedAt: row.finished_at instanceof Date ? row.finished_at.toISOString() : row.finished_at ?? null,
    failureCode: row.failure_code ?? null
  });
}

/**
 * Persists one logical trigger execution and its initial queue handoff.
 * Caller owns BEGIN/COMMIT; every write uses the supplied transactionClient.
 * This repository creates durable queued records only; it does not run jobs.
 */
export function createWorkflowExecutionRepository(pool, { workflowVersionRepository, backgroundJobRepository, providerRegistry } = {}) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('workflow_execution_repository_queryable_required');
  if (!workflowVersionRepository || typeof workflowVersionRepository.getVersionById !== 'function') {
    throw new TypeError('workflow_execution_version_repository_required');
  }
  const queue = backgroundJobRepository || createBackgroundJobRepository(pool);

  async function lockCurrentLease(db, input) {
    const lease = normalizeWorkflowExecutionLease(input);
    const result = await db.query(
      `SELECT id, job_type, payload, status, locked_by, attempts, locked_until, clock_timestamp() AS db_now,
              (locked_until > clock_timestamp()) AS lease_live
       FROM key_background_jobs WHERE id=$1::uuid FOR UPDATE`,
      [lease.jobId]
    );
    const job = result.rows[0];
    if (!job || job.job_type !== WORKFLOW_EXECUTION_JOB_TYPE ||
        job.lease_live !== true) {
      throw invalid('workflow_execution_lease_lost');
    }
    const fence = validateWorkflowExecutionLeaseFence({
      lease,
      currentJob: job,
      now: job.db_now
    });
    if (!fence.valid) throw invalid('workflow_execution_lease_lost');
    const executionResult = await db.query(
      `SELECT id, execution_key, workflow_id, workflow_version_id, workflow_version,
              source_event_id, trigger_occurrence_id, trigger_event_type,
              activation_revision, plan, plan_fingerprint, source_snapshot,
              status, revision, initial_job_id, created_by, created_at
       FROM key_crm_workflow_executions
       WHERE id=$1::uuid AND execution_key=$2
       FOR UPDATE`,
      [lease.executionId, lease.executionKey]
    );
    const execution = executionResult.rows[0];
    if (!execution) throw invalid('workflow_execution_lease_execution_mismatch');
    let wakeReceipt = null;
    if (execution.initial_job_id !== lease.jobId) {
      // Successor deliveries are authorized only by the durable receipt bound
      // to this exact queue row. Payload identity by itself is never authority.
      const receiptResult = await db.query(
        `SELECT execution_id, wake_generation, queue_job_id, plan_fingerprint, status
         FROM key_crm_workflow_execution_wake_receipts
         WHERE execution_id=$1::uuid AND queue_job_id=$2::uuid
         FOR UPDATE`,
        [execution.id, lease.jobId]
      );
      wakeReceipt = receiptResult.rows[0];
      const receipt = wakeReceipt;
      const authorization = validateWorkflowWakeReceiptMatch({
        receipt, job, execution
      });
      if (!authorization.valid) {
        throw invalid('workflow_execution_lease_execution_mismatch');
      }
    }
    if (Number(execution.revision) !== lease.expectedRevision) {
      throw invalid('workflow_execution_stale_revision');
    }
    return { lease, job, execution, wakeReceipt };
  }

  async function assertLeaseStillLive(db, lease) {
    const current = await db.query(
      `SELECT 1 FROM key_background_jobs
       WHERE id=$1::uuid AND job_type=$2 AND status='running'
         AND locked_by=$3 AND attempts=$4 AND locked_until > clock_timestamp()
         AND payload->>'executionId'=$5 AND payload->>'executionKey'=$6`,
      [lease.jobId, WORKFLOW_EXECUTION_JOB_TYPE, lease.workerId,
        lease.attemptNumber, lease.executionId, lease.executionKey]
    );
    if (!current.rowCount) throw invalid('workflow_execution_lease_lost');
  }

  async function appendExecutionAudit(db, execution, eventType, afterState, requestId) {
    await db.query(
      `INSERT INTO key_audit_events
         (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
       VALUES ($1::uuid,$2,'workflow_execution',$3::uuid,'{}'::jsonb,$4::jsonb,$5,now())`,
      [execution.created_by, eventType, execution.id, JSON.stringify(afterState), requestId]
    );
  }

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
         FROM key_audit_event_runtime_projection WHERE id=$1::bigint`,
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
      if (!providerRegistry || providerRegistry.schemaVersion !== 1 ||
          typeof providerRegistry.fingerprint !== 'string' || !providerRegistry.fingerprint) {
        throw invalid('workflow_execution_provider_registry_required');
      }
      const executionBindings = {};
      for (const step of execution.plan.steps.filter(item => item.operation === 'action')) {
        const actionType = step.config.actionType;
        const binding = resolveWorkflowActionBinding(providerRegistry, actionType);
        executionBindings[step.stepId] = {
          actionType,
          providerKey: binding.providerKey,
          operationKey: binding.operationKey
        };
      }
      const providerRegistrySnapshot = {
        schemaVersion: providerRegistry.schemaVersion,
        revision: providerRegistry.revision,
        fingerprint: providerRegistry.fingerprint,
        providers: providerRegistry.providers,
        actionBindings: providerRegistry.actionBindings,
        executionBindings
      };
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
            provider_registry_revision,provider_registry_fingerprint,provider_registry_snapshot,
            initial_job_id, created_by)
         VALUES ($1::uuid,$2,$3::uuid,$4::uuid,$5,$6::bigint,$7,$8,$9,
                 $10::jsonb,$11,$12::jsonb,$13,$14,$15::jsonb,$16::uuid,$17::uuid)
         ON CONFLICT (execution_key) DO NOTHING
         RETURNING id, execution_key, workflow_id, workflow_version_id, workflow_version,
                   source_event_id, trigger_occurrence_id, trigger_event_type,
                   activation_revision, plan, plan_fingerprint, source_snapshot,
                   provider_registry_revision,provider_registry_fingerprint,provider_registry_snapshot,
                   status, revision, initial_job_id, created_at`,
        [
          execution.executionId, execution.executionKey, workflowId, execution.workflowVersionId,
          execution.workflowVersion, occurrence.sourceEventId, occurrence.occurrenceId,
          occurrence.eventType, Number(activation.activation_revision),
          JSON.stringify(execution.plan), execution.plan.planFingerprint,
          JSON.stringify(occurrence.afterState), providerRegistry.revision,
          providerRegistry.fingerprint, JSON.stringify(providerRegistrySnapshot), queued.job.id, event.actor_id
        ]
      );
      if (inserted.rowCount) {
        for (let index = 0; index < execution.plan.steps.length; index += 1) {
          const step = execution.plan.steps[index];
          const effectKey = buildWorkflowRepositoryStepKey({ execution, stepId: step.stepId });
          await db.query(
            `INSERT INTO key_crm_workflow_execution_steps
               (execution_id,step_id,step_order,operation,config,next_step_id,effect_key)
             VALUES ($1::uuid,$2,$3,$4,$5::jsonb,$6,$7)`,
            [execution.executionId, step.stepId, index, step.operation,
              JSON.stringify(step.config), step.nextStepId, effectKey]
          );
        }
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
                provider_registry_revision,provider_registry_fingerprint,provider_registry_snapshot,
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
          row.plan_fingerprint !== execution.plan.planFingerprint ||
          Number(row.provider_registry_revision) !== providerRegistry.revision ||
          row.provider_registry_fingerprint !== providerRegistry.fingerprint) {
        throw invalid('workflow_execution_idempotency_conflict');
      }
      return mapExecution(row, false);
    },

    async claimNextStep(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('invalid_workflow_step_claim_input');
      const allowed = new Set(['lease','transactionClient']);
      if (Object.keys(input).some(key => !allowed.has(key))) throw invalid('unsupported_workflow_step_claim_field');
      const db = assertQueryable(input.transactionClient, 'workflow_execution_transaction_client_required');
      const { lease, execution } = await lockCurrentLease(db, input.lease);
      if (!['queued','running'].includes(execution.status)) throw invalid('workflow_execution_not_runnable');
      // Recover a previously claimed non-action step only after the same
      // queue row has advanced to a strictly newer delivery attempt. The step
      // remains running; this transfers its claim fence rather than resetting it.
      const running = await db.query(
        `SELECT s.id,s.step_id,s.step_order,s.operation,s.config,s.effect_key,
                s.status,s.revision,s.result,s.error_code,s.started_at,
                s.claimed_job_id,s.claimed_attempt_number,s.claimed_worker_id
         FROM key_crm_workflow_execution_steps s
         WHERE s.execution_id=$1::uuid AND s.status='running'
           AND NOT EXISTS (
             SELECT 1 FROM key_crm_workflow_execution_steps prior
             WHERE prior.execution_id=s.execution_id AND prior.step_order < s.step_order
               AND prior.status NOT IN ('completed','skipped')
           )
         ORDER BY s.step_order ASC LIMIT 1 FOR UPDATE`,
        [execution.id]
      );
      if (running.rowCount) {
        const step = running.rows[0];
        if (!step.claimed_job_id || step.claimed_job_id !== lease.jobId ||
            !Number.isSafeInteger(Number(step.claimed_attempt_number)) ||
            typeof step.claimed_worker_id !== 'string') {
          throw invalid('workflow_running_step_claim_provenance_missing');
        }
        if (Number(step.claimed_attempt_number) >= lease.attemptNumber) {
          throw invalid('workflow_running_step_already_owned_by_delivery');
        }
        // External actions need the effect repository's successor-lease fence
        // and signed reconciliation path. Until both share this wake receipt
        // authorization, fail closed instead of returning a redispatchable step.
        if (step.operation === 'action') {
          throw invalid('workflow_action_step_recovery_requires_reconciliation');
        }
        if (Number(step.revision) >= Number.MAX_SAFE_INTEGER ||
            Number(execution.revision) >= Number.MAX_SAFE_INTEGER) {
          throw invalid('workflow_execution_revision_overflow');
        }
        await assertLeaseStillLive(db, lease);
        const reclaimed = await db.query(
          `UPDATE key_crm_workflow_execution_steps
           SET revision=revision+1,claimed_job_id=$3::uuid,
               claimed_attempt_number=$4,claimed_worker_id=$5
           WHERE id=$1::uuid AND status='running' AND revision=$2
             AND claimed_job_id=$3::uuid AND claimed_attempt_number < $4
           RETURNING revision`,
          [step.id, step.revision, lease.jobId, lease.attemptNumber, lease.workerId]
        );
        if (!reclaimed.rowCount) throw invalid('workflow_running_step_recovery_race');
        await assertLeaseStillLive(db, lease);
        const executionUpdate = await db.query(
          `UPDATE key_crm_workflow_executions
           SET revision=revision+1
           WHERE id=$1::uuid AND revision=$2 AND status='running'
           RETURNING revision`,
          [execution.id, Number(execution.revision)]
        );
        if (!executionUpdate.rowCount) throw invalid('workflow_execution_stale_revision');
        const executionRevision = Number(executionUpdate.rows[0].revision);
        await appendExecutionAudit(db, execution, 'workflow.execution.step.reclaimed', {
          stepId: step.step_id, stepOrder: step.step_order, effectKey: step.effect_key,
          stepRevision: Number(reclaimed.rows[0].revision), executionRevision,
          previousAttempt: Number(step.claimed_attempt_number),
          currentAttempt: lease.attemptNumber
        }, execution.id);
        return Object.freeze({
          executionId: execution.id,
          executionRevision,
          step: Object.freeze({
            id: step.id, stepId: step.step_id, stepOrder: step.step_order,
            operation: step.operation, config: step.config, effectKey: step.effect_key,
            status: 'running', revision: Number(reclaimed.rows[0].revision),
            result: step.result ?? null, errorCode: step.error_code ?? null,
            startedAt: step.started_at, recovered: true
          }),
          blocked: false,
          recovered: true
        });
      }

      const next = await db.query(
        `SELECT s.id,s.step_id,s.step_order,s.operation,s.config,s.effect_key,s.revision
         FROM key_crm_workflow_execution_steps s
         WHERE s.execution_id=$1::uuid AND s.status='pending'
           AND NOT EXISTS (
             SELECT 1 FROM key_crm_workflow_execution_steps prior
             WHERE prior.execution_id=s.execution_id AND prior.step_order < s.step_order
               AND prior.status NOT IN ('completed','skipped')
           )
         ORDER BY s.step_order ASC LIMIT 1 FOR UPDATE`,
        [execution.id]
      );
      if (!next.rowCount) {
        const pending = await db.query(
          `SELECT count(*)::int AS count
           FROM key_crm_workflow_execution_steps
           WHERE execution_id=$1::uuid
             AND status NOT IN ('completed','skipped','failed','cancelled')`,
          [execution.id]
        );
        return Object.freeze({
          executionId: execution.id,
          executionRevision: Number(execution.revision),
          step: null,
          blocked: pending.rows[0].count > 0
        });
      }
      const executionRevision = Number(execution.revision);
      if (executionRevision >= Number.MAX_SAFE_INTEGER) throw invalid('workflow_execution_revision_overflow');
      await assertLeaseStillLive(db, lease);
      const step = next.rows[0];
      if (Number(step.revision) >= Number.MAX_SAFE_INTEGER) throw invalid('workflow_step_revision_overflow');
      const claimed = await db.query(
        `UPDATE key_crm_workflow_execution_steps
         SET status='running',revision=revision+1,started_at=COALESCE(started_at,now()),
             finished_at=NULL,error_code=NULL,claimed_job_id=$3::uuid,
             claimed_attempt_number=$4,claimed_worker_id=$5
         WHERE id=$1::uuid AND status='pending' AND revision=$2
         RETURNING id,step_id,step_order,operation,config,effect_key,status,revision,started_at`,
        [step.id, step.revision, lease.jobId, lease.attemptNumber, lease.workerId]
      );
      if (!claimed.rowCount) throw invalid('workflow_step_claim_race');
      await assertLeaseStillLive(db, lease);
      const started = await db.query(
        `UPDATE key_crm_workflow_executions
         SET status='running',revision=revision+1,started_at=COALESCE(started_at,now())
         WHERE id=$1::uuid AND revision=$2 AND status IN ('queued','running')
         RETURNING revision`,
        [execution.id, executionRevision]
      );
      if (!started.rowCount) throw invalid('workflow_execution_stale_revision');
      const nextRevision = Number(started.rows[0].revision);
      if (execution.status === 'queued') {
        await appendExecutionAudit(db, execution, 'workflow.execution.running', {
          revision: nextRevision, leaseAttempt: lease.attemptNumber
        }, execution.id);
      }
      await appendExecutionAudit(db, execution, 'workflow.execution.step.running', {
        stepId: step.step_id, stepOrder: step.step_order, effectKey: step.effect_key,
        stepRevision: Number(claimed.rows[0].revision), executionRevision: nextRevision,
        leaseAttempt: lease.attemptNumber
      }, execution.id);
      return Object.freeze({
        executionId: execution.id,
        executionRevision: nextRevision,
        step: Object.freeze({
          id: claimed.rows[0].id,
          stepId: claimed.rows[0].step_id,
          stepOrder: claimed.rows[0].step_order,
          operation: claimed.rows[0].operation,
          config: claimed.rows[0].config,
          effectKey: claimed.rows[0].effect_key,
          status: claimed.rows[0].status,
          revision: Number(claimed.rows[0].revision),
          startedAt: claimed.rows[0].started_at
        }),
        blocked: false
      });
    },

    async transitionStep(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('invalid_workflow_step_transition_input');
      const allowed = new Set(['lease','stepId','toStatus','expectedStepRevision','result','errorCode','transactionClient']);
      if (Object.keys(input).some(key => !allowed.has(key))) throw invalid('unsupported_workflow_step_transition_field');
      const db = assertQueryable(input.transactionClient, 'workflow_execution_transaction_client_required');
      if (typeof input.stepId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(input.stepId)) throw invalid('invalid_workflow_step_id');
      if (!Number.isSafeInteger(input.expectedStepRevision) || input.expectedStepRevision < 0) throw invalid('invalid_workflow_step_revision');
      if (input.result !== undefined && (!input.result || typeof input.result !== 'object' || Array.isArray(input.result))) throw invalid('invalid_workflow_step_result');
      if (input.result !== undefined && Buffer.byteLength(JSON.stringify(input.result), 'utf8') > 32768) throw invalid('workflow_step_result_too_large');
      if (input.errorCode !== undefined && (typeof input.errorCode !== 'string' || !/^[a-z][a-z0-9_.-]{0,119}$/.test(input.errorCode) || input.toStatus !== 'failed')) throw invalid('invalid_workflow_step_error_code');
      const { lease, execution } = await lockCurrentLease(db, input.lease);
      if (execution.status !== 'running') throw invalid('workflow_execution_not_running');
      const selected = await db.query(
        `SELECT id,step_id,operation,status,revision,effect_key
         FROM key_crm_workflow_execution_steps
         WHERE execution_id=$1::uuid AND step_id=$2
         FOR UPDATE`,
        [execution.id, input.stepId]
      );
      if (!selected.rowCount) throw invalid('workflow_step_not_found');
      const step = selected.rows[0];
      if (Number(step.revision) !== input.expectedStepRevision) throw invalid('workflow_step_stale_revision');
      const transition = validateWorkflowStepTransition({
        from: step.status, to: input.toStatus,
        expectedRevision: input.expectedStepRevision,
        actualRevision: Number(step.revision),
        hasValidLease: true
      });
      if (!transition.valid) throw invalid('workflow_step_transition_rejected');
      await assertLeaseStillLive(db, lease);
      if (transition.idempotent) return Object.freeze({
        changed: false,
        executionRevision: Number(execution.revision),
        step: Object.freeze({
          stepId: step.step_id, status: step.status,
          revision: Number(step.revision), effectKey: step.effect_key
        })
      });
      if (Number(step.revision) >= Number.MAX_SAFE_INTEGER) throw invalid('workflow_step_revision_overflow');
      if (Number(execution.revision) >= Number.MAX_SAFE_INTEGER) throw invalid('workflow_execution_revision_overflow');
      if (input.toStatus === 'completed' && step.operation === 'action') {
        const effect = await db.query(
          `SELECT status FROM key_crm_workflow_action_effects
           WHERE execution_id=$1::uuid AND step_id=$2 AND effect_key=$3 FOR SHARE`,
          [execution.id, step.step_id, step.effect_key]
        );
        if (!effect.rowCount || effect.rows[0].status !== 'succeeded') {
          throw invalid('workflow_action_effect_not_succeeded');
        }
      }
      const terminal = ['completed','skipped','failed','cancelled'].includes(input.toStatus);
      const updated = await db.query(
        `UPDATE key_crm_workflow_execution_steps
         SET status=$3,revision=revision+1,
             result=COALESCE($4::jsonb,result),error_code=$5,
             finished_at=CASE WHEN $6 THEN now() ELSE NULL END
         WHERE id=$1::uuid AND revision=$2
         RETURNING step_id,status,revision,effect_key,finished_at`,
        [step.id, input.expectedStepRevision, input.toStatus,
          input.result === undefined ? null : JSON.stringify(input.result),
          input.errorCode ?? null, terminal]
      );
      if (!updated.rowCount) throw invalid('workflow_step_stale_revision');
      await assertLeaseStillLive(db, lease);
      const executionUpdate = await db.query(
        `UPDATE key_crm_workflow_executions
         SET revision=revision+1
         WHERE id=$1::uuid AND revision=$2 AND status='running'
         RETURNING revision`,
        [execution.id, Number(execution.revision)]
      );
      if (!executionUpdate.rowCount) throw invalid('workflow_execution_stale_revision');
      const executionRevision = Number(executionUpdate.rows[0].revision);
      await appendExecutionAudit(db, execution, `workflow.execution.step.${input.toStatus}`, {
        stepId: step.step_id, effectKey: step.effect_key,
        revision: Number(updated.rows[0].revision),
        executionRevision, errorCode: input.errorCode ?? null,
        leaseAttempt: lease.attemptNumber
      }, execution.id);
      return Object.freeze({
        changed: true,
        executionRevision,
        step: Object.freeze({
          stepId: updated.rows[0].step_id,
          status: updated.rows[0].status,
          revision: Number(updated.rows[0].revision),
          effectKey: updated.rows[0].effect_key,
          finishedAt: updated.rows[0].finished_at
        })
      });
    },

    /**
     * Atomically parks a running min-event-age condition and schedules its exact
     * successor delivery in the existing queue. Caller owns the transaction.
     * The caller may return the worker completion marker only after COMMIT.
     */
    async scheduleWake(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('invalid_workflow_wake_schedule_input');
      const allowed = new Set(['lease','stepId','expectedStepRevision','transactionClient']);
      if (Object.keys(input).some(key => !allowed.has(key))) throw invalid('unsupported_workflow_wake_schedule_field');
      const db = assertQueryable(input.transactionClient, 'workflow_execution_transaction_client_required');
      if (typeof input.stepId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(input.stepId)) {
        throw invalid('invalid_workflow_step_id');
      }
      if (!Number.isSafeInteger(input.expectedStepRevision) || input.expectedStepRevision < 0) {
        throw invalid('invalid_workflow_step_revision');
      }
      const { lease, execution } = await lockCurrentLease(db, input.lease);
      if (execution.status !== 'running') throw invalid('workflow_execution_not_running');
      const selected = await db.query(
        `SELECT id,step_id,operation,config,status,revision,effect_key
         FROM key_crm_workflow_execution_steps
         WHERE execution_id=$1::uuid AND step_id=$2
         FOR UPDATE`,
        [execution.id, input.stepId]
      );
      if (!selected.rowCount) throw invalid('workflow_step_not_found');
      const step = selected.rows[0];
      if (step.operation !== 'condition' || step.status !== 'running') {
        throw invalid('workflow_wake_requires_running_condition');
      }
      if (Number(step.revision) !== input.expectedStepRevision) throw invalid('workflow_step_stale_revision');
      const conditions = step.config?.conditions;
      if (!conditions || typeof conditions !== 'object' || Array.isArray(conditions) ||
          Object.keys(conditions).length !== 1 || !Number.isInteger(conditions.minEventAgeMinutes)) {
        throw invalid('workflow_wake_requires_min_event_age_condition');
      }
      const event = await db.query(
        `SELECT occurred_at, clock_timestamp() AS evaluated_at,
                GREATEST(clock_timestamp(),
                  occurred_at + ($2::int * interval '1 minute')) AS scheduled_at
         FROM key_audit_events WHERE id=$1::bigint`,
        [execution.source_event_id, conditions.minEventAgeMinutes]
      );
      if (!event.rowCount) throw invalid('workflow_trigger_source_event_not_found');
      const occurredAt = event.rows[0].occurred_at.toISOString();
      const evaluatedAt = event.rows[0].evaluated_at.toISOString();
      const condition = evaluateWorkflowCondition({
        conditions, sourceSnapshot: execution.source_snapshot,
        occurredAt, evaluatedAt
      });
      if (condition.outcome !== 'not_ready') {
        throw invalid(condition.outcome === 'unknown'
          ? 'workflow_condition_evidence_unknown'
          : 'workflow_wake_not_required');
      }
      if (Number(step.revision) >= Number.MAX_SAFE_INTEGER ||
          Number(execution.revision) >= Number.MAX_SAFE_INTEGER) {
        throw invalid('workflow_execution_revision_overflow');
      }
      const generationResult = await db.query(
        `SELECT COALESCE(MAX(wake_generation),0)+1 AS next_generation
         FROM key_crm_workflow_execution_wake_receipts
         WHERE execution_id=$1::uuid`,
        [execution.id]
      );
      const wakeGeneration = Number(generationResult.rows[0].next_generation);
      if (!Number.isSafeInteger(wakeGeneration) || wakeGeneration < 1) {
        throw invalid('workflow_wake_generation_overflow');
      }
      const identity = buildWorkflowWakeReceiptIdentity({
        executionId: execution.id,
        executionKey: execution.execution_key,
        wakeGeneration,
        planFingerprint: execution.plan_fingerprint
      });
      const scheduledAt = event.rows[0].scheduled_at;
      const queued = await queue.enqueue({
        jobType: WORKFLOW_EXECUTION_JOB_TYPE,
        payload: {
          ...identity.payload,
          workflowVersionId: String(execution.workflow_version_id)
        },
        payloadVersion: 1,
        priority: 0,
        maxAttempts: 5,
        runAt: scheduledAt,
        idempotencyKey: identity.idempotencyKey,
        correlationId: null,
        queryable: db
      });
      if (!queued?.created || !queued?.job?.id) throw invalid('workflow_wake_queue_handoff_conflict');
      await db.query(
        `INSERT INTO key_crm_workflow_execution_wake_receipts
           (execution_id,wake_generation,queue_job_id,plan_fingerprint,scheduled_at)
         VALUES ($1::uuid,$2,$3::uuid,$4,$5)`,
        [execution.id, wakeGeneration, queued.job.id, execution.plan_fingerprint, scheduledAt]
      );
      const updatedStep = await db.query(
        `UPDATE key_crm_workflow_execution_steps
         SET status='waiting',revision=revision+1,
             result=$3::jsonb,finished_at=NULL,error_code=NULL
         WHERE id=$1::uuid AND status='running' AND revision=$2
         RETURNING step_id,revision`,
        [step.id, input.expectedStepRevision, JSON.stringify({
          outcome: 'not_ready', condition: 'minEventAgeMinutes',
          wakeGeneration, scheduledAt: scheduledAt.toISOString()
        })]
      );
      if (!updatedStep.rowCount) throw invalid('workflow_step_stale_revision');
      const updatedExecution = await db.query(
        `UPDATE key_crm_workflow_executions
         SET status='waiting',revision=revision+1
         WHERE id=$1::uuid AND status='running' AND revision=$2
         RETURNING revision`,
        [execution.id, Number(execution.revision)]
      );
      if (!updatedExecution.rowCount) throw invalid('workflow_execution_stale_revision');
      await assertLeaseStillLive(db, lease);
      const completedJob = await db.query(
        `UPDATE key_background_jobs
         SET status='succeeded',locked_by=NULL,locked_until=NULL,heartbeat_at=NULL,
             finished_at=now(),last_error_code=NULL
         WHERE id=$1::uuid AND job_type=$2 AND status='running'
           AND locked_by=$3 AND attempts=$4 AND locked_until > clock_timestamp()
         RETURNING id,attempts`,
        [lease.jobId, WORKFLOW_EXECUTION_JOB_TYPE, lease.workerId, lease.attemptNumber]
      );
      if (!completedJob.rowCount) throw invalid('workflow_execution_lease_lost');
      const completedAttempt = await db.query(
        `UPDATE key_background_job_attempts
         SET finished_at=now(),outcome='succeeded',
             duration_ms=GREATEST(0,(extract(epoch from (now()-started_at))*1000)::int)
         WHERE job_id=$1::uuid AND attempt_number=$2 AND worker_id=$3 AND finished_at IS NULL
         RETURNING job_id`,
        [lease.jobId, completedJob.rows[0].attempts, lease.workerId]
      );
      if (!completedAttempt.rowCount) throw invalid('workflow_execution_attempt_missing');
      await appendExecutionAudit(db, execution, 'workflow.execution.waiting', {
        revision: Number(updatedExecution.rows[0].revision),
        stepId: step.step_id,
        stepRevision: Number(updatedStep.rows[0].revision),
        wakeGeneration,
        successorJobId: queued.job.id,
        scheduledAt: scheduledAt.toISOString(),
        leaseAttempt: lease.attemptNumber
      }, execution.id);
      return Object.freeze({
        scheduled: true,
        executionId: execution.id,
        executionRevision: Number(updatedExecution.rows[0].revision),
        stepId: step.step_id,
        stepRevision: Number(updatedStep.rows[0].revision),
        wakeGeneration,
        successorJobId: queued.job.id,
        scheduledAt: scheduledAt.toISOString(),
        predecessorQueueJobFinalized: true
      });
    },

    /**
     * Consumes one scheduled wake receipt and reactivates its exact waiting
     * condition step. The same successor queue delivery then continues under
     * the returned, refreshed execution revision.
     */
    async resumeWake(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('invalid_workflow_wake_resume_input');
      const allowed = new Set(['lease','transactionClient']);
      if (Object.keys(input).some(key => !allowed.has(key))) throw invalid('unsupported_workflow_wake_resume_field');
      const db = assertQueryable(input.transactionClient, 'workflow_execution_transaction_client_required');
      const { lease, execution, wakeReceipt } = await lockCurrentLease(db, input.lease);
      if (!wakeReceipt) throw invalid('workflow_wake_receipt_not_consumable');

      // A worker can lose its lease after the resume transaction commits but
      // before it claims the reactivated step. The same successor queue row is
      // then delivered under a new attempt. Treat that exact consumed receipt
      // as an idempotent resume, never as permission to consume it again.
      if (wakeReceipt.status === 'consumed' && execution.status === 'queued') {
        const alreadyResumed = await db.query(
          `SELECT step_id,revision,result
           FROM key_crm_workflow_execution_steps
           WHERE execution_id=$1::uuid AND operation='condition' AND status='pending'
             AND result->>'wakeGeneration'=$2
           FOR UPDATE`,
          [execution.id, String(wakeReceipt.wake_generation)]
        );
        if (alreadyResumed.rowCount !== 1) {
          throw invalid('workflow_consumed_wake_resume_state_mismatch');
        }
        await assertLeaseStillLive(db, lease);
        return Object.freeze({
          resumed: false,
          alreadyResumed: true,
          executionId: execution.id,
          status: 'queued',
          executionRevision: Number(execution.revision),
          stepId: alreadyResumed.rows[0].step_id,
          stepRevision: Number(alreadyResumed.rows[0].revision),
          lease: Object.freeze({
            jobId: lease.jobId,
            workerId: lease.workerId,
            attemptNumber: lease.attemptNumber,
            executionId: lease.executionId,
            executionKey: lease.executionKey,
            expectedRevision: Number(execution.revision)
          })
        });
      }
      if (wakeReceipt.status !== 'scheduled') {
        throw invalid('workflow_wake_receipt_not_consumable');
      }
      if (execution.status !== 'waiting') throw invalid('workflow_execution_not_waiting');
      if (Number(execution.revision) >= Number.MAX_SAFE_INTEGER) throw invalid('workflow_execution_revision_overflow');
      const selected = await db.query(
        `SELECT id,step_id,revision,result
         FROM key_crm_workflow_execution_steps
         WHERE execution_id=$1::uuid AND operation='condition' AND status='waiting'
           AND result->>'wakeGeneration'=$2
         FOR UPDATE`,
        [execution.id, String(wakeReceipt.wake_generation)]
      );
      if (selected.rowCount !== 1) throw invalid('workflow_waiting_step_receipt_mismatch');
      const step = selected.rows[0];
      if (Number(step.revision) >= Number.MAX_SAFE_INTEGER) throw invalid('workflow_step_revision_overflow');
      await assertLeaseStillLive(db, lease);
      const consumed = await db.query(
        `UPDATE key_crm_workflow_execution_wake_receipts
         SET status='consumed',consumed_at=clock_timestamp()
         WHERE execution_id=$1::uuid AND queue_job_id=$2::uuid
           AND wake_generation=$3 AND status='scheduled'
         RETURNING id`,
        [execution.id, lease.jobId, wakeReceipt.wake_generation]
      );
      if (!consumed.rowCount) throw invalid('workflow_wake_receipt_consumption_race');
      const reactivated = await db.query(
        `UPDATE key_crm_workflow_execution_steps
         SET status='pending',revision=revision+1,
             result=result || jsonb_build_object('resumedAt',clock_timestamp())
         WHERE id=$1::uuid AND status='waiting' AND revision=$2
         RETURNING step_id,revision`,
        [step.id, step.revision]
      );
      if (!reactivated.rowCount) throw invalid('workflow_waiting_step_stale_revision');
      const resumed = await db.query(
        `UPDATE key_crm_workflow_executions
         SET status='queued',revision=revision+1
         WHERE id=$1::uuid AND status='waiting' AND revision=$2
         RETURNING revision`,
        [execution.id, Number(execution.revision)]
      );
      if (!resumed.rowCount) throw invalid('workflow_execution_stale_revision');
      await assertLeaseStillLive(db, lease);
      await appendExecutionAudit(db, execution, 'workflow.execution.resumed', {
        revision: Number(resumed.rows[0].revision),
        stepId: reactivated.rows[0].step_id,
        stepRevision: Number(reactivated.rows[0].revision),
        wakeGeneration: Number(wakeReceipt.wake_generation),
        queueJobId: lease.jobId,
        leaseAttempt: lease.attemptNumber
      }, execution.id);
      return Object.freeze({
        resumed: true,
        executionId: execution.id,
        status: 'queued',
        executionRevision: Number(resumed.rows[0].revision),
        stepId: reactivated.rows[0].step_id,
        stepRevision: Number(reactivated.rows[0].revision),
        lease: Object.freeze({
          jobId: lease.jobId,
          workerId: lease.workerId,
          attemptNumber: lease.attemptNumber,
          executionId: lease.executionId,
          executionKey: lease.executionKey,
          expectedRevision: Number(resumed.rows[0].revision)
        })
      });
    },

    async transitionExecution(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('invalid_workflow_execution_transition_input');
      const allowed = new Set(['lease','toStatus','expectedRevision','failureCode','transactionClient']);
      if (Object.keys(input).some(key => !allowed.has(key))) throw invalid('unsupported_workflow_execution_transition_field');
      const db = assertQueryable(input.transactionClient, 'workflow_execution_transaction_client_required');
      if (!['queued','running','waiting','retry_wait','completed','skipped','failed','cancelled'].includes(input.toStatus)) throw invalid('invalid_workflow_execution_status');
      if (input.failureCode !== undefined && input.failureCode !== null &&
          (typeof input.failureCode !== 'string' || !/^[a-z][a-z0-9_.-]{0,119}$/.test(input.failureCode) || input.toStatus !== 'failed')) {
        throw invalid('invalid_workflow_execution_failure_code');
      }
      const { lease, execution } = await lockCurrentLease(db, input.lease);
      const expectedRevision = input.expectedRevision ?? lease.expectedRevision;
      if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 ||
          Number(execution.revision) !== expectedRevision) throw invalid('workflow_execution_stale_revision');
      const transition = validateWorkflowExecutionTransition({
        from: execution.status, to: input.toStatus,
        expectedRevision, actualRevision: Number(execution.revision),
        hasValidLease: true
      });
      if (!transition.valid) throw invalid('workflow_execution_transition_rejected');
      if (transition.idempotent) return Object.freeze({
        changed: false, executionId: execution.id, status: execution.status,
        revision: Number(execution.revision)
      });
      if (Number(execution.revision) >= Number.MAX_SAFE_INTEGER) throw invalid('workflow_execution_revision_overflow');
      if (input.toStatus === 'completed') {
        const unfinished = await db.query(
          `SELECT count(*)::int AS count FROM key_crm_workflow_execution_steps
           WHERE execution_id=$1::uuid AND status NOT IN ('completed','skipped')`,
          [execution.id]
        );
        if (unfinished.rows[0].count !== 0) throw invalid('workflow_execution_steps_incomplete');
      }
      await assertLeaseStillLive(db, lease);
      const terminal = ['completed','skipped','failed','cancelled'].includes(input.toStatus);
      const updated = await db.query(
        `UPDATE key_crm_workflow_executions
         SET status=$3,revision=revision+1,
             started_at=CASE WHEN $3='running' THEN COALESCE(started_at,now()) ELSE started_at END,
             finished_at=CASE WHEN $4 THEN now() ELSE NULL END,
             failure_code=$5
         WHERE id=$1::uuid AND revision=$2
         RETURNING id,status,revision,finished_at,failure_code`,
        [execution.id, expectedRevision, input.toStatus, terminal, input.failureCode ?? null]
      );
      if (!updated.rowCount) throw invalid('workflow_execution_stale_revision');
      // A terminal workflow outcome means the orchestration message was
      // consumed, even when the business workflow itself ended as skipped,
      // failed or cancelled. Finalize the queue attempt in this same transaction
      // so the generic worker cannot retry or double-complete a terminal run.
      if (terminal) {
        const completedJob = await db.query(
          `UPDATE key_background_jobs
           SET status='succeeded',locked_by=NULL,locked_until=NULL,heartbeat_at=NULL,
               finished_at=now(),last_error_code=NULL
           WHERE id=$1::uuid AND job_type=$2 AND status='running'
             AND locked_by=$3 AND attempts=$4 AND locked_until > clock_timestamp()
           RETURNING id,attempts`,
          [lease.jobId, WORKFLOW_EXECUTION_JOB_TYPE, lease.workerId, lease.attemptNumber]
        );
        if (!completedJob.rowCount) throw invalid('workflow_execution_lease_lost');
        const completedAttempt = await db.query(
          `UPDATE key_background_job_attempts
           SET finished_at=now(),outcome='succeeded',
               duration_ms=GREATEST(0,(extract(epoch from (now()-started_at))*1000)::int)
           WHERE job_id=$1::uuid AND attempt_number=$2 AND worker_id=$3 AND finished_at IS NULL
           RETURNING job_id`,
          [lease.jobId, completedJob.rows[0].attempts, lease.workerId]
        );
        if (!completedAttempt.rowCount) throw invalid('workflow_execution_attempt_missing');
      }
      await appendExecutionAudit(db, execution, `workflow.execution.${input.toStatus}`, {
        revision: Number(updated.rows[0].revision),
        failureCode: updated.rows[0].failure_code,
        leaseAttempt: lease.attemptNumber
      }, execution.id);
      return Object.freeze({
        changed: true, executionId: updated.rows[0].id,
        status: updated.rows[0].status, revision: Number(updated.rows[0].revision),
        finishedAt: updated.rows[0].finished_at,
        failureCode: updated.rows[0].failure_code
      });
    },

    async getExecution({ executionId, queryable = pool }) {
      const db = assertQueryable(queryable, 'workflow_execution_queryable_required');
      const result = await db.query(
        `SELECT id, execution_key, workflow_id, workflow_version_id, workflow_version,
                source_event_id, trigger_occurrence_id, trigger_event_type,
                activation_revision, plan, plan_fingerprint, source_snapshot,
                provider_registry_revision, provider_registry_fingerprint, provider_registry_snapshot,
                (SELECT occurred_at FROM key_audit_events WHERE id=key_crm_workflow_executions.source_event_id) AS trigger_occurred_at,
                status, revision, initial_job_id, created_at, started_at, finished_at, failure_code
         FROM key_crm_workflow_executions WHERE id=$1::uuid`,
        [executionId]
      );
      if (!result.rows[0]) return null;
      const steps = await db.query(
        `SELECT id,step_id,step_order,operation,config,next_step_id,effect_key,
                status,revision,result,error_code,created_at,started_at,finished_at
         FROM key_crm_workflow_execution_steps
         WHERE execution_id=$1::uuid
         ORDER BY step_order ASC`,
        [executionId]
      );
      return Object.freeze({
        ...mapExecution(result.rows[0], false),
        steps: Object.freeze(steps.rows.map(step => Object.freeze({
          id: step.id,
          stepId: step.step_id,
          stepOrder: step.step_order,
          operation: step.operation,
          config: step.config,
          nextStepId: step.next_step_id,
          effectKey: step.effect_key,
          status: step.status,
          revision: Number(step.revision),
          result: step.result,
          errorCode: step.error_code,
          createdAt: step.created_at,
          startedAt: step.started_at,
          finishedAt: step.finished_at
        })))
      });
    }
  };
}
