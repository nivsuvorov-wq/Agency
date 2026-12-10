import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  createWorkflowActionReconciliationEvidenceVerifier,
  signWorkflowActionReconciliationEvidence
} from '../src/crm-workflow-action-reconciliation-evidence-verifier.mjs';

const key = Buffer.from('unit-test-reconciliation-signing-key-material-32-bytes-minimum');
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
const payload = () => ({
  effectKey: effect.effectKey, providerKey: effect.providerKey, operationKey: effect.operationKey,
  registryRevision: execution.registryRevision, registryFingerprint: execution.registryFingerprint,
  adapterKey: 'trusted.mail-lookup', adapterVersion: '2.1.0',
  adapterContractFingerprint: 'a'.repeat(64), lookupMode: 'lookup_by_idempotency_key',
  lookupKeyType: 'idempotency_key', lookupKeyFingerprint: createHash('sha256').update(effect.providerIdempotencyKey).digest('hex'),
  lookupResult: 'not_found', outcome: 'not_executed', evidenceDigest: 'c'.repeat(64),
  observedAt: '2026-12-11T00:00:00.000Z'
});

test('HMAC provenance verifies only for the pinned adapter, operation and execution', async () => {
  const verify = createWorkflowActionReconciliationEvidenceVerifier({ signingKeys: { 'mail-key-v2': key } });
  const provenance = signWorkflowActionReconciliationEvidence(payload(), { keyId: 'mail-key-v2', key });
  const result = await verify({ provenance, effect, execution, operation, requestedResolution: 'not_executed' });
  assert.equal(result.verified, true);
  assert.equal(result.signingKeyId, 'mail-key-v2');
  assert.equal(result.effectKey, effect.effectKey);
});

test('tampered signed claims and wrong pinned registry are rejected', async () => {
  const verify = createWorkflowActionReconciliationEvidenceVerifier({ signingKeys: { 'mail-key-v2': key } });
  const provenance = signWorkflowActionReconciliationEvidence(payload(), { keyId: 'mail-key-v2', key });
  await assert.rejects(verify({ provenance: { ...provenance, evidenceDigest: 'e'.repeat(64) }, effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_signature_invalid');
  await assert.rejects(verify({ provenance, effect: { ...effect, providerIdempotencyKey: 'other-key' }, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_signed_claim_mismatch');
  await assert.rejects(verify({ provenance, effect, execution: { ...execution, registryRevision: 8 }, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_signed_claim_mismatch');
});

test('not-executed requires signed not-found and pinned authoritative absence', async () => {
  const verify = createWorkflowActionReconciliationEvidenceVerifier({ signingKeys: { 'mail-key-v2': key } });
  const wrongResult = signWorkflowActionReconciliationEvidence({ ...payload(), lookupResult: 'unknown' }, { keyId: 'mail-key-v2', key });
  await assert.rejects(verify({ provenance: wrongResult, effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_absence_not_proven');
  const nonAuthoritative = { ...operation, notFoundIsAuthoritative: false };
  const validSignature = signWorkflowActionReconciliationEvidence(payload(), { keyId: 'mail-key-v2', key });
  await assert.rejects(verify({ provenance: validSignature, effect, execution, operation: nonAuthoritative, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_absence_not_proven');
});

test('unknown adapter key ids and absent adapter pins fail closed', async () => {
  assert.throws(() => createWorkflowActionReconciliationEvidenceVerifier({ signingKeys: {} }),
    error => error.code === 'reconciliation_evidence_signing_keys_required');
  const verify = createWorkflowActionReconciliationEvidenceVerifier({ signingKeys: { 'mail-key-v2': key } });
  const provenance = signWorkflowActionReconciliationEvidence(payload(), { keyId: 'other-key', key });
  await assert.rejects(verify({ provenance, effect, execution, operation, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_adapter_pin_mismatch');
  await assert.rejects(verify({ provenance, effect, execution, operation: { ...operation, reconciliationAdapter: null }, requestedResolution: 'not_executed' }),
    error => error.code === 'workflow_action_reconciliation_adapter_pin_mismatch');
});
