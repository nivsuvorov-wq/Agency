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
  SAVED_OBJECTS,
  LEAD_SAVED_VIEW_CAPABILITIES
} from '../src/crm-saved-view-repository.mjs';
import { CRM_RECORD_QUERY_FIELDS } from '../src/crm-record-scope-repository.mjs';
import { LEAD_QUERY_CAPABILITIES } from '../src/lead-scope-repository.mjs';
import { RECORD_PAGE_WIDGET_OBJECTS } from '../src/record-page-widget-registry.mjs';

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
});

test('interactions can be queried but cannot be saved as views', () => {
  const capabilities = getObjectCapabilityV2('interactions').capabilities;
  assert.equal(capabilities.query.status, 'current');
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
    assert.deepEqual(capabilities.query.fields.sorts, []);
    assert.deepEqual(capabilities.query.fields.groupBy, []);
  }
});

test('registry metadata never embeds authorization policy', () => {
  for (const definition of listObjectCapabilitiesV2()) {
    assert.equal(Object.hasOwn(definition, 'permissions'), false);
    assert.equal(Object.hasOwn(definition, 'roles'), false);
    assert.equal(Object.hasOwn(definition, 'scope'), false);
  }
});
