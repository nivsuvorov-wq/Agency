import { createHash } from 'node:crypto';
import { normalizeWorkflowTriggerOccurrence, buildWorkflowTriggerDispatchCommand } from './crm-workflow-trigger-dispatch-contract.mjs';
import { createBackgroundJobRepository } from './background-job-repository.mjs';
import { WORKFLOW_EXECUTION_JOB_TYPE, normalizeWorkflowExecutionLease, validateWorkflowExecutionLeaseFence, buildWorkflowRepositoryStepKey } from './crm-workflow-execution-repository-contract.mjs';
import { validateWorkflowExecutionTransition, validateWorkflowStepTransition } from './crm-workflow-execution-contract.mjs';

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
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    startedAt: row.started_at instanceof Date ? row.started_at.toISOString() : row.started_at ?? null,
    finishedAt: row.finished_at instanceof Date ? row.finished_at.toISOString() : row.finished_at ?? null,
    failureCode: row.failure_code ?? null
  });
}


function mapStep(row) {
  return Object.freeze({
    id: row.id,
    stepId: row.step_id,
    stepOrder: Number(row.step_order),
    operation: row.operation,
    config: row.config,
    nextStepId: row.next_step_id,
    effectKey: row.effect_key,
    status: row.status,
    revision: Number(row.revision),
    result: row.result ?? null,
    errorCode: row.error_code ?? null,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    startedAt: row.started_at instanceof Date ? row.started_at.toISOString() : row.started_at ?? null,
    finishedAt: row.finished_at instanceof Date ? row.finished_at.toISOString() : row.finished_at ?? null
  });
}

function normalizeStepJson(value, code, maxBytes = 16384) {
  if (value === undefined || value === null) return null;
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw invalid(code);
  }
  let encoded;
  try { encoded = JSON.stringify(value); } catch { throw invalid(code); }
  if (!encoded || Buffer.byteLength(encoded, 'utf8') > maxBytes) throw invalid(code);
  return encoded;
}

function normalizeFailureCode(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || !/^[a-z][a-z0-9_.-]{0,119}$/.test(value)) {
    throw invalid('invalid_workflow_failure_code');
  }
  return value;
}

async function lockCurrentLease(db, rawLease) {
  const lease = normalizeWorkflowExecutionLease(rawLease);
  const jobResult = await db.query(
    'SELECT id,job_type,status,locked_by,attempts,locked_until,payload,now() AS db_now ' +
    'FROM key_background_jobs WHERE id=$1::uuid FOR UPDATE',
    [lease.jobId]
  );
  if (!jobResult.rowCount || jobResult.rows[0].job_type !== WORKFLOW_EXECUTION_JOB_TYPE) {
    throw invalid('workflow_execution_lease_lost');
  }
  await assertCallerTransaction(db);
  const currentJob = jobResult.rows[0];
  const fence = validateWorkflowExecutionLeaseFence({
    lease,
    currentJob,
    now: currentJob.db_now
  });
  if (!fence.valid) {
    const error = invalid('workflow_execution_lease_lost');
    error.validation = fence;
    throw error;
  }
  const executionResult = await db.query(
    'SELECT id,execution_key,status,revision,initial_job_id,created_by,trigger_occurrence_id ' +
    'FROM key_crm_workflow_executions WHERE id=$1::uuid FOR UPDATE',
    [lease.executionId]
  );
  if (!executionResult.rowCount) throw invalid('workflow_execution_not_found');
  const execution = executionResult.rows[0];
  if (execution.execution_key !== lease.executionKey || execution.initial_job_id !== lease.jobId) {
    throw invalid('workflow_execution_lease_identity_mismatch');
  }
  if (!Number.isSafeInteger(Number(execution.revision)) ||
      Number(execution.revision) !== lease.expectedRevision) {
    throw invalid('workflow_execution_stale_revision');
  }
  return { lease, execution };
}

