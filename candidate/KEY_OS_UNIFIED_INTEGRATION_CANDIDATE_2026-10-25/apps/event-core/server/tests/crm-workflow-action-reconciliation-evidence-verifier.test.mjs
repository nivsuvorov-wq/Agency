import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import {
  createWorkflowActionReconciliationEvidenceVerifier,
  signWorkflowActionReconciliationEvidence
} from '../src/crm-workflow-action-reconciliation-evidence-verifier.mjs';

const key = Buffer.from('unit-test-reconciliation-signing-key-material-32-bytes-minimum');
const fixedNow = Date.parse('2026-12-11T12:00:00.000Z');
const keySet = (status = 'active', overrides = {}) => ({
  'mail-key-v2': { material: key, status, ...overrides }
});
const operation = {
  reconciliationMode: 'lookup_by_idempotency_key',
  notFoundIsAuthoritative: true,
  reconciliationAdapter: {
    adapterKey: 'trusted.mail-lookup', adapterVersion: '2.1.0',
    contractFingerprint: 'a'.repeat(64), signingKeyId: 'mail-key-v2'
  }
};
const effect = { effectKey: 'effect-123', providerKey: 'mail.provider', operationKey: 'send_message', providerIdempotencyKey: 'idempotency-123' };
const execution = { id: 'execution-123', registryRevision: 7, registryFingerprint: 'd'.repeat(64) };
const payload = (overrides = {}) => ({
  evidenceId: randomUUID(),
  issuedAt: new Date(fixedNow - 1000).toISOString(),
  expiresAt: new Date(fixedNow + 60_000).toISOString(),
  effectKey: effect.effectKey, providerKey: effect.providerKey, operationKey: effect.operationKey,
  registryRevision: execution.registryRevision, registryFingerprint: execution.registryFingerprint,
  adapterKey: 'trusted.mail-lookup', adapterVersion: '2.1.0',
  adapterContractFingerprint: 'a'.repeat(64), lookupMode: 'lookup_by_idempotency_key',
  lookupKeyType: 'idempotency_key', lookupKeyFingerprint: createHash('sha256').update(effect.providerIdempotencyKey).digest('hex'),
  lookupResult: 'not_found', outcome: 'not_executed', evidenceDigest: 'c'.repeat(64),
  observedAt: new Date(fixedNow - 1000).toISOString(), ...overrides
});
const verify = (keys = keySet(), opts = {}) => createWorkflowActionReconciliationEvidenceVerifier({
  signingKeys: keys, now: () => fixedNow, ...opts
});
const sign = (claims, keyId = 'mail-key-v2') => signWorkflowActionReconciliationEvidence(claims, {
  keyId, keyRecord: { material: key, status: 'active' }
});

test('HMAC provenance verifies only for the pinned adapter, operation and execution', async () => {
  const provenance = sign(payload());
  const result = await verify()({ provenance, effect, execution, operation, requestedResolution: 'not_executed' });
  assert.equal(result.verified, true);
  assert.equal(result.signingKeyId, 'mail-key-v2');
  assert.equal(result.effectKey, effect.effectKey);
  assert.ok(result.signatureDigest);
  assert.ok(result.evidenceId);
});

test('tampered signed claims and wrong pinned registry are rejected', async () => {
  const verifier = verify();
  const provenance = sign(payload());
  await assert.rejects(verifier({ provenance: { ...provenance, evidenceDigest: 'e'.repeat(64) }, effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_signature_invalid');
  await assert.rejects(verifier({ provenance, effect: { ...effect, providerIdempotencyKey: 'other-key' }, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_signed_claim_mismatch');
  await assert.rejects(verifier({ provenance, effect, execution: { ...execution, registryRevision: 8 }, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_signed_claim_mismatch');
});

test('not-executed requires signed not-found and pinned authoritative absence', async () => {
  const verifier = verify();
  const wrongResult = sign(payload({ lookupResult: 'unknown' }));
  await assert.rejects(verifier({ provenance: wrongResult, effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_absence_not_proven');
  const nonAuthoritative = { ...operation, notFoundIsAuthoritative: false };
  const validSignature = sign(payload());
  await assert.rejects(verifier({ provenance: validSignature, effect, execution, operation: nonAuthoritative, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_absence_not_proven');
});

test('retired verify-only keys validate while revoked and out-of-window keys fail closed', async () => {
  const provenance = sign(payload());
  const verifyOnly = verify(keySet('verify_only'));
  assert.equal((await verifyOnly({ provenance, effect, execution, operation, requestedResolution: 'not_executed' })).verified, true);
  await assert.rejects(verify(keySet('revoked'))({ provenance, effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_signing_key_revoked_or_unavailable');
  await assert.rejects(verify(keySet('verify_only', { revokedAt: new Date(fixedNow - 1).toISOString() }))({ provenance, effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_signing_key_outside_validity');
  await assert.rejects(verify(keySet('verify_only', { notAfter: new Date(fixedNow).toISOString() }))({ provenance, effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_signing_key_outside_validity');
});

test('expired, overlong and future-issued evidence is rejected', async () => {
  const verifier = verify();
  const expired = sign(payload({ expiresAt: new Date(fixedNow - 1).toISOString() }));
  await assert.rejects(verifier({ provenance: expired, effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_evidence_expired_or_replayed_window');
  const future = sign(payload({ issuedAt: new Date(fixedNow + 60_000).toISOString(), expiresAt: new Date(fixedNow + 120_000).toISOString() }));
  await assert.rejects(verifier({ provenance: future, effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_evidence_expired_or_replayed_window');
  const longLived = sign(payload({ expiresAt: new Date(fixedNow + 600_000).toISOString() }));
  await assert.rejects(verifier({ provenance: longLived, effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_evidence_expired_or_replayed_window');
});

test('only active keys may sign and invalid key validity windows are rejected', async () => {
  assert.throws(() => signWorkflowActionReconciliationEvidence(payload(), { keyId: 'mail-key-v2', keyRecord: { material: key, status: 'verify_only' } }),
    error => error.code === 'reconciliation_evidence_signing_key_not_active');
  assert.throws(() => createWorkflowActionReconciliationEvidenceVerifier({
    signingKeys: keySet('active', { notBefore: '2026-12-12T00:00:00.000Z', notAfter: '2026-12-11T00:00:00.000Z' })
  }), error => error.code === 'reconciliation_evidence_key_validity_invalid');
});

test('unknown adapter key ids and absent adapter pins fail closed', async () => {
  assert.throws(() => createWorkflowActionReconciliationEvidenceVerifier({ signingKeys: {} }),
    error => error.code === 'reconciliation_evidence_signing_keys_required');
  const provenance = sign(payload(), 'other-key');
  await assert.rejects(verify()({ provenance, effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_adapter_pin_mismatch');
  await assert.rejects(verify()({ provenance, effect, execution, operation: { ...operation, reconciliationAdapter: null }, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_adapter_pin_mismatch');
});
