import test from 'node:test';
import assert from 'node:assert/strict';
import { FILTER_GROUP_LIMITS, normalizeFilterGroup } from '../src/crm-filter-group.mjs';

const allowedFields = new Set(['status', 'source', 'responsible_user_id']);

test('normalizes nested AND/OR groups without changing their logic', () => {
  const result = normalizeFilterGroup({
    operator: 'OR',
    filters: [{ field: 'status', op: 'eq', value: 'qualified' }],
    groups: [{
      operator: 'AND',
      filters: [
        { field: 'source', op: 'eq', value: 'avito' },
        { field: 'responsible_user_id', op: 'not_empty' }
      ],
      groups: []
    }]
  }, { allowedFields });

  assert.deepEqual(result, {
    operator: 'or',
    filters: [{ field: 'status', op: 'eq', value: 'qualified' }],
    groups: [{
      operator: 'and',
      filters: [
        { field: 'source', op: 'eq', value: 'avito' },
        { field: 'responsible_user_id', op: 'not_empty' }
      ],
      groups: []
    }]
  });
});

test('allows an empty root to represent no additional filters', () => {
  assert.deepEqual(normalizeFilterGroup({
    operator: 'and', filters: [], groups: []
  }, { allowedFields }), { operator: 'and', filters: [], groups: [] });
});

test('rejects empty nested groups', () => {
  assert.throws(() => normalizeFilterGroup({
    operator: 'and', filters: [], groups: [{ operator: 'or', filters: [], groups: [] }]
  }, { allowedFields }), /empty_filter_group/);
});

test('rejects fields outside the server allowlist', () => {
  assert.throws(() => normalizeFilterGroup({
    operator: 'and', filters: [{ field: 'email; DROP TABLE key_users', op: 'eq', value: 'x' }]
  }, { allowedFields }), /invalid_filter_field/);
});

test('accepts syntactically valid custom field keys for later role-aware validation', () => {
  const result = normalizeFilterGroup({
    operator: 'and', filters: [{ field: 'custom:budget', op: 'contains', value: '10000000' }]
  }, { allowedFields });
  assert.equal(result.filters[0].field, 'custom:budget');
});

test('rejects unknown filter operators and extra keys', () => {
  assert.throws(() => normalizeFilterGroup({
    operator: 'and', filters: [{ field: 'status', op: 'regex', value: '.*' }]
  }, { allowedFields }), /invalid_filter_operator/);
  assert.throws(() => normalizeFilterGroup({
    operator: 'and', filters: [{ field: 'status', op: 'eq', value: 'x', sql: 'unsafe' }]
  }, { allowedFields }), /invalid_filter/);
});

test('enforces value length and empty operator value rules', () => {
  assert.throws(() => normalizeFilterGroup({
    operator: 'and', filters: [{ field: 'status', op: 'contains', value: 'x'.repeat(121) }]
  }, { allowedFields }), /invalid_filter_value/);
  assert.throws(() => normalizeFilterGroup({
    operator: 'and', filters: [{ field: 'status', op: 'empty', value: 'unexpected' }]
  }, { allowedFields }), /unexpected_filter_value/);
});

test('enforces maximum depth', () => {
  let group = { operator: 'and', filters: [{ field: 'status', op: 'eq', value: 'x' }], groups: [] };
  for (let i = 1; i < FILTER_GROUP_LIMITS.maxDepth; i += 1) {
    group = { operator: 'and', filters: [], groups: [group] };
  }
  const tooDeep = { operator: 'and', filters: [], groups: [group] };
  assert.throws(() => normalizeFilterGroup(tooDeep, { allowedFields }), /filter_group_depth_exceeded/);
});

test('enforces total group and filter limits', () => {
  const tooManyFilters = {
    operator: 'and',
    filters: Array.from({ length: FILTER_GROUP_LIMITS.maxFilters + 1 }, () =>
      ({ field: 'status', op: 'eq', value: 'x' })),
    groups: []
  };
  assert.throws(() => normalizeFilterGroup(tooManyFilters, { allowedFields }), /filter_count_exceeded/);

  const tooManyGroups = {
    operator: 'and',
    filters: [],
    groups: Array.from({ length: FILTER_GROUP_LIMITS.maxGroups }, () => ({
      operator: 'or',
      filters: [{ field: 'status', op: 'eq', value: 'x' }],
      groups: []
    }))
  };
  assert.throws(() => normalizeFilterGroup(tooManyGroups, { allowedFields }), /filter_group_count_exceeded/);
});

test('requires a server-provided field allowlist', () => {
  assert.throws(() => normalizeFilterGroup({ operator: 'and', filters: [], groups: [] }), /filter_group_field_allowlist_required/);
});

test('accepts relation existence operators only for relation field keys', () => {
  const result = normalizeFilterGroup({
    operator:'and',
    filters:[{field:'relation:main_contact',op:'has_related'},{field:'relation:lead_history',op:'not_related'}],
    groups:[]
  },{allowedFields});
  assert.deepEqual(result.filters,[
    {field:'relation:main_contact',op:'has_related'},
    {field:'relation:lead_history',op:'not_related'}
  ]);
});

test('rejects relation operators on ordinary fields and value-bearing relation predicates', () => {
  assert.throws(()=>normalizeFilterGroup({
    operator:'and',filters:[{field:'status',op:'has_related'}],groups:[]
  },{allowedFields}),/invalid_relation_filter/);
  assert.throws(()=>normalizeFilterGroup({
    operator:'and',filters:[{field:'relation:main_contact',op:'has_related',value:'x'}],groups:[]
  },{allowedFields}),/invalid_relation_filter/);
});

test('accepts related-field comparisons with supported scalar operators', () => {
  const result=normalizeFilterGroup({
    operator:'and',
    filters:[
      {field:'relation:main_contact.email',op:'contains',value:'@example.com'},
      {field:'relation:lead_history.status',op:'eq',value:'qualified'},
      {field:'relation:main_contact.phone',op:'not_empty'}
    ],
    groups:[]
  },{allowedFields});
  assert.equal(result.filters.length,3);
  assert.equal(result.filters[0].field,'relation:main_contact.email');
});

test('rejects existence operators when a related field is specified', () => {
  assert.throws(()=>normalizeFilterGroup({
    operator:'and',filters:[{field:'relation:main_contact.email',op:'has_related'}],groups:[]
  },{allowedFields}),/invalid_relation_filter/);
});
