import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomUUID, sign as cryptoSign } from 'node:crypto';
import {
  createWorkflowActionReconciliationEvidenceVerifier,
  signWorkflowActionReconciliationEvidence
} from '../src/crm-workflow-action-reconciliation-evidence-verifier.mjs';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const fixedNow = Date.parse('2026-12-11T12:00:00.000Z');
const keyRecord = (status = 'active', overrides = {}) => ({
  publicKey, keyVersion: 'kms-version-2', status, ...overrides
});
const resolveKey = (status = 'active', overrides = {}) => async ({ keyId, keyVersion, purpose }) => {
  assert.equal(keyId, 'mail-key-v2');
  assert.equal(keyVersion, 'kms-version-2');
  assert.equal(purpose, 'workflow_action_reconciliation_evidence');
  return keyRecord(status, overrides);
};
const operation = {
  reconciliationMode: 'lookup_by_idempotency_key',
  notFoundIsAuthoritative: true,
  reconciliationAdapter: {
    adapterKey: 'trusted.mail-lookup', adapterVersion: '2.1.0',
    contractFingerprint: 'a'.repeat(64), signingKeyId: 'mail-key-v2', signingKeyVersion: 'kms-version-2'
  }
};
const effect = {
  effectKey: 'effect-123', providerKey: 'mail.provider', operationKey: 'send_message',
  providerIdempotencyKey: 'idempotency-123'
};
const execution = { id: 'execution-123', registryRevision: 7, registryFingerprint: 'd'.repeat(64) };
const payload = (overrides = {}) => ({
  evidenceId: randomUUID(),
  executionId: execution.id,
  issuedAt: new Date(fixedNow - 1000).toISOString(),
  expiresAt: new Date(fixedNow + 60_000).toISOString(),
  effectKey: effect.effectKey, providerKey: effect.providerKey, operationKey: effect.operationKey,
  registryRevision: execution.registryRevision, registryFingerprint: execution.registryFingerprint,
  adapterKey: 'trusted.mail-lookup', adapterVersion: '2.1.0',
  adapterContractFingerprint: 'a'.repeat(64), lookupMode: 'lookup_by_idempotency_key',
  lookupKeyType: 'idempotency_key',
  lookupKeyFingerprint: createHash('sha256').update(effect.providerIdempotencyKey).digest('hex'),
  lookupResult: 'not_found', outcome: 'not_executed', evidenceDigest: 'c'.repeat(64),
  observedAt: new Date(fixedNow - 1000).toISOString(), ...overrides
});
const verifier = (resolver = resolveKey(), opts = {}) => createWorkflowActionReconciliationEvidenceVerifier({
  resolveVerificationKey: resolver, now: () => fixedNow, ...opts
});
const sign = (claims, keyId = 'mail-key-v2') =>
  signWorkflowActionReconciliationEvidence(claims, {
    keyId, keyVersion: 'kms-version-2',
    sign: async ({ algorithm, keyId: requestedKeyId, keyVersion, purpose, message }) => {
      assert.equal(algorithm, 'ed25519');
      assert.equal(requestedKeyId, keyId);
      assert.equal(keyVersion, 'kms-version-2');
      assert.equal(purpose, 'workflow_action_reconciliation_evidence');
      return cryptoSign(null, message, privateKey);
    }
  });

test('Ed25519 provenance verifies with public-only key resolution and exact execution pins', async () => {
  const provenance = await sign(payload());
  const result = await verifier()({ provenance, effect, execution, operation, requestedResolution: 'not_executed' });
  assert.equal(result.verified, true);
  assert.equal(result.signatureAlgorithm, 'ed25519');
  assert.equal(result.signingKeyId, 'mail-key-v2');
  assert.equal(result.signingKeyVersion, 'kms-version-2');
  assert.equal(result.effectKey, effect.effectKey);
  assert.ok(result.signatureDigest);
});

