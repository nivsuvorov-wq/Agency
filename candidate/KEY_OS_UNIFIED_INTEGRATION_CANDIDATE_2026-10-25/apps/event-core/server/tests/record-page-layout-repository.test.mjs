import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecordPageLayoutRepository } from '../src/record-page-layout-repository.mjs';

const manager={userId:'a8b0d1e2-1234-4234-9234-123456789abc',role:'manager',active:true};
const agent={...manager,role:'agent'};
const layout={sections:[{key:'overview',label:'Обзор',widgets:[{key:'summary',instanceId:'summary',roles:['manager','agent']},{key:'custom_fields',instanceId:'custom_fields',roles:['manager']}]}]};

test('record page layout repository reads configured layouts for active roles',async()=>{
 const calls=[];
 const pool={async query(sql,params){calls.push([sql,params]);return {rows:[{layout,version:3,updated_at:'2026-12-10T10:00:00Z'}]};}};
 const repository=createRecordPageLayoutRepository(pool);
 const result=await repository.get(agent,'contacts');
 assert.deepEqual(result,{objectKey:'contacts',layout,version:3,updatedAt:'2026-12-10T10:00:00Z'});
 assert.deepEqual(calls[0][1],['contacts']);
});

test('record page layout repository returns null when no override exists',async()=>{
 const repository=createRecordPageLayoutRepository({async query(){return {rows:[]};}});
 assert.equal(await repository.get(agent,'tasks'),null);
});

test('record page layout upsert normalizes and persists manager configuration',async()=>{
 let captured;
 const repository=createRecordPageLayoutRepository({async query(sql,params){captured={sql,params};return {rows:[{layout:JSON.parse(params[1]),version:1,updated_at:'2026-12-10T10:00:00Z'}]};}});
 const result=await repository.upsert(manager,'contacts',layout,0);
 assert.deepEqual(result,{objectKey:'contacts',layout,version:1,updatedAt:'2026-12-10T10:00:00Z'});
 assert.equal(captured.params[0],'contacts');
 assert.equal(captured.params[2],manager.userId);
 assert.match(captured.sql,/ON CONFLICT\(object_metadata_id\) DO UPDATE/);
});

test('record page layout repository rejects agents, unknown widgets and unsafe roles',async()=>{
 const repository=createRecordPageLayoutRepository({async query(){throw new Error('query_must_not_run');}});
 await assert.rejects(()=>repository.upsert(agent,'contacts',layout),{status:403});
 await assert.rejects(()=>repository.upsert(manager,'contacts',{sections:[{key:'overview',label:'Обзор',widgets:[{key:'arbitrary_html',roles:['manager']}]}]},0),{status:422});
 await assert.rejects(()=>repository.upsert(manager,'contacts',{sections:[{key:'overview',label:'Обзор',widgets:[{key:'summary',roles:['owner']}]}]},0),{status:422});
 await assert.rejects(()=>repository.upsert(manager,'contacts',{sections:[{key:'overview',label:'Обзор',widgets:[{key:'custom_fields',roles:['agent']}]}]},0),{status:422});
 await assert.rejects(()=>repository.get(agent,'unknown'),{status:422});
});


test('record page widget catalog is object-scoped and role-aware',()=>{
 const repository=createRecordPageLayoutRepository({async query(){throw new Error('query_must_not_run');}});
 const contacts=repository.listWidgets(agent,'contacts');
 assert.ok(contacts.some(widget=>widget.key==='contact_leads'));
 assert.ok(!contacts.some(widget=>widget.key==='lifecycle'));
 assert.deepEqual(contacts.find(widget=>widget.key==='custom_fields').roles,['manager']);
 assert.throws(()=>repository.listWidgets(agent,'unknown'),{status:422});
});

test('record page layouts reject widgets outside the object catalog',async()=>{
 const repository=createRecordPageLayoutRepository({async query(){throw new Error('query_must_not_run');}});
 await assert.rejects(()=>repository.upsert(manager,'contacts',{sections:[{key:'process',label:'Процесс',widgets:[{key:'lifecycle',roles:['manager']}]}]},0),{status:422});
});


test('record page layout permits repeated widget types with unique instance IDs',async()=>{
 const repository=createRecordPageLayoutRepository({async query(sql,params){return {rows:[{layout:JSON.parse(params[1]),version:1,updated_at:'2026-12-10T10:00:00Z'}]};}});
 const multi={sections:[{key:'analytics',label:'Аналитика',widgets:[
  {key:'lifecycle',instanceId:'lifecycle_30d',roles:['manager','agent']},
  {key:'lifecycle',instanceId:'123e4567-e89b-42d3-a456-426614174000',roles:['manager']}
 ]}]};
 const result=await repository.upsert(manager,'deals',multi,0);
 assert.equal(result.layout.sections[0].widgets.length,2);
 assert.equal(result.layout.sections[0].widgets[0].instanceId,'lifecycle_30d');
 assert.equal(result.layout.sections[0].widgets[1].instanceId,'123e4567-e89b-42d3-a456-426614174000');
 await assert.rejects(()=>repository.upsert(manager,'deals',{sections:[{key:'analytics',label:'Аналитика',widgets:[
  {key:'lifecycle',instanceId:'duplicate_1',roles:['manager']},
  {key:'lifecycle',instanceId:'duplicate_1',roles:['agent']}
 ]}]},0),{status:422});
});


test('record page layout accepts instanceId but rejects unknown widget properties',async()=>{
 const repository=createRecordPageLayoutRepository({async query(_sql,params){return {rows:[{layout:JSON.parse(params[1]),version:1,updated_at:null}]};}});
 const valid={sections:[{key:'overview',label:'Обзор',widgets:[{key:'summary',instanceId:'summary_primary',roles:['manager','agent']}]}]};
 const result=await repository.upsert(manager,'contacts',valid,0);
 assert.equal(result.layout.sections[0].widgets[0].instanceId,'summary_primary');
 const invalidLayout={sections:[{key:'overview',label:'Обзор',widgets:[{key:'summary',instanceId:'summary_primary',roles:['manager'],html:'<script>'}]}]};
 await assert.rejects(()=>repository.upsert(manager,'contacts',invalidLayout,0),{status:422});
});

test('legacy layout entries receive stable widget-key instance IDs',async()=>{
 const repository=createRecordPageLayoutRepository({async query(){return {rows:[{layout:{sections:[{key:'overview',label:'Обзор',widgets:[{key:'summary',roles:['manager','agent']}]}]},version:1,updated_at:null}]};}});
 const result=await repository.get(agent,'contacts');
 assert.equal(result.layout.sections[0].widgets[0].instanceId,'summary');
});
