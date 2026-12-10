import {
  normalizeWorkflowActionReconciliationResult,
  validateWorkflowActionReconciliationAdapter
} from './crm-workflow-action-provider-registry.mjs';

function invalid(code) {
  const error = new TypeError(code);
  error.code = code;
  return error;
}

/**
 * Validates an adapter and its read-only lookup result.
 * This module deliberately does not invoke adapter.lookup or mutate the effect ledger.
 */
export function validateWorkflowActionReconciliationObservation({
  registry, providerKey, operationKey, adapter, result
}) {
  const capability = validateWorkflowActionReconciliationAdapter({
    registry, providerKey, operationKey, adapter
  });
  const normalized = normalizeWorkflowActionReconciliationResult({ capability, result });
  return Object.freeze({
    providerKey,
    operationKey,
    registryRevision: capability.registryRevision,
    registryFingerprint: capability.registryFingerprint,
    reconciliationMode: capability.reconciliationMode,
    ...normalized
  });
}

export function assertWorkflowActionRetryPermitted(observation, effect) {
  if (!observation || !effect || typeof effect !== 'object') throw invalid('invalid_workflow_action_retry_context');
  if (observation.outcome !== 'not_executed' || observation.retryPermitted !== true ||
      observation.resolution !== 'not_executed') {
    throw invalid('workflow_action_retry_not_proven_safe');
  }
  if (effect.status !== 'unknown') throw invalid('workflow_action_retry_requires_unknown_effect');
  if (effect.providerKey !== observation.providerKey || effect.operationKey !== observation.operationKey) {
    throw invalid('workflow_action_retry_provider_mismatch');
  }
  return Object.freeze({
    permitted: true,
    effectKey: effect.effectKey,
    providerIdempotencyKey: effect.providerIdempotencyKey ?? null,
    evidence: observation.evidence,
    registryRevision: observation.registryRevision
  });
}
