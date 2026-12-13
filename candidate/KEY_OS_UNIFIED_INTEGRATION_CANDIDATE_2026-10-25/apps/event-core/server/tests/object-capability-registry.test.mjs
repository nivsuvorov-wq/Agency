import test from 'node:test';
import assert from 'node:assert/strict';
import { OBJECT_VIEW_CONFIG, SAVED_OBJECTS, LEAD_SAVED_VIEW_CAPABILITIES } from '../src/crm-saved-view-repository.mjs';
import { CRM_RECORD_QUERY_FIELDS } from '../src/crm-record-scope-repository.mjs';
import { LEAD_QUERY_CAPABILITIES } from '../src/lead-scope-repository.mjs';
import { RECORD_PAGE_WIDGET_OBJECTS } from '../src/record-page-widget-registry.mjs';
import {
  OBJECT_CAPABILITY_REGISTRY,
  getObjectCapability,
  isCapabilityCurrent,
  listObjectCapabilities,
  validateObjectCapabilityRegistry
} from '../src/object-capability-registry.mjs';

test('registry declares the eight CRM and real-estate object families exactly once', () => {
  assert.deepEqual(Object.keys(OBJECT_CAPABILITY_REGISTRY.objects).sort(), [
    'contacts', 'deals', 'developers', 'interactions', 'leads', 'projects', 'properties', 'tasks'
  ]);
  assert.equal(listObjectCapabilities().length, 8);
  assert.deepEqual(validateObjectCapabilityRegistry(), []);
});

test('registry is deeply immutable and lookups do not expose mutable state', () => {
  const property = getObjectCapability('properties');
  assert.ok(Object.isFrozen(OBJECT_CAPABILITY_REGISTRY));
  assert.ok(Object.isFrozen(OBJECT_CAPABILITY_REGISTRY.objects));
  assert.ok(Object.isFrozen(property));
  assert.ok(Object.isFrozen(property.capabilities.fields.columns));
  assert.equal(getObjectCapability('missing'), null);
});

test('capability status is explicit and planned capabilities are not current', () => {
  assert.equal(isCapabilityCurrent('leads', 'savedViews'), true);
  assert.equal(isCapabilityCurrent('interactions', 'savedViews'), false);
  assert.equal(isCapabilityCurrent('properties', 'savedViews'), false);
  assert.equal(isCapabilityCurrent('unknown', 'list'), false);
});

test('interactions remain timeline-first and property views remain planned', () => {
  assert.equal(getObjectCapability('interactions').adapters.savedView, null);
  assert.equal(getObjectCapability('interactions').capabilities.savedViews, 'unsupported');
  assert.equal(getObjectCapability('properties').capabilities.savedViews, 'planned');
});

test('registry describes adapter and field capabilities without embedding authorization', () => {
  for (const definition of listObjectCapabilities()) {
    assert.ok(definition.adapters.query);
    assert.ok(definition.adapters.detail);
    assert.equal(Object.hasOwn(definition.adapters, 'commands'), true);
    assert.equal(Object.hasOwn(definition, 'permissions'), false);
    assert.equal(Object.hasOwn(definition, 'roles'), false);
    assert.equal(Object.hasOwn(definition, 'scope'), false);
  }
});

test('catalogue declarations do not invent reservation or lifecycle commands', () => {
  for (const objectKey of ['developers', 'projects', 'properties']) {
    assert.deepEqual(getObjectCapability(objectKey).capabilities.commands, []);
    assert.equal(getObjectCapability(objectKey).adapters.commands, null);
  }
  assert.equal(getObjectCapability('properties').capabilities.detail, 'partial');
  assert.equal(getObjectCapability('projects').capabilities.detail, 'partial');
  assert.equal(getObjectCapability('developers').capabilities.detail, 'partial');
});

test('lead qualification is not advertised as an implemented command', () => {
  assert.equal(getObjectCapability('leads').capabilities.commands.includes('qualify'), false);
});

test('registry saved-view fields match the live saved-view validator metadata', () => {
  const leads = getObjectCapability('leads').capabilities;
  assert.deepEqual(leads.fields.columns, LEAD_SAVED_VIEW_CAPABILITIES.columns);
  assert.deepEqual(leads.fields.filters, LEAD_QUERY_CAPABILITIES.filters);
  assert.deepEqual(leads.fields.sorts, LEAD_QUERY_CAPABILITIES.sorts);
  assert.deepEqual(leads.fields.groupBy, LEAD_QUERY_CAPABILITIES.groupBy);
  assert.deepEqual(getObjectCapability('leads').capabilities.views, LEAD_SAVED_VIEW_CAPABILITIES.views);

  for (const objectKey of ['contacts', 'tasks', 'deals']) {
    const capability = getObjectCapability(objectKey).capabilities;
    const source = OBJECT_VIEW_CONFIG[objectKey];
    assert.deepEqual(capability.fields.columns, source.columns, objectKey + ':columns');
    assert.deepEqual(capability.fields.filters, source.filters, objectKey + ':filters');
    assert.deepEqual(capability.fields.sorts, source.sorts, objectKey + ':sorts');
    assert.deepEqual(capability.fields.groupBy, source.columns, objectKey + ':groupBy');
    assert.deepEqual(capability.views, source.views, objectKey + ':views');
  }
  assert.deepEqual([...SAVED_OBJECTS].sort(), ['contacts', 'deals', 'leads', 'tasks']);
});

test('registry query fields match the native record query adapter', () => {
  for (const [objectKey, fields] of Object.entries(CRM_RECORD_QUERY_FIELDS)) {
    assert.deepEqual(getObjectCapability(objectKey).capabilities.fields.columns, fields, objectKey + ':query fields');
  }
});

test('registry widget availability matches the server widget catalogue object set', () => {
  assert.deepEqual([...RECORD_PAGE_WIDGET_OBJECTS].sort(), ['contacts', 'deals', 'interactions', 'leads', 'tasks']);
  for (const objectKey of RECORD_PAGE_WIDGET_OBJECTS) {
    assert.equal(getObjectCapability(objectKey).capabilities.widgets, 'current');
  }
  for (const objectKey of ['developers', 'projects', 'properties']) {
    assert.equal(getObjectCapability(objectKey).capabilities.widgets, 'unsupported');
  }
});
