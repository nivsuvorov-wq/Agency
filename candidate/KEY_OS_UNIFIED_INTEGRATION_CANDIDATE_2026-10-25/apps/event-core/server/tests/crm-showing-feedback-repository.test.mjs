import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmShowingFeedbackRepository } from '../src/crm-showing-feedback-repository.mjs';

const actorId='b8b0d1e2-1234-4234-9234-123456789abc';
const leadId='c8b0d1e2-1234-4234-9234-123456789abc';
const eventId='d8b0d1e2-1234-4234-9234-123456789abc';
const propertyId='e8b0d1e2-1234-4234-9234-123456789abc';
const principal={userId:actorId,role:'agent',active:true};
const base={reaction:'interested',notes:'Планировка подходит',idempotencyKey:'feedback-001'};

function mockPool({event={},linked=true}={}){
 const state={history:[],requests:new Map(),audits:[],calls:[],commits:0,rollbacks:0};
 const showing={id:eventId,lead_id:leadId,event_purpose:'showing',status:'completed',attendance_result:'held',responsible_agent_id:actorId,window_ended:true,...event};
 const client={async query(sql,values=[]){
  const q=String(sql);state.calls.push({sql:q,values});
  if(['BEGIN','COMMIT','ROLLBACK'].includes(q)){if(q==='COMMIT')state.commits++;if(q==='ROLLBACK')state.rollbacks++;return {rowCount:null,rows:[]};}
  if(q.includes('pg_advisory_xact_lock'))return {rowCount:1,rows:[]};
  if(q.includes('FROM key_calendar_events')&&q.includes('FOR UPDATE'))return {rowCount:1,rows:[showing]};
  if(q.includes('FROM key_calendar_event_properties')&&q.includes('FOR SHARE'))return {rowCount:linked?1:0,rows:linked?[{event_id:eventId,property_id:propertyId}]:[]};
  if(q.includes('FROM key_calendar_event_property_feedback')&&q.includes('WHERE actor_id=$1::uuid AND idempotency_key=$2')){
   const prior=state.requests.get(values[1]);return {rowCount:prior?1:0,rows:prior?[prior]:[]};
  }
  if(q.includes('FROM key_calendar_event_property_feedback')&&q.includes('ORDER BY version DESC LIMIT 1 FOR UPDATE')){
   const prior=state.history.at(-1);return {rowCount:prior?1:0,rows:prior?[prior]:[]};
  }
  if(q.includes('INSERT INTO key_calendar_event_property_feedback')){
   const row={id:state.history.length===0?'f8b0d1e2-1234-4234-9234-123456789abc':'f9b0d1e2-1234-4234-9234-123456789abc',event_id:eventId,property_id:propertyId,version:values[2],reaction:values[4],notes:values[5],correction_reason:values[6],actor_id:values[3],idempotency_key:values[7]};
   state.history.push(row);state.requests.set(row.idempotency_key,row);return {rowCount:1,rows:[{id:row.id,version:row.version,reaction:row.reaction}]};
  }
  if(q.includes('INSERT INTO key_audit_events')){
   const row={id:String(state.audits.length+1),event_type:values[1],entity_type:'calendar_event_property_feedback',entity_id:values[2],occurred_at:new Date('2026-12-11T12:00:00Z'),after_state:JSON.parse(values[4])};
   state.audits.push(row);return {rowCount:1,rows:[row]};
  }
  throw new Error('Unexpected SQL: '+q);
 },release(){}};
 return {state,
  async query(sql,values=[]){
   const q=String(sql);state.calls.push({sql:q,values});
   if(q.includes('FROM key_calendar_events WHERE id=$1::uuid'))return {rowCount:1,rows:[{id:eventId,lead_id:leadId,event_purpose:'showing',status:'completed',attendance_result:'held',responsible_agent_id:actorId,has_event_summary:true}]};
   if(q.includes('FROM key_calendar_event_properties ep'))return {rowCount:0,rows:[]};
   throw new Error('Unexpected pool SQL: '+q);
  },
  async connect(){return client;}
 };
}

