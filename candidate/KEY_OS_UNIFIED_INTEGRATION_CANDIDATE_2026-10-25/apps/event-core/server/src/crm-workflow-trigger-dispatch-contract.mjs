import { createHash } from 'node:crypto';
import { WORKFLOW_TRIGGER_REGISTRY } from './crm-workflow-definition-contract.mjs';
import { normalizeWorkflowVersionArtifact } from './crm-workflow-version-contract.mjs';
import { buildWorkflowExecutionCreateCommand } from './crm-workflow-execution-repository-contract.mjs';

const EVENT_ID = /^[1-9][0-9]{0,18}$/;
const MAX_BIGINT = '9223372036854775807';
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const triggerById = new Map(WORKFLOW_TRIGGER_REGISTRY.map(item => [item.id, item]));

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
function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}
function cloneJson(value, path = 'afterState') {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (Array.isArray(value)) return value.map((item, index) => cloneJson(item, `${path}[${index}]`));
  if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, cloneJson(item, `${path}.${key}`)]));
  throw invalid('invalid_workflow_trigger_snapshot', [{ code: 'non_json_value', path }]);
}
function normalizeTimestamp(value) {
  if (typeof value !== 'string' || !TIMESTAMP.test(value) || !Number.isFinite(Date.parse(value))) {
    throw invalid('invalid_workflow_trigger_timestamp', [{ code: 'invalid_timestamp', path: 'occurredAt' }]);
  }
  return new Date(value).toISOString();
}

/** Pure normalization of a registered audit-ledger trigger occurrence. */
export function normalizeWorkflowTriggerOccurrence(input) {
  if (!isRecord(input)) throw invalid('invalid_workflow_trigger_occurrence');
  const allowed = new Set(['sourceKind', 'sourceEventId', 'eventType', 'entityType', 'entityId', 'occurredAt', 'afterState']);
  const unsupported = Object.keys(input).filter(key => !allowed.has(key));
  if (unsupported.length) throw invalid('unsupported_workflow_trigger_occurrence_field',
    unsupported.map(field => ({ code: 'unsupported_field', path: field })));
  if (input.sourceKind !== 'audit_event') throw invalid('unsupported_workflow_trigger_source', [{ code: 'unsupported_source', path: 'sourceKind' }]);
  if (typeof input.sourceEventId !== 'string' || !EVENT_ID.test(input.sourceEventId) ||
      (input.sourceEventId.length === MAX_BIGINT.length && input.sourceEventId > MAX_BIGINT)) {
    throw invalid('invalid_workflow_trigger_event_id', [{ code: 'invalid_bigint_decimal_string', path: 'sourceEventId' }]);
  }
  if (typeof input.eventType !== 'string') throw invalid('invalid_workflow_trigger_type', [{ code: 'invalid_trigger_type', path: 'eventType' }]);
  const trigger = triggerById.get(input.eventType);
  if (!trigger || trigger.enabled !== true || trigger.source !== input.sourceKind) {
    throw invalid('unsupported_workflow_trigger_type', [{ code: 'trigger_not_registered_or_disabled', path: 'eventType' }]);
  }
  if (typeof input.entityType !== 'string' || !trigger.entityTypes.includes(input.entityType)) {
    throw invalid('workflow_trigger_entity_mismatch', [{ code: 'entity_type_not_allowed_for_trigger', path: 'entityType' }]);
  }
  if (typeof input.entityId !== 'string' || !UUID.test(input.entityId)) throw invalid('invalid_workflow_trigger_entity_id', [{ code: 'invalid_uuid', path: 'entityId' }]);
  if (input.afterState !== undefined && !isRecord(input.afterState)) throw invalid('invalid_workflow_trigger_snapshot', [{ code: 'expected_plain_record', path: 'afterState' }]);
  const occurrence = {
    schemaVersion: 1, sourceKind: input.sourceKind, sourceEventId: input.sourceEventId,
    occurrenceId: `audit_event:${input.sourceEventId}`, eventType: trigger.id,
    entityType: input.entityType, entityId: input.entityId.toLowerCase(),
    occurredAt: normalizeTimestamp(input.occurredAt),
    afterState: input.afterState === undefined ? {} : cloneJson(input.afterState)
  };
  return deepFreeze(occurrence);
}
export function buildWorkflowTriggerOccurrenceKey(input) {
  const occurrence = normalizeWorkflowTriggerOccurrence(input);
  return createHash('sha256').update(`${occurrence.sourceKind}\0${occurrence.sourceEventId}`, 'utf8').digest('hex');
}
export function matchWorkflowTriggerOccurrence(input) {
  const occurrence = normalizeWorkflowTriggerOccurrence(input);
  const trigger = triggerById.get(occurrence.eventType);
  return deepFreeze({ matched: true, triggerType: trigger.id, entityType: occurrence.entityType, sourceKind: trigger.source });
}


