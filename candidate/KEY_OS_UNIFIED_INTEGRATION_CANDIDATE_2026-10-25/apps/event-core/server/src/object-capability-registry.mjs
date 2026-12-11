const STATUS = new Set(['current', 'partial', 'planned', 'unsupported', 'conditional']);

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const child of Object.values(value)) deepFreeze(child);
  return value;
}

const definitions = {
  leads: {
    domain: 'crm',
    adapters: { query: 'leadWorkspace', detail: 'leadWorkspace', commands: 'leadCommands', savedView: 'leadSavedView' },
    capabilities: {
      list: 'current', detail: 'current', create: 'current', update: 'partial', search: 'current',
      savedViews: 'current', views: ['table', 'kanban', 'calendar'],
      fields: {
        columns: ['contact', 'phone', 'email', 'source', 'owner', 'status', 'received', 'property', 'interest'],
        filters: ['status', 'source', 'property', 'interest', 'contact_name', 'responsible_user_id'],
        sorts: ['received', 'contact_name', 'status', 'source', 'owner', 'next_action_at'],
        groupBy: ['status', 'source', 'owner']
      },
      widgets: 'current', relations: 'partial', commands: ['assign', 'qualify', 'status_change']
    }
  },
  contacts: {
    domain: 'crm',
    adapters: { query: 'crmRecord', detail: 'crmRecord', commands: 'contactCommands', savedView: 'crmSavedView' },
    capabilities: {
      list: 'current', detail: 'current', create: 'partial', update: 'partial', search: 'current',
      savedViews: 'current', views: ['table'],
      fields: {
        columns: ['name', 'phone', 'email', 'created_at'],
        filters: ['name', 'phone', 'email'],
        sorts: ['name', 'phone', 'email', 'created_at'],
        groupBy: ['name', 'phone', 'email', 'created_at']
      },
      widgets: 'current', relations: 'partial', commands: []
    }
  },
  tasks: {
    domain: 'crm',
    adapters: { query: 'crmRecord', detail: 'crmRecord', commands: 'taskCommands', savedView: 'crmSavedView' },
    capabilities: {
      list: 'current', detail: 'current', create: 'current', update: 'partial', search: 'current',
      savedViews: 'current', views: ['table', 'kanban', 'calendar'],
      fields: {
        columns: ['title', 'description', 'status', 'priority', 'due_at', 'created_at'],
        filters: ['title', 'description', 'status', 'priority'],
        sorts: ['title', 'status', 'priority', 'due_at', 'created_at'],
        groupBy: ['title', 'description', 'status', 'priority', 'due_at', 'created_at']
      },
      widgets: 'current', relations: 'partial', commands: ['assign', 'status_change', 'complete']
    }
  },
  interactions: {
    domain: 'crm',
    adapters: { query: 'crmRecordRead', detail: 'activityTimeline', commands: 'interactionCommands', savedView: null },
    capabilities: {
      list: 'partial', detail: 'current', create: 'current', update: 'partial', search: 'current',
      savedViews: 'unsupported', views: [],
      fields: {
        columns: ['occurred_at', 'channel', 'direction', 'outcome'],
        filters: ['occurred_at', 'channel', 'direction', 'outcome'],
        sorts: ['occurred_at', 'channel', 'direction', 'outcome'],
        groupBy: ['occurred_at', 'channel', 'direction', 'outcome']
      },
      widgets: 'current', relations: 'partial', commands: ['append_interaction']
    }
  },
  deals: {
    domain: 'crm',
    adapters: { query: 'crmRecord', detail: 'dealLifecycle', commands: 'dealLifecycle', savedView: 'crmSavedView' },
    capabilities: {
      list: 'current', detail: 'current', create: 'partial', update: 'partial', search: 'current',
      savedViews: 'current', views: ['table'],
      fields: {
        columns: ['booked_at', 'project_ref', 'property_ref', 'booking_agent_id', 'created_at'],
        filters: ['project_ref', 'property_ref', 'booking_agent_id'],
        sorts: ['booked_at', 'project_ref', 'property_ref', 'booking_agent_id', 'created_at'],
        groupBy: ['booked_at', 'project_ref', 'property_ref', 'booking_agent_id', 'created_at']
      },
      widgets: 'current', relations: 'partial', commands: ['booking', 'lifecycle_transition']
    }
  },
  developers: {
    domain: 'real_estate',
    adapters: { query: 'realEstateCatalog', detail: 'realEstateCatalog', commands: 'developerCommands', savedView: null },
    capabilities: {
      list: 'current', detail: 'current', create: 'current', update: 'current', search: 'current',
      savedViews: 'unsupported', views: ['table'],
      fields: { columns: ['name', 'legal_name', 'website', 'phone', 'email', 'description', 'status'], filters: ['status'], sorts: [], groupBy: [] },
      widgets: 'unsupported', relations: 'partial', commands: ['status_change']
    }
  },
  projects: {
    domain: 'real_estate',
    adapters: { query: 'realEstateCatalog', detail: 'realEstateCatalog', commands: 'projectCommands', savedView: null },
    capabilities: {
      list: 'current', detail: 'current', create: 'current', update: 'current', search: 'current',
      savedViews: 'unsupported', views: ['table'],
      fields: { columns: ['developer', 'name', 'city', 'address', 'description', 'website', 'status'], filters: ['status'], sorts: [], groupBy: [] },
      widgets: 'unsupported', relations: 'partial', commands: ['status_change']
    }
  },
  properties: {
    domain: 'real_estate',
    adapters: { query: 'realEstateCatalog', detail: 'realEstateCatalog', commands: 'propertyCommands', savedView: null },
    capabilities: {
      list: 'current', detail: 'current', create: 'current', update: 'current', search: 'current',
      savedViews: 'planned', views: ['table'],
      fields: {
        columns: ['project', 'building', 'section', 'unit', 'rooms', 'area', 'floor', 'total_floors', 'price', 'currency', 'finishing', 'layout_url', 'availability_status'],
        filters: ['projectId', 'status'],
        sorts: [],
        groupBy: []
      },
      widgets: 'planned', relations: 'partial', commands: ['reserve', 'release_reservation', 'mark_sold', 'availability_change']
    }
  }
};

