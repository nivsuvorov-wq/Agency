import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeWorkflowTriggerOccurrence,
  buildWorkflowTriggerOccurrenceKey,
  matchWorkflowTriggerOccurrence,
  buildWorkflowTriggerDispatchCommand
} from '../src/crm-workflow-trigger-dispatch-contract.mjs';
import { buildWorkflowVersionArtifact } from '../src/crm-workflow-version-contract.mjs';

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


const workflowGraph = triggerEventType => ({
  schemaVersion: 1,
  nodes: [
    { id: 'trigger-1', type: 'trigger', config: { triggerEventType } },
    { id: 'action-1', type: 'action', config: {
      actionType: 'notify_manager', notificationTitle: 'New event', notificationMessage: 'Review event'
    } }
  ],
  edges: [{ id: 'edge-1', from: 'trigger-1', to: 'action-1' }]
});
function selectedResolution(triggerEventType = 'lead.created.manual') {
  const artifact = buildWorkflowVersionArtifact({
    workflowId: 'workflow-1',
    workflowVersionId: 'version-1',
    graph: workflowGraph(triggerEventType)
  });
  return {
    status: 'selected',
    workflowVersion: 3,
    workflowId: 'workflow-1',
    workflowVersionId: 'version-1',
    artifact
  };
}

test('dispatch planner creates an execution command pinned to one selected immutable version', () => {
  const command = buildWorkflowTriggerDispatchCommand({
    occurrence: event(),
    activationResolution: selectedResolution(),
    executionId: 'execution-1'
  });
  assert.equal(command.dispatchable, true);
  assert.equal(command.outcome, 'selected');
  assert.equal(command.execution.workflowVersionId, 'version-1');
  assert.equal(command.execution.workflowVersion, 3);
  assert.equal(command.execution.triggerOccurrenceId, `audit_event:${EVENT_ID}`);
  assert.equal(command.queue.jobType, 'crm.workflow.execute.v1');
  assert.equal(command.queue.idempotencyKey, command.execution.executionKey);
  assert.equal(command.queue.payload.planFingerprint, command.planFingerprint);
  assert.equal(command.transaction.required, true);
});

test('dispatch planner returns a safe no-execution outcome when no version is active', () => {
  const result = buildWorkflowTriggerDispatchCommand({
    occurrence: event(),
    activationResolution: { status: 'no_active_workflow_version' }
  });
  assert.deepEqual(result, {
    dispatchable: false,
    outcome: 'no_active_workflow_version',
    occurrenceId: `audit_event:${EVENT_ID}`,
    triggerEventType: 'lead.created.manual'
  });
});

test('dispatch planner rejects unrecognized activation fields even for non-selected outcomes', () => {
  assert.throws(() => buildWorkflowTriggerDispatchCommand({
    occurrence: event(),
    activationResolution: { status: 'no_active_workflow_version', actorId: 'caller-controlled' }
  }), error => error.code === 'unsupported_workflow_activation_resolution_field');
});

test('dispatch planner fails closed on ambiguous activation instead of choosing latest', () => {
  const result = buildWorkflowTriggerDispatchCommand({
    occurrence: event(),
    activationResolution: { status: 'activation_scope_ambiguous' }
  });
  assert.equal(result.dispatchable, false);
  assert.equal(result.outcome, 'activation_scope_ambiguous');
});

test('dispatch planner rejects a selected version whose trigger differs from occurrence', () => {
  assert.throws(() => buildWorkflowTriggerDispatchCommand({
    occurrence: event(),
    activationResolution: selectedResolution('task.created'),
    executionId: 'execution-1'
  }), error => error.code === 'workflow_plan_trigger_mismatch');
});

test('dispatch planner rejects activation references that do not match immutable artifact', () => {
  const resolution = selectedResolution();
  resolution.workflowVersionId = 'version-other';
  assert.throws(() => buildWorkflowTriggerDispatchCommand({
    occurrence: event(), activationResolution: resolution,
    executionId: 'execution-1'
  }), error => error.code === 'workflow_activation_version_reference_mismatch');
});

test('dispatch planner rejects unsupported activation outcomes and caller authority fields', () => {
  assert.throws(() => buildWorkflowTriggerDispatchCommand({
    occurrence: event(), activationResolution: { status: 'latest' },
    executionId: 'execution-1'
  }), error => error.code === 'unsupported_workflow_activation_resolution');
  assert.throws(() => buildWorkflowTriggerDispatchCommand({
    occurrence: event(), activationResolution: selectedResolution(),
    executionId: 'execution-1', actorId: 'caller-controlled'
  }), error => error.code === 'unsupported_workflow_trigger_dispatch_field');
});

test('dispatch planner rejects a tampered immutable plan fingerprint', () => {
  const resolution = selectedResolution();
  resolution.artifact = { ...structuredClone(resolution.artifact), planFingerprint: 'a'.repeat(64) };
  assert.throws(() => buildWorkflowTriggerDispatchCommand({
    occurrence: event(), activationResolution: resolution,
    executionId: 'execution-1'
  }), error => error.code === 'invalid_workflow_version_artifact');
});

test('accepts registered per-property feedback audit occurrences', () => {
  for (const eventType of ['calendar_event.property_feedback_recorded', 'calendar_event.property_feedback_corrected']) {
    const normalized = normalizeWorkflowTriggerOccurrence(event({ eventType, entityType: 'calendar_event_property_feedback' }));
    assert.equal(normalized.eventType, eventType);
    assert.equal(normalized.entityType, 'calendar_event_property_feedback');
  }
});
