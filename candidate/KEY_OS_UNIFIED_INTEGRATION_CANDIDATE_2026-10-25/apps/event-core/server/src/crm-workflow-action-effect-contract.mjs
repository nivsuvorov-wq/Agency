import { createHash } from 'node:crypto';

const PROVIDER = /^[a-z][a-z0-9_.-]{1,79}$/;
const OPERATION = /^[a-z][a-z0-9_.-]{1,119}$/;
const ERROR = /^[a-z][a-z0-9_.-]{0,119}$/;

function invalid(code) {
  const error = new TypeError(code);
  error.code = code;
  return error;
}

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

export function buildWorkflowActionEffectRequest(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('invalid_action_effect_request');
  if (typeof input.effectKey !== 'string' || !/^[a-f0-9]{64}$/.test(input.effectKey)) throw invalid('invalid_action_effect_key');
  if (typeof input.stepId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(input.stepId)) throw invalid('invalid_action_effect_step_id');
  if (typeof input.providerKey !== 'string' || !PROVIDER.test(input.providerKey)) throw invalid('invalid_action_effect_provider');
  if (typeof input.operationKey !== 'string' || !OPERATION.test(input.operationKey)) throw invalid('invalid_action_effect_operation');
  if (typeof input.providerSupportsIdempotency !== 'boolean') throw invalid('invalid_provider_idempotency_capability');
  if (!input.requestPayload || typeof input.requestPayload !== 'object' || Array.isArray(input.requestPayload)) throw invalid('invalid_action_effect_payload');
  const serialized = canonicalJson(input.requestPayload);
  if (Buffer.byteLength(serialized, 'utf8') > 32768) throw invalid('action_effect_payload_too_large');
  const requestFingerprint = createHash('sha256').update(serialized).digest('hex');
  return deepFreeze({
    effectKey: input.effectKey,
    stepId: input.stepId,
    providerKey: input.providerKey,
    operationKey: input.operationKey,
    providerSupportsIdempotency: input.providerSupportsIdempotency,
    providerIdempotencyKey: input.effectKey,
    requestFingerprint,
    requestPayload: JSON.parse(serialized)
  });
}

export function validateWorkflowActionEffectTransition(from, to) {
  const allowed = {
    prepared: ['dispatching'],
    dispatching: ['succeeded','failed','unknown'],
    unknown: ['prepared','succeeded','failed'],
    succeeded: [],
    failed: []
  };
  return Object.freeze({
    valid: Boolean(allowed[from]?.includes(to)),
    from,
    to,
    requiresExplicitReconciliation: from === 'unknown'
  });
}

export function normalizeWorkflowActionEffectOutcome(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('invalid_action_effect_outcome');
  if (!['succeeded','failed','unknown'].includes(input.outcome)) throw invalid('invalid_action_effect_outcome_status');
  if (input.responsePayload !== undefined &&
      (!input.responsePayload || typeof input.responsePayload !== 'object' || Array.isArray(input.responsePayload))) {
    throw invalid('invalid_action_effect_response');
  }
  if (input.responsePayload !== undefined &&
      Buffer.byteLength(canonicalJson(input.responsePayload), 'utf8') > 32768) {
    throw invalid('action_effect_response_too_large');
  }
  if (input.providerReference !== undefined &&
      (typeof input.providerReference !== 'string' || input.providerReference.length > 255)) {
    throw invalid('invalid_provider_reference');
  }
  if (input.outcome === 'failed' &&
      (typeof input.errorCode !== 'string' || !ERROR.test(input.errorCode))) {
    throw invalid('invalid_action_effect_error_code');
  }
  if (input.outcome === 'unknown' && input.errorCode !== undefined &&
      (typeof input.errorCode !== 'string' || !ERROR.test(input.errorCode))) {
    throw invalid('invalid_action_effect_error_code');
  }
  return deepFreeze({
    outcome: input.outcome,
    responsePayload: input.responsePayload === undefined ? null : JSON.parse(canonicalJson(input.responsePayload)),
    providerReference: input.providerReference ?? null,
    errorCode: input.errorCode ?? (input.outcome === 'unknown' ? 'provider_outcome_unknown' : null)
  });
}

export const WORKFLOW_ACTION_EFFECT_STATES = Object.freeze([
  'prepared','dispatching','succeeded','failed','unknown'
]);
