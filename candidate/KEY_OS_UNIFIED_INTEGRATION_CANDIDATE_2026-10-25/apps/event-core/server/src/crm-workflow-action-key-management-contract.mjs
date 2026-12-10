const KEY_ID = /^[A-Za-z0-9_.-]{1,80}$/;
const KEY_VERSION = /^[A-Za-z0-9_.:+-]{1,128}$/;
const ACTOR_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function invalid(code) {
  const error = new TypeError(code);
  error.code = code;
  return error;
}

const TRANSITIONS = Object.freeze({
  pending: new Set(['active', 'revoked']),
  active: new Set(['verify_only', 'revoked']),
  verify_only: new Set(['revoked']),
  revoked: new Set()
});

/**
 * Produces a validated, non-secret administrative command for an external KMS.
 * It does not mutate key state, hold key material, or claim that a KMS operation
 * has completed. The caller must execute the command through its KMS adapter
 * and append the returned audit event in the same control-plane workflow.
 */
export function createWorkflowActionSigningKeyLifecycleCommand({
  keyId, keyVersion, currentStatus, action, actorId, approverId,
  reason, incidentId = null, changeId, now = new Date().toISOString()
}) {
  if (typeof keyId !== 'string' || !KEY_ID.test(keyId) ||
      typeof keyVersion !== 'string' || !KEY_VERSION.test(keyVersion)) {
    throw invalid('workflow_signing_key_identity_invalid');
  }
  if (!Object.hasOwn(TRANSITIONS, currentStatus) ||
      !['activate', 'retire', 'revoke'].includes(action) ||
      typeof actorId !== 'string' || !ACTOR_ID.test(actorId) ||
      typeof approverId !== 'string' || !ACTOR_ID.test(approverId) ||
      actorId === approverId ||
      typeof reason !== 'string' || reason.trim().length < 12 || reason.length > 1000 ||
      typeof changeId !== 'string' || !/^[A-Za-z0-9_.:-]{8,128}$/.test(changeId)) {
    throw invalid('workflow_signing_key_lifecycle_approval_invalid');
  }
  const issuedAt = Date.parse(now);
  if (!Number.isFinite(issuedAt)) throw invalid('workflow_signing_key_lifecycle_time_invalid');

  const nextStatus = ({ activate: 'active', retire: 'verify_only', revoke: 'revoked' })[action];
  if (!TRANSITIONS[currentStatus].has(nextStatus)) {
    throw invalid('workflow_signing_key_lifecycle_transition_rejected');
  }
  if (action === 'revoke' && (typeof incidentId !== 'string' ||
      !/^[A-Za-z0-9_.:-]{8,128}$/.test(incidentId))) {
    throw invalid('workflow_signing_key_revocation_incident_required');
  }
  if (action !== 'revoke' && incidentId !== null) {
    throw invalid('workflow_signing_key_incident_not_applicable');
  }

  const command = Object.freeze({
    commandType: 'workflow_signing_key.lifecycle',
    changeId, keyId, keyVersion, expectedStatus: currentStatus,
    nextStatus, action, actorId, approverId,
    reason: reason.trim(), incidentId, issuedAt: new Date(issuedAt).toISOString()
  });
  const auditEvent = Object.freeze({
    eventType: 'workflow_signing_key.lifecycle_requested',
    changeId, keyId, keyVersion, fromStatus: currentStatus, toStatus: nextStatus,
    action, actorId, approverId, reason: reason.trim(), incidentId,
    occurredAt: command.issuedAt
  });
  return Object.freeze({ command, auditEvent });
}

/**
 * Validates the KMS result against the exact approved command. The returned
 * record is metadata only; private key material is never accepted or returned.
 */
export function validateWorkflowActionSigningKeyLifecycleResult({ command, result }) {
  if (!command || command.commandType !== 'workflow_signing_key.lifecycle' ||
      !result || typeof result !== 'object' || Array.isArray(result) ||
      result.keyId !== command.keyId || result.keyVersion !== command.keyVersion ||
      result.status !== command.nextStatus ||
      typeof result.publicKeyFingerprint !== 'string' ||
      !/^[a-f0-9]{64}$/.test(result.publicKeyFingerprint) ||
      typeof result.changedAt !== 'string' || !Number.isFinite(Date.parse(result.changedAt)) ||
      Object.hasOwn(result, 'privateKey') || Object.hasOwn(result, 'secret') ||
      Object.hasOwn(result, 'privateKeyMaterial')) {
    throw invalid('workflow_signing_key_lifecycle_kms_result_mismatch');
  }
  return Object.freeze({
    keyId: result.keyId, keyVersion: result.keyVersion, status: result.status,
    publicKeyFingerprint: result.publicKeyFingerprint,
    changedAt: new Date(Date.parse(result.changedAt)).toISOString(),
    changeId: command.changeId
  });
}
