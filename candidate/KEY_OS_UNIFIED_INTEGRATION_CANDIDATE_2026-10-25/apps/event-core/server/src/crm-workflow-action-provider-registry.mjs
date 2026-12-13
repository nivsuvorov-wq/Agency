import { createHash } from 'node:crypto';

const PROVIDER_KEY = /^[a-z][a-z0-9_.-]{1,79}$/;
const OPERATION_KEY = /^[a-z][a-z0-9_.-]{1,119}$/;
const RECONCILIATION_MODES = new Set([
  'lookup_by_idempotency_key',
  'lookup_by_provider_reference',
  'manual_only'
]);

function invalid(code) {
  const error = new TypeError(code);
  error.code = code;
  return error;
}

function canonical(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  }
  throw invalid('invalid_provider_registry_value');
}

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}

export function createWorkflowActionProviderRegistry(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      input.schemaVersion !== 1 || !Number.isSafeInteger(input.revision) || input.revision < 1 ||
      !Array.isArray(input.providers) || input.providers.length > 200) {
    throw invalid('invalid_workflow_action_provider_registry');
  }

  const providers = {};
  const actionBindingsInput = input.actionBindings ?? [];
  if (!Array.isArray(actionBindingsInput) || actionBindingsInput.length > 200) {
    throw invalid('invalid_workflow_action_bindings');
  }
  for (const provider of input.providers) {
    if (!provider || typeof provider !== 'object' || Array.isArray(provider) ||
        typeof provider.providerKey !== 'string' || !PROVIDER_KEY.test(provider.providerKey) ||
        typeof provider.enabled !== 'boolean' ||
        !['native','none'].includes(provider.idempotency) ||
        !Array.isArray(provider.operations) || provider.operations.length < 1 ||
        provider.operations.length > 200) {
      throw invalid('invalid_workflow_action_provider_definition');
    }
    if (Object.hasOwn(providers, provider.providerKey)) throw invalid('duplicate_workflow_action_provider');

    const operations = {};
    for (const operation of provider.operations) {
      if (!operation || typeof operation !== 'object' || Array.isArray(operation) ||
          typeof operation.operationKey !== 'string' || !OPERATION_KEY.test(operation.operationKey) ||
          !RECONCILIATION_MODES.has(operation.reconciliationMode) ||
          typeof operation.notFoundIsAuthoritative !== 'boolean') {
        throw invalid('invalid_workflow_action_provider_operation');
      }
      if (Object.hasOwn(operations, operation.operationKey)) throw invalid('duplicate_workflow_action_provider_operation');
      if (operation.reconciliationMode === 'lookup_by_idempotency_key' && provider.idempotency !== 'native') {
        throw invalid('idempotency_lookup_requires_native_provider_idempotency');
      }
      if (operation.notFoundIsAuthoritative && operation.reconciliationMode === 'manual_only') {
        throw invalid('manual_reconciliation_cannot_claim_authoritative_absence');
      }
      const executionAdapter = operation.executionAdapter;
      if (executionAdapter !== undefined && (!executionAdapter || typeof executionAdapter !== 'object' || Array.isArray(executionAdapter) ||
          typeof executionAdapter.adapterKey !== 'string' || !/^[a-z][a-z0-9_.-]{1,119}$/.test(executionAdapter.adapterKey) ||
          typeof executionAdapter.adapterVersion !== 'string' || !/^[0-9A-Za-z][0-9A-Za-z.+_-]{0,63}$/.test(executionAdapter.adapterVersion) ||
          typeof executionAdapter.contractFingerprint !== 'string' || !/^[a-f0-9]{64}$/.test(executionAdapter.contractFingerprint))) {
        throw invalid('invalid_workflow_action_execution_adapter_pin');
      }
      const adapter = operation.reconciliationAdapter;
      if (adapter !== undefined && (!adapter || typeof adapter !== 'object' || Array.isArray(adapter) ||
          typeof adapter.adapterKey !== 'string' || !/^[a-z][a-z0-9_.-]{1,119}$/.test(adapter.adapterKey) ||
          typeof adapter.adapterVersion !== 'string' || !/^[0-9A-Za-z][0-9A-Za-z.+_-]{0,63}$/.test(adapter.adapterVersion) ||
          typeof adapter.contractFingerprint !== 'string' || !/^[a-f0-9]{64}$/.test(adapter.contractFingerprint) ||
          typeof adapter.signingKeyId !== 'string' || !/^[a-zA-Z0-9_.-]{1,80}$/.test(adapter.signingKeyId) ||
          typeof adapter.signingKeyVersion !== 'string' || !/^[A-Za-z0-9_.:+-]{1,128}$/.test(adapter.signingKeyVersion))) {
        throw invalid('invalid_workflow_action_reconciliation_adapter_pin');
      }
      operations[operation.operationKey] = {
        operationKey: operation.operationKey,
        reconciliationMode: operation.reconciliationMode,
        notFoundIsAuthoritative: operation.notFoundIsAuthoritative,
        executionAdapter: executionAdapter ? { adapterKey: executionAdapter.adapterKey, adapterVersion: executionAdapter.adapterVersion, contractFingerprint: executionAdapter.contractFingerprint } : null,
        reconciliationAdapter: adapter ? {
          adapterKey: adapter.adapterKey,
          adapterVersion: adapter.adapterVersion,
          contractFingerprint: adapter.contractFingerprint,
          signingKeyId: adapter.signingKeyId,
          signingKeyVersion: adapter.signingKeyVersion
        } : null
      };
    }
    providers[provider.providerKey] = {
      providerKey: provider.providerKey,
      enabled: provider.enabled,
      idempotency: provider.idempotency,
      operations
    };
  }

  const actionBindings = {};
  for (const binding of actionBindingsInput) {
    if (!binding || typeof binding !== 'object' || Array.isArray(binding) ||
        typeof binding.actionType !== 'string' || !OPERATION_KEY.test(binding.actionType) ||
        typeof binding.providerKey !== 'string' || !PROVIDER_KEY.test(binding.providerKey) ||
        typeof binding.operationKey !== 'string' || !OPERATION_KEY.test(binding.operationKey)) {
      throw invalid('invalid_workflow_action_binding');
    }
    if (Object.hasOwn(actionBindings, binding.actionType)) throw invalid('duplicate_workflow_action_binding');
    const provider = providers[binding.providerKey];
    if (!provider || !provider.enabled || !provider.operations[binding.operationKey]) {
      throw invalid('workflow_action_binding_target_unavailable');
    }
    actionBindings[binding.actionType] = { actionType: binding.actionType, providerKey: binding.providerKey, operationKey: binding.operationKey };
  }

  const fingerprint = createHash('sha256').update(canonical({
    schemaVersion: input.schemaVersion,
    revision: input.revision,
    providers,
    actionBindings
  })).digest('hex');
  return freeze({
    schemaVersion: 1,
    revision: input.revision,
    fingerprint,
    providers,
    actionBindings
  });
}

