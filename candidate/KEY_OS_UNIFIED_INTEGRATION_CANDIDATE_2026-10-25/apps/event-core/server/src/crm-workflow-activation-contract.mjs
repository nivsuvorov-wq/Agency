const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function invalid(code, errors = []) {
  const error = new TypeError(code);
  error.code = code;
  error.validation = Object.freeze({ valid: false, errors: Object.freeze(errors) });
  return error;
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function requiredUuid(value, path) {
  if (typeof value !== 'string' || !UUID.test(value)) {
    throw invalid('invalid_workflow_activation_identity', [
      { code: 'invalid_uuid', path }
    ]);
  }
  return value.toLowerCase();
}

/**
 * Normalizes an explicit activation decision. The legacy workflow.enabled
 * flag is intentionally outside this contract.
 */
export function buildWorkflowActivationCommand(input) {
  if (!isRecord(input)) throw invalid('invalid_workflow_activation_command');
  const allowed = new Set([
    'workflowId', 'operation', 'workflowVersionId', 'expectedRevision',
    'idempotencyKey', 'actorId'
  ]);
  const unsupported = Object.keys(input).filter(key => !allowed.has(key));
  if (unsupported.length) {
    throw invalid('unsupported_workflow_activation_field',
      unsupported.map(path => ({ code: 'unsupported_field', path })));
  }

  const workflowId = requiredUuid(input.workflowId, 'workflowId');
  const actorId = requiredUuid(input.actorId, 'actorId');
  if (input.operation !== 'activate' && input.operation !== 'deactivate') {
    throw invalid('invalid_workflow_activation_operation', [
      { code: 'unsupported_operation', path: 'operation' }
    ]);
  }
  const workflowVersionId = input.operation === 'activate'
    ? requiredUuid(input.workflowVersionId, 'workflowVersionId')
    : null;
  if (input.operation === 'deactivate' && input.workflowVersionId !== undefined &&
      input.workflowVersionId !== null) {
    throw invalid('invalid_workflow_activation_operation_version', [
      { code: 'deactivation_must_not_select_version', path: 'workflowVersionId' }
    ]);
  }
  if (!Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0) {
    throw invalid('invalid_workflow_activation_revision', [
      { code: 'invalid_expected_revision', path: 'expectedRevision' }
    ]);
  }
  if (typeof input.idempotencyKey !== 'string' || !KEY.test(input.idempotencyKey)) {
    throw invalid('invalid_workflow_activation_idempotency_key', [
      { code: 'invalid_idempotency_key', path: 'idempotencyKey' }
    ]);
  }

  return Object.freeze({
    workflowId,
    operation: input.operation,
    workflowVersionId,
    expectedRevision: input.expectedRevision,
    idempotencyKey: input.idempotencyKey,
    actorId,
    transaction: Object.freeze({
      required: true,
      operations: Object.freeze([
        'lock_workflow_row',
        'resolve_activation_idempotency',
        'verify_immutable_workflow_version',
        'lock_activation_state',
        'compare_expected_activation_revision',
        'append_immutable_activation_event',
        'update_activation_projection',
        'append_audit_event',
        'commit'
      ])
    })
  });
}
