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

function parseTime(value, code) {
  if (typeof value !== 'string') throw invalid(code);
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) throw invalid(code);
  return parsed;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Key records are trusted server configuration:
 * { material, status: active|verify_only|revoked, notBefore?, notAfter?, revokedAt? }.
 * Retired verify_only keys validate historical proofs; revoked keys never validate.
 */
export function createWorkflowActionReconciliationEvidenceVerifier({
  signingKeys, now = () => Date.now(), maxEvidenceAgeMs = 5 * 60_000, clockSkewMs = 30_000
}) {
  if (!signingKeys || typeof signingKeys !== 'object' || Array.isArray(signingKeys) ||
      !Number.isSafeInteger(maxEvidenceAgeMs) || maxEvidenceAgeMs < 1_000 ||
      !Number.isSafeInteger(clockSkewMs) || clockSkewMs < 0) {
    throw invalid('reconciliation_evidence_signing_keys_required');
  }
  const keys = new Map();
  for (const [keyId, record] of Object.entries(signingKeys)) {
    if (!/^[A-Za-z0-9_.-]{1,80}$/.test(keyId) || !record || typeof record !== 'object' || Array.isArray(record) ||
        !['active','verify_only','revoked'].includes(record.status)) {
      throw invalid('reconciliation_evidence_key_record_invalid');
    }
    const material = keyBytes(record.material);
    if (material.length < 32) throw invalid('reconciliation_evidence_signing_key_too_short');
    const notBefore = record.notBefore === undefined ? null : parseTime(record.notBefore, 'reconciliation_evidence_key_validity_invalid');
    const notAfter = record.notAfter === undefined ? null : parseTime(record.notAfter, 'reconciliation_evidence_key_validity_invalid');
    const revokedAt = record.revokedAt === undefined ? null : parseTime(record.revokedAt, 'reconciliation_evidence_key_validity_invalid');
    if (notBefore !== null && notAfter !== null && notAfter <= notBefore) {
      throw invalid('reconciliation_evidence_key_validity_invalid');
    }
    keys.set(keyId, Object.freeze({
      material,
      status: record.status,
      notBefore, notAfter, revokedAt
    }));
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
    const keyRecord = keys.get(pin.signingKeyId);
    if (!keyRecord || keyRecord.status === 'revoked') throw invalid('workflow_action_reconciliation_signing_key_revoked_or_unavailable');
    const currentTime = now();
    if ((keyRecord.notBefore !== null && currentTime < keyRecord.notBefore) ||
        (keyRecord.notAfter !== null && currentTime >= keyRecord.notAfter) ||
        (keyRecord.revokedAt !== null && currentTime >= keyRecord.revokedAt)) {
      throw invalid('workflow_action_reconciliation_signing_key_outside_validity');
    }
    const supplied = Buffer.from(provenance.signature.value, 'hex');
    if (supplied.length !== 32 || provenance.signature.value !== provenance.signature.value.toLowerCase()) {
      throw invalid('workflow_action_reconciliation_signature_invalid');
    }
    const expected = createHmac('sha256', keyRecord.material).update(canonical(unsignedEnvelope(provenance))).digest();
    if (!timingSafeEqual(supplied, expected)) throw invalid('workflow_action_reconciliation_signature_invalid');

    const issuedAt = parseTime(provenance.issuedAt, 'workflow_action_reconciliation_issued_at_invalid');
    const expiresAt = parseTime(provenance.expiresAt, 'workflow_action_reconciliation_expires_at_invalid');
    if (!UUID.test(provenance.evidenceId ?? '') || expiresAt <= issuedAt ||
        issuedAt > currentTime + clockSkewMs || expiresAt <= currentTime ||
        currentTime - issuedAt > maxEvidenceAgeMs || expiresAt - issuedAt > maxEvidenceAgeMs) {
      throw invalid('workflow_action_reconciliation_evidence_expired_or_replayed_window');
    }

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
      evidenceId: provenance.evidenceId,
      issuedAt: provenance.issuedAt,
      expiresAt: provenance.expiresAt,
      signatureDigest: createHash('sha256').update(supplied).digest('hex'),
      signingKeyId: pin.signingKeyId,
      signatureAlgorithm: 'hmac-sha256'
    });
  };
}

/** Trusted adapter-side helper; signing keys must remain in server-side adapter code. */
export function signWorkflowActionReconciliationEvidence(payload, { keyId, keyRecord }) {
  if (!keyRecord || typeof keyRecord !== 'object' || keyRecord.status !== 'active') {
    throw invalid('reconciliation_evidence_signing_key_not_active');
  }
  const bytes = keyBytes(keyRecord.material);
  if (bytes.length < 32 || typeof keyId !== 'string' || !/^[A-Za-z0-9_.-]{1,80}$/.test(keyId)) {
    throw invalid('reconciliation_evidence_signing_key_invalid');
  }
  const unsigned = { ...payload };
  delete unsigned.signature;
  const signature = createHmac('sha256', bytes).update(canonical(unsigned)).digest('hex');
  return Object.freeze({ ...unsigned, signature: Object.freeze({ algorithm: 'hmac-sha256', keyId, value: signature }) });
}