export function resolveWorkflowActionProviderOperation(registry, providerKey, operationKey) {
  if (!registry || registry.schemaVersion !== 1 || typeof registry.providers !== 'object') {
    throw invalid('workflow_action_provider_registry_required');
  }
  const provider = registry.providers[providerKey];
  if (!provider) throw invalid('workflow_action_provider_not_registered');
  if (!provider.enabled) throw invalid('workflow_action_provider_disabled');
  const operation = provider.operations[operationKey];
  if (!operation) throw invalid('workflow_action_provider_operation_not_registered');
  return freeze({
    providerKey,
    operationKey,
    idempotencySupported: provider.idempotency === 'native',
    idempotencyMode: provider.idempotency,
    reconciliationMode: operation.reconciliationMode,
    notFoundIsAuthoritative: operation.notFoundIsAuthoritative,
    registryRevision: registry.revision,
    registryFingerprint: registry.fingerprint
  });
}

export function validateWorkflowActionReconciliationAdapter({ registry, providerKey, operationKey, adapter }) {
  const capability = resolveWorkflowActionProviderOperation(registry, providerKey, operationKey);
  if (capability.reconciliationMode === 'manual_only') {
    throw invalid('workflow_action_provider_manual_reconciliation_only');
  }
  if (!adapter || typeof adapter !== 'object' || typeof adapter.lookup !== 'function' ||
      adapter.providerKey !== providerKey || adapter.operationKey !== operationKey ||
      adapter.reconciliationMode !== capability.reconciliationMode) {
    throw invalid('workflow_action_reconciliation_adapter_mismatch');
  }
  return capability;
}

export function normalizeWorkflowActionReconciliationResult({ capability, result }) {
  if (!capability || !result || typeof result !== 'object' || Array.isArray(result)) {
    throw invalid('invalid_workflow_action_reconciliation_result');
  }
  if (!['succeeded','failed','not_found','unknown'].includes(result.status)) {
    throw invalid('invalid_workflow_action_reconciliation_status');
  }
  if (typeof result.evidence !== 'string' || result.evidence.trim().length < 8 ||
      result.evidence.length > 2000) {
    throw invalid('workflow_action_reconciliation_evidence_required');
  }
  if (result.providerReference !== undefined &&
      (typeof result.providerReference !== 'string' || result.providerReference.length > 255)) {
    throw invalid('invalid_workflow_action_reconciliation_reference');
  }
  if (result.status === 'failed' &&
      (typeof result.errorCode !== 'string' || !/^[a-z][a-z0-9_.-]{0,119}$/.test(result.errorCode))) {
    throw invalid('invalid_workflow_action_reconciliation_error');
  }
  if (result.status === 'not_found' && !capability.notFoundIsAuthoritative) {
    return freeze({
      outcome: 'unknown',
      resolution: null,
      retryPermitted: false,
      evidence: result.evidence.trim(),
      providerReference: result.providerReference ?? null,
      errorCode: 'provider_absence_not_authoritative'
    });
  }
  if (result.status === 'not_found') {
    return freeze({
      outcome: 'not_executed',
      resolution: 'not_executed',
      retryPermitted: true,
      evidence: result.evidence.trim(),
      providerReference: result.providerReference ?? null,
      errorCode: null
    });
  }
  if (result.status === 'unknown') {
    return freeze({
      outcome: 'unknown',
      resolution: null,
      retryPermitted: false,
      evidence: result.evidence.trim(),
      providerReference: result.providerReference ?? null,
      errorCode: 'provider_outcome_unknown'
    });
  }
  return freeze({
    outcome: result.status,
    resolution: result.status,
    retryPermitted: false,
    evidence: result.evidence.trim(),
    providerReference: result.providerReference ?? null,
    errorCode: result.errorCode ?? null
  });
}


/** Resolve the trusted provider operation assigned to a compiled action type. */
export function resolveWorkflowActionBinding(registry, actionType) {
  if (!registry || registry.schemaVersion !== 1 || typeof registry.actionBindings !== 'object') {
    throw invalid('workflow_action_provider_registry_required');
  }
  const binding = registry.actionBindings[actionType];
  if (!binding) throw invalid('workflow_action_type_not_registered');
  const capability = resolveWorkflowActionProviderOperation(registry, binding.providerKey, binding.operationKey);
  return freeze({ ...binding, ...capability });
}
