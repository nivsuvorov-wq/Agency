import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmRecordScopeRepository } from '../src/crm-record-scope-repository.mjs';
import { createCrmSavedViewRepository } from '../src/crm-saved-view-repository.mjs';

const userId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const principal = { userId, role: 'agent', active: true };
const nested = {
  operator: 'or',
  filters: [{ field: 'status', op: 'eq', value: 'qualified' }],
  groups: [{
    operator: 'and',
    filters: [
      { field: 'title', op: 'contains', value: 'покупка' },
      { field: 'description', op: 'not_empty' }
    ],
    groups: []
  }]
};

test('record scope applies nested filters while keeping ownership scope as mandatory AND', async () => {
  const calls = [];
  const repository = createCrmRecordScopeRepository({
    async query(sql, values) {
      calls.push({ sql, values });
      if (/COUNT\(DISTINCT/.test(sql)) return { rows: [{ total_count: 2 }] };
      return { rows: [{ id: 'c1' }, { id: 'c2' }] };
    }
  });
  const result = await repository.list(principal, 'tasks', {
    filterGroups: nested, filters: [], customColumns: []
  });
  assert.equal(result.total, 2);
  assert.equal(calls.length, 2);
  assert.match(calls[0].sql, /r\.assigned_to=\$1::uuid OR l\.responsible_user_id=\$1::uuid/);
  assert.deepEqual(calls[0].values, [userId, 'qualified', 'покупка']);
  assert.match(calls[1].sql, /r\.assigned_to=\$1::uuid OR l\.responsible_user_id=\$1::uuid/);
});

test('record scope rejects combining recursive and legacy filter payloads', async () => {
  const repository = createCrmRecordScopeRepository({ async query() { throw new Error('must_not_query'); } });
  await assert.rejects(repository.list(principal, 'tasks', {
    filters: [{ field: 'name', op: 'eq', value: 'x' }],
    filterGroups: nested
  }), { status: 400 });
});

test('saved views persist normalized recursive filters and keep legacy fields empty', async () => {
  let inserted;
  const repository = createCrmSavedViewRepository({
    async query(sql, values) {
      inserted = { sql, values };
      return { rows: [{
        id: 'b8b0d1e2-1234-4234-9234-123456789abc',
        name: 'Qualified from portals',
        visibility: 'personal',
        object_key: 'tasks',
        definition: JSON.parse(values[5]),
        owner_user_id: userId,
        created_at: new Date(0),
        updated_at: new Date(0)
      }] };
    }
  });
  const view = await repository.create(principal, {
    name: 'Qualified from portals',
    objectKey: 'tasks',
    definition: {
      view: 'table',
      filters: [],
      filterGroups: nested,
      columns: ['title','description'],
      sorts: [{ field: 'title', direction: 'asc' }]
    }
  });
  assert.equal(view.definition.filterGroups.operator, 'or');
  assert.equal(view.definition.filterGroups.groups[0].operator, 'and');
  assert.deepEqual(view.definition.filters, []);
  assert.match(inserted.sql, /INSERT INTO key_crm_saved_views/);
});

test('saved views preserve every sibling root filter group without truncation', async () => {
  const siblingGroups = [
    { operator: 'and', filters: [{ field: 'title', op: 'contains', value: 'покупка' }], groups: [] },
    { operator: 'or', filters: [{ field: 'status', op: 'eq', value: 'qualified' }], groups: [
      { operator: 'and', filters: [{ field: 'priority', op: 'eq', value: 'high' }], groups: [] }
    ] },
    { operator: 'and', filters: [{ field: 'description', op: 'not_empty' }], groups: [] }
  ];
  const repository = createCrmSavedViewRepository({
    async query(sql, values) {
      const definition = JSON.parse(values[5]);
      return { rows: [{
        id: 'b8b0d1e2-1234-4234-9234-123456789abc',
        name: 'Multiple root groups',
        visibility: 'personal',
        object_key: 'tasks',
        definition,
        owner_user_id: userId,
        created_at: new Date(0),
        updated_at: new Date(0)
      }] };
    }
  });
  const view = await repository.create(principal, {
    name: 'Multiple root groups',
    objectKey: 'tasks',
    definition: {
      filters: [],
      filterGroups: { operator: 'or', filters: [], groups: siblingGroups },
      columns: ['title','status'],
      sorts: [{ field: 'title', direction: 'asc' }]
    }
  });
  assert.deepEqual(view.definition.filterGroups.groups, siblingGroups);
});

test('saved views reject mixed legacy and recursive filter modes', async () => {
  const repository = createCrmSavedViewRepository({ async query() { throw new Error('must_not_query'); } });
  await assert.rejects(repository.create(principal, {
    name: 'Invalid mixed view',
    objectKey: 'tasks',
    definition: {
      filters: [{ field: 'title', op: 'eq', value: 'x' }],
      filterGroups: nested
    }
  }), /saved_view_filter_modes_are_mutually_exclusive/);
});

test('saved views reject recursive fields outside the object allowlist', async () => {
  const repository = createCrmSavedViewRepository({ async query() { throw new Error('must_not_query'); } });
  await assert.rejects(repository.create(principal, {
    name: 'Invalid field view',
    objectKey: 'tasks',
    definition: {
      filterGroups: {
        operator: 'and',
        filters: [{ field: 'source', op: 'eq', value: 'avito' }],
        groups: []
      }
    }
  }), /invalid_filter_field/);
});

test('manager scope remains mandatory AND when nested filters use OR', async () => {
  const calls = [];
  const manager = { ...principal, role: 'manager' };
  const repository = createCrmRecordScopeRepository({
    async query(sql, values) {
      calls.push({ sql, values });
      return /COUNT\(DISTINCT/.test(sql)
        ? { rows: [{ total_count: 1 }] }
        : { rows: [{ id: 'c1' }] };
    }
  });
  await repository.list(manager, 'contacts', {
    filterGroups: {
      operator: 'or',
      filters: [{ field: 'name', op: 'eq', value: 'Иван' }],
      groups: [{ operator: 'and', filters: [{ field: 'email', op: 'contains', value: '@example' }], groups: [] }]
    },
    filters: [], customColumns: []
  });
  assert.match(calls[0].sql, /u\.id=\$1::uuid AND u\.role='manager' AND u\.active=true\) AND \(\(/);
  assert.deepEqual(calls[0].values, [userId, 'Иван', '@example']);
});


test('record scope sorts by a related contact field using a correlated stable expression', async () => {
  const calls=[];
  const repository=createCrmRecordScopeRepository({async query(sql,values){
    calls.push({sql,values});
    return /COUNT\(DISTINCT/.test(sql)?{rows:[{total_count:1}]}:{rows:[{id:'task-1'}]};
  }});
  await repository.list(principal,'tasks',{
    sorts:[{field:'relation:main_contact.name',direction:'asc'}],
    customColumns:[]
  });
  assert.equal(calls.length,2);
  assert.match(calls[1].sql,/key_record_relations rr/);
  assert.match(calls[1].sql,/key_relation_metadata rm/);
  assert.match(calls[1].sql,/key_contacts x/);
  assert.match(calls[1].sql,/rr.source_record_id=r.id/);
  assert.match(calls[1].sql,/rr.target_record_id=r.id/);
  assert.match(calls[1].sql,/MIN\(related_value\)/);
  assert.match(calls[1].sql,/ORDER BY \(SELECT MIN/);
  assert.deepEqual(calls[1].values,[userId,'main_contact','tasks',50,0]);
});

test('record scope groups by a related lead field with its own parameter list', async () => {
  const calls=[];
  const repository=createCrmRecordScopeRepository({async query(sql,values){
    calls.push({sql,values});
    if(/COUNT\(DISTINCT/.test(sql))return {rows:[{total_count:2}]};
    if(/GROUP BY 1/.test(sql))return {rows:[{group_key:'avito',group_count:2}]};
    return {rows:[{id:'task-1'}]};
  }});
  const result=await repository.list(principal,'tasks',{
    groupBy:'relation:lead_history.source',
    customColumns:[]
  });
  assert.equal(result.groups[0].key,'avito');
  assert.match(calls[2].sql,/key_leads x/);
  assert.match(calls[2].sql,/GROUP BY 1/);
  assert.deepEqual(calls[2].values,[userId,'lead_history','tasks']);
});

test('record scope rejects unsupported related sort fields before querying', async () => {
  const repository=createCrmRecordScopeRepository({async query(){throw new Error('must_not_query');}});
  await assert.rejects(repository.list(principal,'tasks',{
    sorts:[{field:'relation:main_contact.password_hash',direction:'asc'}],
    customColumns:[]
  }),{status:400});
});

test('saved views accept relation-aware sorts and grouping for canonical related fields', async () => {
  let definition;
  const repository=createCrmSavedViewRepository({async query(sql,values){
    definition=JSON.parse(values[5]);
    return {rows:[{id:'b8b0d1e2-1234-4234-9234-123456789abc',name:'Related view',
      visibility:'personal',object_key:'tasks',definition,owner_user_id:userId,
      created_at:new Date(0),updated_at:new Date(0)}]};
  }});
  const view=await repository.create(principal,{
    name:'Related view',objectKey:'tasks',
    definition:{
      columns:['title','status','relation:main_contact.name'],
      sorts:[{field:'relation:main_contact.name',direction:'asc'}],
      groupBy:'relation:lead_history.source'
    }
  });
  assert.equal(view.definition.columns[2],'relation:main_contact.name');
  assert.equal(view.definition.sorts[0].field,'relation:main_contact.name');
  assert.equal(view.definition.groupBy,'relation:lead_history.source');
});

test('saved views reject unknown related fields in sort and grouping', async () => {
  const repository=createCrmSavedViewRepository({async query(){throw new Error('must_not_query');}});
  await assert.rejects(repository.create(principal,{
    name:'Invalid related sort',objectKey:'tasks',
    definition:{sorts:[{field:'relation:main_contact.password_hash',direction:'asc'}]}
  }),/invalid_saved_view_sorts/);
  await assert.rejects(repository.create(principal,{
    name:'Invalid related group',objectKey:'tasks',
    definition:{groupBy:'relation:main_contact.password_hash'}
  }),/invalid_saved_view_grouping/);
});


test('record scope rejects ambiguous related field names shared by multiple adapters', async () => {
  const repository=createCrmRecordScopeRepository({async query(){throw new Error('must_not_query');}});
  await assert.rejects(repository.list(principal,'tasks',{
    sorts:[{field:'relation:lead_history.status',direction:'asc'}],customColumns:[]
  }),{status:400});
});

test('legacy lead saved views do not accept related sorting before their query path supports it', async () => {
  const repository=createCrmSavedViewRepository({async query(){throw new Error('must_not_query');}});
  await assert.rejects(repository.create(principal,{
    name:'Unsupported lead relation sort',objectKey:'leads',
    definition:{sorts:[{field:'relation:main_contact.name',direction:'asc'}]}
  }),/invalid_saved_view_sorts/);
});


test('record workspace projects selected related fields without duplicating base records', async () => {
  const calls=[];
  const repository=createCrmRecordScopeRepository({async query(sql,values){
    calls.push({sql,values});
    return /COUNT\(DISTINCT/.test(sql)
      ? {rows:[{total_count:1}]}
      : {rows:[{id:'task-1',related_fields:{'relation:main_contact.name':'Client'}}]};
  }});
  const result=await repository.list(principal,'tasks',{
    relatedColumns:['relation:main_contact.name'],customColumns:[]
  });
  assert.equal(result.items[0].related_fields['relation:main_contact.name'],'Client');
  assert.match(calls[1].sql,/AS related_fields/);
  assert.match(calls[1].sql,/jsonb_build_object/);
  assert.match(calls[1].sql,/key_contacts x/);
  assert.match(calls[1].sql,/rr\.source_record_id=r\.id/);
  assert.match(calls[1].sql,/rr\.target_record_id=r\.id/);
  assert.deepEqual(calls[1].values,[userId,'relation:main_contact.name','main_contact','tasks',50,0]);
});

test('record workspace rejects unsupported related display columns before querying', async () => {
  const repository=createCrmRecordScopeRepository({async query(){throw new Error('must_not_query');}});
  await assert.rejects(repository.list(principal,'tasks',{
    relatedColumns:['relation:main_contact.password_hash'],customColumns:[]
  }),{status:400});
});


test('saved views accept only unambiguous canonical relation display columns', async () => {
  let definition;
  const repository=createCrmSavedViewRepository({async query(sql,values){
    definition=JSON.parse(values[5]);
    return {rows:[{id:'b8b0d1e2-1234-4234-9234-123456789abc',name:'Related columns',
      visibility:'personal',object_key:'tasks',definition,owner_user_id:userId,
      created_at:new Date(0),updated_at:new Date(0)}]};
  }});
  const view=await repository.create(principal,{
    name:'Related columns',objectKey:'tasks',
    definition:{columns:['title','relation:main_contact.name','relation:lead_history.source']}
  });
  assert.deepEqual(view.definition.columns,['title','relation:main_contact.name','relation:lead_history.source']);
});

test('saved views reject ambiguous or unsupported relation display columns', async () => {
  const repository=createCrmSavedViewRepository({async query(){throw new Error('must_not_query');}});
  await assert.rejects(repository.create(principal,{
    name:'Ambiguous relation column',objectKey:'tasks',
    definition:{columns:['title','relation:lead_history.status']}
  }),/invalid_saved_view_columns/);
  await assert.rejects(repository.create(principal,{
    name:'Ambiguous timestamp column',objectKey:'tasks',
    definition:{columns:['title','relation:lead_history.created_at']}
  }),/invalid_saved_view_columns/);
  await assert.rejects(repository.create(principal,{
    name:'Unknown relation column',objectKey:'tasks',
    definition:{columns:['title','relation:main_contact.password_hash']}
  }),/invalid_saved_view_columns/);
});


test('record workspace discovers native, visible custom and related columns', async()=>{
 const calls=[];
 const repository=createCrmRecordScopeRepository({async query(sql,values){
  calls.push({sql,values});
  if(sql.includes('FROM key_object_metadata o')) return {rows:[
   {field_key:'budget',label:'Бюджет',field_type:'currency'},
   {field_key:'private_note',label:'Служебная заметка',field_type:'long_text'}
  ]};
  if(sql.includes('FROM key_relation_metadata rm')) return {rows:[
   {relation_key:'main_contact',label:'Основной контакт',inverse_label:'Задачи',
    source_object_key:'tasks',target_object_key:'contacts',source_field_active:true,inverse_field_active:true},
   {relation_key:'task_backref',label:'Задача',inverse_label:null,
    source_object_key:'contacts',target_object_key:'tasks',source_field_active:true,inverse_field_active:null}
  ]};
  throw new Error('unexpected_query');
 }});
 const result=await repository.listAvailableColumns(principal,'tasks');
 assert.deepEqual(calls.map(call=>call.values),[[ 'tasks','agent' ],['tasks']]);
 assert.match(calls[0].sql,/agentVisible/);
 assert.equal(result.objectKey,'tasks');
 assert.ok(result.columns.some(column=>column.key==='title'&&column.kind==='native'));
 assert.ok(result.columns.some(column=>column.key==='custom:budget'&&column.kind==='custom'));
 assert.ok(result.columns.some(column=>column.key==='relation:main_contact.name'&&column.kind==='relation'));
 const relatedName=result.columns.find(column=>column.key==='relation:main_contact.name');
 assert.equal(relatedName.filterGroupFilterable,true);
 assert.deepEqual(relatedName.filterOperators,['eq','contains','empty','not_empty']);
 assert.ok(result.columns.some(column=>column.key==='relation:task_backref.name'&&column.kind==='relation'),
  'reverse traversal is discoverable even when no inverse metadata field was configured');
 assert.ok(!result.columns.some(column=>column.key==='relation:main_contact.created_at'),
  'ambiguous related fields are not exposed');
});

test('record workspace column discovery rejects unsupported objects before querying', async()=>{
 const repository=createCrmRecordScopeRepository({async query(){throw new Error('must_not_query');}});
 await assert.rejects(repository.listAvailableColumns(principal,'properties'),{status:400});
});

test('agent contact list and detail retain assigned-lead scope and the same fixed contact projection', async () => {
  const calls = [];
  const repository = createCrmRecordScopeRepository({
    async query(sql, values) {
      calls.push({ sql, values });
      if (/COUNT\\(DISTINCT/.test(sql)) return { rows: [{ total_count: 1 }] };
      return { rows: [{ id: 'contact-1', name: 'Client', phone: '+70000000000', email: 'client@example.test' }] };
    }
  });

  const page = await repository.list(principal, 'contacts');
  const detail = await repository.get(principal, 'contacts', '11111111-1111-4111-8111-111111111111');

  assert.equal(page.total, 1);
  assert.deepEqual(page.items[0], {
    id: 'contact-1', name: 'Client', phone: '+70000000000', email: 'client@example.test'
  });
  assert.match(calls[0].sql, /l\\.contact_id=r\\.id AND l\\.responsible_user_id=\\$1::uuid/);
  assert.match(calls[1].sql, /SELECT DISTINCT r\\.id,r\\.name,r\\.phone,r\\.email,r\\.created_at,r\\.updated_at/);
  assert.match(calls[1].sql, /l\\.contact_id=r\\.id AND l\\.responsible_user_id=\\$1::uuid/);
  assert.deepEqual(calls[0].values, [userId]);
  assert.deepEqual(calls[1].values, [userId, 50, 0]);
  assert.match(calls[2].sql, /SELECT DISTINCT r\\.id,r\\.name,r\\.phone,r\\.email,r\\.created_at,r\\.updated_at/);
  assert.match(calls[2].sql, /l\\.contact_id=r\\.id AND l\\.responsible_user_id=\\$1::uuid/);
  assert.deepEqual(calls[2].values, [userId, '11111111-1111-4111-8111-111111111111']);
});

test('manager contact detail uses active-manager agency scope rather than agent assignment scope', async () => {
  const calls = [];
  const manager = { ...principal, role: 'manager' };
  const repository = createCrmRecordScopeRepository({
    async query(sql, values) {
      calls.push({ sql, values });
      return { rows: [{ id: 'contact-1', name: 'Client', phone: null, email: null }] };
    }
  });

  const item = await repository.get(manager, 'contacts', '11111111-1111-4111-8111-111111111111');

  assert.equal(item.id, 'contact-1');
  assert.match(calls[0].sql, /u\\.id=\\$1::uuid AND u\\.role='manager' AND u\\.active=true/);
  assert.doesNotMatch(calls[0].sql, /key_leads l WHERE l\\.contact_id=r\\.id/);
  assert.deepEqual(calls[0].values, [userId, '11111111-1111-4111-8111-111111111111']);
});

