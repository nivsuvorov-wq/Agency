import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecordPageWidgetConfigRepository } from '../src/record-page-widget-config-repository.mjs';

const manager={userId:'a8b0d1e2-1234-4234-9234-123456789abc',role:'manager',active:true};
const agent={...manager,role:'agent'};

test('widget config returns registry defaults when no instance override exists',async()=>{
 const repository=createRecordPageWidgetConfigRepository({async query(){return {rows:[]};}});
 const result=await repository.get(agent,'deals','lifecycle');
 assert.equal(result.version,0);
 assert.deepEqual(result.config,{periodDays:30,metrics:['stage_changes','time_in_stage']});
 assert.ok(result.fields.some(field=>field.key==='periodDays'));
});

test('manager saves validated widget instance config and increments version in SQL',async()=>{
 let captured;
 const repository=createRecordPageWidgetConfigRepository({async query(sql,params){captured={sql,params};return {rows:[{config:JSON.parse(params[3]),version:2,updated_at:'2026-12-10T10:00:00Z'}]};}});
 const config={periodDays:90,metrics:['conversion']};
 const instanceId='123e4567-e89b-42d3-a456-426614174000';
 const result=await repository.upsert(manager,'deals','lifecycle',config,instanceId,0);
 assert.deepEqual(result.config,config);
 assert.equal(result.version,2);
 assert.equal(captured.params[0],'deals');
 assert.equal(captured.params[1],'lifecycle');
 assert.equal(captured.params[2],instanceId);
 assert.equal(captured.params[3],JSON.stringify(config));
 assert.equal(captured.params[4],manager.userId);
 assert.match(captured.sql,/ON CONFLICT\(object_metadata_id,instance_id\) DO UPDATE/);
});

test('widget config rejects agents, unknown fields, invalid options and unsupported object widgets',async()=>{
 const repository=createRecordPageWidgetConfigRepository({async query(){throw new Error('query_must_not_run');}});
 await assert.rejects(()=>repository.upsert(agent,'deals','lifecycle',{periodDays:90}),{status:403});
 await assert.rejects(()=>repository.upsert(manager,'deals','lifecycle',{periodDays:999},'lifecycle',0),{status:422});
 await assert.rejects(()=>repository.upsert(manager,'deals','lifecycle',{periodDays:30,arbitraryHtml:'<script>'},'lifecycle',0),{status:422});
 await assert.rejects(()=>repository.get(agent,'contacts','lifecycle'),{status:422});
 await assert.rejects(()=>repository.get(agent,'deals','lifecycle','bad id'),{status:422});
});
