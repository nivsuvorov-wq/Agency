import {
  LEAD_SAVED_VIEW_CAPABILITIES,
  OBJECT_VIEW_CONFIG,
  SAVED_OBJECTS
} from './crm-saved-view-repository.mjs';
import { CRM_RECORD_QUERY_FIELDS } from './crm-record-scope-repository.mjs';
import { LEAD_QUERY_CAPABILITIES } from './lead-scope-repository.mjs';
import { RECORD_PAGE_WIDGET_OBJECTS } from './record-page-widget-registry.mjs';
import { FILTER_GROUP_LIMITS, FILTER_GROUP_LOGICAL_OPERATORS, FILTER_GROUP_FILTER_OPERATORS } from './crm-filter-group.mjs';

const STATUS = new Set(['current', 'partial', 'planned', 'unsupported', 'conditional']);

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const child of Object.values(value)) deepFreeze(child);
  return value;
}

const list = value => [...value];
const unique = values => [...new Set(values)];

const leadSavedViews = {
  status: 'current',
  adapter: 'leadSavedView',
  views: list(LEAD_SAVED_VIEW_CAPABILITIES.views),
  fields: {
    columns: list(LEAD_SAVED_VIEW_CAPABILITIES.columns),
    filters: list(LEAD_SAVED_VIEW_CAPABILITIES.filters),
    sorts: list(LEAD_SAVED_VIEW_CAPABILITIES.sorts),
    groupBy: list(LEAD_SAVED_VIEW_CAPABILITIES.groupBy)
  },
  filterModes: ['flat'],
  extensions: {
    customFields: { columns: true, filters: true, sorts: true, groupBy: true },
    relatedFields: { columns: false, filters: false, sorts: true, groupBy: false }
  },
  limits: { maxFlatFilters: 8, maxSorts: 3, maxPinnedColumns: 3 }
};

const genericSavedView = objectKey => {
  const config = OBJECT_VIEW_CONFIG[objectKey];
  return {
    status: 'current',
    adapter: 'crmSavedView',
    views: list(config.views),
    fields: {
      columns: list(config.columns),
      filters: list(config.filters),
      sorts: list(config.sorts),
      groupBy: list(config.columns)
    },
    filterModes: ['flat', 'nested'],
    nestedFilterGroups: {
      logicalOperators: list(FILTER_GROUP_LOGICAL_OPERATORS),
      filterOperators: list(FILTER_GROUP_FILTER_OPERATORS),
      limits: { ...FILTER_GROUP_LIMITS }
    },
    extensions: {
      customFields: { columns: true, filters: true, sorts: true, groupBy: true },
      relatedFields: { columns: true, filters: 'nested_only', sorts: true, groupBy: true }
    },
    limits: { maxFlatFilters: 8, maxSorts: 3, maxPinnedColumns: 3 }
  };
};

const genericQuery = objectKey => {
  const fields = list(CRM_RECORD_QUERY_FIELDS[objectKey]);
  return {
    status: 'current',
    adapter: 'crmRecord',
    fields: {
      columns: fields,
      filters: fields,
      sorts: fields,
      groupBy: fields
    },
    filterModes: ['flat', 'nested'],
    flatFilterOperators: ['eq', 'contains', 'empty', 'not_empty'],
    nestedFilterGroups: {
      logicalOperators: list(FILTER_GROUP_LOGICAL_OPERATORS),
      filterOperators: list(FILTER_GROUP_FILTER_OPERATORS),
      limits: { ...FILTER_GROUP_LIMITS }
    },
    extensions: {
      customFields: { columns: true, filters: true, sorts: true, groupBy: true },
      relatedFields: { columns: true, filters: 'nested_only', sorts: true, groupBy: true }
    },
    limits: { maxFlatFilters: 8, maxSorts: 3, maxCustomColumns: 30, maxRelatedColumns: 30 }
  };
};

const leadQuery = {
  status: 'current',
  adapter: 'leadWorkspace',
  fields: {
    columns: [],
    filters: list(LEAD_QUERY_CAPABILITIES.filters),
    sorts: list(LEAD_QUERY_CAPABILITIES.sorts),
    groupBy: list(LEAD_QUERY_CAPABILITIES.groupBy)
  },
  operators: ['eq', 'contains', 'empty', 'not_empty'],
  filterModes: ['flat'],
  extensions: {
    customFields: { columns: true, filters: true, sorts: true, groupBy: true },
    relatedFields: { filters: false, sorts: false, groupBy: false }
  }
};

