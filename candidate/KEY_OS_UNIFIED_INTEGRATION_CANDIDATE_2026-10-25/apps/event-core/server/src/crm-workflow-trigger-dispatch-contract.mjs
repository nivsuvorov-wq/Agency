import { createHash } from 'node:crypto';
import { WORKFLOW_TRIGGER_REGISTRY } from './crm-workflow-definition-contract.mjs';

const EVENT_ID = /^[1-9][0-9]{0,19}$/;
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

function normalizeTimestamp(value) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw invalid('invalid_workflow_trigger_timestamp', [
      { code: 'invalid_timestamp', path: 'occurredAt' }
    ]);
  }
  return new Date(value).toISOString();
}

/**
 * Normalizes an audit-ledger row into a stable trigger occurrence.
 * BIGINT IDs stay decimal strings to avoid JavaScript precision loss.
 * This module performs no I/O, activation lookup, queue write or execution.
 */
export function normalizeWorkflowTriggerOccurrence(input) {
  if (!isRecord(input)) throw invalid('invalid_workflow_trigger_occurrence');
  const allowed = new Set([
    'sourceKind', 'sourceEventId', 'eventType', 'entityType', 'entityId',
    'occurredAt', 'afterState'
  ]);
  const unsupported = Object.keys(input).filter(key => !allowed.has(key));
  if (unsupported.length) {
    throw invalid('unsupported_workflow_trigger_occurrence_field',
      unsupported.map(field => ({ code: 'unsupported_field', path: field })));
  }

  if (input.sourceKind !== 'audit_event') {
    throw invalid('unsupported_workflow_trigger_source', [
      { code: 'unsupported_source', path: 'sourceKind' }
    ]);
  }
  if (typeof input.sourceEventId !== 'string' || !EVENT_ID.test(input.sourceEventId)) {
    throw invalid('invalid_workflow_trigger_event_id', [
      { code: 'invalid_bigint_decimal_string', path: 'sourceEventId' }
    ]);
  }
  if (typeof input.eventType !== 'string') {
    throw invalid('invalid_workflow_trigger_type', [
      { code: 'invalid_trigger_type', path: 'eventType' }
    ]);
  }
  const trigger = triggerById.get(input.eventType);
  if (!trigger || trigger.enabled !== true || trigger.source !== input.sourceKind) {
    throw invalid('unsupported_workflow_trigger_type', [
      { code: 'trigger_not_registered_or_disabled', path: 'eventType' }
    ]);
  }
  if (typeof input.entityType !== 'string' || !trigger.entityTypes.includes(input.entityType)) {
    throw invalid('workflow_trigger_entity_mismatch', [
      { code: 'entity_type_not_allowed_for_trigger', path: 'entityType' }
    ]);
  }
  if (typeof input.entityId !== 'string' || !UUID.test(input.entityId)) {
    throw invalid('invalid_workflow_trigger_entity_id', [
      { code: 'invalid_uuid', path: 'entityId' }
    ]);
  }
  if (input.afterState !== undefined && !isRecord(input.afterState)) {
    throw invalid('invalid_workflow_trigger_snapshot', [
      { code: 'expected_plain_record', path: 'afterState' }
    ]);
  }

  const occurredAt = normalizeTimestamp(input.occurredAt);
  const afterState = input.afterState === undefined ? {} : { ...input.afterState };
  const occurrenceId = `audit_event:${input.sourceEventId}`;
  const occurrence = {
    schemaVersion: 1,
    sourceKind: input.sourceKind,
    sourceEventId: input.sourceEventId,
    occurrenceId,
    eventType: trigger.id,
    entityType: input.entityType,
    entityId: input.entityId.toLowerCase(),
    occurredAt,
    afterState
  };
  return deepFreeze(occurrence);
}

/** Returns the deterministic occurrence key used before workflow-specific keys exist. */
export function buildWorkflowTriggerOccurrenceKey(input) {
  const occurrence = normalizeWorkflowTriggerOccurrence(input);
  return createHash('sha256')
    .update(`${occurrence.sourceKind}\0${occurrence.sourceEventId}`, 'utf8')
    .digest('hex');
}

/**
 * Describes registry-level matching only. It deliberately does not resolve
 * active versions or select workflows; those require the future Event Core
 * activation repository and its approved policy.
 */
export function matchWorkflowTriggerOccurrence(input) {
  const occurrence = normalizeWorkflowTriggerOccurrence(input);
  const trigger = triggerById.get(occurrence.eventType);
  return deepFreeze({
    matched: true,
    triggerType: trigger.id,
    entityType: occurrence.entityType,
    sourceKind: trigger.source
  });
}
