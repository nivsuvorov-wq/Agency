import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  buildWorkflowActionDispatchCommand,
  normalizeWorkflowActionDispatchResult
} from '../src/crm-workflow-action-executor-contract.mjs';

const payload = { leadId: 'lead-42', title: 'New lead' };
const canonical = value => Array.isArray(value) ? `[${value.map(canonical).join(',')}]` :
  value && typeof value === 'object' ? `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}` : JSON.stringify(value);
const fingerprint = createHash('sha256').update(canonical(payload)).digest('hex');
const pin = { adapterKey: 'crm.internal-notifications', adapterVersion: '1.2.0', contractFingerprint: 'a'.repeat(64) };
const execution = {
  executionId: 'execution-1', executionKey: 'execution-key-1', status: 'running', revision: 8,
  providerRegistryRevision: 4, providerRegistryFingerprint: 'b'.repeat(64),
  providerRegistrySnapshot: {
    schemaVersion: 1, revision: 4, fingerprint: 'b'.repeat(64),
    executionBindings: { 'action-1': { actionType: 'notify_manager', providerKey: 'internal.notifications', operationKey: 'notify_manager' } },
    providers: { 'internal.notifications': { enabled: true, idempotency: 'native',
      operations: { notify_manager: { executionAdapter: pin } } } }
  }
};
const step = { stepId: 'action-1', effectKey: 'c'.repeat(64), operation: 'action',
  status: 'running', config: { actionType: 'notify_manager' } };
const effect = {
  effectKey: step.effectKey, stepId: step.stepId, status: 'dispatching',
  executionRevision: 8, attemptCount: 1, providerKey: 'internal.notifications',
  operationKey: 'notify_manager', providerRegistryRevision: 4,
  providerRegistryFingerprint: 'b'.repeat(64), providerSupportsIdempotency: true,
  providerIdempotencyKey: step.effectKey, requestFingerprint: fingerprint, requestPayload: payload
};
const lease = { executionId: 'execution-1', executionKey: 'execution-key-1',
  expectedRevision: 8, jobId: 'job-1', workerId: 'worker-1', attemptNumber: 2 };
const adapter = { providerKey: 'internal.notifications', operationKey: 'notify_manager', ...pin };

test('authorizes a provider dispatch only from a durable dispatching effect and exact pins', () => {
  const command = buildWorkflowActionDispatchCommand({ execution, step, effect, lease, adapter });
  assert.equal(command.effect.providerIdempotencyKey, step.effectKey);
  assert.equal(command.registry.revision, 4);
  assert.equal(command.adapter.contractFingerprint, pin.contractFingerprint);
  assert.equal(Object.isFrozen(command.effect.requestPayload), true);
});

test('rejects stale lease, wrong execution binding, adapter drift and non-durable effect', () => {
  assert.throws(() => buildWorkflowActionDispatchCommand({
    execution, step, effect, lease: { ...lease, expectedRevision: 7 }, adapter
  }), error => error.code === 'workflow_action_dispatch_execution_lease_mismatch');
  assert.throws(() => buildWorkflowActionDispatchCommand({
    execution, step, effect: { ...effect, status: 'prepared' }, lease, adapter
  }), error => error.code === 'workflow_action_dispatch_effect_not_durable');
  assert.throws(() => buildWorkflowActionDispatchCommand({
    execution, step, effect, lease, adapter: { ...adapter, adapterVersion: '9.9.9' }
  }), error => error.code === 'workflow_action_dispatch_adapter_pin_mismatch');
  assert.throws(() => buildWorkflowActionDispatchCommand({
    execution, step: { ...step, config: { actionType: 'other_action' } }, effect, lease, adapter
  }), error => error.code === 'workflow_action_dispatch_binding_mismatch');
});

test('rejects mutated request payload and idempotency key drift', () => {
  assert.throws(() => buildWorkflowActionDispatchCommand({
    execution, step, effect: { ...effect, requestPayload: { ...payload, title: 'tampered' } }, lease, adapter
  }), error => error.code === 'workflow_action_dispatch_effect_integrity_mismatch');
  assert.throws(() => buildWorkflowActionDispatchCommand({
    execution, step, effect: { ...effect, providerIdempotencyKey: 'different-key' }, lease, adapter
  }), error => error.code === 'workflow_action_dispatch_effect_integrity_mismatch');
});

test('normalizes definitive outcomes and keeps transport uncertainty unknown', () => {
  assert.equal(normalizeWorkflowActionDispatchResult({
    outcome: 'succeeded', providerReference: 'provider-123', responsePayload: { accepted: true }
  }).outcome, 'succeeded');
  assert.equal(normalizeWorkflowActionDispatchResult({
    outcome: 'failed', errorCode: 'provider_rejected'
  }).outcome, 'failed');
  assert.equal(normalizeWorkflowActionDispatchResult({ outcome: 'unknown' }).errorCode, 'provider_outcome_unknown');
  assert.throws(() => normalizeWorkflowActionDispatchResult({
    outcome: 'unknown', providerReference: 'maybe-created'
  }), error => error.code === 'workflow_action_dispatch_unknown_must_not_claim_provider_result');
});


test('non-idempotent provider receives no false idempotency claim', () => {
  const noIdempotencyExecution = {
    ...execution,
    providerRegistrySnapshot: {
      ...execution.providerRegistrySnapshot,
      providers: { 'internal.notifications': { enabled: true, idempotency: 'none',
        operations: { notify_manager: { executionAdapter: pin } } } }
    }
  };
  const noIdempotencyEffect = {
    ...effect, providerSupportsIdempotency: false, providerIdempotencyKey: null
  };
  const command = buildWorkflowActionDispatchCommand({
    execution: noIdempotencyExecution, step, effect: noIdempotencyEffect, lease, adapter
  });
  assert.equal(command.effect.providerIdempotencyKey, null);
  assert.equal(command.provider.idempotency, 'none');
});
