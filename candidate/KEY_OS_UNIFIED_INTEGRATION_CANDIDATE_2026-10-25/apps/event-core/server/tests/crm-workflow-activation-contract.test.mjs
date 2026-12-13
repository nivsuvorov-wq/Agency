import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorkflowActivationCommand } from '../src/crm-workflow-activation-contract.mjs';

const WORKFLOW_ID = '11111111-1111-4111-8111-111111111111';
const VERSION_ID = '22222222-2222-4222-8222-222222222222';
const ACTOR_ID = '33333333-3333-4333-8333-333333333333';

function activation(overrides = {}) {
  return {
    workflowId: WORKFLOW_ID,
    operation: 'activate',
    workflowVersionId: VERSION_ID,
    expectedRevision: 0,
    idempotencyKey: 'activation-1',
    actorId: ACTOR_ID,
    ...overrides
  };
}

test('normalizes a version-pinned activation command', () => {
  const command = buildWorkflowActivationCommand(activation());
  assert.equal(command.workflowId, WORKFLOW_ID);
  assert.equal(command.workflowVersionId, VERSION_ID);
  assert.equal(command.operation, 'activate');
  assert.equal(command.expectedRevision, 0);
  assert.equal(command.transaction.required, true);
  assert.ok(Object.isFrozen(command));
  assert.ok(Object.isFrozen(command.transaction.operations));
});

test('normalizes deactivation without a target version', () => {
  const command = buildWorkflowActivationCommand(activation({
    operation: 'deactivate',
    workflowVersionId: undefined
  }));
  assert.equal(command.operation, 'deactivate');
  assert.equal(command.workflowVersionId, null);
});

test('rejects attempts to smuggle legacy enabled state or caller-selected status', () => {
  assert.throws(() => buildWorkflowActivationCommand(activation({ enabled: true })),
    error => error.code === 'unsupported_workflow_activation_field');
  assert.throws(() => buildWorkflowActivationCommand(activation({ status: 'active' })),
    error => error.code === 'unsupported_workflow_activation_field');
});

test('rejects unsupported operation and operation/version mismatch', () => {
  assert.throws(() => buildWorkflowActivationCommand(activation({ operation: 'publish' })),
    error => error.code === 'invalid_workflow_activation_operation');
  assert.throws(() => buildWorkflowActivationCommand(activation({
    operation: 'deactivate',
    workflowVersionId: VERSION_ID
  })), error => error.code === 'invalid_workflow_activation_operation_version');
  assert.throws(() => buildWorkflowActivationCommand(activation({
    operation: 'activate',
    workflowVersionId: null
  })), error => error.code === 'invalid_workflow_activation_identity');
});

test('requires a nonnegative safe activation revision', () => {
  assert.throws(() => buildWorkflowActivationCommand(activation({ expectedRevision: -1 })),
    error => error.code === 'invalid_workflow_activation_revision');
  assert.throws(() => buildWorkflowActivationCommand(activation({ expectedRevision: Number.MAX_SAFE_INTEGER + 1 })),
    error => error.code === 'invalid_workflow_activation_revision');
});

test('requires a bounded idempotency identity', () => {
  assert.throws(() => buildWorkflowActivationCommand(activation({ idempotencyKey: '' })),
    error => error.code === 'invalid_workflow_activation_idempotency_key');
  assert.throws(() => buildWorkflowActivationCommand(activation({ idempotencyKey: 'x'.repeat(129) })),
    error => error.code === 'invalid_workflow_activation_idempotency_key');
});

test('rejects caller-supplied runtime and authority fields', () => {
  assert.throws(() => buildWorkflowActivationCommand(activation({
    executionId: 'caller-selected'
  })), error => error.code === 'unsupported_workflow_activation_field');
});

test('declares transaction ordering with idempotency before revision comparison', () => {
  const command = buildWorkflowActivationCommand(activation());
  const operations = command.transaction.operations;
  assert.ok(operations.indexOf('resolve_activation_idempotency') <
    operations.indexOf('compare_expected_activation_revision'));
  assert.ok(operations.includes('append_immutable_activation_event'));
  assert.ok(operations.includes('update_activation_projection'));
});
