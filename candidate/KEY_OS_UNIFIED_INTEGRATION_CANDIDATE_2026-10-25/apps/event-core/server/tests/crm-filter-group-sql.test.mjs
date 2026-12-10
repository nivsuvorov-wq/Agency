import test from 'node:test';
import assert from 'node:assert/strict';
import { compileFilterGroup } from '../src/crm-filter-group-sql.mjs';

const fields = { status: 'r.status', source: 'r.source', title: 'r.title' };
const context = { fields, objectKey: 'tasks', recordIdExpression: 'r.id', role: 'agent', values: ['agent-id'] };

test('compiles nested AND/OR groups with parentheses and bound values', () => {
  const result = compileFilterGroup({
    operator: 'or',
    filters: [{ field: 'status', op: 'eq', value: 'qualified' }],
    groups: [{
      operator: 'and',
      filters: [
        { field: 'source', op: 'eq', value: 'avito' },
        { field: 'title', op: 'contains', value: 'покупка' }
      ],
      groups: []
    }]
  }, context);
  assert.match(result.sql, /^\(r\.status::text=\$2 OR \(r\.source::text=\$3 AND COALESCE\(r\.title::text,''\) ILIKE '%' \|\| \$4 \|\| '%'\)\)$/);
  assert.deepEqual(result.values, ['agent-id','qualified','avito','покупка']);
  assert.doesNotMatch(result.sql, /qualified|avito|покупка/);
});

test('always keeps caller-owned record scope outside the filter expression', () => {
  const result = compileFilterGroup({
    operator: 'or',
    filters: [{ field: 'status', op: 'eq', value: 'x' }],
    groups: []
  }, { ...context, values: ['trusted-user-id'] });
  const fullWhere = "l.responsible_user_id=$1::uuid AND " + result.sql;
  assert.match(fullWhere, /^l\.responsible_user_id=\$1::uuid AND \(/);
  assert.deepEqual(result.values, ['trusted-user-id','x']);
});

test('compiles custom fields with active metadata and role visibility checks', () => {
  const result = compileFilterGroup({
    operator: 'and',
    filters: [{ field: 'custom:budget', op: 'eq', value: '10000000' }],
    groups: []
  }, context);
  assert.match(result.sql, /key_object_metadata/);
  assert.match(result.sql, /f\.is_active=true/);
  assert.match(result.sql, /agentVisible/);
  assert.match(result.sql, /f\.field_key=\$2/);
  assert.deepEqual(result.values, ['agent-id','budget','agent','10000000']);
});

test('rejects unknown object and unsafe record identifier expression', () => {
  const tree = { operator:'and', filters:[], groups:[] };
  assert.throws(() => compileFilterGroup(tree, { ...context, objectKey:'users' }), /context_required/);
  assert.throws(() => compileFilterGroup(tree, { ...context, recordIdExpression:'r.id; DROP TABLE key_users' }), /context_required/);
});

test('rejects fields not in the server-owned allowlist', () => {
  assert.throws(() => compileFilterGroup({
    operator:'and',
    filters:[{field:'status; DROP TABLE key_users',op:'eq',value:'x'}],
    groups:[]
  }, context), /invalid_filter_field/);
});

test('supports empty and not_empty predicates', () => {
  const result = compileFilterGroup({
    operator:'and',
    filters:[
      {field:'status',op:'empty'},
      {field:'custom:budget',op:'not_empty'}
    ],
    groups:[]
  }, context);
  assert.match(result.sql, /NULLIF\(BTRIM\(r\.status::text\),''\) IS NULL/);
  assert.match(result.sql, /EXISTS/);
  assert.deepEqual(result.values, ['agent-id','budget','agent']);
});

test('compiles forward and inverse relation existence checks with bound relation keys and row scopes', () => {
  const result=compileFilterGroup({
    operator:'or',
    filters:[
      {field:'relation:main_contact',op:'has_related'},
      {field:'relation:lead_history',op:'not_related'}
    ],
    groups:[]
  },context);
  assert.match(result.sql,/key_record_relations/);
  assert.match(result.sql,/key_relation_metadata/);
  assert.match(result.sql,/key_contacts x/);
  assert.match(result.sql,/key_leads x/);
  assert.match(result.sql,/rr\.source_record_id=r\.id/);
  assert.match(result.sql,/rr\.target_record_id=r\.id/);
  assert.match(result.sql,/sl\.responsible_user_id=\$1::uuid/);
  assert.match(result.sql,/NOT \(/);
  assert.deepEqual(result.values,['agent-id','main_contact','tasks','lead_history','tasks']);
  assert.doesNotMatch(result.sql,/main_contact|lead_history/);
});

test('relation filter compiler uses only static canonical object adapters', () => {
  assert.throws(()=>compileFilterGroup({
    operator:'and',filters:[{field:'relation:x); DROP TABLE key_users;--',op:'has_related'}],groups:[]
  },context),/invalid_filter_field/);
});

test('compiles related-field comparisons against the correct canonical object', () => {
  const result=compileFilterGroup({
    operator:'and',
    filters:[{field:'relation:main_contact.email',op:'contains',value:'@example.com'}],
    groups:[]
  },context);
  assert.match(result.sql,/key_contacts x/);
  assert.match(result.sql,/x\.email::text/);
  assert.match(result.sql,/rm\.relation_key=\$2/);
  assert.match(result.sql,/so\.object_key=\$3/);
  assert.match(result.sql,/sl\.responsible_user_id=\$1::uuid/);
  assert.deepEqual(result.values,['agent-id','main_contact','tasks','%@example.com%']);
  assert.doesNotMatch(result.sql,/main_contact|@example\.com/);
});

test('compiles related-field equality only against object adapters exposing that field', () => {
  const result=compileFilterGroup({
    operator:'and',
    filters:[{field:'relation:lead_history.status',op:'eq',value:'qualified'}],
    groups:[]
  },context);
  assert.match(result.sql,/key_tasks x/);
  assert.match(result.sql,/key_leads x/);
  assert.match(result.sql,/x\.status::text=\$4/);
  assert.match(result.sql,/x\.status::text=\$5/);
  assert.deepEqual(result.values,['agent-id','lead_history','tasks','qualified','qualified']);
});

test('compiles empty checks on related fields without binding a value', () => {
  const result=compileFilterGroup({
    operator:'and',filters:[{field:'relation:main_contact.phone',op:'empty'}],groups:[]
  },context);
  assert.match(result.sql,/NULLIF\(BTRIM\(x\.phone::text\),''\) IS NULL/);
  assert.deepEqual(result.values,['agent-id','main_contact','tasks']);
});

test('manager related-field predicates retain active-manager validation', () => {
  const result=compileFilterGroup({
    operator:'and',filters:[{field:'relation:main_contact.email',op:'eq',value:'a@example.com'}],groups:[]
  },{...context,role:'manager'});
  assert.match(result.sql,/key_users u WHERE u\.id=\$1::uuid AND u\.role='manager' AND u\.active=true/);
});
