import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OBJECT_CAPABILITY_REGISTRY_V2,
  getObjectCapabilityV2,
  listObjectCapabilitiesV2,
  validateObjectCapabilityRegistryV2
} from '../src/object-capability-registry-v2.mjs';
import {
  OBJECT_VIEW_CONFIG,
  OBJECT_SAVED_VIEW_CAPABILITIES,
  CRM_SAVED_VIEW_LIMITS,
  SAVED_OBJECTS,
  LEAD_SAVED_VIEW_CAPABILITIES
} from '../src/crm-saved-view-repository.mjs';
import { CRM_RECORD_QUERY_FIELDS, CRM_RECORD_QUERY_CAPABILITIES, CRM_RECORD_QUERY_LIMITS } from '../src/crm-record-scope-repository.mjs';
import { LEAD_QUERY_CAPABILITIES, LEAD_QUERY_LIMITS } from '../src/lead-scope-repository.mjs';
import { RECORD_PAGE_WIDGET_OBJECTS } from '../src/record-page-widget-registry.mjs';
import { FILTER_GROUP_LIMITS, FILTER_GROUP_LOGICAL_OPERATORS, FILTER_GROUP_FILTER_OPERATORS } from '../src/crm-filter-group.mjs';
import { getClientObjectCapabilityMetadataV2, listClientObjectCapabilityMetadataV2 } from '../src/object-capability-client-metadata-v2.mjs';

test('v2 registry is complete, immutable and structurally valid', () => {
  assert.deepEqual(Object.keys(OBJECT_CAPABILITY_REGISTRY_V2.objects).sort(), [
    'contacts', 'deals', 'developers', 'interactions', 'leads', 'projects', 'properties', 'tasks'
  ]);
  assert.equal(OBJECT_CAPABILITY_REGISTRY_V2.registryVersion, 2);
  assert.equal(listObjectCapabilitiesV2().length, 8);
  assert.deepEqual(validateObjectCapabilityRegistryV2(), []);
  assert.ok(Object.isFrozen(OBJECT_CAPABILITY_REGISTRY_V2.objects));
});

test('query fields and saved-view fields are separate adapter-derived contracts', () => {
  for (const objectKey of ['contacts', 'tasks', 'deals']) {
    const capabilities = getObjectCapabilityV2(objectKey).capabilities;
    assert.deepEqual(capabilities.query.fields.columns, CRM_RECORD_QUERY_FIELDS[objectKey]);
    assert.deepEqual(capabilities.savedViews.fields.columns, OBJECT_VIEW_CONFIG[objectKey].columns);
    assert.deepEqual(capabilities.savedViews.fields.filters, OBJECT_VIEW_CONFIG[objectKey].filters);
    assert.deepEqual(capabilities.savedViews.fields.sorts, OBJECT_VIEW_CONFIG[objectKey].sorts);
    assert.deepEqual(capabilities.savedViews.fields.groupBy, OBJECT_VIEW_CONFIG[objectKey].columns);
    assert.deepEqual(capabilities.savedViews.views, OBJECT_VIEW_CONFIG[objectKey].views);
    assert.deepEqual(capabilities.savedViews.fields, OBJECT_SAVED_VIEW_CAPABILITIES[objectKey].fields);
    assert.deepEqual(capabilities.savedViews.extensions, OBJECT_SAVED_VIEW_CAPABILITIES[objectKey].extensions);
    assert.deepEqual(capabilities.savedViews.limits, CRM_SAVED_VIEW_LIMITS);
    assert.deepEqual(capabilities.query, { status: 'current', adapter: 'crmRecord', ...CRM_RECORD_QUERY_CAPABILITIES[objectKey] });
  }
});


