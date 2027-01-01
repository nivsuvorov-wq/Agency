import { createHash } from 'node:crypto';

const EXECUTION_STATES = Object.freeze([
  'queued', 'running', 'waiting', 'retry_wait', 'completed', 'skipped', 'failed', 'cancelled'
]);
const STEP_STATES = Object.freeze([
  'pending', 'running', 'waiting', 'retry_wait', 'completed', 'skipped', 'failed', 'cancelled'
]);
const TERMINAL_STATES = new Set(['completed', 'skipped', 'failed', 'cancelled']);
const EXECUTION_TRANSITIONS = Object.freeze({
  queued: new Set(['running', 'skipped', 'failed', 'cancelled']),
  running: new Set(['waiting', 'retry_wait', 'completed', 'skipped', 'failed', 'cancelled']),
  waiting: new Set(['queued', 'failed', 'cancelled']),
  retry_wait: new Set(['queued', 'failed', 'cancelled'])
});
const STEP_TRANSITIONS = Object.freeze({
  pending: new Set(['running', 'skipped', 'cancelled']),
  running: new Set(['waiting', 'retry_wait', 'completed', 'skipped', 'failed', 'cancelled']),
  waiting: new Set(['pending', 'failed', 'cancelled']),
  retry_wait: new Set(['pending', 'failed', 'cancelled'])
});
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const FINGERPRINT_PATTERN = /^[a-f0-9]{64}$/;

const issue = (code, path, details = {}) => Object.freeze({ code, path, ...details });
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function hash(value) {
  return createHash('sha256').update(stableJson(value), 'utf8').digest('hex');
}

function assertIdentifier(value, path, errors) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) {
    errors.push(issue('invalid_identifier', path));
    return false;
  }
  return true;
}

function validateCompiledPlan(plan, errors) {
  if (!isRecord(plan)) {
    errors.push(issue('invalid_compiled_plan', 'plan'));
    return;
  }
  if (Object.keys(plan).some(key => !['planSchemaVersion', 'compilerVersion', 'sourceGraphFingerprint', 'registryFingerprint', 'entryStepId', 'steps', 'planFingerprint'].includes(key))) {
    errors.push(issue('unsupported_compiled_plan_field', 'plan'));
  }
  if (plan.planSchemaVersion !== 1 || plan.compilerVersion !== 1) {
    errors.push(issue('unsupported_compiled_plan_version', 'plan'));
  }
  for (const key of ['sourceGraphFingerprint', 'registryFingerprint', 'planFingerprint']) {
    if (typeof plan[key] !== 'string' || !FINGERPRINT_PATTERN.test(plan[key])) {
      errors.push(issue('invalid_plan_fingerprint', `plan.${key}`));
    }
  }
  if (!Array.isArray(plan.steps) || plan.steps.length < 2 || plan.steps.length > 100) {
    errors.push(issue('invalid_plan_steps', 'plan.steps'));
    return;
  }
  const stepIds = new Set();
  for (let index = 0; index < plan.steps.length; index += 1) {
    const step = plan.steps[index];
    if (!isRecord(step) || !assertIdentifier(step.stepId, `plan.steps[${index}].stepId`, errors)) continue;
    if (stepIds.has(step.stepId)) errors.push(issue('duplicate_plan_step_id', `plan.steps[${index}].stepId`));
    stepIds.add(step.stepId);
    if (Object.keys(step).some(key => !['stepId', 'operation', 'config', 'nextStepId'].includes(key))) {
      errors.push(issue('unsupported_plan_step_field', `plan.steps[${index}]`));
    }
    if (!['trigger', 'condition', 'action'].includes(step.operation) || !isRecord(step.config)) {
      errors.push(issue('invalid_plan_step', `plan.steps[${index}]`));
    }
  }
  const { planFingerprint, ...body } = plan;
  if (typeof planFingerprint === 'string' && FINGERPRINT_PATTERN.test(planFingerprint) &&
      hash(body) !== planFingerprint) {
    errors.push(issue('compiled_plan_fingerprint_mismatch', 'plan.planFingerprint'));
  }
  if (plan.entryStepId !== plan.steps[0]?.stepId) {
    errors.push(issue('invalid_plan_entry_step', 'plan.entryStepId'));
  }
  if (plan.steps[0]?.operation !== 'trigger' || plan.steps.at(-1)?.operation !== 'action' ||
      plan.steps.filter(step => step?.operation === 'trigger').length !== 1 ||
      plan.steps.filter(step => step?.operation === 'action').length !== 1) {
    errors.push(issue('invalid_plan_topology', 'plan.steps'));
  }
  for (let index = 0; index < plan.steps.length; index += 1) {
    const expectedNext = plan.steps[index + 1]?.stepId ?? null;
    if (plan.steps[index]?.nextStepId !== expectedNext) {
      errors.push(issue('invalid_plan_step_order', `plan.steps[${index}].nextStepId`));
    }
  }
}

