import {
  normalizeWorkflowExecution,
  buildWorkflowStepIdempotencyKey
} from './crm-workflow-execution-contract.mjs';

const JOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const WORKER_ID = /^[a-zA-Z0-9_.:-]{1,120}$/;
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const JOB_TYPE = 'crm.workflow.execute.v1';

function invalid(code, errors = []) {
  const error = new TypeError(code);
  error.code = code;
  error.validation = Object.freeze({ valid: false, errors: Object.freeze(errors) });
  return error;
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/**
 * Builds the deterministic command envelope for a future atomic repository
 * operation. It performs no database or queue I/O.
 */
export function buildWorkflowExecutionCreateCommand(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw invalid('invalid_execution_create_command');
  }
  const execution = normalizeWorkflowExecution(input.execution);
  const priority = input.priority ?? 0;
  const maxAttempts = input.maxAttempts ?? 5;
  if (!Number.isInteger(priority) || priority < -100 || priority > 100) {
    throw invalid('invalid_execution_job_priority');
  }
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 25) {
    throw invalid('invalid_execution_job_max_attempts');
  }
  const queuePayload = {
    schemaVersion: 1,
    executionId: execution.executionId,
    executionKey: execution.executionKey,
    workflowVersionId: execution.workflowVersionId,
    planFingerprint: execution.plan.planFingerprint
  };
  return deepFreeze({
    execution,
    queue: {
      jobType: JOB_TYPE,
      payloadVersion: 1,
      priority,
      maxAttempts,
      idempotencyKey: execution.executionKey,
      payload: queuePayload
    },
    transaction: {
      required: true,
      operations: Object.freeze([
        'insert_execution_if_absent',
        'enqueue_job_using_same_transaction_client',
        'commit'
      ])
    }
  });
}

/**
 * Captures the queue claim generation as a fencing value for execution writes.
 * A repository must re-check this tuple against the current queue row inside
 * the same transaction as every execution/step mutation.
 */
export function normalizeWorkflowExecutionLease(input) {
  const errors = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw invalid('invalid_workflow_execution_lease');
  }
  if (typeof input.jobId !== 'string' || !JOB_ID.test(input.jobId)) errors.push({ code: 'invalid_job_id', path: 'jobId' });
  if (typeof input.workerId !== 'string' || !WORKER_ID.test(input.workerId)) errors.push({ code: 'invalid_worker_id', path: 'workerId' });
  if (!Number.isSafeInteger(input.attemptNumber) || input.attemptNumber < 1) errors.push({ code: 'invalid_attempt_number', path: 'attemptNumber' });
  for (const key of ['executionId', 'executionKey']) {
    if (typeof input[key] !== 'string' || !ID.test(input[key])) errors.push({ code: 'invalid_identifier', path: key });
  }
  if (!Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0) {
    errors.push({ code: 'invalid_expected_revision', path: 'expectedRevision' });
  }
  if (errors.length) throw invalid('invalid_workflow_execution_lease', errors);
  return deepFreeze({
    jobId: input.jobId,
    workerId: input.workerId,
    attemptNumber: input.attemptNumber,
    executionId: input.executionId,
    executionKey: input.executionKey,
    expectedRevision: input.expectedRevision
  });
}

/**
 * Purely verifies the lease snapshot returned by the queue. The caller must
 * obtain currentJob from Event Core PostgreSQL inside the mutation transaction.
 */
export function validateWorkflowExecutionLeaseFence({ lease, currentJob, now }) {
  const errors = [];
  if (!lease || typeof lease !== 'object' || Array.isArray(lease) ||
      !currentJob || typeof currentJob !== 'object' || Array.isArray(currentJob)) {
    return Object.freeze({ valid: false, errors: Object.freeze([{ code: 'invalid_lease_fence_input', path: '$' }]) });
  }
  const instant = new Date(now);
  if (!Number.isFinite(instant.getTime())) errors.push({ code: 'invalid_current_time', path: 'now' });
  if (currentJob.id !== lease.jobId) errors.push({ code: 'lease_job_mismatch', path: 'currentJob.id' });
  if (currentJob.status !== 'running') errors.push({ code: 'lease_not_running', path: 'currentJob.status' });
  if (currentJob.locked_by !== lease.workerId) errors.push({ code: 'lease_worker_mismatch', path: 'currentJob.locked_by' });
  if (currentJob.attempts !== lease.attemptNumber) errors.push({ code: 'stale_lease_generation', path: 'currentJob.attempts' });
  const lockedUntil = new Date(currentJob.locked_until);
  if (!Number.isFinite(lockedUntil.getTime()) || Number.isFinite(instant.getTime()) && lockedUntil <= instant) {
    errors.push({ code: 'lease_expired', path: 'currentJob.locked_until' });
  }
  const payload = currentJob.payload;
  if (!payload || payload.executionId !== lease.executionId || payload.executionKey !== lease.executionKey) {
    errors.push({ code: 'lease_execution_mismatch', path: 'currentJob.payload' });
  }
  return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
}

/** Stable step-effect key derived from the pinned execution and plan node. */
export function buildWorkflowRepositoryStepKey({ execution, stepId, operationVersion = 1 }) {
  const executionInput = execution?.schemaVersion === 1 && execution?.executionKey
    ? {
        executionId: execution.executionId,
        workflowId: execution.workflowId,
        workflowVersionId: execution.workflowVersionId,
        workflowVersion: execution.workflowVersion,
        triggerOccurrenceId: execution.triggerOccurrenceId,
        triggerEventType: execution.triggerEventType,
        plan: execution.plan
      }
    : execution;
  const normalized = normalizeWorkflowExecution(executionInput);
  if (execution?.executionKey && execution.executionKey !== normalized.executionKey) {
    throw invalid('workflow_execution_key_mismatch');
  }
  if (!normalized.plan.steps.some(step => step.stepId === stepId)) {
    throw invalid('workflow_step_not_in_pinned_plan', [{ code: 'unknown_step_id', path: 'stepId' }]);
  }
  return buildWorkflowStepIdempotencyKey({
    executionKey: normalized.executionKey,
    stepId,
    operationVersion
  });
}

export const WORKFLOW_EXECUTION_JOB_TYPE = JOB_TYPE;
export const WORKFLOW_EXECUTION_REPOSITORY_METHODS = deepFreeze([
  { name: 'getPublishedWorkflowVersion', purpose: 'Load an immutable, activated version and its pinned graph/plan snapshot.' },
  { name: 'createExecutionAndEnqueue', purpose: 'Insert execution and enqueue its first job using one PostgreSQL transaction client.' },
  { name: 'getExecution', purpose: 'Read execution identity, pinned plan, status and revision under caller scope.' },
  { name: 'claimNextStep', purpose: 'Claim the next eligible step after verifying the current queue lease fence.' },
  { name: 'transitionExecution', purpose: 'Apply an allowed execution transition with expected revision and current queue lease.' },
  { name: 'transitionStep', purpose: 'Apply an allowed step transition with stable effect key and current queue lease.' },
  { name: 'appendExecutionAudit', purpose: 'Append a canonical Event Core audit event in the same transaction as its state change.' }
]);