const DISPATCH_NON_SELECTIONS = new Set([
  'no_active_workflow_version',
  'activation_scope_ambiguous',
  'activation_policy_denied',
  'workflow_trigger_not_supported',
  'workflow_plan_incompatible'
]);

/**
 * Pure dispatch planner. It accepts only a server-resolved activation result;
 * it never queries activation state, chooses "latest", or performs I/O.
 *
 * The repository must resolve activation and pin its revision in the same
 * transaction as execution + queue creation. This contract deliberately
 * supports exactly one selected immutable version until an owner-approved
 * multi-target routing policy exists.
 */
export function buildWorkflowTriggerDispatchCommand(input) {
  if (!isRecord(input)) throw invalid('invalid_workflow_trigger_dispatch_command');
  const allowed = new Set(['occurrence', 'activationResolution', 'executionId']);
  const unsupported = Object.keys(input).filter(key => !allowed.has(key));
  if (unsupported.length) throw invalid('unsupported_workflow_trigger_dispatch_field',
    unsupported.map(field => ({ code: 'unsupported_field', path: field })));

  const occurrence = normalizeWorkflowTriggerOccurrence(input.occurrence);
  const resolution = input.activationResolution;
  if (!isRecord(resolution) || typeof resolution.status !== 'string') {
    throw invalid('invalid_workflow_activation_resolution');
  }
  const resolutionKeys = new Set(['status', 'workflowId', 'workflowVersionId', 'workflowVersion', 'artifact']);
  if (Object.keys(resolution).some(key => !resolutionKeys.has(key))) {
    throw invalid('unsupported_workflow_activation_resolution_field');
  }
  if (DISPATCH_NON_SELECTIONS.has(resolution.status)) {
    return deepFreeze({
      dispatchable: false,
      outcome: resolution.status,
      occurrenceId: occurrence.occurrenceId,
      triggerEventType: occurrence.eventType
    });
  }
  if (resolution.status !== 'selected') {
    throw invalid('unsupported_workflow_activation_resolution');
  }
  if (typeof resolution.workflowVersion !== 'number' || !Number.isSafeInteger(resolution.workflowVersion) ||
      resolution.workflowVersion < 1) {
    throw invalid('invalid_workflow_version_number');
  }
  if (typeof input.executionId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(input.executionId)) {
    throw invalid('invalid_workflow_execution_id');
  }

  const artifact = normalizeWorkflowVersionArtifact(resolution.artifact);
  if (artifact.workflowId !== resolution.workflowId ||
      artifact.workflowVersionId !== resolution.workflowVersionId) {
    throw invalid('workflow_activation_version_reference_mismatch');
  }
  const triggerStep = artifact.plan.steps[0];
  if (!triggerStep || triggerStep.operation !== 'trigger' ||
      triggerStep.config.triggerEventType !== occurrence.eventType) {
    throw invalid('workflow_plan_trigger_mismatch');
  }
  const execution = {
    executionId: input.executionId,
    workflowId: artifact.workflowId,
    workflowVersionId: artifact.workflowVersionId,
    workflowVersion: resolution.workflowVersion,
    triggerOccurrenceId: occurrence.occurrenceId,
    triggerEventType: occurrence.eventType,
    plan: artifact.plan
  };
  const command = buildWorkflowExecutionCreateCommand({ execution });
  return deepFreeze({
    dispatchable: true,
    outcome: 'selected',
    occurrenceId: occurrence.occurrenceId,
    triggerEventType: occurrence.eventType,
    workflowId: artifact.workflowId,
    workflowVersionId: artifact.workflowVersionId,
    planFingerprint: artifact.planFingerprint,
    execution: command.execution,
    queue: command.queue,
    transaction: {
      required: true,
      operations: Object.freeze([
        'resolve_activation_under_canonical_scope_lock',
        'verify_immutable_version_and_historical_compiler_compatibility',
        'insert_execution_if_absent',
        'enqueue_execution_job_with_same_transaction_client',
        'append_dispatch_audit',
        'commit'
      ])
    }
  });
}
