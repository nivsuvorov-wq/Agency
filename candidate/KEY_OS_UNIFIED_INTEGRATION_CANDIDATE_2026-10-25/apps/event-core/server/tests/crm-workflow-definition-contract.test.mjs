import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORKFLOW_ACTION_REGISTRY,
  WORKFLOW_CONDITION_REGISTRY,
  WORKFLOW_TRIGGER_REGISTRY,
  inspectWorkflowRegistry,
  normalizeWorkflowDefinition,
  normalizeWorkflowConditions
} from '../src/crm-workflow-definition-contract.mjs';

const valid = overrides => ({
  name: ' Notify manager ',
  triggerEventType: 'lead.created.manual',
  actionType: 'notify_manager',
  notificationTitle: ' New lead ',
  notificationMessage: ' Check the lead ',
  enabled: true,
  conditions: { source: ' Avito ', minEventAgeMinutes: 5 },
  ...overrides
});

test('registry exposes only currently implemented workflow capabilities', () => {
  assert.deepEqual(WORKFLOW_TRIGGER_REGISTRY.map(item => item.id), [
    'lead.created.manual', 'lead.assigned', 'lead.reassigned',
    'interaction.recorded', 'calendar_event.property_feedback_recorded',
    'calendar_event.property_feedback_corrected', 'task.created'
  ]);
  assert.deepEqual(WORKFLOW_ACTION_REGISTRY.map(item => item.id), [
    'notify_manager', 'notify_assignee'
  ]);
  assert.deepEqual(WORKFLOW_CONDITION_REGISTRY.map(item => item.id), [
    'source', 'channel', 'status', 'minEventAgeMinutes'
  ]);
  assert.ok(Object.isFrozen(inspectWorkflowRegistry()));
  assert.ok(Object.isFrozen(WORKFLOW_TRIGGER_REGISTRY[0]));
  assert.ok(Object.isFrozen(WORKFLOW_TRIGGER_REGISTRY[0].entityTypes));
  assert.equal(new Set(WORKFLOW_TRIGGER_REGISTRY.map(item => item.id)).size, WORKFLOW_TRIGGER_REGISTRY.length);
  assert.equal(new Set(WORKFLOW_ACTION_REGISTRY.map(item => item.id)).size, WORKFLOW_ACTION_REGISTRY.length);
  assert.equal(new Set(WORKFLOW_CONDITION_REGISTRY.map(item => item.id)).size, WORKFLOW_CONDITION_REGISTRY.length);
  assert.throws(() => WORKFLOW_TRIGGER_REGISTRY[0].entityTypes.push('task'), TypeError);
});

test('normalizes the legacy definition into a deterministic typed v1 contract', () => {
  const first = normalizeWorkflowDefinition(valid(), { definitionVersion: 7 });
  const second = normalizeWorkflowDefinition(valid(), { definitionVersion: 7 });
  assert.deepEqual(first, {
    schemaVersion: 1,
    definitionVersion: 7,
    name: 'Notify manager',
    trigger: { type: 'lead.created.manual' },
    conditions: { source: 'Avito', minEventAgeMinutes: 5 },
    action: {
      type: 'notify_manager',
      title: 'New lead',
      message: 'Check the lead'
    },
    enabled: true
  });
  assert.deepEqual(first, second);
  assert.ok(Object.isFrozen(first));
  assert.ok(Object.isFrozen(first.conditions));
  assert.ok(Object.isFrozen(first.action));
});

test('defaults absent conditions to an immutable empty object', () => {
  const result = normalizeWorkflowDefinition(valid({ conditions: undefined }));
  assert.deepEqual(result.conditions, {});
  assert.ok(Object.isFrozen(result.conditions));
});

test('accepts each currently registered trigger and action', () => {
  for (const trigger of WORKFLOW_TRIGGER_REGISTRY) {
    assert.equal(normalizeWorkflowDefinition(valid({ triggerEventType: trigger.id })).trigger.type, trigger.id);
  }
  for (const action of WORKFLOW_ACTION_REGISTRY) {
    assert.equal(normalizeWorkflowDefinition(valid({ actionType: action.id })).action.type, action.id);
  }
});

test('rejects unknown trigger and action identifiers', () => {
  assert.throws(() => normalizeWorkflowDefinition(valid({ triggerEventType: 'lead.deleted' })),
    error => error.code === 'unsupported_workflow_trigger');
  assert.throws(() => normalizeWorkflowDefinition(valid({ actionType: 'send_email' })),
    error => error.code === 'unsupported_workflow_action');
});

test('rejects unknown definition fields and arbitrary executable payloads', () => {
  assert.throws(() => normalizeWorkflowDefinition(valid({ script: 'return process.env' })),
    error => error.code === 'unsupported_workflow_definition_field');
  assert.throws(() => normalizeWorkflowDefinition(valid({ sql: 'DELETE FROM key_leads' })),
    error => error.code === 'unsupported_workflow_definition_field');
});

test('rejects unknown condition fields and malformed condition containers', () => {
  assert.throws(() => normalizeWorkflowDefinition(valid({ conditions: { ownerId: 'x' } })),
    error => error.code === 'unsupported_workflow_condition');
  assert.throws(() => normalizeWorkflowDefinition(valid({ conditions: [] })),
    error => error.code === 'invalid_workflow_conditions');
});

test('validates condition values and bounds', () => {
  for (const conditions of [
    { source: '   ' }, { source: 'x'.repeat(81) }, { channel: 4 },
    { minEventAgeMinutes: 0 }, { minEventAgeMinutes: 10081 }, { minEventAgeMinutes: 1.5 }
  ]) {
    assert.throws(() => normalizeWorkflowDefinition(valid({ conditions })),
      error => error.code === 'invalid_workflow_condition_value');
  }
});

test('validates definition identity, content and version', () => {
  assert.throws(() => normalizeWorkflowDefinition(null), error => error.code === 'invalid_workflow_definition');
  assert.throws(() => normalizeWorkflowDefinition(valid({ name: '  ' })), error => error.code === 'invalid_workflow_name');
  assert.throws(() => normalizeWorkflowDefinition(valid({ enabled: 'true' })), error => error.code === 'invalid_workflow_enabled_flag');
  assert.throws(() => normalizeWorkflowDefinition(valid(), { definitionVersion: 0 }), error => error.code === 'invalid_workflow_definition_version');
  assert.throws(() => normalizeWorkflowDefinition(valid({ notificationTitle: '' })), error => error.code === 'invalid_workflow_notification_title');
  assert.throws(() => normalizeWorkflowDefinition(valid({ notificationMessage: '' })), error => error.code === 'invalid_workflow_notification_message');
});

test('normalization does not mutate caller-owned input', () => {
  const input = valid();
  const before = structuredClone(input);
  normalizeWorkflowDefinition(input);
  assert.deepEqual(input, before);
});


test('shared condition normalizer preserves the supported legacy flat condition shape', () => {
  assert.deepEqual(normalizeWorkflowConditions({
    source: ' Avito ', channel: ' Online ', status: 'new', minEventAgeMinutes: 15
  }), {
    source: 'Avito', channel: 'Online', status: 'new', minEventAgeMinutes: 15
  });
  assert.deepEqual(normalizeWorkflowConditions(null), {});
  assert.throws(() => normalizeWorkflowConditions({ ownerId: 'agent-1' }),
    error => error.code === 'unsupported_workflow_condition');
  assert.throws(() => normalizeWorkflowConditions({ minEventAgeMinutes: 0 }),
    error => error.code === 'invalid_workflow_condition_value');
});
