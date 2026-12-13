import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWorkflowActionSigningKeyLifecycleCommand,
  validateWorkflowActionSigningKeyLifecycleResult
} from '../src/crm-workflow-action-key-management-contract.mjs';

const actorId = '11111111-1111-4111-8111-111111111111';
const approverId = '22222222-2222-4222-8222-222222222222';
const base = {
  keyId: 'workflow-evidence-key', keyVersion: 'kms-version-9',
  currentStatus: 'active', action: 'retire', actorId, approverId,
  reason: 'Rotate key after scheduled cryptographic maintenance',
  changeId: 'change-2026-12-11-001', now: '2026-12-11T12:00:00.000Z'
};

test('retirement creates a dual-control command and a non-secret audit event', () => {
  const { command, auditEvent } = createWorkflowActionSigningKeyLifecycleCommand(base);
  assert.equal(command.nextStatus, 'verify_only');
  assert.equal(command.keyVersion, 'kms-version-9');
  assert.equal(auditEvent.toStatus, 'verify_only');
  assert.equal(Object.hasOwn(command, 'privateKey'), false);
});

test('activation, retirement and revocation follow a one-way lifecycle', () => {
  assert.equal(createWorkflowActionSigningKeyLifecycleCommand({
    ...base, currentStatus: 'pending', action: 'activate'
  }).command.nextStatus, 'active');
  assert.equal(createWorkflowActionSigningKeyLifecycleCommand({
    ...base, currentStatus: 'verify_only', action: 'revoke',
    incidentId: 'incident-2026-0042'
  }).command.nextStatus, 'revoked');
  assert.throws(() => createWorkflowActionSigningKeyLifecycleCommand({
    ...base, currentStatus: 'revoked', action: 'activate'
  }), error => error.code === 'workflow_signing_key_lifecycle_transition_rejected');
});

test('revoke requires an incident and all lifecycle changes require two distinct approvers', () => {
  assert.throws(() => createWorkflowActionSigningKeyLifecycleCommand({
    ...base, action: 'revoke'
  }), error => error.code === 'workflow_signing_key_revocation_incident_required');
  assert.throws(() => createWorkflowActionSigningKeyLifecycleCommand({
    ...base, approverId: actorId
  }), error => error.code === 'workflow_signing_key_lifecycle_approval_invalid');
});

test('KMS result must match exact key version and contain no secret material', () => {
  const { command } = createWorkflowActionSigningKeyLifecycleCommand(base);
  const valid = validateWorkflowActionSigningKeyLifecycleResult({
    command, result: {
      keyId: command.keyId, keyVersion: command.keyVersion, status: 'verify_only',
      publicKeyFingerprint: 'a'.repeat(64), changedAt: '2026-12-11T12:01:00.000Z'
    }
  });
  assert.equal(valid.status, 'verify_only');
  assert.throws(() => validateWorkflowActionSigningKeyLifecycleResult({
    command, result: {
      keyId: command.keyId, keyVersion: command.keyVersion, status: 'active',
      publicKeyFingerprint: 'a'.repeat(64), changedAt: '2026-12-11T12:01:00.000Z'
    }
  }), error => error.code === 'workflow_signing_key_lifecycle_kms_result_mismatch');
  assert.throws(() => validateWorkflowActionSigningKeyLifecycleResult({
    command, result: {
      keyId: command.keyId, keyVersion: command.keyVersion, status: 'verify_only',
      publicKeyFingerprint: 'a'.repeat(64), changedAt: '2026-12-11T12:01:00.000Z',
      privateKey: 'must-never-cross-the-boundary'
    }
  }), error => error.code === 'workflow_signing_key_lifecycle_kms_result_mismatch');
});