test('all generic CRM query projections match their owning adapters exactly', () => {
  for (const objectKey of ['contacts', 'tasks', 'interactions', 'deals']) {
    const adapter = objectKey === 'interactions' ? 'crmRecordRead' : 'crmRecord';
    assert.deepEqual(
      getObjectCapabilityV2(objectKey).capabilities.query,
      { status: 'current', adapter, ...CRM_RECORD_QUERY_CAPABILITIES[objectKey] }
    );
  }
});

test('lead query and lead saved-view contracts remain distinct', () => {
  const capabilities = getObjectCapabilityV2('leads').capabilities;
  assert.deepEqual(capabilities.query.fields.filters, LEAD_QUERY_CAPABILITIES.filters);
  assert.deepEqual(capabilities.query.fields.sorts, LEAD_QUERY_CAPABILITIES.sorts);
  assert.deepEqual(capabilities.query.fields.groupBy, LEAD_QUERY_CAPABILITIES.groupBy);
  assert.deepEqual(capabilities.savedViews.fields.columns, LEAD_SAVED_VIEW_CAPABILITIES.columns);
  assert.deepEqual(capabilities.savedViews.fields.filters, LEAD_SAVED_VIEW_CAPABILITIES.filters);
  assert.deepEqual(capabilities.savedViews.fields.sorts, LEAD_SAVED_VIEW_CAPABILITIES.sorts);
  assert.deepEqual(capabilities.savedViews.fields.groupBy, LEAD_SAVED_VIEW_CAPABILITIES.groupBy);
  assert.deepEqual(capabilities.savedViews.extensions, LEAD_SAVED_VIEW_CAPABILITIES.extensions);
  assert.deepEqual(capabilities.savedViews.limits, LEAD_SAVED_VIEW_CAPABILITIES.limits);
  assert.deepEqual(capabilities.query.operators, LEAD_QUERY_CAPABILITIES.operators);
  assert.deepEqual(capabilities.query.extensions, LEAD_QUERY_CAPABILITIES.extensions);
  assert.deepEqual(capabilities.query.limits, LEAD_QUERY_LIMITS);
});

test('interactions can be queried but cannot be saved as views', () => {
  const capabilities = getObjectCapabilityV2('interactions').capabilities;
  assert.equal(capabilities.query.status, 'current');
  assert.equal(capabilities.query.adapter, 'crmRecordRead');
  assert.deepEqual(capabilities.query.fields.columns, CRM_RECORD_QUERY_FIELDS.interactions);
  assert.equal(capabilities.savedViews.status, 'unsupported');
  assert.equal(capabilities.savedViews.adapter, null);
  assert.equal(SAVED_OBJECTS.includes('interactions'), false);
});

test('record-page widgets are independent from query and saved-view support', () => {
  for (const objectKey of RECORD_PAGE_WIDGET_OBJECTS) {
    assert.equal(getObjectCapabilityV2(objectKey).capabilities.recordPage.status, 'current');
  }
  for (const objectKey of ['developers', 'projects', 'properties']) {
    assert.equal(getObjectCapabilityV2(objectKey).capabilities.recordPage.status, 'unsupported');
  }
});

test('catalogue query remains partial and does not inherit CRM saved-view capabilities', () => {
  for (const objectKey of ['developers', 'projects', 'properties']) {
    const capabilities = getObjectCapabilityV2(objectKey).capabilities;
    assert.equal(capabilities.query.status, 'partial');
    assert.equal(capabilities.savedViews.status, objectKey === 'properties' ? 'planned' : 'unsupported');
    assert.equal(capabilities.savedViews.adapter, null);
    assert.equal(capabilities.query.metadataStatus, 'not_declared_by_adapter');
    assert.equal(capabilities.query.fields, null);
    assert.equal(capabilities.query.params, null);
  }
});


