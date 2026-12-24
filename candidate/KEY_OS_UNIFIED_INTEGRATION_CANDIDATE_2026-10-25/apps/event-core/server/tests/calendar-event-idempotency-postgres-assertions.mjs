import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createCrmCalendarEventRepository } from '../src/crm-calendar-event-repository.mjs';

export async function assertCalendarEventCommandIdempotency(client,pool){
 const agentId=randomUUID(),managerId=randomUUID(),contactId=randomUUID(),leadId=randomUUID();
 const email=`calendar-idempotency-${randomUUID()}@example.test`;
 await client.query(
  `INSERT INTO key_users(id,email,display_name,role) VALUES($1,$2,'Calendar Idempotency Agent','agent'),($3,$4,'Calendar Idempotency Manager','manager')`,
  [agentId,email,managerId,`calendar-manager-${randomUUID()}@example.test`]);
 await client.query(
  `INSERT INTO key_contacts(id,name,phone,email) VALUES($1,'Calendar Idempotency Contact',$2,$3)`,
  [contactId,'+7 999 '+randomUUID().replace(/\D/g,'').slice(0,7).padStart(7,'0'),email]);
 await client.query(
  `INSERT INTO key_leads(lead_id,contact_id,provider,submission_id,received_at,request_type,source,channel,responsible_user_id)
   VALUES($1,$2,'calendar-idempotency-test',$3,now(),'purchase','test','calendar',$4)`,
  [leadId,contactId,`submission-${randomUUID()}`,agentId]);

 const repository=createCrmCalendarEventRepository(pool);
 const agent={userId:agentId,role:'agent',active:true};
 const manager={userId:managerId,role:'manager',active:true};
 const startsAt=new Date(Date.now()+48*3600000).toISOString();
 const endsAt=new Date(Date.parse(startsAt)+60*60000).toISOString();
 const requestId=`calendar-create-${randomUUID()}`;
 const createInput={leadId,startsAt,endsAt,title:'Idempotent calendar meeting',description:'',location:'',attendeeIds:[],eventPurpose:'meeting',propertyIds:[],requestId};

 const concurrentCreates=await Promise.all([
  repository.create(agent,createInput),
  repository.create(agent,createInput)
 ]);
 assert.equal(concurrentCreates[0].id,concurrentCreates[1].id,'concurrent same-key create must return the same event');
 assert.equal(concurrentCreates.filter(item=>item.duplicate===true).length,1,'one concurrent caller must observe a replay');
 const eventId=concurrentCreates[0].id;
 const ledger=await client.query(
  'SELECT resource_id,payload_hash,result FROM key_calendar_event_command_idempotency WHERE actor_id=$1::uuid AND request_id=$2',
  [agentId,requestId]);
 assert.equal(ledger.rowCount,1);
 assert.equal(ledger.rows[0].resource_id,eventId);
 assert.equal(ledger.rows[0].result.id,eventId);
 await assert.rejects(
  client.query('UPDATE key_calendar_event_command_idempotency SET payload_hash=$3 WHERE actor_id=$1::uuid AND request_id=$2',[agentId,requestId,'0'.repeat(64)]),
  error=>error?.message==='calendar_event_command_idempotency_is_immutable',
  'calendar command replay records must reject updates');
 await assert.rejects(
  client.query('DELETE FROM key_calendar_event_command_idempotency WHERE actor_id=$1::uuid AND request_id=$2',[agentId,requestId]),
  error=>error?.message==='calendar_event_command_idempotency_is_immutable',
  'calendar command replay records must reject deletes');
 const createAudit=await client.query(
  `SELECT count(*)::int AS n FROM key_audit_events WHERE actor_id=$1::uuid AND request_id=$2 AND entity_id=$3::uuid`,
  [agentId,requestId,eventId]);
 assert.equal(createAudit.rows[0].n,1);
 const reminders=await client.query(
  `SELECT count(*)::int AS n FROM key_background_jobs WHERE correlation_id=$1::uuid AND job_type='calendar.meeting_reminder.v1'`,
  [eventId]);
 assert.equal(reminders.rows[0].n,0,'reminders are disabled by default until delivery acceptance');

 await assert.rejects(
  repository.create(agent,{...createInput,title:'Changed payload, same key'}),
  error=>error?.status===409&&error?.message==='calendar_event_idempotency_conflict',
  'same actor/key with changed create payload must conflict');

 const managerReplayKey=requestId;
 const managerCreate=await repository.create(manager,{...createInput,title:createInput.title,requestId:managerReplayKey});
 assert.notEqual(managerCreate.id,eventId,'same request ID from another actor must not replay the agent event');

 const updateRequestId=`calendar-update-${randomUUID()}`;
 const updateInput={expectedVersion:1,title:'Updated calendar meeting',requestId:updateRequestId};
 const concurrentUpdates=await Promise.all([
  repository.update(agent,eventId,updateInput),
  repository.update(agent,eventId,updateInput)
 ]);
 assert.equal(concurrentUpdates[0].version,2);
 assert.equal(concurrentUpdates[1].version,2,'same-key update replay must return original version');
 assert.equal(concurrentUpdates.filter(item=>item.duplicate===true).length,1);
 await assert.rejects(
  repository.update(agent,eventId,{...updateInput,title:'Changed update payload'}),
  error=>error?.status===409&&error?.message==='calendar_event_idempotency_conflict',
  'same actor/key with changed update payload must conflict');
 const updated=await client.query('SELECT version,title FROM key_calendar_events WHERE id=$1::uuid',[eventId]);
 assert.equal(updated.rows[0].version,2,'same-key update replay must not increment the version twice');
 assert.equal(updated.rows[0].title,'Updated calendar meeting');
 const updateAudit=await client.query(
  `SELECT count(*)::int AS n FROM key_audit_events WHERE actor_id=$1::uuid AND request_id=$2 AND entity_id=$3::uuid`,
  [agentId,updateRequestId,eventId]);
 assert.equal(updateAudit.rows[0].n,1);

 const developerId=randomUUID(),projectId=randomUUID(),propertyId=randomUUID();
 await client.query('INSERT INTO key_developers(id,name,created_by) VALUES($1,$2,$3)',[developerId,`Calendar Idempotency Developer ${randomUUID()}`,agentId]);
 await client.query('INSERT INTO key_projects(id,developer_id,name,city,created_by) VALUES($1,$2,$3,\'Воронеж\',$4)',[projectId,developerId,`Calendar Idempotency Project ${randomUUID()}`,agentId]);
 await client.query(`INSERT INTO key_properties(id,project_id,unit_number,external_availability,availability_checked_at,created_by) VALUES($1,$2,$3,'available',now(),$4)`,[propertyId,projectId,'CI-101',agentId]);
 const showingStart=new Date(Date.now()-3*3600000).toISOString();
 const showingEnd=new Date(Date.now()-2*3600000).toISOString();
 const showingRequestId=`calendar-showing-create-${randomUUID()}`;
 const showing=await repository.create(agent,{
  leadId,startsAt:showingStart,endsAt:showingEnd,title:'Idempotent completed showing',description:'',location:'',
  attendeeIds:[],eventPurpose:'showing',propertyIds:[propertyId],requestId:showingRequestId
 });
 const completeRequestId=`calendar-showing-complete-${randomUUID()}`;
 await repository.update(agent,showing.id,{status:'completed',expectedVersion:1,requestId:completeRequestId});
 const attendanceRequestId=`calendar-attendance-${randomUUID()}`;
 const attendanceInput={expectedVersion:2,attendanceResult:'held',requestId:attendanceRequestId};
 const attendanceResults=await Promise.all([
  repository.recordAttendance(agent,showing.id,attendanceInput),
  repository.recordAttendance(agent,showing.id,attendanceInput)
 ]);
 assert.equal(attendanceResults[0].version,3);
 assert.equal(attendanceResults[1].version,3,'attendance retry must replay the original version');
 assert.equal(attendanceResults.filter(item=>item.duplicate===true).length,1);
 await assert.rejects(
  repository.recordAttendance(agent,showing.id,{...attendanceInput,attendanceResult:'buyer_no_show',correctionReason:'changed command'}),
  error=>error?.status===409&&error?.message==='calendar_event_idempotency_conflict');
 const attendanceAudit=await client.query(
  `SELECT count(*)::int AS n FROM key_audit_events WHERE actor_id=$1::uuid AND request_id=$2 AND entity_id=$3::uuid`,
  [agentId,attendanceRequestId,showing.id]);
 assert.equal(attendanceAudit.rows[0].n,1,'attendance replay must not duplicate audit');

 const responseRequestId=`calendar-response-${randomUUID()}`;
 const responseInput={response:'accepted',requestId:responseRequestId};
 const responseResults=await Promise.all([
  repository.respond(agent,eventId,responseInput),
  repository.respond(agent,eventId,responseInput)
 ]);
 assert.equal(responseResults[0].changed,true);
 assert.equal(responseResults[1].changed,true,'response replay must return the original changed result');
 assert.equal(responseResults.filter(item=>item.duplicate===true).length,1);
 await assert.rejects(
  repository.respond(agent,eventId,{...responseInput,response:'declined'}),
  error=>error?.status===409&&error?.message==='calendar_event_idempotency_conflict');
 const responseAudit=await client.query(
  `SELECT count(*)::int AS n FROM key_audit_events WHERE actor_id=$1::uuid AND request_id=$2 AND entity_id=$3::uuid`,
  [agentId,responseRequestId,eventId]);
 assert.equal(responseAudit.rows[0].n,1,'response replay must not duplicate audit');

 const beforeRollback=await client.query(`SELECT
  (SELECT count(*)::int FROM key_calendar_events) AS events,
  (SELECT count(*)::int FROM key_audit_events) AS audits,
  (SELECT count(*)::int FROM key_background_jobs) AS jobs`);
 const functionName='fail_calendar_command_idempotency_'+randomUUID().replaceAll('-','');
 const triggerName='fail_calendar_command_idempotency_trigger';
 await client.query(`CREATE FUNCTION ${functionName}() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
   IF NEW.request_id LIKE 'calendar-rollback-%' THEN
    RAISE EXCEPTION 'injected_calendar_idempotency_failure';
   END IF;
   RETURN NEW;
  END;
 $$`);
 try{
  await client.query(`CREATE TRIGGER ${triggerName} BEFORE INSERT ON key_calendar_event_command_idempotency
   FOR EACH ROW EXECUTE FUNCTION ${functionName}()`);
  const rollbackCreate={...createInput,title:'Calendar atomic create rollback probe',requestId:`calendar-rollback-create-${randomUUID()}`};
  await assert.rejects(repository.create(agent,rollbackCreate),/injected_calendar_idempotency_failure/);
  await assert.rejects(repository.update(agent,eventId,{expectedVersion:2,title:'Calendar atomic update rollback probe',requestId:`calendar-rollback-update-${randomUUID()}`}),/injected_calendar_idempotency_failure/);
  await assert.rejects(repository.recordAttendance(manager,showing.id,{expectedVersion:3,attendanceResult:'buyer_no_show',correctionReason:'Atomic rollback verification',requestId:`calendar-rollback-attendance-${randomUUID()}`}),/injected_calendar_idempotency_failure/);
  await assert.rejects(repository.respond(agent,eventId,{response:'declined',requestId:`calendar-rollback-response-${randomUUID()}`}),/injected_calendar_idempotency_failure/);
  const afterRollback=await client.query(`SELECT
   (SELECT count(*)::int FROM key_calendar_events) AS events,
   (SELECT count(*)::int FROM key_audit_events) AS audits,
   (SELECT count(*)::int FROM key_background_jobs) AS jobs`);
  assert.deepEqual(afterRollback.rows[0],beforeRollback.rows[0],
   'event, attendee response, audit and reminders must all roll back when a replay record cannot commit');
  const rollbackStates=await client.query(`SELECT
   (SELECT version FROM key_calendar_events WHERE id=$1::uuid) AS meeting_version,
   (SELECT attendance_result FROM key_calendar_events WHERE id=$2::uuid) AS showing_attendance,
   (SELECT response FROM key_calendar_event_attendees WHERE event_id=$1::uuid AND user_id=$3::uuid) AS attendee_response`,
   [eventId,showing.id,agentId]);
  assert.equal(rollbackStates.rows[0].meeting_version,2);
  assert.equal(rollbackStates.rows[0].showing_attendance,'held');
  assert.equal(rollbackStates.rows[0].attendee_response,'accepted');
 }finally{
  await client.query(`DROP TRIGGER IF EXISTS ${triggerName} ON key_calendar_event_command_idempotency`);
  await client.query(`DROP FUNCTION IF EXISTS ${functionName}()`);
 }

 return {eventId,createRequestId:requestId,updateRequestId,attendanceRequestId,responseRequestId,concurrentCreateReplays:1,concurrentUpdateReplays:1,concurrentAttendanceReplays:1,concurrentResponseReplays:1,rollbackAtomicity:true};
}
