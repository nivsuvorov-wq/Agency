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
    sourceKind: 'audit_event', sourceEventId: EVENT_ID, eventType: 'lead.created.manual',
    entityType: 'lead', entityId: LEAD_ID, occurredAt: '2026-12-10T10:00:00.000Z',
    afterState: { source: 'Avito', status: 'new' }, ...overrides
  };
}

test('normalizes registered audit occurrence and preserves BIGINT as decimal string', () => {
  const normalized = normalizeWorkflowTriggerOccurrence(event());
  assert.equal(normalized.sourceEventId, EVENT_ID);
  assert.equal(normalized.occurrenceId, `audit_event:${EVENT_ID}`);
  assert.equal(normalized.entityId, LEAD_ID);
});
test('normalizes timestamps to canonical UTC ISO form', () => {
  assert.equal(normalizeWorkflowTriggerOccurrence(event({ occurredAt: '2026-12-10T12:00:00+02:00' })).occurredAt, '2026-12-10T10:00:00.000Z');
});
test('rejects numeric BIGINT IDs to prevent precision loss', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({ sourceEventId: Number(EVENT_ID) })), e => e.code === 'invalid_workflow_trigger_event_id');
});
test('rejects BIGINT values above PostgreSQL signed BIGINT maximum', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({ sourceEventId: '9223372036854775808' })), e => e.code === 'invalid_workflow_trigger_event_id');
});
test('rejects unknown trigger types', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({ eventType: 'lead.deleted' })), e => e.code === 'unsupported_workflow_trigger_type');
});
test('rejects entity types outside the trigger registry descriptor', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({ entityType: 'task' })), e => e.code === 'workflow_trigger_entity_mismatch');
});
test('rejects unsupported event source', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({ sourceKind: 'webhook' })), e => e.code === 'unsupported_workflow_trigger_source');
});
test('rejects malformed entity UUID and timestamps', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({ entityId: 'lead-1' })), e => e.code === 'invalid_workflow_trigger_entity_id');
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({ occurredAt: 'not-a-date' })), e => e.code === 'invalid_workflow_trigger_timestamp');
});
test('requires a timestamp with an explicit ISO date-time offset', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({ occurredAt: '2026-12-10' })), e => e.code === 'invalid_workflow_trigger_timestamp');
});
test('rejects non-record snapshots and unknown envelope fields', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({ afterState: [] })), e => e.code === 'invalid_workflow_trigger_snapshot');
  assert.throws(() => normalizeWorkflowTriggerOccurrence({ ...event(), actorId: 'caller-controlled' }), e => e.code === 'unsupported_workflow_trigger_occurrence_field');
});
test('occurrence identity is deterministic and independent of payload changes', () => {
  assert.equal(buildWorkflowTriggerOccurrenceKey(event()), buildWorkflowTriggerOccurrenceKey(event({ afterState: { source: 'Different' } })));
});
test('registry matcher reports a supported trigger without resolving activation', () => {
  assert.deepEqual(matchWorkflowTriggerOccurrence(event()), { matched: true, triggerType: 'lead.created.manual', entityType: 'lead', sourceKind: 'audit_event' });
});
test('normalized occurrence and nested snapshot are deeply frozen', () => {
  const normalized = normalizeWorkflowTriggerOccurrence(event());
  assert.ok(Object.isFrozen(normalized));
  assert.ok(Object.isFrozen(normalized.afterState));
  assert.throws(() => { normalized.afterState.status = 'closed'; }, TypeError);
});
test('deep-clones nested JSON snapshot before freezing normalized output', () => {
  const supplied = event({ afterState: { nested: { status: 'new' } } });
  const normalized = normalizeWorkflowTriggerOccurrence(supplied);
  assert.notEqual(normalized.afterState.nested, supplied.afterState.nested);
  assert.equal(Object.isFrozen(supplied.afterState.nested), false);
  assert.ok(Object.isFrozen(normalized.afterState.nested));
});
test('rejects non-JSON values inside the snapshot', () => {
  assert.throws(() => normalizeWorkflowTriggerOccurrence(event({ afterState: { createdAt: new Date() } })), e => e.code === 'invalid_workflow_trigger_snapshot');
});
test('does not mutate the caller event', () => {
  const supplied = event(); const before = JSON.stringify(supplied);
  normalizeWorkflowTriggerOccurrence(supplied);
  assert.equal(JSON.stringify(supplied), before);
});
