import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createCrmShowingFeedbackRepository } from '../src/crm-showing-feedback-repository.mjs';
import { createBuyerMatchingRepository } from '../src/buyer-matching-repository.mjs';

export async function assertCrmShowingFeedback(client,pool){
 const actorId=randomUUID(),contactId=randomUUID(),leadId=randomUUID(),eventId=randomUUID();
 const propertyA=randomUUID(),propertyB=randomUUID(),propertyUnlinked=randomUUID(),developerId=randomUUID(),projectId=randomUUID();
 const email=`showing-feedback-${randomUUID()}@example.test`;
 await client.query(
  `INSERT INTO key_users(id,email,display_name,role) VALUES($1,$2,'Showing Feedback Agent','agent')`,
  [actorId,email]);
 await client.query(
  `INSERT INTO key_contacts(id,name,phone,email) VALUES($1,'Showing Feedback Contact',$2,$3)`,
  [contactId,'+7 999 '+randomUUID().replace(/\D/g,'').slice(0,7).padStart(7,'0'),email]);
 await client.query(
  `INSERT INTO key_leads(lead_id,contact_id,provider,submission_id,received_at,source,channel)
   VALUES($1,$2,'showing-feedback-test',$3,now(),'test','calendar')`,
  [leadId,contactId,`submission-${randomUUID()}`]);
 await client.query('UPDATE key_leads SET responsible_user_id=$2 WHERE lead_id=$1',[leadId,actorId]);
 await client.query(
  `INSERT INTO key_developers(id,name,created_by) VALUES($1,$2,$3)`,
  [developerId,`Feedback Developer ${randomUUID()}`,actorId]);
 await client.query(
  `INSERT INTO key_projects(id,developer_id,name,city,created_by) VALUES($1,$2,$3,'Воронеж',$4)`,
  [projectId,developerId,`Feedback Project ${randomUUID()}`,actorId]);
 for(const [id,unit] of [[propertyA,'A-101'],[propertyB,'B-202'],[propertyUnlinked,'C-303']]){
  await client.query(
   `INSERT INTO key_properties(id,project_id,unit_number,created_by) VALUES($1,$2,$3,$4)`,
   [id,projectId,unit,actorId]);
 }
 await client.query(
  `INSERT INTO key_calendar_events(id,lead_id,contact_id,title,starts_at,ends_at,status,created_by,updated_by,
      event_purpose,responsible_agent_id,attendance_result)
   VALUES($1,$2,$3,'Buyer property showing',now()-interval '2 hours',now()-interval '1 hour','completed',$4,$4,
      'showing',$4,'held')`,
  [eventId,leadId,contactId,actorId]);
 for(const propertyId of [propertyA,propertyB]){
  await client.query(
   `INSERT INTO key_calendar_event_properties(event_id,property_id,linked_by) VALUES($1,$2,$3)`,
   [eventId,propertyId,actorId]);
 }
 const repository=createCrmShowingFeedbackRepository(pool);
 const principal={userId:actorId,role:'agent',active:true};
 const first=await repository.record(principal,leadId,eventId,propertyA,{
  reaction:'interested',notes:'Подходит планировка',idempotencyKey:'property-a-v1'
 });
 const second=await repository.record(principal,leadId,eventId,propertyB,{
  reaction:'not_interested',notes:'Не подходит этаж',idempotencyKey:'property-b-v1'
 });
 assert.equal(first.version,1);assert.equal(second.version,1);
 assert.equal((await repository.record(principal,leadId,eventId,propertyA,{
  reaction:'interested',notes:'Подходит планировка',idempotencyKey:'property-a-v1'
 })).duplicate,true,'exact request replay must be idempotent');
 await assert.rejects(repository.record(principal,leadId,eventId,propertyA,{
  reaction:'considering',notes:'Подходит планировка',idempotencyKey:'property-a-v1'
 }),e=>e.status===409,'reusing an idempotency key with changed payload must conflict');
 const correction=await repository.record(principal,leadId,eventId,propertyA,{
  reaction:'considering',notes:'Нужны дополнительные документы',
  correctionReason:'Первоначальная реакция была записана неверно',idempotencyKey:'property-a-v2'
 });
 assert.equal(correction.version,2);

 // A second held showing for the same lead/property must appear after the first
 // showing's immutable versions in the buyer workspace history.
 const secondEventId=randomUUID();
 await client.query(
  `INSERT INTO key_calendar_events(id,lead_id,contact_id,title,starts_at,ends_at,status,created_by,updated_by,
      event_purpose,responsible_agent_id,attendance_result)
   VALUES($1,$2,$3,'Second buyer property showing',now()-interval '30 minutes',now()-interval '15 minutes','completed',$4,$4,
      'showing',$4,'held')`,
  [secondEventId,leadId,contactId,actorId]);
 await client.query(
  `INSERT INTO key_calendar_event_properties(event_id,property_id,linked_by) VALUES($1,$2,$3)`,
  [secondEventId,propertyA,actorId]);
 await repository.record(principal,leadId,secondEventId,propertyA,{
  reaction:'interested',notes:'Повторный показ подтверждён',idempotencyKey:'property-a-second-showing'
 });

 // A different lead may show the same canonical property, but its feedback
 // must never leak into this lead's buyer shortlist history.
 const otherLeadId=randomUUID(),otherEventId=randomUUID();
 await client.query(
  `INSERT INTO key_leads(lead_id,contact_id,provider,submission_id,received_at,responsible_user_id)
   VALUES($1,$2,'showing-feedback-other-lead',$3,now(),$4)`,
  [otherLeadId,contactId,`other-${randomUUID()}`,actorId]);
 await client.query(
  `INSERT INTO key_calendar_events(id,lead_id,contact_id,title,starts_at,ends_at,status,created_by,updated_by,
      event_purpose,responsible_agent_id,attendance_result)
   VALUES($1,$2,$3,'Other lead showing',now()-interval '10 minutes',now()-interval '5 minutes','completed',$4,$4,
      'showing',$4,'held')`,
  [otherEventId,otherLeadId,contactId,actorId]);
 await client.query(
  `INSERT INTO key_calendar_event_properties(event_id,property_id,linked_by) VALUES($1,$2,$3)`,
  [otherEventId,propertyA,actorId]);
 await repository.record(principal,otherLeadId,otherEventId,propertyA,{
  reaction:'not_interested',notes:'Private to other lead',idempotencyKey:'other-lead-property-a'
 });

 const buyerRepository=createBuyerMatchingRepository(pool);
 await client.query(
  `INSERT INTO key_buyer_requirements(lead_id,created_by,updated_by)
   VALUES($1,$2,$2)`,[leadId,actorId]);
 await buyerRepository.addProperty(principal,leadId,propertyA);
 await buyerRepository.addProperty(principal,leadId,propertyB);
 const buyerView=await buyerRepository.get(principal,leadId);
 const buyerPropertyA=buyerView.items.find(item=>item.property_id===propertyA);
 assert.equal(buyerPropertyA.latest_buyer_reaction,'interested');
 assert.equal(buyerPropertyA.buyer_feedback_history.length,3);
 assert.deepEqual(
  buyerPropertyA.buyer_feedback_history.map(entry=>[entry.eventId,entry.version,entry.reaction]),
  [[eventId,1,'interested'],[eventId,2,'considering'],[secondEventId,1,'interested']],
  'buyer history must be chronological, retain correction versions and exclude feedback from another lead'
 );
 assert.ok(buyerPropertyA.buyer_feedback_history.every(entry=>
  !('notes' in entry)&&!('correctionReason' in entry)&&!('actorId' in entry)
 ),'buyer workspace projection must omit free-text notes, correction rationale and actor identifiers');
 const buyerPropertyB=buyerView.items.find(item=>item.property_id===propertyB);
 assert.equal(buyerPropertyB.buyer_feedback_history.length,1);
 assert.equal(buyerPropertyB.buyer_feedback_history[0].eventId,eventId);
 const listed=await repository.list(principal,eventId);
 const propertyAHistory=listed.items.find(item=>item.property_id===propertyA).feedback_history;
 assert.equal(propertyAHistory.length,2,'GET projection must expose every immutable feedback version');
 assert.deepEqual(propertyAHistory.map(item=>item.version),[2,1],'history must be newest-first');
 assert.equal(propertyAHistory[0].reaction,'considering');
 assert.equal(propertyAHistory[1].reaction,'interested');
 assert.equal(propertyAHistory[0].correctionReason,'Первоначальная реакция была записана неверно');
 await assert.rejects(repository.record(principal,leadId,eventId,propertyA,{
  reaction:'interested',notes:'Подходит планировка',idempotencyKey:'property-a-v3'
 }),e=>e.message==='property_feedback_correction_reason_required');
 await assert.rejects(repository.record(principal,leadId,eventId,propertyUnlinked,{
  reaction:'interested',notes:'',idempotencyKey:'property-unlinked'
 }),e=>e.message==='property_not_linked_to_showing');
 await assert.rejects(repository.record(principal,randomUUID(),eventId,propertyA,{
  reaction:'interested',notes:'',idempotencyKey:'wrong-lead'
 }),e=>e.status===403);
 const versions=await client.query(
  `SELECT property_id,version,reaction,correction_reason FROM key_calendar_event_property_feedback
   WHERE event_id=$1 ORDER BY property_id,version`,[eventId]);
 assert.equal(versions.rowCount,3);
 assert.deepEqual(versions.rows.filter(row=>row.property_id===propertyA).map(row=>row.version),[1,2]);
 assert.equal(versions.rows.find(row=>row.property_id===propertyB).reaction,'not_interested');
 const outbox=await client.query(
  `SELECT event_type,entity_type FROM key_workflow_trigger_outbox
   WHERE entity_id IN (SELECT id FROM key_calendar_event_property_feedback WHERE event_id=$1)
   ORDER BY event_type,entity_id`,[eventId]);
 assert.equal(outbox.rowCount,3,'each feedback version must append a workflow outbox event');
 assert.equal(outbox.rows.filter(row=>row.event_type==='calendar_event.property_feedback_recorded').length,2);
 assert.equal(outbox.rows.filter(row=>row.event_type==='calendar_event.property_feedback_corrected').length,1);
 assert.ok(outbox.rows.every(row=>row.entity_type==='calendar_event_property_feedback'));
 await assert.rejects(client.query(
  `UPDATE key_calendar_events SET attendance_result='buyer_no_show' WHERE id=$1`,[eventId]),
  e=>e.code==='23514','database guard must preserve held attendance after property feedback');
 await assert.rejects(client.query(
  `UPDATE key_calendar_events SET attendance_result=NULL WHERE id=$1`,[eventId]),
  e=>e.code==='23514','database guard must reject clearing attendance after property feedback');
 await assert.rejects(client.query(
  `UPDATE key_calendar_events SET ends_at=now()+interval '1 day' WHERE id=$1`,[eventId]),
  e=>e.code==='23514','database guard must preserve the ended showing window after property feedback');
 await assert.rejects(client.query(
  `UPDATE key_calendar_events SET responsible_agent_id=$2 WHERE id=$1`,[eventId,randomUUID()]),
  e=>e.code==='23514','database guard must preserve responsible-agent attribution after property feedback');
 const firstId=(await client.query(
  `SELECT id FROM key_calendar_event_property_feedback WHERE event_id=$1 AND property_id=$2 AND version=1`,
  [eventId,propertyA])).rows[0].id;
 await assert.rejects(client.query(
  `UPDATE key_calendar_event_property_feedback SET notes='tampered' WHERE id=$1`,[firstId]),
  e=>e.code==='55000','feedback history must reject updates');
 await assert.rejects(client.query(
  `DELETE FROM key_calendar_event_property_feedback WHERE id=$1`,[firstId]),
  e=>e.code==='55000','feedback history must reject deletes');

 const noShowEvent=randomUUID();
 await client.query(
  `INSERT INTO key_calendar_events(id,lead_id,contact_id,title,starts_at,ends_at,status,created_by,updated_by,
      event_purpose,responsible_agent_id,attendance_result)
   VALUES($1,$2,$3,'No-show test',now()-interval '2 hours',now()-interval '1 hour','completed',$4,$4,
      'showing',$4,'buyer_no_show')`,
  [noShowEvent,leadId,contactId,actorId]);
 await client.query(
  `INSERT INTO key_calendar_event_properties(event_id,property_id,linked_by) VALUES($1,$2,$3)`,
  [noShowEvent,propertyUnlinked,actorId]);
 await assert.rejects(client.query(
  `INSERT INTO key_calendar_event_property_feedback(event_id,property_id,version,actor_id,reaction,notes,idempotency_key)
   VALUES($1,$2,1,$3,'interested','','direct-invalid-held-state')`,
  [noShowEvent,propertyUnlinked,actorId]),
  e=>e.code==='23514','database trigger must reject feedback for a no-show');
 return {eventId,leadId,propertyIds:[propertyA,propertyB],feedbackVersions:versions.rowCount,outboxEvents:outbox.rowCount};
}
