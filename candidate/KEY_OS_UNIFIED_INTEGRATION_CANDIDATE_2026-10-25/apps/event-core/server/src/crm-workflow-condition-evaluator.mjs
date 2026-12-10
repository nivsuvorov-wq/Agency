import { normalizeWorkflowConditions } from './crm-workflow-definition-contract.mjs';

function invalid(code) {
  const error = new TypeError(code);
  error.code = code;
  return error;
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

/**
 * Evaluates one schema-v1 workflow condition against the immutable audit
 * after_state snapshot. This is a pure contract: it performs no I/O, reads no
 * live CRM records, and never turns missing evidence into a match.
 *
 * Outcomes are tri-state so callers must distinguish a false predicate from
 * an incomplete/invalid snapshot. The caller owns persistence and transitions.
 */
export function evaluateWorkflowCondition({ conditions, sourceSnapshot, occurredAt, evaluatedAt }) {
  if (!isRecord(sourceSnapshot)) throw invalid('workflow_condition_source_snapshot_required');
  const normalized = normalizeWorkflowConditions(conditions);
  const keys = Object.keys(normalized);
  if (keys.length !== 1) throw invalid('workflow_condition_requires_exactly_one_predicate');

  const condition = keys[0];
  const expected = normalized[condition];
  const snapshot = sourceSnapshot.afterState;
  if (!isRecord(snapshot)) {
    return Object.freeze({ outcome: 'unknown', condition, reason: 'source_snapshot_unavailable' });
  }

  if (condition === 'source' || condition === 'channel' || condition === 'status') {
    const actual = snapshot[condition];
    if (typeof actual !== 'string' || !actual.trim()) {
      return Object.freeze({ outcome: 'unknown', condition, reason: 'condition_field_unavailable' });
    }
    return Object.freeze({
      outcome: actual.trim() === expected ? 'matched' : 'not_matched',
      condition,
      reason: null
    });
  }

  if (condition === 'minEventAgeMinutes') {
    const eventTime = Date.parse(occurredAt);
    const evaluationTime = Date.parse(evaluatedAt);
    if (typeof occurredAt !== 'string' || typeof evaluatedAt !== 'string' ||
        !Number.isFinite(eventTime) || !Number.isFinite(evaluationTime) ||
        evaluationTime < eventTime) {
      return Object.freeze({ outcome: 'unknown', condition, reason: 'event_age_evidence_invalid' });
    }
    const ageMinutes = (evaluationTime - eventTime) / 60000;
    return Object.freeze({
      outcome: ageMinutes >= expected ? 'matched' : 'not_matched',
      condition,
      reason: null
    });
  }

  // normalizeWorkflowConditions currently rejects unknown keys. Keep this
  // explicit guard so future registry additions require a deliberate evaluator.
  throw invalid('workflow_condition_evaluator_not_implemented');
}