test('records independent per-property feedback and an immutable audit occurrence',async()=>{
 const pool=mockPool(),repo=createCrmShowingFeedbackRepository(pool);
 const result=await repo.record(principal,leadId,eventId,propertyId,base);
 assert.equal(result.version,1);assert.equal(result.reaction,'interested');assert.equal(result.duplicate,false);
 assert.equal(pool.state.history.length,1);assert.equal(pool.state.audits[0].event_type,'calendar_event.property_feedback_recorded');
 assert.equal(pool.state.calls.some(x=>x.sql.includes('INSERT INTO key_workflow_trigger_outbox')),false);
 assert.equal(pool.state.commits,1);
});

test('same idempotency key and payload is a replay; changed payload conflicts',async()=>{
 const pool=mockPool(),repo=createCrmShowingFeedbackRepository(pool);
 const first=await repo.record(principal,leadId,eventId,propertyId,base);
 const replay=await repo.record(principal,leadId,eventId,propertyId,base);
 assert.equal(replay.duplicate,true);assert.equal(replay.id,first.id);
 await assert.rejects(repo.record(principal,leadId,eventId,propertyId,{...base,reaction:'considering'}),e=>e.message==='idempotency_key_reused_with_different_payload');
 assert.equal(pool.state.history.length,1);
});

test('correction appends a new version and requires an explicit reason',async()=>{
 const pool=mockPool(),repo=createCrmShowingFeedbackRepository(pool);
 await repo.record(principal,leadId,eventId,propertyId,base);
 await assert.rejects(repo.record(principal,leadId,eventId,propertyId,{...base,idempotencyKey:'feedback-002',reaction:'considering'}),e=>e.message==='property_feedback_correction_reason_required');
 const corrected=await repo.record(principal,leadId,eventId,propertyId,{...base,idempotencyKey:'feedback-003',reaction:'considering',correctionReason:'Агент неверно записал первоначальный ответ'});
 assert.equal(corrected.version,2);
 assert.equal(pool.state.history.length,2);
 assert.equal(pool.state.audits[1].event_type,'calendar_event.property_feedback_corrected');
});

test('rejects a property not linked to the showing before writes',async()=>{
 const pool=mockPool({linked:false}),repo=createCrmShowingFeedbackRepository(pool);
 await assert.rejects(repo.record(principal,leadId,eventId,propertyId,base),e=>e.message==='property_not_linked_to_showing');
 assert.equal(pool.state.history.length,0);assert.equal(pool.state.audits.length,0);
});

test('rejects feedback unless the same responsible agent records a completed held showing',async()=>{
 for(const [event,expected] of [
  [{status:'scheduled'},'showing_not_completed'],
  [{attendance_result:'buyer_no_show'},'showing_not_held'],
  [{responsible_agent_id:'a8b0d1e2-1234-4234-9234-123456789abc'},'forbidden'],
  [{window_ended:false},'showing_window_not_ended'],
  [{lead_id:'a8b0d1e2-1234-4234-9234-123456789abc'},'forbidden']
 ]){
  const pool=mockPool({event}),repo=createCrmShowingFeedbackRepository(pool);
  await assert.rejects(repo.record(principal,leadId,eventId,propertyId,base),e=>e.message===expected);
  assert.equal(pool.state.history.length,0);
 }
});

test('manager can read agency-wide showing feedback but cannot author agent feedback',async()=>{
 const pool=mockPool(),repo=createCrmShowingFeedbackRepository(pool);
 const manager={userId:'a8b0d1e2-1234-4234-9234-123456789abc',role:'manager',active:true};
 const result=await repo.list(manager,eventId);
 assert.equal(result.eventId,eventId);
 assert.deepEqual(result.items,[]);
 await assert.rejects(repo.record(manager,leadId,eventId,propertyId,base),e=>e.message==='forbidden');
 assert.equal(pool.state.history.length,0);
});
