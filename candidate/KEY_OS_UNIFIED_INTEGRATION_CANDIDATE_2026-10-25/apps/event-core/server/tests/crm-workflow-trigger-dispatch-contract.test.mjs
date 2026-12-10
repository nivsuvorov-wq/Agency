import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeWorkflowTriggerOccurrence,
  buildWorkflowTriggerOccurrenceKey,
  matchWorkflowTriggerOccurrence
} from '../src/crm-workflow-trigger-dispatch-contract.mjs';

const EVENT_ID = '9223372036854775807';
const LEAD_ID = '11111111-1111-4111-8111-111111111111';

function event(overrides = {}) {
  return {
    sourceKind: 'audit_event',
    sourceEventId: EVENT_ID,
    eventType: 'lead.created.manual',
    entityType: 'lead',
    entityId: LEAD_ID,
    occurredAt: '2026-12-10T10:00:00.000Z',
    afterState: { source: 'Avito', status: 'new' },
    ...overrides
  };
}

test('normalizes registered audit occurrence and preserves BIGINT as decimal string', () => {
  const normalized = normalizeWorkflowTriggerOccurrence(event());
  assert.equal(normalized.sourceEventId, EVENT_ID);
  assert.equal(normalized.occurrenceId, `audit_event:${EVENT_ID}`);
  assert.equal(normalized.entityId, LEAD_ID);
});

test('normalizes timestamps to canonical UTC ISO form', () => {
  const normalized = normalizeWorkflowTriggerOccurrence(event({
    occurredAt: '2026-12-10T12:00:00+02:00'
  }));
  assert.equal(normalized.occurredAt, '2026-12-10T10:00:00.000Z');
});

test('rejects numeric BIGINT IDs to prevent precision loss', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({
    sourceEventId: Number(EVENT_ID)
  })), error => error.code === 'invalid_workflow_trigger_event_id');
});

test('rejects unknown and disabled trigger types', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({
    eventType: 'lead.deleted'
  })), error => error.code === 'unsupported_workflow_trigger_type');
});

test('rejects entity types outside the trigger registry descriptor', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({
    entityType: 'task'
  })), error => error.code === 'workflow_trigger_entity_mismatch');
});

test('rejects unsupported event source', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({
    sourceKind: 'webhook'
  })), error => error.code === 'unsupported_workflow_trigger_source');
});

test('rejects malformed entity UUID and timestamps', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({
    entityId: 'lead-1'
  })), error => error.code === 'invalid_workflow_trigger_entity_id');
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({
    occurredAt: 'not-a-date'
  })), error => error.code === 'invalid_workflow_trigger_timestamp');
});

test('rejects non-record snapshots and unknown envelope fields', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({
    afterState: []
  })), error => error.code === 'invalid_workflow_trigger_snapshot');
  assert.throws(() => normalizeWorkflowTriggerOccurrence({
    ...event(), actorId: 'caller-controlled'
  }), error => error.code === 'unsupported_workflow_trigger_occurrence_field');
});

test('occurrence identity is deterministic and independent of payload changes', () => {
  const first = buildWorkflowTriggerOccurrenceKey(event());
  const second = buildWorkflowTriggerOccurrenceKey(event({
    afterState: { source: 'Different', status: 'qualified' }
  }));
  assert.equal(first, second);
});

test('registry matcher reports a supported trigger without resolving activation', () => {
  assert.deepEqual(matchWorkflowTriggerOccurrence(event()), {
    matched: true,
    triggerType: 'lead.created.manual',
    entityType: 'lead',
    sourceKind: 'audit_event'
  });
});

test('normalized occurrence and nested snapshot are deeply frozen', () => {
  const normalized = normalizeWorkflowTriggerOccurrence(event());
  assert.ok(Object.isFrozen(normalized));
  assert.ok(Object.isFrozen(normalized.afterState));
  assert.throws(() => { normalized.afterState.status = 'closed'; }, TypeError);
});

test('does not mutate the caller event', () => {
  const supplied = event();
  const before = JSON.stringify(supplied);
  normalizeWorkflowTriggerOccurrence(supplied);
  assert.equal(JSON.stringify(supplied), before);
});
