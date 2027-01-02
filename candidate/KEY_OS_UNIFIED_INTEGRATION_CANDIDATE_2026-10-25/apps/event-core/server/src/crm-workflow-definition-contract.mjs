const deepFreeze = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const nested of Object.values(value)) deepFreeze(nested);
    Object.freeze(value);
  }
  return value;
};

const freezeRegistry = (entries, registryName) => {
  const ids = new Set();
  for (const entry of entries) {
    if (!entry || typeof entry.id !== 'string' || !entry.id.trim() || ids.has(entry.id)) {
      throw new TypeError('invalid_' + registryName + '_registry');
    }
    ids.add(entry.id);
  }
  return deepFreeze(entries.map(entry => ({ ...entry })));
};

export const WORKFLOW_TRIGGER_REGISTRY = freezeRegistry([
  { id: 'lead.created.manual', entityTypes: ['lead'], source: 'audit_event', enabled: true },
  { id: 'lead.assigned', entityTypes: ['lead'], source: 'audit_event', enabled: true },
  { id: 'lead.reassigned', entityTypes: ['lead'], source: 'audit_event', enabled: true },
  { id: 'interaction.recorded', entityTypes: ['interaction'], source: 'audit_event', enabled: true },
  { id: 'task.created', entityTypes: ['task'], source: 'audit_event', enabled: true },
  { id: 'calendar_event.property_feedback_recorded', entityTypes: ['calendar_event_property_feedback'], source: 'audit_event', enabled: true },
  { id: 'calendar_event.property_feedback_corrected', entityTypes: ['calendar_event_property_feedback'], source: 'audit_event', enabled: true }
], 'trigger');

export const WORKFLOW_ACTION_REGISTRY = freezeRegistry([
  { id: 'notify_manager', sideEffect: 'in_app_notification', recipient: 'active_managers', enabled: true },
  { id: 'notify_assignee', sideEffect: 'in_app_notification', recipient: 'current_assignee', enabled: true }
], 'action');

export const WORKFLOW_CONDITION_REGISTRY = freezeRegistry([
  { id: 'source', valueType: 'string', maxLength: 80 },
  { id: 'channel', valueType: 'string', maxLength: 80 },
  { id: 'status', valueType: 'string', maxLength: 80 },
  { id: 'minEventAgeMinutes', valueType: 'integer', minimum: 1, maximum: 10080 }
], 'condition');

const triggerById = new Map(WORKFLOW_TRIGGER_REGISTRY.map(item => [item.id, item]));
const actionById = new Map(WORKFLOW_ACTION_REGISTRY.map(item => [item.id, item]));
const conditionById = new Map(WORKFLOW_CONDITION_REGISTRY.map(item => [item.id, item]));

const invalid = (code, details = {}) => Object.assign(new TypeError(code), {
  code,
  details: Object.freeze({ ...details })
});

function assertPlainRecord(value, code) {
  if (value === null || typeof value !== 'object' || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw invalid(code);
  }
}

export function normalizeWorkflowConditions(value) {
  if (value === undefined || value === null) return Object.freeze({});
  assertPlainRecord(value, 'invalid_workflow_conditions');
  const result = {};
  for (const [key, conditionValue] of Object.entries(value)) {
    const descriptor = conditionById.get(key);
    if (!descriptor) throw invalid('unsupported_workflow_condition', { condition: key });
    if (descriptor.valueType === 'string') {
      if (typeof conditionValue !== 'string' || !conditionValue.trim() ||
          conditionValue.trim().length > descriptor.maxLength) {
        throw invalid('invalid_workflow_condition_value', { condition: key });
      }
      result[key] = conditionValue.trim();
      continue;
    }
    if (!Number.isInteger(conditionValue) || conditionValue < descriptor.minimum ||
        conditionValue > descriptor.maximum) {
      throw invalid('invalid_workflow_condition_value', { condition: key });
    }
    result[key] = conditionValue;
  }
  return Object.freeze(result);
}

/**
 * Converts the currently persisted flat workflow shape into a deterministic,
 * typed contract. This is deliberately pure: it performs no I/O and does not
 * change the legacy database/API representation.
 */
export function normalizeWorkflowDefinition(input, { definitionVersion = 1 } = {}) {
  assertPlainRecord(input, 'invalid_workflow_definition');
  const allowedKeys = new Set([
    'name', 'triggerEventType', 'actionType', 'notificationTitle',
    'notificationMessage', 'enabled', 'conditions'
  ]);
  for (const key of Object.keys(input)) {
    if (!allowedKeys.has(key)) throw invalid('unsupported_workflow_definition_field', { field: key });
  }

  if (!Number.isInteger(definitionVersion) || definitionVersion < 1) {
    throw invalid('invalid_workflow_definition_version');
  }
  if (typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 120) {
    throw invalid('invalid_workflow_name');
  }
  const trigger = triggerById.get(input.triggerEventType);
  if (!trigger || !trigger.enabled) {
    throw invalid('unsupported_workflow_trigger', { trigger: input.triggerEventType ?? null });
  }
  const action = actionById.get(input.actionType);
  if (!action || !action.enabled) {
    throw invalid('unsupported_workflow_action', { action: input.actionType ?? null });
  }
  if (typeof input.notificationTitle !== 'string' || !input.notificationTitle.trim() ||
      input.notificationTitle.trim().length > 160) {
    throw invalid('invalid_workflow_notification_title');
  }
  if (typeof input.notificationMessage !== 'string' || !input.notificationMessage.trim() ||
      input.notificationMessage.trim().length > 1000) {
    throw invalid('invalid_workflow_notification_message');
  }
  if (typeof input.enabled !== 'boolean') throw invalid('invalid_workflow_enabled_flag');

  return Object.freeze({
    schemaVersion: 1,
    definitionVersion,
    name: input.name.trim(),
    trigger: Object.freeze({ type: trigger.id }),
    conditions: normalizeWorkflowConditions(input.conditions),
    action: Object.freeze({
      type: action.id,
      title: input.notificationTitle.trim(),
      message: input.notificationMessage.trim()
    }),
    enabled: input.enabled
  });
}

export function inspectWorkflowRegistry() {
  return Object.freeze({
    triggers: WORKFLOW_TRIGGER_REGISTRY,
    actions: WORKFLOW_ACTION_REGISTRY,
    conditions: WORKFLOW_CONDITION_REGISTRY
  });
}