function normalizeIdentityString(value, path, errors) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) {
    errors.push(issue('invalid_identifier', path));
    return null;
  }
  return value;
}

/**
 * Builds a deterministic logical execution key. Queue job IDs and timestamps
 * are intentionally excluded: delivery attempts are not execution identity.
 */
export function buildWorkflowExecutionKey(input) {
  const errors = [];
  if (!isRecord(input)) throw new TypeError('invalid_workflow_execution_identity');
  const identity = {
    workflowId: normalizeIdentityString(input.workflowId, 'workflowId', errors),
    workflowVersionId: normalizeIdentityString(input.workflowVersionId, 'workflowVersionId', errors),
    triggerOccurrenceId: normalizeIdentityString(input.triggerOccurrenceId, 'triggerOccurrenceId', errors)
  };
  if (errors.length) {
    const error = new TypeError('invalid_workflow_execution_identity');
    error.code = 'invalid_workflow_execution_identity';
    error.validation = Object.freeze({ valid: false, errors: Object.freeze(errors) });
    throw error;
  }
  return hash({ schemaVersion: 1, ...identity });
}

/** Builds a stable idempotency key for one logical step effect. */
export function buildWorkflowStepIdempotencyKey(input) {
  const errors = [];
  if (!isRecord(input)) throw new TypeError('invalid_workflow_step_identity');
  const executionKey = normalizeIdentityString(input.executionKey, 'executionKey', errors);
  const stepId = normalizeIdentityString(input.stepId, 'stepId', errors);
  const operationVersion = input.operationVersion ?? 1;
  if (!Number.isInteger(operationVersion) || operationVersion < 1 || operationVersion > 1000) {
    errors.push(issue('invalid_operation_version', 'operationVersion'));
  }
  if (errors.length) {
    const error = new TypeError('invalid_workflow_step_identity');
    error.code = 'invalid_workflow_step_identity';
    error.validation = Object.freeze({ valid: false, errors: Object.freeze(errors) });
    throw error;
  }
  return hash({ schemaVersion: 1, executionKey, stepId, operationVersion });
}

/**
 * Validates and freezes the identity and immutable plan pin for one execution.
 * The caller supplies canonical IDs from a trusted Event Core boundary.
 */
