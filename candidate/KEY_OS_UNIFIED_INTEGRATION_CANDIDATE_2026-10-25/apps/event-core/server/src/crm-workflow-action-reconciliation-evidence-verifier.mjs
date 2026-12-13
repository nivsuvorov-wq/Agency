import { createHash, sign as cryptoSign, verify as cryptoVerify } from 'node:crypto';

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
 * Verification-only KMS boundary. resolveVerificationKey returns public key
 * material and lifecycle metadata; this process must never receive private keys.
 * { publicKey, status: active|verify_only|revoked, keyVersion?, notBefore?, notAfter?, revokedAt? }
 */
export function createWorkflowActionReconciliationEvidenceVerifier({
  resolveVerificationKey, now = () => Date.now(),
  maxEvidenceAgeMs = 5 * 60_000, clockSkewMs = 30_000
}) {
  if (typeof resolveVerificationKey !== 'function' ||
      !Number.isSafeInteger(maxEvidenceAgeMs) || maxEvidenceAgeMs < 1_000 ||
      !Number.isSafeInteger(clockSkewMs) || clockSkewMs < 0) {
    throw invalid('reconciliation_verification_key_resolver_required');
  }

  return async function verifyWorkflowActionReconciliationEvidence({
    provenance, effect, execution, operation, requestedResolution
  }) {
    if (!provenance || typeof provenance !== 'object' || Array.isArray(provenance) ||
        !provenance.signature || provenance.signature.algorithm !== 'ed25519' ||
        typeof provenance.signature.keyId !== 'string' ||
        typeof provenance.signature.value !== 'string' ||
        !/^[a-f0-9]{128}$/.test(provenance.signature.value)) {
      throw invalid('workflow_action_reconciliation_signature_required');
    }
    const pin = operation?.reconciliationAdapter;
    if (!pin || provenance.adapterKey !== pin.adapterKey ||
        provenance.adapterVersion !== pin.adapterVersion ||
        provenance.adapterContractFingerprint !== pin.contractFingerprint ||
        provenance.signature.keyId !== pin.signingKeyId ||
        provenance.signingKeyVersion !== pin.signingKeyVersion) {
      throw invalid('workflow_action_reconciliation_adapter_pin_mismatch');
    }

    const currentTime = now();
    const keyRecord = await resolveVerificationKey({
      keyId: pin.signingKeyId,
      keyVersion: pin.signingKeyVersion,
      purpose: 'workflow_action_reconciliation_evidence',
      at: new Date(currentTime).toISOString()
    });
    if (!keyRecord || !['active','verify_only'].includes(keyRecord.status)) {
      throw invalid('workflow_action_reconciliation_signing_key_revoked_or_unavailable');
    }
    const notBefore = keyRecord.notBefore === undefined ? null : parseTime(keyRecord.notBefore, 'reconciliation_verification_key_validity_invalid');
    const notAfter = keyRecord.notAfter === undefined ? null : parseTime(keyRecord.notAfter, 'reconciliation_verification_key_validity_invalid');
    const revokedAt = keyRecord.revokedAt === undefined ? null : parseTime(keyRecord.revokedAt, 'reconciliation_verification_key_validity_invalid');
    if ((notBefore !== null && notAfter !== null && notAfter <= notBefore) ||
        (notBefore !== null && currentTime < notBefore) ||
        (notAfter !== null && currentTime >= notAfter) ||
        (revokedAt !== null && currentTime >= revokedAt)) {
      throw invalid('workflow_action_reconciliation_signing_key_outside_validity');
    }
    if (!keyRecord.publicKey) throw invalid('workflow_action_reconciliation_verification_key_material_missing');
    if (typeof keyRecord.keyVersion !== 'string' || !/^[A-Za-z0-9_.:+-]{1,128}$/.test(keyRecord.keyVersion) ||
        keyRecord.keyVersion !== pin.signingKeyVersion) {
      throw invalid('workflow_action_reconciliation_key_version_missing');
    }

    const signature = Buffer.from(provenance.signature.value, 'hex');
    const validSignature = cryptoVerify(null, Buffer.from(canonical(unsignedEnvelope(provenance))), keyRecord.publicKey, signature);
    if (!validSignature) throw invalid('workflow_action_reconciliation_signature_invalid');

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
    if (provenance.executionId !== execution.id ||
        !expectedLookupType || provenance.lookupMode !== operation.reconciliationMode ||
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
      verified: true, outcome: requestedResolution,
      executionId: execution.id, effectKey: effect.effectKey, providerKey: effect.providerKey, operationKey: effect.operationKey,
      lookupMode: provenance.lookupMode, lookupKeyType: provenance.lookupKeyType,
      registryRevision: execution.registryRevision, registryFingerprint: execution.registryFingerprint,
      adapterKey: pin.adapterKey, adapterVersion: pin.adapterVersion,
      adapterContractFingerprint: pin.contractFingerprint,
      lookupKeyFingerprint: provenance.lookupKeyFingerprint,
      evidenceDigest: provenance.evidenceDigest, observedAt: provenance.observedAt,
      evidenceId: provenance.evidenceId, issuedAt: provenance.issuedAt, expiresAt: provenance.expiresAt,
      signatureDigest: createHash('sha256').update(signature).digest('hex'),
      signingKeyId: pin.signingKeyId, signatureAlgorithm: 'ed25519',
      signingKeyVersion: keyRecord.keyVersion
    });
  };
}

/** KMS signer boundary. Private key material never enters Event Core; the callback invokes the signer service. */
export async function signWorkflowActionReconciliationEvidence(payload, { keyId, keyVersion, sign }) {
  if (typeof sign !== 'function' || typeof keyId !== 'string' || !/^[A-Za-z0-9_.-]{1,80}$/.test(keyId) ||
      typeof keyVersion !== 'string' || !/^[A-Za-z0-9_.:+-]{1,128}$/.test(keyVersion)) {
    throw invalid('reconciliation_evidence_signer_service_required');
  }
  const unsigned = { ...payload, signingKeyVersion: keyVersion };
  delete unsigned.signature;
  const message = Buffer.from(canonical(unsigned));
  const result = await sign({ algorithm: 'ed25519', keyId, keyVersion, purpose: 'workflow_action_reconciliation_evidence', message });
  const signature = Buffer.isBuffer(result) || result instanceof Uint8Array
    ? Buffer.from(result).toString('hex') : result;
  if (typeof signature !== 'string' || !/^[a-f0-9]{128}$/.test(signature)) {
    throw invalid('reconciliation_evidence_signer_response_invalid');
  }
  return Object.freeze({ ...unsigned, signature: Object.freeze({ algorithm: 'ed25519', keyId, value: signature }) });
}