const widgetObjects = new Set(RECORD_PAGE_WIDGET_OBJECTS);
const savedViewObjects = new Set(SAVED_OBJECTS);

const definitions = {
  leads: {
    domain: 'crm',
    adapters: { query: 'leadWorkspace', detail: 'leadWorkspace', commands: 'leadWorkspace', savedView: 'leadSavedView', recordPage: 'recordPageWidgets' },
    capabilities: {
      list: 'current', detail: 'current', create: 'current', update: 'partial', search: 'current',
      query: leadQuery,
      savedViews: leadSavedViews,
      recordPage: { status: widgetObjects.has('leads') ? 'current' : 'unsupported', adapter: 'recordPageWidgets' },
      commands: ['assign', 'status_change']
    }
  },
  contacts: {
    domain: 'crm',
    adapters: { query: 'crmRecord', detail: 'crmRecord', commands: 'crmRecordCommand', savedView: 'crmSavedView', recordPage: 'recordPageWidgets' },
    capabilities: {
      list: 'current', detail: 'current', create: 'partial', update: 'partial', search: 'current',
      query: genericQuery('contacts'),
      savedViews: genericSavedView('contacts'),
      recordPage: { status: widgetObjects.has('contacts') ? 'current' : 'unsupported', adapter: 'recordPageWidgets' },
      commands: []
    }
  },
  tasks: {
    domain: 'crm',
    adapters: { query: 'crmRecord', detail: 'crmRecord', commands: 'crmRecordCommand', savedView: 'crmSavedView', recordPage: 'recordPageWidgets' },
    capabilities: {
      list: 'current', detail: 'current', create: 'current', update: 'partial', search: 'current',
      query: genericQuery('tasks'),
      savedViews: genericSavedView('tasks'),
      recordPage: { status: widgetObjects.has('tasks') ? 'current' : 'unsupported', adapter: 'recordPageWidgets' },
      commands: ['assign', 'status_change', 'complete']
    }
  },
  interactions: {
    domain: 'crm',
    adapters: { query: 'crmRecordRead', detail: 'activityTimeline', commands: 'leadInteractionCommand', savedView: null, recordPage: 'recordPageWidgets' },
    capabilities: {
      list: 'partial', detail: 'current', create: 'current', update: 'partial', search: 'current',
      query: genericQuery('interactions'),
      savedViews: { status: 'unsupported', adapter: null, views: [], fields: null, extensions: null },
      recordPage: { status: widgetObjects.has('interactions') ? 'current' : 'unsupported', adapter: 'recordPageWidgets' },
      commands: ['append_interaction']
    }
  },
  deals: {
    domain: 'crm',
    adapters: { query: 'crmRecord', detail: 'dealLifecycle', commands: 'dealLifecycle', savedView: 'crmSavedView', recordPage: 'recordPageWidgets' },
    capabilities: {
      list: 'current', detail: 'current', create: 'partial', update: 'partial', search: 'current',
      query: genericQuery('deals'),
      savedViews: genericSavedView('deals'),
      recordPage: { status: widgetObjects.has('deals') ? 'current' : 'unsupported', adapter: 'recordPageWidgets' },
      commands: ['booking', 'lifecycle_transition']
    }
  },
  developers: {
    domain: 'real_estate',
    adapters: { query: 'realEstateCatalog', detail: 'realEstateCatalog', commands: null, savedView: null, recordPage: null },
    capabilities: {
      list: 'current', detail: 'partial', create: 'current', update: 'current', search: 'current',
      query: {
        status: 'partial', adapter: 'realEstateCatalog',
        fields: { columns: ['name', 'legal_name', 'website', 'phone', 'email', 'description', 'status'], filters: ['status'], sorts: [], groupBy: [] },
        operators: [], extensions: null
      },
      savedViews: { status: 'unsupported', adapter: null, views: [], fields: null, extensions: null },
      recordPage: { status: 'unsupported', adapter: null },
      commands: []
    }
  },
  projects: {
    domain: 'real_estate',
    adapters: { query: 'realEstateCatalog', detail: 'realEstateCatalog', commands: null, savedView: null, recordPage: null },
    capabilities: {
      list: 'current', detail: 'partial', create: 'current', update: 'current', search: 'current',
      query: {
        status: 'partial', adapter: 'realEstateCatalog',
        fields: { columns: ['developer_id', 'name', 'city', 'address', 'description', 'website', 'status'], filters: ['status'], sorts: [], groupBy: [] },
        operators: [], extensions: null
      },
      savedViews: { status: 'unsupported', adapter: null, views: [], fields: null, extensions: null },
      recordPage: { status: 'unsupported', adapter: null },
      commands: []
    }
  },
  properties: {
    domain: 'real_estate',
    adapters: { query: 'realEstateCatalog', detail: 'realEstateCatalog', commands: null, savedView: null, recordPage: null },
    capabilities: {
      list: 'current', detail: 'partial', create: 'current', update: 'current', search: 'current',
      query: {
        status: 'partial', adapter: 'realEstateCatalog',
        fields: { columns: ['project_id', 'project_name', 'building', 'section', 'unit_number', 'rooms', 'area_sqm', 'floor', 'floors_total', 'price', 'currency', 'finishing', 'layout_url', 'status', 'description'], filters: ['projectId', 'status'], sorts: [], groupBy: [] },
        operators: [], extensions: null
      },
      savedViews: { status: 'planned', adapter: null, views: [], fields: null, extensions: null },
      recordPage: { status: 'planned', adapter: null },
      commands: []
    }
  }
};

