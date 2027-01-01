import test from 'node:test';
import assert from 'node:assert/strict';
import { compileWorkflowGraph } from '../src/crm-workflow-graph-compiler.mjs';
import {
  buildWorkflowExecutionKey,
  buildWorkflowStepIdempotencyKey,
  normalizeWorkflowExecution,
  validateWorkflowExecutionTransition,
  validateWorkflowStepTransition
} from '../src/crm-workflow-execution-contract.mjs';

const graph = () => ({
  schemaVersion: 1,
  nodes: [
    { id: 'trigger-1', type: 'trigger', config: { triggerEventType: 'lead.created.manual' } },
    { id: 'condition-1', type: 'condition', config: { conditions: { source: 'Avito' } } },
    { id: 'action-1', type: 'action', config: {
      actionType: 'notify_manager', notificationTitle: 'New lead', notificationMessage: 'Review lead'
    } }
  ],
  edges: [
    { id: 'edge-1', from: 'trigger-1', to: 'condition-1' },
    { id: 'edge-2', from: 'condition-1', to: 'action-1' }
  ]
});
const executionInput = () => ({
  executionId: 'exec-1',
  workflowId: 'workflow-1',
  workflowVersionId: 'workflow-version-4',
  workflowVersion: 4,
  triggerOccurrenceId: 'event-987',
  triggerEventType: 'lead.created.manual',
  plan: compileWorkflowGraph(graph())
});

test('normalizes and pins an immutable compiled plan to an execution', () => {
  const execution = normalizeWorkflowExecution(executionInput());
  assert.equal(execution.schemaVersion, 1);
  assert.equal(execution.workflowVersionId, 'workflow-version-4');
  assert.equal(execution.plan.planFingerprint, executionInput().plan.planFingerprint);
  assert.ok(Object.isFrozen(execution));
  assert.ok(Object.isFrozen(execution.plan.steps[0].config));
});

test('execution key is deterministic and independent of queue delivery identity', () => {
  const identity = { workflowId: 'workflow-1', workflowVersionId: 'version-4', triggerOccurrenceId: 'event-987' };
  assert.equal(buildWorkflowExecutionKey(identity), buildWorkflowExecutionKey({ ...identity }));
  assert.notEqual(buildWorkflowExecutionKey(identity), buildWorkflowExecutionKey({ ...identity, triggerOccurrenceId: 'event-988' }));
});

test('step idempotency key is stable for the same logical step and version', () => {
  const identity = { executionKey: 'a'.repeat(64), stepId: 'action-1', operationVersion: 1 };
  assert.equal(buildWorkflowStepIdempotencyKey(identity), buildWorkflowStepIdempotencyKey({ ...identity }));
  assert.notEqual(buildWorkflowStepIdempotencyKey(identity),
    buildWorkflowStepIdempotencyKey({ ...identity, operationVersion: 2 }));
  assert.notEqual(buildWorkflowStepIdempotencyKey(identity),
    buildWorkflowStepIdempotencyKey({ ...identity, stepId: 'action-2' }));
});

test('rejects invalid IDs and unsupported execution fields', () => {
  const input = executionInput();
  input.workflowId = '../workflow';
  input.debug = true;
  assert.throws(() => normalizeWorkflowExecution(input), error =>
    error.code === 'invalid_workflow_execution' &&
    error.validation.errors.some(issue => issue.code === 'invalid_identifier') &&
    error.validation.errors.some(issue => issue.code === 'unsupported_execution_field'));
});

test('rejects invalid workflow version and malformed plan fingerprints', () => {
  const input = executionInput();
  input.workflowVersion = 0;
  input.plan = { ...input.plan, registryFingerprint: 'bad' };
  assert.throws(() => normalizeWorkflowExecution(input), error =>
    error.validation.errors.some(issue => issue.code === 'invalid_workflow_version') &&
    error.validation.errors.some(issue => issue.code === 'invalid_plan_fingerprint'));
});