async function assertLeaseStillLive(db, lease) {
  const result = await db.query(
    'SELECT status,locked_by,attempts,(locked_until > clock_timestamp()) AS lease_live ' +
    'FROM key_background_jobs WHERE id=$1::uuid',
    [lease.jobId]
  );
  const row = result.rows[0];
  if (!row || row.status !== 'running' || row.locked_by !== lease.workerId ||
      row.attempts !== lease.attemptNumber || row.lease_live !== true) {
    throw invalid('workflow_execution_lease_lost');
  }
}

async function appendExecutionAudit(db, execution, eventType, afterState) {
  await db.query(
    'INSERT INTO key_audit_events ' +
    '(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) ' +
    'VALUES ($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())',
    [
      execution.created_by,
      eventType,
      'workflow_execution',
      execution.id,
      JSON.stringify({ status: execution.status, revision: Number(execution.revision) }),
      JSON.stringify(afterState),
      execution.trigger_occurrence_id
    ]
  );
}

async function assertCallerTransaction(db) {
  const result = await db.query('SELECT txid_current_if_assigned() AS txid');
  if (result.rows[0]?.txid === null || result.rows[0]?.txid === undefined) {
    throw invalid('workflow_execution_transaction_required');
  }
}

function transitionError(code, validation) {
  const error = invalid(code);
  error.validation = validation;
  return error;
}

