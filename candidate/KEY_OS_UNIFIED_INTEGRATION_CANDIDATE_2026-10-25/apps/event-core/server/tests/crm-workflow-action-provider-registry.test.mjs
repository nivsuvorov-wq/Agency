import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWorkflowActionProviderRegistry,
  normalizeWorkflowActionReconciliationResult,
  resolveWorkflowActionProviderOperation,
  resolveWorkflowActionBinding,
  validateWorkflowActionReconciliationAdapter
} from '../src/crm-workflow-action-provider-registry.mjs';
import {
  assertWorkflowActionRetryPermitted,
  validateWorkflowActionReconciliationObservation
} from '../src/crm-workflow-action-reconciliation-contract.mjs';

const registry = () => createWorkflowActionProviderRegistry({
  schemaVersion: 1,
  revision: 3,
  providers: [
    {
      providerKey: 'mail.provider',
      enabled: true,
      idempotency: 'native',
      operations: [{
        operationKey: 'send_message',
        reconciliationMode: 'lookup_by_idempotency_key',
        notFoundIsAuthoritative: false
      }]
    },
    {
      providerKey: 'legacy.crm',
      enabled: true,
      idempotency: 'none',
      operations: [{
        operationKey: 'create_contact',
        reconciliationMode: 'lookup_by_provider_reference',
        notFoundIsAuthoritative: false
      }]
    },
    {
      providerKey: 'manual.billing',
      enabled: true,
      idempotency: 'none',
      operations: [{
        operationKey: 'charge',
        reconciliationMode: 'manual_only',
        notFoundIsAuthoritative: false
      }]
    }
  ]
});

test('reconciliation adapter key identity must include an immutable key version', () => {
  const definition = {
    schemaVersion: 1, revision: 1,
    providers: [{
      providerKey: 'mail.provider', enabled: true, idempotency: 'native',
      operations: [{
        operationKey: 'send_message',
        reconciliationMode: 'lookup_by_idempotency_key',
        notFoundIsAuthoritative: false,
        reconciliationAdapter: {
          adapterKey: 'mail.lookup', adapterVersion: '1.0.0',
          contractFingerprint: 'a'.repeat(64), signingKeyId: 'mail-key',
          signingKeyVersion: 'mail-key-v3'
        }
      }]
    }]
  };
  const registry = createWorkflowActionProviderRegistry(definition);
  assert.equal(registry.providers['mail.provider'].operations.send_message.reconciliationAdapter.signingKeyVersion, 'mail-key-v3');
  assert.throws(() => createWorkflowActionProviderRegistry({
    ...definition,
    providers: [{ ...definition.providers[0], operations: [{
      ...definition.providers[0].operations[0],
      reconciliationAdapter: { ...definition.providers[0].operations[0].reconciliationAdapter, signingKeyVersion: undefined }
    }] }]
  }), error => error.code === 'invalid_workflow_action_reconciliation_adapter_pin');
});

test('registry fingerprint is deterministic and immutable', () => {
  const a = registry();
  const b = registry();
  assert.equal(a.fingerprint, b.fingerprint);
  assert.equal(a.revision, 3);
  assert.equal(Object.isFrozen(a.providers['mail.provider'].operations.send_message), true);
});

test('registry rejects unsafe capability declarations', () => {
  assert.throws(() => createWorkflowActionProviderRegistry({
    schemaVersion: 1, revision: 1, providers: [{
      providerKey: 'legacy.crm', enabled: true, idempotency: 'none',
      operations: [{ operationKey: 'create_contact',
        reconciliationMode: 'lookup_by_idempotency_key', notFoundIsAuthoritative: false }]
    }]
  }), error => error.code === 'idempotency_lookup_requires_native_provider_idempotency');
  assert.throws(() => createWorkflowActionProviderRegistry({
    schemaVersion: 1, revision: 1, providers: [{
      providerKey: 'manual.billing', enabled: true, idempotency: 'none',
      operations: [{ operationKey: 'charge', reconciliationMode: 'manual_only', notFoundIsAuthoritative: true }]
    }]
  }), error => error.code === 'manual_reconciliation_cannot_claim_authoritative_absence');
});