test('rejects a plan whose fingerprint no longer matches its content', () => {
  const input = executionInput();
  input.plan = { ...input.plan, entryStepId: 'condition-1' };
  assert.throws(() => normalizeWorkflowExecution(input), error =>
    error.validation.errors.some(issue => issue.code === 'compiled_plan_fingerprint_mismatch'));
});

test('execution transition allows queue claim and leased completion', () => {
  assert.equal(validateWorkflowExecutionTransition({ from: 'queued', to: 'running' }).valid, true);
  assert.equal(validateWorkflowExecutionTransition({
    from: 'running', to: 'completed', hasValidLease: true, expectedRevision: 3, actualRevision: 3
  }).valid, true);
});

test('execution transition rejects stale revision and missing active lease', () => {
  const stale = validateWorkflowExecutionTransition({
    from: 'running', to: 'completed', hasValidLease: true, expectedRevision: 2, actualRevision: 3
  });
  assert.equal(stale.valid, false);
  assert.ok(stale.errors.some(issue => issue.code === 'stale_revision'));
  const noLease = validateWorkflowExecutionTransition({ from: 'running', to: 'failed' });
  assert.ok(noLease.errors.some(issue => issue.code === 'active_lease_required'));
});

test('execution terminal states cannot transition again', () => {
  const result = validateWorkflowExecutionTransition({ from: 'completed', to: 'queued' });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(issue => issue.code === 'terminal_state_immutable'));
});

test('same-state transition is idempotent', () => {
  const result = validateWorkflowExecutionTransition({ from: 'waiting', to: 'waiting' });
  assert.deepEqual(result, { valid: true, idempotent: true, errors: [] });
});

test('step transitions require a lease while running', () => {
  assert.equal(validateWorkflowStepTransition({ from: 'pending', to: 'running' }).valid, true);
  assert.equal(validateWorkflowStepTransition({
    from: 'running', to: 'retry_wait', hasValidLease: true
  }).valid, true);
  assert.ok(validateWorkflowStepTransition({ from: 'running', to: 'completed' }).errors
    .some(issue => issue.code === 'active_lease_required'));
});

test('waiting and retry steps can resume, but terminal steps cannot', () => {
  assert.equal(validateWorkflowStepTransition({ from: 'waiting', to: 'pending' }).valid, true);
  assert.equal(validateWorkflowStepTransition({ from: 'retry_wait', to: 'pending' }).valid, true);
  assert.equal(validateWorkflowStepTransition({ from: 'failed', to: 'pending' }).valid, false);
});


test('rejects a plan pinned to a different trigger occurrence type', () => {
  const input = executionInput();
  input.triggerEventType = 'task.created';
  assert.throws(() => normalizeWorkflowExecution(input), error =>
    error.validation.errors.some(issue => issue.code === 'trigger_type_mismatch'));
});

test('rejects unsupported compiled plan fields', () => {
  const input = executionInput();
  input.plan = { ...input.plan, debug: true };
  assert.throws(() => normalizeWorkflowExecution(input), error =>
    error.validation.errors.some(issue => issue.code === 'unsupported_compiled_plan_field'));
});


test('rejects unsupported compiled plan step fields', () => {
  const input = executionInput();
  input.plan = {
    ...input.plan,
    steps: input.plan.steps.map((step, index) => index === 1 ? { ...step, debug: true } : step)
  };
  assert.throws(() => normalizeWorkflowExecution(input), error =>
    error.validation.errors.some(issue => issue.code === 'unsupported_plan_step_field'));
});

test('rejects invalid compiled plan topology', () => {
  const input = executionInput();
  input.plan = {
    ...input.plan,
    steps: input.plan.steps.map((step, index) => index === 0 ? { ...step, operation: 'action' } : step)
  };
  assert.throws(() => normalizeWorkflowExecution(input), error =>
    error.validation.errors.some(issue => issue.code === 'invalid_plan_topology'));
});