const registry = deepFreeze({
  registryVersion: 1,
  objects: Object.fromEntries(Object.entries(definitions).map(([objectKey, definition]) => [
    objectKey,
    { objectKey, ...definition }
  ]))
});

export const OBJECT_CAPABILITY_REGISTRY = registry;

export function getObjectCapability(objectKey) {
  return registry.objects[objectKey] || null;
}

export function listObjectCapabilities() {
  return Object.values(registry.objects);
}

export function isCapabilityCurrent(objectKey, capabilityKey) {
  const definition = getObjectCapability(objectKey);
  if (!definition || !Object.hasOwn(definition.capabilities, capabilityKey)) return false;
  return definition.capabilities[capabilityKey] === 'current';
}

export function validateObjectCapabilityRegistry() {
  const errors = [];
  const keys = Object.keys(registry.objects);
  if (new Set(keys).size !== keys.length) errors.push('duplicate_object_key');
  for (const [objectKey, definition] of Object.entries(registry.objects)) {
    if (definition.objectKey !== objectKey) errors.push(`object_key_mismatch:${objectKey}`);
    if (!definition.adapters || !definition.adapters.query || !definition.adapters.detail || !definition.adapters.commands) {
      errors.push(`missing_adapter:${objectKey}`);
    }
    for (const [key, value] of Object.entries(definition.capabilities)) {
      if (['list', 'detail', 'create', 'update', 'search', 'savedViews', 'widgets', 'relations'].includes(key) && !STATUS.has(value)) {
        errors.push(`invalid_status:${objectKey}:${key}`);
      }
    }
    if (!Array.isArray(definition.capabilities.views)) errors.push(`invalid_views:${objectKey}`);
    for (const fieldGroup of ['columns', 'filters', 'sorts', 'groupBy']) {
      if (!Array.isArray(definition.capabilities.fields[fieldGroup])) errors.push(`invalid_field_group:${objectKey}:${fieldGroup}`);
    }
    if (!Array.isArray(definition.capabilities.commands)) errors.push(`invalid_commands:${objectKey}`);
    if (Object.hasOwn(definition, 'permissions') || Object.hasOwn(definition, 'roles') || Object.hasOwn(definition, 'scope')) {
      errors.push(`authorization_embedded_in_registry:${objectKey}`);
    }
  }
  return errors;
}