test('operation resolution fails closed for unknown and disabled providers', () => {
  const value = registry();
  assert.equal(resolveWorkflowActionProviderOperation(value, 'mail.provider', 'send_message').idempotencySupported, true);
  assert.throws(() => resolveWorkflowActionProviderOperation(value, 'missing.provider', 'send_message'),
    error => error.code === 'workflow_action_provider_not_registered');
  assert.throws(() => resolveWorkflowActionProviderOperation(createWorkflowActionProviderRegistry({
    schemaVersion: 1, revision: 1, providers: [{
      providerKey: 'disabled.provider', enabled: false, idempotency: 'none',
      operations: [{ operationKey: 'noop', reconciliationMode: 'manual_only', notFoundIsAuthoritative: false }]
    }]
  }), 'disabled.provider', 'noop'), error => error.code === 'workflow_action_provider_disabled');
});

test('adapter must match the exact provider operation and reconciliation mode', () => {
  const value = registry();
  assert.throws(() => validateWorkflowActionReconciliationAdapter({
    registry: value, providerKey: 'mail.provider', operationKey: 'send_message',
    adapter: { providerKey: 'legacy.crm', operationKey: 'send_message',
      reconciliationMode: 'lookup_by_idempotency_key', lookup() {} }
  }), error => error.code === 'workflow_action_reconciliation_adapter_mismatch');
  assert.throws(() => validateWorkflowActionReconciliationAdapter({
    registry: value, providerKey: 'manual.billing', operationKey: 'charge',
    adapter: { providerKey: 'manual.billing', operationKey: 'charge',
      reconciliationMode: 'manual_only', lookup() {} }
  }), error => error.code === 'workflow_action_provider_manual_reconciliation_only');
});

test('non-authoritative not-found remains unknown and cannot authorize retry', () => {
  const value = registry();
  const capability = resolveWorkflowActionProviderOperation(value, 'mail.provider', 'send_message');
  const result = normalizeWorkflowActionReconciliationResult({
    capability, result: { status: 'not_found', evidence: 'Provider lookup returned no matching record.' }
  });
  assert.equal(result.outcome, 'unknown');
  assert.equal(result.retryPermitted, false);
  assert.throws(() => assertWorkflowActionRetryPermitted(result, {
    status: 'unknown', providerKey: 'mail.provider', operationKey: 'send_message', effectKey: 'a'.repeat(64)
  }), error => error.code === 'workflow_action_retry_not_proven_safe');
});

test('authoritative absence may authorize a retry only for matching unknown effect', () => {
  const value = createWorkflowActionProviderRegistry({
    schemaVersion: 1, revision: 4, providers: [{
      providerKey: 'idempotent.api', enabled: true, idempotency: 'native',
      operations: [{ operationKey: 'upsert_record',
        reconciliationMode: 'lookup_by_idempotency_key', notFoundIsAuthoritative: true }]
    }]
  });
  const adapter = { providerKey: 'idempotent.api', operationKey: 'upsert_record',
    reconciliationMode: 'lookup_by_idempotency_key', lookup() {} };
  const observation = validateWorkflowActionReconciliationObservation({
    registry: value, providerKey: 'idempotent.api', operationKey: 'upsert_record', adapter,
    result: { status: 'not_found', evidence: 'Strongly consistent lookup confirmed no accepted request.' }
  });
  const retry = assertWorkflowActionRetryPermitted(observation, {
    status: 'unknown', providerKey: 'idempotent.api', operationKey: 'upsert_record',
    effectKey: 'b'.repeat(64), providerIdempotencyKey: 'b'.repeat(64)
  });
  assert.equal(retry.permitted, true);
  assert.equal(retry.providerIdempotencyKey, 'b'.repeat(64));
});

