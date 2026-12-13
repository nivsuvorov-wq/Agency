import { createHash } from 'node:crypto';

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
  throw invalid('workflow_action_dispatch_payload_invalid');
}
function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/**
 * Authorizes one provider call only after the caller has durably transitioned
 * the effect to dispatching in PostgreSQL. This function performs no I/O and
 * never invokes an adapter. The returned envelope is the only supported input
 * to a separately deployed provider adapter.
 */
export function buildWorkflowActionDispatchCommand({ execution, step, effect, lease, adapter }) {
  if (!execution || !step || !effect || !lease ||
      typeof execution.executionId !== 'string' ||
      typeof execution.executionKey !== 'string' ||
      execution.status !== 'running' ||
      !Number.isSafeInteger(execution.revision) ||
      !Number.isSafeInteger(lease.expectedRevision) ||
      lease.executionId !== execution.executionId ||
      lease.executionKey !== execution.executionKey ||
      lease.expectedRevision !== execution.revision ||
      !Number.isSafeInteger(lease.attemptNumber) || lease.attemptNumber < 1 ||
      typeof lease.jobId !== 'string' || typeof lease.workerId !== 'string') {
    throw invalid('workflow_action_dispatch_execution_lease_mismatch');
  }
  if (step.status !== 'running' || step.operation !== 'action' ||
      typeof step.stepId !== 'string' || step.effectKey !== effect.effectKey ||
      effect.status !== 'dispatching' || effect.stepId !== step.stepId ||
      effect.executionRevision !== execution.revision ||
      !Number.isSafeInteger(effect.attemptCount) || effect.attemptCount < 1) {
    throw invalid('workflow_action_dispatch_effect_not_durable');
  }
  const snapshot = execution.providerRegistrySnapshot;
  if (!snapshot || snapshot.schemaVersion !== 1 ||
      snapshot.revision !== execution.providerRegistryRevision ||
      snapshot.fingerprint !== execution.providerRegistryFingerprint ||
      !snapshot.executionBindings || !snapshot.providers) {
    throw invalid('workflow_action_dispatch_registry_snapshot_invalid');
  }
  const binding = snapshot.executionBindings[step.stepId];
  if (!binding || binding.actionType !== step.config?.actionType ||
      binding.providerKey !== effect.providerKey || binding.operationKey !== effect.operationKey) {
    throw invalid('workflow_action_dispatch_binding_mismatch');
  }
  const provider = snapshot.providers[binding.providerKey];
  const operation = provider?.operations?.[binding.operationKey];
  const pin = operation?.executionAdapter;
  if (!provider?.enabled || !operation || !pin ||
      !adapter || adapter.providerKey !== binding.providerKey ||
      adapter.operationKey !== binding.operationKey ||
      adapter.adapterKey !== pin.adapterKey ||
      adapter.adapterVersion !== pin.adapterVersion ||
      adapter.contractFingerprint !== pin.contractFingerprint) {
    throw invalid('workflow_action_dispatch_adapter_pin_mismatch');
  }
  if (effect.providerRegistryRevision !== snapshot.revision ||
      effect.providerRegistryFingerprint !== snapshot.fingerprint ||
      typeof effect.providerSupportsIdempotency !== 'boolean' ||
      (effect.providerSupportsIdempotency && effect.providerIdempotencyKey !== effect.effectKey) ||
      (!effect.providerSupportsIdempotency && effect.providerIdempotencyKey !== null) ||
      typeof effect.requestFingerprint !== 'string' ||
      !/^[a-f0-9]{64}$/.test(effect.requestFingerprint) ||
      createHash('sha256').update(canonical(effect.requestPayload)).digest('hex') !== effect.requestFingerprint) {
    throw invalid('workflow_action_dispatch_effect_integrity_mismatch');
  }
  if (provider.idempotency === 'none' && effect.providerSupportsIdempotency !== false ||
      provider.idempotency === 'native' && effect.providerSupportsIdempotency !== true) {
    throw invalid('workflow_action_dispatch_idempotency_capability_mismatch');
  }
  const command = {
    schemaVersion: 1,
    commandId: createHash('sha256').update(
      `${execution.executionId}: ${step.stepId}:${effect.effectKey}:${effect.attemptCount}`
    ).digest('hex'),
    executionId: execution.executionId,
    executionKey: execution.executionKey,
    executionRevision: execution.revision,
    queueFence: {
      jobId: lease.jobId, workerId: lease.workerId,
      attemptNumber: lease.attemptNumber
    },
    step: { stepId: step.stepId, effectKey: step.effectKey },
    effect: {
      effectKey: effect.effectKey,
      attemptCount: effect.attemptCount,
      requestFingerprint: effect.requestFingerprint,
      requestPayload: effect.requestPayload,
      providerIdempotencyKey: effect.providerSupportsIdempotency ? effect.providerIdempotencyKey : null
    },
    provider: {
      providerKey: binding.providerKey,
      operationKey: binding.operationKey,
      idempotency: provider.idempotency
    },
    adapter: {
      adapterKey: pin.adapterKey,
      adapterVersion: pin.adapterVersion,
      contractFingerprint: pin.contractFingerprint
    },
    registry: { revision: snapshot.revision, fingerprint: snapshot.fingerprint }
  };
  return deepFreeze(command);
}

/**
 * Converts a trusted adapter response into the durable ledger outcome shape.
 * Transport errors/timeouts must be represented as unknown, never as failed
 * or not_executed. This contract does not persist the outcome.
 */
export function normalizeWorkflowActionDispatchResult(result) {
  if (!result || typeof result !== 'object' || Array.isArray(result) ||
      !['succeeded','failed','unknown'].includes(result.outcome)) {
    throw invalid('workflow_action_dispatch_result_invalid');
  }
  const responsePayload = result.responsePayload ?? null;
  if (responsePayload !== null &&
      (typeof responsePayload !== 'object' || Array.isArray(responsePayload) ||
       Buffer.byteLength(canonical(responsePayload), 'utf8') > 32768)) {
    throw invalid('workflow_action_dispatch_response_invalid');
  }
  const providerReference = result.providerReference ?? null;
  if (providerReference !== null &&
      (typeof providerReference !== 'string' || providerReference.length < 1 || providerReference.length > 255)) {
    throw invalid('workflow_action_dispatch_provider_reference_invalid');
  }
  const errorCode = result.errorCode ?? null;
  if (result.outcome === 'failed' &&
      (typeof errorCode !== 'string' || !/^[a-z][a-z0-9_.-]{0,119}$/.test(errorCode))) {
    throw invalid('workflow_action_dispatch_error_code_required');
  }
  if (result.outcome === 'unknown' &&
      errorCode !== null && (typeof errorCode !== 'string' || !/^[a-z][a-z0-9_.-]{0,119}$/.test(errorCode))) {
    throw invalid('workflow_action_dispatch_error_code_invalid');
  }
  if (result.outcome === 'unknown' && (responsePayload !== null || providerReference !== null)) {
    throw invalid('workflow_action_dispatch_unknown_must_not_claim_provider_result');
  }
  return deepFreeze({
    outcome: result.outcome,
    responsePayload,
    providerReference,
    errorCode: errorCode ?? (result.outcome === 'unknown' ? 'provider_outcome_unknown' : null)
  });
}
