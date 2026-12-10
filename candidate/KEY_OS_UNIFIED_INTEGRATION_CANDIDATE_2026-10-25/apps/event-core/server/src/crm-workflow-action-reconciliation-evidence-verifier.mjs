import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

function invalid(code) { const error = new TypeError(code); error.code = code; return error; }

function canonical(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).filter(key => value[key] !== undefined).sort()
      .map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  }
  throw invalid('invalid_reconciliation_evidence_value');
}

function keyBytes(value) {
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) return Buffer.from(value);
  if (typeof value === 'string' && value.length >= 43) return Buffer.from(value, 'base64url');
  throw invalid('reconciliation_evidence_signing_key_invalid');
}

function unsignedEnvelope(envelope) {
  const { signature, ...payload } = envelope;
  return payload;
}

/**
 * Creates a fail-closed HMAC-SHA256 verifier. Signing keys are supplied only by trusted
 * server composition; no key material or verification callback is accepted from a request.
 */
export function createWorkflowActionReconciliationEvidenceVerifier({ signingKeys }) {
  if (!signingKeys || typeof signingKeys !== 'object' || Array.isArray(signingKeys)) {
    throw invalid('reconciliation_evidence_signing_keys_required');
  }
  const keys = new Map();
  for (const [keyId, value] of Object.entries(signingKeys)) {
    const bytes = keyBytes(value);
    if (bytes.length < 32) throw invalid('reconciliation_evidence_signing_key_too_short');
    keys.set(keyId, bytes);
  }
  if (!keys.size) throw invalid('reconciliation_evidence_signing_keys_required');

  return async function verifyWorkflowActionReconciliationEvidence({
    provenance, effect, execution, operation, requestedResolution
  }) {
    if (!provenance || typeof provenance !== 'object' || Array.isArray(provenance) ||
        !provenance.signature || provenance.signature.algorithm !== 'hmac-sha256' ||
        typeof provenance.signature.keyId !== 'string' || typeof provenance.signature.value !== 'string') {
      throw invalid('workflow_action_reconciliation_signature_required');
    }
    const pin = operation?.reconciliationAdapter;
    if (!pin || provenance.adapterKey !== pin.adapterKey ||
        provenance.adapterVersion !== pin.adapterVersion ||
        provenance.adapterContractFingerprint !== pin.contractFingerprint ||
        provenance.signature.keyId !== pin.signingKeyId) {
      throw invalid('workflow_action_reconciliation_adapter_pin_mismatch');
    }
    const key = keys.get(pin.signingKeyId);
    if (!key) throw invalid('workflow_action_reconciliation_signing_key_unavailable');
    const supplied = Buffer.from(provenance.signature.value, 'hex');
    if (supplied.length !== 32 || provenance.signature.value !== provenance.signature.value.toLowerCase()) {
      throw invalid('workflow_action_reconciliation_signature_invalid');
    }
    const expected = createHmac('sha256', key).update(canonical(unsignedEnvelope(provenance))).digest();
    if (!timingSafeEqual(supplied, expected)) throw invalid('workflow_action_reconciliation_signature_invalid');

    const expectedLookupType = operation.reconciliationMode === 'lookup_by_idempotency_key'
      ? 'idempotency_key' : operation.reconciliationMode === 'lookup_by_provider_reference'
        ? 'provider_reference' : null;
    const lookupValue = expectedLookupType === 'idempotency_key'
      ? effect.providerIdempotencyKey : effect.providerReference;
    const expectedLookupFingerprint = typeof lookupValue === 'string'
      ? createHash('sha256').update(lookupValue).digest('hex') : null;
    if (!expectedLookupType || provenance.lookupMode !== operation.reconciliationMode ||
        provenance.lookupKeyType !== expectedLookupType ||
        !expectedLookupFingerprint || provenance.lookupKeyFingerprint !== expectedLookupFingerprint ||
        provenance.providerKey !== effect.providerKey || provenance.operationKey !== effect.operationKey ||
        provenance.effectKey !== effect.effectKey || provenance.outcome !== requestedResolution ||
        provenance.registryRevision !== execution.registryRevision ||
        provenance.registryFingerprint !== execution.registryFingerprint ||
        !/^[a-f0-9]{64}$/.test(provenance.lookupKeyFingerprint ?? '') ||
        !/^[a-f0-9]{64}$/.test(provenance.evidenceDigest ?? '') ||
        typeof provenance.observedAt !== 'string' || Number.isNaN(Date.parse(provenance.observedAt))) {
      throw invalid('workflow_action_reconciliation_signed_claim_mismatch');
    }
    if (requestedResolution === 'not_executed' &&
        (operation.notFoundIsAuthoritative !== true || provenance.lookupResult !== 'not_found')) {
      throw invalid('workflow_action_reconciliation_absence_not_proven');
    }
    if (requestedResolution !== 'not_executed' && provenance.lookupResult !== requestedResolution) {
      throw invalid('workflow_action_reconciliation_outcome_not_proven');
    }
    return Object.freeze({
      verified: true,
      outcome: requestedResolution,
      effectKey: effect.effectKey,
      providerKey: effect.providerKey,
      operationKey: effect.operationKey,
      lookupMode: provenance.lookupMode,
      lookupKeyType: provenance.lookupKeyType,
      registryRevision: execution.registryRevision,
      registryFingerprint: execution.registryFingerprint,
      adapterKey: pin.adapterKey,
      adapterVersion: pin.adapterVersion,
      adapterContractFingerprint: pin.contractFingerprint,
      lookupKeyFingerprint: provenance.lookupKeyFingerprint,
      evidenceDigest: provenance.evidenceDigest,
      observedAt: provenance.observedAt,
      signingKeyId: pin.signingKeyId,
      signatureAlgorithm: 'hmac-sha256'
    });
  };
}

/** Helper for trusted adapter-side signing; keep signing keys inside server-side adapter code. */
export function signWorkflowActionReconciliationEvidence(payload, { keyId, key }) {
  const bytes = keyBytes(key);
  if (bytes.length < 32 || typeof keyId !== 'string' || !keyId) {
    throw invalid('reconciliation_evidence_signing_key_invalid');
  }
  const unsigned = { ...payload };
  delete unsigned.signature;
  const signature = createHmac('sha256', bytes).update(canonical(unsigned)).digest('hex');
  return Object.freeze({ ...unsigned, signature: Object.freeze({ algorithm: 'hmac-sha256', keyId, value: signature }) });
}