const registry = deepFreeze({
  registryVersion: 2,
  objects: Object.fromEntries(Object.entries(definitions).map(([objectKey, definition]) => [
    objectKey,
    { objectKey, ...definition }
  ]))
});

export const OBJECT_CAPABILITY_REGISTRY_V2 = registry;

export function getObjectCapabilityV2(objectKey) {
  return registry.objects[objectKey] || null;
}

export function listObjectCapabilitiesV2() {
  return Object.values(registry.objects);
}

export function validateObjectCapabilityRegistryV2() {
  const errors = [];
  for (const [objectKey, definition] of Object.entries(registry.objects)) {
    const capabilities = definition.capabilities;
    if (definition.objectKey !== objectKey) errors.push(`object_key_mismatch:${objectKey}`);
    if (!definition.adapters?.query || !Object.hasOwn(definition.adapters, 'commands')) errors.push(`missing_adapter:${objectKey}`);
    for (const key of ['list', 'detail', 'create', 'update', 'search']) {
      if (!STATUS.has(capabilities[key])) errors.push(`invalid_status:${objectKey}:${key}`);
    }
    for (const [key, capability] of [['query', capabilities.query], ['savedViews', capabilities.savedViews], ['recordPage', capabilities.recordPage]]) {
      if (!capability || !STATUS.has(capability.status)) errors.push(`invalid_contract_status:${objectKey}:${key}`);
    }
    if (capabilities.query.status === 'current' || capabilities.query.status === 'partial') {
      for (const fieldGroup of ['columns', 'filters', 'sorts', 'groupBy']) {
        if (!Array.isArray(capabilities.query.fields?.[fieldGroup])) errors.push(`invalid_query_fields:${objectKey}:${fieldGroup}`);
      }
    }
    if (capabilities.query.filterModes && (!Array.isArray(capabilities.query.filterModes) || capabilities.query.filterModes.some(mode => !['flat', 'nested'].includes(mode)))) errors.push(`invalid_query_filter_modes:${objectKey}`);
    if (capabilities.query.filterModes?.includes('nested') && !capabilities.query.nestedFilterGroups) errors.push(`missing_nested_query_contract:${objectKey}`);
    if (capabilities.savedViews.status === 'current') {
      for (const fieldGroup of ['columns', 'filters', 'sorts', 'groupBy']) {
        if (!Array.isArray(capabilities.savedViews.fields?.[fieldGroup])) errors.push(`invalid_saved_view_fields:${objectKey}:${fieldGroup}`);
      }
      if (!Array.isArray(capabilities.savedViews.views)) errors.push(`invalid_saved_view_modes:${objectKey}`);
    }
    if (capabilities.savedViews.status !== 'current' && capabilities.savedViews.adapter !== null) errors.push(`unsupported_saved_view_has_adapter:${objectKey}`);
    if (capabilities.recordPage.status === 'current' && !definition.adapters.recordPage) errors.push(`missing_record_page_adapter:${objectKey}`);
    if (Object.hasOwn(definition, 'permissions') || Object.hasOwn(definition, 'roles') || Object.hasOwn(definition, 'scope')) errors.push(`authorization_embedded_in_registry:${objectKey}`);
  }
  return errors;
}