test('tampered claims, different lookup keys and registry snapshots are rejected', async () => {
  const verify = verifier();
  const provenance = await sign(payload());
  await assert.rejects(verify({ provenance: { ...provenance, evidenceDigest: 'e'.repeat(64) }, effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_signature_invalid');
  await assert.rejects(verify({ provenance, effect: { ...effect, providerIdempotencyKey: 'other-key' }, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_signed_claim_mismatch');
  await assert.rejects(verify({ provenance, effect, execution: { ...execution, registryRevision: 8 }, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_signed_claim_mismatch');
});

test('key version is pinned by registry and must match the KMS resolver result', async () => {
  const provenance = await sign(payload());
  await assert.rejects(verifier()({
    provenance, effect, execution,
    operation: { ...operation, reconciliationAdapter: {
      ...operation.reconciliationAdapter, signingKeyVersion: 'kms-version-3'
    } },
    requestedResolution: 'not_executed'
  }), error => error.code === 'workflow_action_reconciliation_adapter_pin_mismatch');
  await assert.rejects(verifier(async () => keyRecord('active', { keyVersion: 'kms-version-3' }))({
    provenance, effect, execution, operation, requestedResolution: 'not_executed'
  }), error => error.code === 'workflow_action_reconciliation_signing_key_version_mismatch');
});

test('not-executed requires signed not-found and authoritative absence', async () => {
  const wrongResult = await sign(payload({ lookupResult: 'unknown' }));
  await assert.rejects(verifier()({ provenance: wrongResult, effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_absence_not_proven');
  await assert.rejects(verifier()({ provenance: await sign(payload()), effect, execution,
    operation: { ...operation, notFoundIsAuthoritative: false }, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_absence_not_proven');
});

test('verify-only public keys validate historical evidence while revoked and out-of-window keys fail closed', async () => {
  const provenance = await sign(payload());
  assert.equal((await verifier(resolveKey('verify_only'))({
    provenance, effect, execution, operation, requestedResolution: 'not_executed'
  })).verified, true);
  await assert.rejects(verifier(resolveKey('revoked'))({
    provenance, effect, execution, operation, requestedResolution: 'not_executed'
  }), error => error.code === 'workflow_action_reconciliation_signing_key_revoked_or_unavailable');
  await assert.rejects(verifier(resolveKey('verify_only', { revokedAt: new Date(fixedNow - 1).toISOString() }))({
    provenance, effect, execution, operation, requestedResolution: 'not_executed'
  }), error => error.code === 'workflow_action_reconciliation_signing_key_outside_validity');
  await assert.rejects(verifier(resolveKey('verify_only', { notAfter: new Date(fixedNow).toISOString() }))({
    provenance, effect, execution, operation, requestedResolution: 'not_executed'
  }), error => error.code === 'workflow_action_reconciliation_signing_key_outside_validity');
});

test('expired, overlong and future-issued evidence is rejected', async () => {
  const verify = verifier();
  await assert.rejects(verify({ provenance: await sign(payload({ expiresAt: new Date(fixedNow - 1).toISOString() })),
    effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_evidence_expired_or_replayed_window');
  await assert.rejects(verify({ provenance: await sign(payload({
    issuedAt: new Date(fixedNow + 60_000).toISOString(), expiresAt: new Date(fixedNow + 120_000).toISOString()
  })), effect, execution, operation, requestedResolution: 'not_executed' }),
  error => error.code === 'workflow_action_reconciliation_evidence_expired_or_replayed_window');
  await assert.rejects(verify({ provenance: await sign(payload({ expiresAt: new Date(fixedNow + 600_000).toISOString() })),
    effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_evidence_expired_or_replayed_window');
});

test('signer requires a remote KMS callback and verifier requires a public-key resolver', async () => {
  await assert.rejects(signWorkflowActionReconciliationEvidence(payload(), { keyId: 'mail-key-v2' }),
    error => error.code === 'reconciliation_evidence_signer_service_required');
  assert.throws(() => createWorkflowActionReconciliationEvidenceVerifier({}),
    error => error.code === 'reconciliation_verification_key_resolver_required');
});

test('unknown key ids, missing public keys and absent adapter pins fail closed', async () => {
  await assert.rejects(verifier(async () => null)({
    provenance: await sign(payload()), effect, execution, operation, requestedResolution: 'not_executed'
  }), error => error.code === 'workflow_action_reconciliation_signing_key_revoked_or_unavailable');
  await assert.rejects(verifier(async () => ({ status: 'active' }))({
    provenance: await sign(payload()), effect, execution, operation, requestedResolution: 'not_executed'
  }), error => error.code === 'workflow_action_reconciliation_verification_key_material_missing');
  await assert.rejects(verifier()({
    provenance: await sign(payload()), effect, execution, operation: { ...operation, reconciliationAdapter: null },
    requestedResolution: 'not_executed'
  }), error => error.code === 'workflow_action_reconciliation_adapter_pin_mismatch');
});

test('signed evidence cannot be replayed across execution identities', async () => {
  const provenance = await sign(payload());
  await assert.rejects(verifier()({
    provenance, effect, execution: { ...execution, id: 'execution-456' }, operation,
    requestedResolution: 'not_executed'
  }), error => error.code === 'workflow_action_reconciliation_signed_claim_mismatch');
});
