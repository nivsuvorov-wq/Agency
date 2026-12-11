import test from 'node:test';
import assert from 'node:assert/strict';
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
    assert.ok(definition.adapters.commands);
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