test('generic CRM query distinguishes flat filters from nested relation filters', () => {
  for (const objectKey of ['contacts', 'tasks', 'deals', 'interactions']) {
    const query = getObjectCapabilityV2(objectKey).capabilities.query;
    assert.deepEqual(query.filterModes, ['flat', 'nested']);
    assert.deepEqual(query.flatFilterOperators, ['eq', 'contains', 'empty', 'not_empty']);
    assert.deepEqual(query.nestedFilterGroups.logicalOperators, FILTER_GROUP_LOGICAL_OPERATORS);
    assert.deepEqual(query.nestedFilterGroups.filterOperators, FILTER_GROUP_FILTER_OPERATORS);
    assert.deepEqual(query.nestedFilterGroups.limits, FILTER_GROUP_LIMITS);
    assert.deepEqual(query.limits, CRM_RECORD_QUERY_LIMITS);
    assert.equal(query.extensions.customFields.columns, true);
    assert.equal(query.extensions.customFields.filters, true);
    assert.equal(query.extensions.relatedFields.columns, true);
    assert.equal(query.extensions.relatedFields.filters, 'nested_only');
    assert.equal(query.extensions.relatedFields.sorts, true);
    assert.equal(query.extensions.relatedFields.groupBy, true);
  }
});

test('saved-view nested filter support and relation extensions match validator boundaries', () => {
  for (const objectKey of ['contacts', 'tasks', 'deals']) {
    const savedViews = getObjectCapabilityV2(objectKey).capabilities.savedViews;
    assert.deepEqual(savedViews.filterModes, ['flat', 'nested']);
    assert.deepEqual(savedViews.nestedFilterGroups.logicalOperators, FILTER_GROUP_LOGICAL_OPERATORS);
    assert.deepEqual(savedViews.nestedFilterGroups.filterOperators, FILTER_GROUP_FILTER_OPERATORS);
    assert.deepEqual(savedViews.nestedFilterGroups.limits, FILTER_GROUP_LIMITS);
    assert.equal(savedViews.extensions.customFields.columns, true);
    assert.equal(savedViews.extensions.customFields.filters, true);
    assert.equal(savedViews.extensions.relatedFields.columns, true);
    assert.equal(savedViews.extensions.relatedFields.filters, 'nested_only');
    assert.deepEqual(savedViews.limits, CRM_SAVED_VIEW_LIMITS);
    assert.equal(savedViews.extensions.relatedFields.sorts, true);
    assert.equal(savedViews.extensions.relatedFields.groupBy, true);
  }
  const leadSavedViews = getObjectCapabilityV2('leads').capabilities.savedViews;
  assert.deepEqual(leadSavedViews.filterModes, ['flat']);
  assert.equal(leadSavedViews.extensions.relatedFields.columns, false);
  assert.equal(leadSavedViews.extensions.relatedFields.filters, false);
  assert.equal(leadSavedViews.extensions.relatedFields.sorts, false);
  assert.equal(leadSavedViews.extensions.relatedFields.groupBy, false);
});

test('lead query custom fields do not imply nested relation filters', () => {
  const query = getObjectCapabilityV2('leads').capabilities.query;
  assert.deepEqual(query.filterModes, ['flat']);
  assert.equal(query.extensions.customFields.columns, true);
  assert.equal(query.extensions.customFields.filters, true);
  assert.equal(query.extensions.relatedFields.filters, false);
  assert.equal(query.nestedFilterGroups, undefined);
});

test('catalogue partial query does not claim generic CRM custom or relation extensions', () => {
  for (const objectKey of ['developers', 'projects', 'properties']) {
    const query = getObjectCapabilityV2(objectKey).capabilities.query;
    assert.equal(query.status, 'partial');
    assert.equal(query.extensions, null);
    assert.equal(query.kind, 'catalogue_list');
    assert.equal(query.metadataStatus, 'not_declared_by_adapter');
    assert.equal(query.fields, null);
    assert.equal(query.params, null);
  }
});


test('command inventories remain undeclared until command adapters export contracts', () => {
  for (const definition of listObjectCapabilitiesV2()) {
    assert.equal(definition.capabilities.commands.status, 'partial');
    assert.equal(definition.capabilities.commands.adapter, definition.adapters.commands);
    assert.equal(definition.capabilities.commands.operations, null);
    assert.equal(definition.capabilities.commands.metadataStatus, 'not_declared_by_adapter');
  }
});


