import test from 'node:test';
import assert from 'node:assert/strict';
import { compileWorkflowGraph } from '../src/crm-workflow-graph-compiler.mjs';
import {
  buildWorkflowExecutionCreateCommand,
  buildWorkflowRepositoryStepKey,
  normalizeWorkflowExecutionLease,
  validateWorkflowExecutionLeaseFence,
  WORKFLOW_EXECUTION_JOB_TYPE,
  WORKFLOW_EXECUTION_REPOSITORY_METHODS
} from '../src/crm-workflow-execution-repository-contract.mjs';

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
const execution = () => ({
  executionId: 'exec-1',
  workflowId: 'workflow-1',
  workflowVersionId: 'workflow-version-4',
  workflowVersion: 4,
  triggerOccurrenceId: 'event-987',
  triggerEventType: 'lead.created.manual',
  plan: compileWorkflowGraph(graph())
});
const leaseInput = () => ({
  jobId: '11111111-1111-4111-8111-111111111111',
  workerId: 'worker-01',
  attemptNumber: 2,
  executionId: 'exec-1',
  executionKey: 'a'.repeat(64),
  expectedRevision: 7
});
const job = (lease, overrides = {}) => ({
  id: lease.jobId,
  status: 'running',
  locked_by: lease.workerId,
  attempts: lease.attemptNumber,
  locked_until: '2026-12-10T12:05:00.000Z',
  payload: { executionId: lease.executionId, executionKey: lease.executionKey },
  ...overrides
});

test('builds an immutable execution + queue command with one logical idempotency key', () => {
  const command = buildWorkflowExecutionCreateCommand({ execution: execution() });
  assert.equal(command.queue.jobType, WORKFLOW_EXECUTION_JOB_TYPE);
  assert.equal(command.queue.idempotencyKey, command.execution.executionKey);
  assert.equal(command.queue.payload.executionId, command.execution.executionId);
  assert.equal(command.queue.payload.planFingerprint, command.execution.plan.planFingerprint);
  assert.deepEqual(command.transaction.operations, [
    'insert_execution_if_absent', 'enqueue_job_using_same_transaction_client', 'commit'
  ]);
  assert.ok(Object.isFrozen(command));
  assert.ok(Object.isFrozen(command.queue.payload));
});

test('allows bounded queue configuration and rejects out-of-range values', () => {
  const command = buildWorkflowExecutionCreateCommand({
    execution: execution(), priority: 25, maxAttempts: 8
  });
  assert.equal(command.queue.priority, 25);
  assert.equal(command.queue.maxAttempts, 8);
  assert.throws(() => buildWorkflowExecutionCreateCommand({ execution: execution(), priority: 101 }),
    error => error.code === 'invalid_execution_job_priority');
  assert.throws(() => buildWorkflowExecutionCreateCommand({ execution: execution(), maxAttempts: 26 }),
    error => error.code === 'invalid_execution_job_max_attempts');
});

test('rejects missing execution envelope before producing a queue command', () => {
  assert.throws(() => buildWorkflowExecutionCreateCommand({ execution: null }),
    error => error.code === 'invalid_workflow_execution');
});

test('normalizes a queue claim into a fencing lease snapshot', () => {
  const lease = normalizeWorkflowExecutionLease(leaseInput());
  assert.equal(lease.attemptNumber, 2);
  assert.equal(lease.expectedRevision, 7);
  assert.ok(Object.isFrozen(lease));
});

test('rejects malformed queue lease identity', () => {
  const input = leaseInput();
  input.jobId = 'not-a-uuid';
  input.attemptNumber = 0;
  assert.throws(() => normalizeWorkflowExecutionLease(input), error =>
    error.code === 'invalid_workflow_execution_lease' &&
    error.validation.errors.some(issue => issue.code === 'invalid_job_id') &&
    error.validation.errors.some(issue => issue.code === 'invalid_attempt_number'));
});

test('accepts a current queue lease with matching execution payload', () => {
  const lease = normalizeWorkflowExecutionLease(leaseInput());
  const result = validateWorkflowExecutionLeaseFence({
    lease, currentJob: job(lease), now: '2026-12-10T12:04:00.000Z'
  });
  assert.deepEqual(result, { valid: true, errors: [] });
});

test('rejects a stale claim generation after the queue job is reclaimed', () => {
  const lease = normalizeWorkflowExecutionLease(leaseInput());
  const result = validateWorkflowExecutionLeaseFence({
    lease, currentJob: job(lease, { attempts: 3 }), now: '2026-12-10T12:04:00.000Z'
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(issue => issue.code === 'stale_lease_generation'));
});

test('rejects expired, reassigned and mismatched execution leases', () => {
  const lease = normalizeWorkflowExecutionLease(leaseInput());
  const expired = validateWorkflowExecutionLeaseFence({
    lease, currentJob: job(lease), now: '2026-12-10T12:06:00.000Z'
  });
  assert.ok(expired.errors.some(issue => issue.code === 'lease_expired'));
  const reassigned = validateWorkflowExecutionLeaseFence({
    lease, currentJob: job(lease, { locked_by: 'worker-02' }), now: '2026-12-10T12:04:00.000Z'
  });
  assert.ok(reassigned.errors.some(issue => issue.code === 'lease_worker_mismatch'));
  const wrongExecution = validateWorkflowExecutionLeaseFence({
    lease, currentJob: job(lease, { payload: { executionId: 'exec-other', executionKey: lease.executionKey } }),
    now: '2026-12-10T12:04:00.000Z'
  });
  assert.ok(wrongExecution.errors.some(issue => issue.code === 'lease_execution_mismatch'));
});

test('builds a step key only for a node in the pinned compiled plan', () => {
  const rawExecution = execution();
  const key = buildWorkflowRepositoryStepKey({ execution: rawExecution, stepId: 'action-1' });
  const normalizedExecution = buildWorkflowExecutionCreateCommand({ execution: rawExecution }).execution;
  assert.equal(buildWorkflowRepositoryStepKey({ execution: normalizedExecution, stepId: 'action-1' }), key);
  assert.match(key, /^[a-f0-9]{64}$/);
  assert.throws(() => buildWorkflowRepositoryStepKey({
    execution: execution(), stepId: 'unknown-node'
  }), error => error.code === 'workflow_step_not_in_pinned_plan');
});

test('exposes the repository boundary as a declarative contract', () => {
  const names = WORKFLOW_EXECUTION_REPOSITORY_METHODS.map(method => method.name);
  assert.deepEqual(names, [
    'getPublishedWorkflowVersion', 'createExecutionAndEnqueue', 'getExecution',
    'claimNextStep', 'transitionExecution', 'transitionStep', 'appendExecutionAudit'
  ]);
  assert.ok(Object.isFrozen(WORKFLOW_EXECUTION_REPOSITORY_METHODS[0]));
});