export function normalizeWorkflowExecution(input) {
  const errors = [];
  if (!isRecord(input)) {
    const error = new TypeError('invalid_workflow_execution');
    error.code = 'invalid_workflow_execution';
    error.validation = Object.freeze({ valid: false, errors: Object.freeze([issue('invalid_execution', '$')]) });
    throw error;
  }
  const allowed = [
    'executionId', 'workflowId', 'workflowVersionId', 'workflowVersion',
    'triggerOccurrenceId', 'triggerEventType', 'plan'
  ];
  for (const key of Object.keys(input)) {
    if (!allowed.includes(key)) errors.push(issue('unsupported_execution_field', key));
  }
  for (const key of ['executionId', 'workflowId', 'workflowVersionId', 'triggerOccurrenceId', 'triggerEventType']) {
    assertIdentifier(input[key], key, errors);
  }
  if (!Number.isInteger(input.workflowVersion) || input.workflowVersion < 1) {
    errors.push(issue('invalid_workflow_version', 'workflowVersion'));
  }
  validateCompiledPlan(input.plan, errors);
  const compiledTriggerType = input.plan?.steps?.[0]?.config?.triggerEventType;
  if (typeof input.triggerEventType === 'string' &&
      typeof compiledTriggerType === 'string' &&
      compiledTriggerType !== input.triggerEventType) {
    errors.push(issue('trigger_type_mismatch', 'triggerEventType', {
      expected: compiledTriggerType,
      received: input.triggerEventType
    }));
  }
  if (errors.length) {
    const error = new TypeError('invalid_workflow_execution');
    error.code = 'invalid_workflow_execution';
    error.validation = Object.freeze({ valid: false, errors: Object.freeze(errors) });
    throw error;
  }
  const executionKey = buildWorkflowExecutionKey(input);
  const plan = deepFreeze(structuredClone(input.plan));
  return deepFreeze({
    schemaVersion: 1,
    executionId: input.executionId,
    executionKey,
    workflowId: input.workflowId,
    workflowVersionId: input.workflowVersionId,
    workflowVersion: input.workflowVersion,
    triggerOccurrenceId: input.triggerOccurrenceId,
    triggerEventType: input.triggerEventType,
    plan
  });
}

function validateTransition({ from, to, states, transitions, expectedRevision, actualRevision, hasValidLease }) {
  const errors = [];
  if (!states.includes(from)) errors.push(issue('unknown_current_state', 'from'));
  if (!states.includes(to)) errors.push(issue('unknown_next_state', 'to'));
  if (errors.length) return Object.freeze({ valid: false, idempotent: false, errors: Object.freeze(errors) });
  if (from === to) return Object.freeze({ valid: true, idempotent: true, errors: Object.freeze([]) });
  if (TERMINAL_STATES.has(from)) errors.push(issue('terminal_state_immutable', 'from', { state: from }));
  else if (!transitions[from]?.has(to)) errors.push(issue('transition_not_allowed', 'to', { from, to }));
  if (expectedRevision !== undefined || actualRevision !== undefined) {
    if (!Number.isInteger(expectedRevision) || !Number.isInteger(actualRevision) ||
        expectedRevision !== actualRevision) {
      errors.push(issue('stale_revision', 'revision'));
    }
  }
  if (from === 'running' && hasValidLease !== true) {
    errors.push(issue('active_lease_required', 'hasValidLease'));
  }
  return Object.freeze({ valid: errors.length === 0, idempotent: false, errors: Object.freeze(errors) });
}

export function validateWorkflowExecutionTransition(input) {
  if (!isRecord(input)) return Object.freeze({
    valid: false, idempotent: false, errors: Object.freeze([issue('invalid_transition_input', '$')])
  });
  return validateTransition({ ...input, states: EXECUTION_STATES, transitions: EXECUTION_TRANSITIONS });
}

export function validateWorkflowStepTransition(input) {
  if (!isRecord(input)) return Object.freeze({
    valid: false, idempotent: false, errors: Object.freeze([issue('invalid_transition_input', '$')])
  });
  return validateTransition({ ...input, states: STEP_STATES, transitions: STEP_TRANSITIONS });
}

export const WORKFLOW_EXECUTION_STATES = EXECUTION_STATES;
export const WORKFLOW_STEP_STATES = STEP_STATES;

function clonePlain(value) {
  if (Array.isArray(value)) return value.map(clonePlain);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, clonePlain(child)]));
  }
  return value;
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}