function hasOwnKeyDeep(value, key) {
  if (!value || typeof value !== 'object') return false;
  return Object.hasOwn(value, key) || Object.values(value).some(child => hasOwnKeyDeep(child, key));
}

test('client metadata projection excludes adapters and authorization details', () => {
  const metadata = getClientObjectCapabilityMetadataV2('contacts');
  assert.equal(metadata.objectKey, 'contacts');
  assert.equal(metadata.capabilities.query.status, 'current');
  assert.equal(metadata.capabilities.savedViews.status, 'current');
  assert.equal(metadata.capabilities.commands.operations, undefined);
  for (const key of ['adapter', 'roles', 'permissions', 'scope']) {
    assert.equal(hasOwnKeyDeep(metadata, key), false);
  }
  assert.equal(listClientObjectCapabilityMetadataV2().length, 8);
});

test('client metadata projection preserves undeclared boundaries and returns defensive copies', () => {
  const catalogue = getClientObjectCapabilityMetadataV2('properties');
  assert.equal(catalogue.capabilities.query.metadataStatus, 'not_declared_by_adapter');
  assert.equal(catalogue.capabilities.query.fields, null);
  assert.equal(catalogue.capabilities.commands.metadataStatus, 'not_declared_by_adapter');

  const first = getClientObjectCapabilityMetadataV2('contacts');
  first.capabilities.query.fields.columns.push('client_mutation');
  const second = getClientObjectCapabilityMetadataV2('contacts');
  assert.equal(second.capabilities.query.fields.columns.includes('client_mutation'), false);
  assert.equal(getClientObjectCapabilityMetadataV2('unknown_object'), null);
});

test('registry metadata never embeds authorization policy', () => {
  for (const definition of listObjectCapabilitiesV2()) {
    assert.equal(Object.hasOwn(definition, 'permissions'), false);
    assert.equal(Object.hasOwn(definition, 'roles'), false);
    assert.equal(Object.hasOwn(definition, 'scope'), false);
  }
});

test('saved-view adapter metadata is immutable and mirrors validator boundaries', () => {
  assert.ok(Object.isFrozen(SAVED_OBJECTS));
  assert.ok(Object.isFrozen(OBJECT_VIEW_CONFIG));
  assert.ok(Object.isFrozen(CRM_SAVED_VIEW_LIMITS));
  assert.ok(Object.isFrozen(LEAD_SAVED_VIEW_CAPABILITIES));
  assert.ok(Object.isFrozen(OBJECT_SAVED_VIEW_CAPABILITIES));
  assert.deepEqual(OBJECT_VIEW_CONFIG.contacts.views, ['table']);
  assert.deepEqual(OBJECT_VIEW_CONFIG.tasks.views, ['table', 'kanban', 'calendar']);
  assert.deepEqual(OBJECT_VIEW_CONFIG.deals.views, ['table']);
  assert.deepEqual(LEAD_SAVED_VIEW_CAPABILITIES.filterModes, ['flat']);
  assert.deepEqual(LEAD_SAVED_VIEW_CAPABILITIES.extensions.relatedFields, {
    columns: false, filters: false, sorts: false, groupBy: false
  });
  assert.deepEqual(OBJECT_SAVED_VIEW_CAPABILITIES.contacts.filterModes, ['flat', 'nested']);
  assert.deepEqual(OBJECT_SAVED_VIEW_CAPABILITIES.contacts.nestedFilterGroups.limits, FILTER_GROUP_LIMITS);
  assert.deepEqual(OBJECT_SAVED_VIEW_CAPABILITIES.contacts.extensions.relatedFields, {
    columns: true, filters: 'nested_only', sorts: true, groupBy: true
  });
});