test('manual-only operations cannot be reconciled by an adapter', () => {
  assert.throws(() => validateWorkflowActionReconciliationObservation({
    registry: registry(), providerKey: 'manual.billing', operationKey: 'charge',
    adapter: { providerKey: 'manual.billing', operationKey: 'charge', reconciliationMode: 'manual_only', lookup() {} },
    result: { status: 'not_found', evidence: 'No matching charge was found.' }
  }), error => error.code === 'workflow_action_provider_manual_reconciliation_only');
});


test('action type bindings are trusted, unique and included in registry fingerprint', () => {
  const value = createWorkflowActionProviderRegistry({
    schemaVersion: 1, revision: 5,
    providers: [{
      providerKey: 'internal.notifications', enabled: true, idempotency: 'native',
      operations: [{ operationKey: 'notify_manager', reconciliationMode: 'lookup_by_idempotency_key', notFoundIsAuthoritative: false }]
    }],
    actionBindings: [{ actionType: 'notify_manager', providerKey: 'internal.notifications', operationKey: 'notify_manager' }]
  });
  const binding = resolveWorkflowActionBinding(value, 'notify_manager');
  assert.equal(binding.providerKey, 'internal.notifications');
  assert.equal(binding.operationKey, 'notify_manager');
  assert.equal(binding.registryFingerprint, value.fingerprint);
  assert.throws(() => resolveWorkflowActionBinding(value, 'unmapped_action'),
    error => error.code === 'workflow_action_type_not_registered');
  assert.throws(() => createWorkflowActionProviderRegistry({
    schemaVersion: 1, revision: 5,
    providers: [{
      providerKey: 'internal.notifications', enabled: true, idempotency: 'native',
      operations: [{ operationKey: 'notify_manager', reconciliationMode: 'lookup_by_idempotency_key', notFoundIsAuthoritative: false }]
    }],
    actionBindings: [
      { actionType: 'notify_manager', providerKey: 'internal.notifications', operationKey: 'notify_manager' },
      { actionType: 'notify_manager', providerKey: 'internal.notifications', operationKey: 'notify_manager' }
    ]
  }), error => error.code === 'duplicate_workflow_action_binding');
});


test('execution adapter identity is immutable, validated and included in registry fingerprint', () => {
  const definition = {
    schemaVersion: 1, revision: 7,
    providers: [{
      providerKey: 'crm.internal', enabled: true, idempotency: 'native',
      operations: [{
        operationKey: 'create_lead', reconciliationMode: 'lookup_by_idempotency_key',
        notFoundIsAuthoritative: false,
        executionAdapter: {
          adapterKey: 'crm.lead-writer', adapterVersion: '2.1.0',
          contractFingerprint: 'd'.repeat(64)
        }
      }]
    }]
  };
  const first = createWorkflowActionProviderRegistry(definition);
  const second = createWorkflowActionProviderRegistry({
    ...definition,
    providers: [{ ...definition.providers[0], operations: [{
      ...definition.providers[0].operations[0],
      executionAdapter: { ...definition.providers[0].operations[0].executionAdapter, adapterVersion: '2.2.0' }
    }] }]
  });
  assert.equal(first.providers['crm.internal'].operations.create_lead.executionAdapter.adapterKey, 'crm.lead-writer');
  assert.notEqual(first.fingerprint, second.fingerprint);
  assert.throws(() => createWorkflowActionProviderRegistry({
    ...definition,
    providers: [{ ...definition.providers[0], operations: [{
      ...definition.providers[0].operations[0],
      executionAdapter: { ...definition.providers[0].operations[0].executionAdapter, contractFingerprint: 'invalid' }
    }] }]
  }), error => error.code === 'invalid_workflow_action_execution_adapter_pin');
});