/**
 * Persists one logical trigger execution and its initial queue handoff.
 * Caller owns BEGIN/COMMIT; every write uses the supplied transactionClient.
 * This repository persists execution/step state under queue lease fences; it does not run operations.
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
      await assertCallerTransaction(db);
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
                   status, revision, initial_job_id, created_at, started_at, finished_at, failure_code`,
        [
          execution.executionId, execution.executionKey, workflowId, execution.workflowVersionId,
          execution.workflowVersion, occurrence.sourceEventId, occurrence.occurrenceId,
          occurrence.eventType, Number(activation.activation_revision),
          JSON.stringify(execution.plan), execution.plan.planFingerprint,
          JSON.stringify(occurrence.afterState), queued.job.id, event.actor_id
        ]
      );
      if (inserted.rowCount) {
        for (let stepOrder = 0; stepOrder < execution.plan.steps.length; stepOrder += 1) {
          const planStep = execution.plan.steps[stepOrder];
          const effectKey = buildWorkflowRepositoryStepKey({ execution, stepId: planStep.stepId });
          await db.query(
            'INSERT INTO key_crm_workflow_execution_steps ' +
            '(execution_id,step_id,step_order,operation,config,next_step_id,effect_key) ' +
            'VALUES ($1::uuid,$2,$3,$4,$5::jsonb,$6,$7)',
            [execution.executionId, planStep.stepId, stepOrder, planStep.operation,
              JSON.stringify(planStep.config), planStep.nextStepId ?? null, effectKey]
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
                status, revision, initial_job_id, created_at, started_at, finished_at, failure_code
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


    async claimNextStep(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('invalid_workflow_step_claim_input');
      const allowed = new Set(['lease','transactionClient']);
      if (Object.keys(input).some(key => !allowed.has(key))) throw invalid('unsupported_workflow_step_claim_field');
      const db = assertQueryable(input.transactionClient, 'workflow_execution_transaction_client_required');
      const locked = await lockCurrentLease(db, input.lease);
      const { lease } = locked;
      let execution = locked.execution;
      const executionRevisionNumber = Number(execution.revision);
      const executionRevisionIncrements = execution.status === 'queued' ? 2 : 1;
      if (!Number.isSafeInteger(executionRevisionNumber) ||
          executionRevisionNumber > Number.MAX_SAFE_INTEGER - executionRevisionIncrements) {
        throw invalid('workflow_revision_overflow');
      }
      if (execution.status === 'queued') {
        await assertLeaseStillLive(db, lease);
        const started = await db.query(
          'UPDATE key_crm_workflow_executions ' +
          'SET status=\'running\',revision=revision+1,started_at=COALESCE(started_at,now()) ' +
          'WHERE id=$1::uuid AND status=\'queued\' AND revision=$2 RETURNING revision',
          [execution.id, lease.expectedRevision]
        );
        if (!started.rowCount) throw invalid('workflow_execution_stale_revision');
        await appendExecutionAudit(db, execution, 'workflow.execution.running', {
          status: 'running', revision: Number(started.rows[0].revision)
        });
        execution = { ...execution, status: 'running', revision: started.rows[0].revision };
      } else if (execution.status !== 'running') {
        throw invalid('workflow_execution_not_claimable');
      }

      const next = await db.query(
        'SELECT s.id,s.step_id,s.step_order,s.operation,s.config,s.next_step_id,s.effect_key,' +
        's.status,s.revision,s.result,s.error_code,s.created_at,s.started_at,s.finished_at ' +
        'FROM key_crm_workflow_execution_steps s ' +
        'WHERE s.execution_id=$1::uuid AND s.status=\'pending\' ' +
        'AND NOT EXISTS (' +
        ' SELECT 1 FROM key_crm_workflow_execution_steps prior ' +
        ' WHERE prior.execution_id=s.execution_id AND prior.step_order<s.step_order ' +
        ' AND prior.status NOT IN (\'completed\',\'skipped\')' +
        ') ORDER BY s.step_order ASC LIMIT 1 FOR UPDATE OF s',
        [execution.id]
      );
      if (!next.rowCount) {
        const remaining = await db.query(
          'SELECT count(*)::int AS n FROM key_crm_workflow_execution_steps ' +
          'WHERE execution_id=$1::uuid AND status NOT IN (\'completed\',\'skipped\')',
          [execution.id]
        );
        return Object.freeze({
          executionId: execution.id,
          executionRevision: Number(execution.revision),
          step: null,
          blocked: remaining.rows[0].n > 0
        });
      }

      const step = next.rows[0];
      if (!Number.isSafeInteger(Number(step.revision)) || Number(step.revision) >= Number.MAX_SAFE_INTEGER) {
        throw invalid('workflow_revision_overflow');
      }
      await assertLeaseStillLive(db, lease);
      const claimed = await db.query(
        'UPDATE key_crm_workflow_execution_steps ' +
        'SET status=\'running\',revision=revision+1,started_at=COALESCE(started_at,now()),' +
        'finished_at=NULL,error_code=NULL ' +
        'WHERE id=$1::uuid AND status=\'pending\' AND revision=$2 ' +
        'RETURNING id,step_id,step_order,operation,config,next_step_id,effect_key,status,revision,' +
        'result,error_code,created_at,started_at,finished_at',
        [step.id, step.revision]
      );
      if (!claimed.rowCount) throw invalid('workflow_step_claim_race');
      const executionRevision = await db.query(
        'UPDATE key_crm_workflow_executions SET revision=revision+1 ' +
        'WHERE id=$1::uuid AND revision=$2 RETURNING revision',
        [execution.id, execution.revision]
      );
      if (!executionRevision.rowCount) throw invalid('workflow_execution_stale_revision');
      await appendExecutionAudit(db, execution, 'workflow.execution.step.running', {
        stepId: step.step_id,
        stepOrder: Number(step.step_order),
        effectKey: step.effect_key,
        stepRevision: Number(claimed.rows[0].revision),
        executionRevision: Number(executionRevision.rows[0].revision),
        leaseAttempt: lease.attemptNumber
      });
      return Object.freeze({
        executionId: execution.id,
        executionRevision: Number(executionRevision.rows[0].revision),
        step: mapStep(claimed.rows[0]),
        blocked: false
      });
    },

    async transitionStep(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('invalid_workflow_step_transition_input');
      const allowed = new Set(['lease','stepId','toStatus','expectedStepRevision','result','errorCode','transactionClient']);
      if (Object.keys(input).some(key => !allowed.has(key))) throw invalid('unsupported_workflow_step_transition_field');
      const db = assertQueryable(input.transactionClient, 'workflow_execution_transaction_client_required');
      if (typeof input.stepId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(input.stepId)) {
        throw invalid('invalid_workflow_step_id');
      }
      if (!Number.isSafeInteger(input.expectedStepRevision) || input.expectedStepRevision < 0) {
        throw invalid('invalid_workflow_step_revision');
      }
      if (typeof input.toStatus !== 'string') throw invalid('invalid_workflow_step_status');
      const resultJson = normalizeStepJson(input.result, 'invalid_workflow_step_result');
      const errorCode = normalizeFailureCode(input.errorCode);
      if (errorCode !== null && !['waiting','retry_wait','failed'].includes(input.toStatus)) {
        throw invalid('step_error_code_not_allowed_for_status');
      }
      const { lease, execution } = await lockCurrentLease(db, input.lease);
      if (execution.status !== 'running') throw invalid('workflow_execution_not_running');
      const selected = await db.query(
        'SELECT id,step_id,step_order,operation,config,next_step_id,effect_key,status,revision,' +
        'result,error_code,created_at,started_at,finished_at ' +
        'FROM key_crm_workflow_execution_steps ' +
        'WHERE execution_id=$1::uuid AND step_id=$2 FOR UPDATE',
        [execution.id, input.stepId]
      );
      if (!selected.rowCount) throw invalid('workflow_step_not_found');
      const step = selected.rows[0];
      if (Number(step.revision) !== input.expectedStepRevision) throw invalid('workflow_step_stale_revision');
      if (step.status === 'pending' && input.toStatus === 'running') {
        throw invalid('workflow_step_must_be_claimed_in_order');
      }
      const validation = validateWorkflowStepTransition({
        from: step.status,
        to: input.toStatus,
        hasValidLease: true,
        expectedRevision: input.expectedStepRevision,
        actualRevision: Number(step.revision)
      });
      if (!validation.valid) throw transitionError('workflow_step_transition_rejected', validation);
      if (validation.idempotent) return Object.freeze({ changed: false, step: mapStep(step), executionRevision: Number(execution.revision) });
      await assertLeaseStillLive(db, lease);
      if (Number(step.revision) >= Number.MAX_SAFE_INTEGER ||
          Number(execution.revision) >= Number.MAX_SAFE_INTEGER) throw invalid('workflow_revision_overflow');
      const updated = await db.query(
        'UPDATE key_crm_workflow_execution_steps SET status=$3,revision=revision+1,' +
        'result=COALESCE($4::jsonb,result),error_code=$5,' +
        'started_at=CASE WHEN $3=\'running\' THEN COALESCE(started_at,now()) ELSE started_at END,' +
        'finished_at=CASE WHEN $3 IN (\'completed\',\'skipped\',\'failed\',\'cancelled\') THEN now() ELSE NULL END ' +
        'WHERE id=$1::uuid AND revision=$2 RETURNING id,step_id,step_order,operation,config,next_step_id,' +
        'effect_key,status,revision,result,error_code,created_at,started_at,finished_at',
        [step.id, input.expectedStepRevision, input.toStatus, resultJson, errorCode]
      );
      if (!updated.rowCount) throw invalid('workflow_step_stale_revision');
      const executionUpdated = await db.query(
        'UPDATE key_crm_workflow_executions SET revision=revision+1 ' +
        'WHERE id=$1::uuid AND revision=$2 RETURNING revision',
        [execution.id, execution.revision]
      );
      if (!executionUpdated.rowCount) throw invalid('workflow_execution_stale_revision');
      await appendExecutionAudit(db, execution, 'workflow.execution.step.' + input.toStatus, {
        stepId: step.step_id,
        from: step.status,
        to: input.toStatus,
        stepRevision: Number(updated.rows[0].revision),
        executionRevision: Number(executionUpdated.rows[0].revision),
        errorCode
      });
      return Object.freeze({
        changed: true,
        step: mapStep(updated.rows[0]),
        executionRevision: Number(executionUpdated.rows[0].revision)
      });
    },

    async transitionExecution(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('invalid_workflow_execution_transition_input');
      const allowed = new Set(['lease','toStatus','failureCode','transactionClient']);
      if (Object.keys(input).some(key => !allowed.has(key))) throw invalid('unsupported_workflow_execution_transition_field');
      const db = assertQueryable(input.transactionClient, 'workflow_execution_transaction_client_required');
      if (typeof input.toStatus !== 'string') throw invalid('invalid_workflow_execution_status');
      const failureCode = normalizeFailureCode(input.failureCode);
      if (input.toStatus !== 'failed' && failureCode !== null) throw invalid('failure_code_only_allowed_for_failed_execution');
      const { lease, execution } = await lockCurrentLease(db, input.lease);
      const validation = validateWorkflowExecutionTransition({
        from: execution.status,
        to: input.toStatus,
        hasValidLease: true,
        expectedRevision: lease.expectedRevision,
        actualRevision: Number(execution.revision)
      });
      if (!validation.valid) throw transitionError('workflow_execution_transition_rejected', validation);
      if (validation.idempotent) return Object.freeze({
        changed: false, executionId: execution.id, status: execution.status,
        revision: Number(execution.revision)
      });
      if (input.toStatus === 'completed') {
        const unfinished = await db.query(
          'SELECT count(*)::int AS n FROM key_crm_workflow_execution_steps ' +
          'WHERE execution_id=$1::uuid AND status NOT IN (\'completed\',\'skipped\')',
          [execution.id]
        );
        if (unfinished.rows[0].n !== 0) throw invalid('workflow_execution_steps_incomplete');
      }
      await assertLeaseStillLive(db, lease);
      if (Number(execution.revision) >= Number.MAX_SAFE_INTEGER) throw invalid('workflow_revision_overflow');
      const updated = await db.query(
        'UPDATE key_crm_workflow_executions SET status=$2,revision=revision+1,' +
        'started_at=CASE WHEN $2=\'running\' THEN COALESCE(started_at,now()) ELSE started_at END,' +
        'finished_at=CASE WHEN $2 IN (\'completed\',\'skipped\',\'failed\',\'cancelled\') THEN now() ELSE NULL END,' +
        'failure_code=$3 WHERE id=$1::uuid AND revision=$4 ' +
        'RETURNING id,status,revision,started_at,finished_at,failure_code',
        [execution.id, input.toStatus, failureCode, lease.expectedRevision]
      );
      if (!updated.rowCount) throw invalid('workflow_execution_stale_revision');
      await appendExecutionAudit(db, execution, 'workflow.execution.' + input.toStatus, {
        status: updated.rows[0].status,
        revision: Number(updated.rows[0].revision),
        failureCode
      });
      return Object.freeze({
        changed: true,
        executionId: updated.rows[0].id,
        status: updated.rows[0].status,
        revision: Number(updated.rows[0].revision),
        startedAt: updated.rows[0].started_at instanceof Date ? updated.rows[0].started_at.toISOString() : updated.rows[0].started_at,
        finishedAt: updated.rows[0].finished_at instanceof Date ? updated.rows[0].finished_at.toISOString() : updated.rows[0].finished_at,
        failureCode: updated.rows[0].failure_code
      });
    },

    async getExecution({ executionId, queryable = pool }) {
      const db = assertQueryable(queryable, 'workflow_execution_queryable_required');
      const result = await db.query(
        `SELECT id, execution_key, workflow_id, workflow_version_id, workflow_version,
                source_event_id, trigger_occurrence_id, trigger_event_type,
                activation_revision, plan, plan_fingerprint, source_snapshot,
                status, revision, initial_job_id, created_at, started_at, finished_at, failure_code
         FROM key_crm_workflow_executions WHERE id=$1::uuid`,
        [executionId]
      );
      if (!result.rows[0]) return null;
      const steps = await db.query(
        'SELECT id,step_id,step_order,operation,config,next_step_id,effect_key,status,revision,' +
        'result,error_code,created_at,started_at,finished_at ' +
        'FROM key_crm_workflow_execution_steps WHERE execution_id=$1::uuid ORDER BY step_order ASC',
        [executionId]
      );
      return Object.freeze({
        ...mapExecution(result.rows[0], false),
        steps: Object.freeze(steps.rows.map(mapStep))
      });
    }
  };
}
