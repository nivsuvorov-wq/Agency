import { createHash } from 'node:crypto';
import { createBackgroundJobRepository } from './background-job-repository.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code||'invalid_calendar_event'),{status:400});
const notFound=()=>Object.assign(new Error('not_found'),{status:404});
const conflict=code=>Object.assign(new Error(code),{status:409});
function principalOk(p){if(!p||p.active!==true||!['agent','manager'].includes(p.role)||!UUID.test(p.userId||''))throw denied();}
function iso(v,key){const d=new Date(v);if(!v||Number.isNaN(d.getTime()))throw invalid('invalid_'+key);return d.toISOString();}
function text(v,key,max,required=false){if(typeof v!=='string'||v.trim().length>max||(required&&!v.trim()))throw invalid('invalid_'+key);return v.trim();}
function attendees(v){if(v==null)return [];if(!Array.isArray(v)||v.length>20||v.some(x=>!UUID.test(x))||new Set(v).size!==v.length)throw invalid('invalid_attendees');return v;}
function propertyIds(v){if(v==null)return [];if(!Array.isArray(v)||v.length>20||v.some(x=>!UUID.test(x))||new Set(v).size!==v.length)throw invalid('invalid_property_ids');return v;}
function validRequestId(value,code='invalid_request_id'){
 if(typeof value!=='string'||!value.trim()||value.trim().length>200)throw invalid(code);
 return value.trim();
}
function stableStringify(value){
 if(Array.isArray(value))return '['+value.map(stableStringify).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+stableStringify(value[key])).join(',')+'}';
 return JSON.stringify(value);
}
function commandPayloadHash(value){return createHash('sha256').update(stableStringify(value)).digest('hex');}
function commandFields(input){
 const fields={};
 for(const key of Object.keys(input).filter(key=>key!=='requestId').sort()){
  const value=input[key];
  fields[key]=(key==='attendeeIds'||key==='propertyIds')&&Array.isArray(value)?[...value].sort():value;
 }
 return fields;
}
async function findPriorCommand(client,principal,requestId,commandType,payloadHash,eventId=null){
 const q=await client.query('SELECT command_type,payload_hash,event_id,result FROM key_calendar_event_command_idempotency WHERE actor_id=$1::uuid AND request_id=$2 FOR UPDATE',[principal.userId,requestId]);
 if(!q.rowCount)return null;
 const row=q.rows[0];
 if(row.command_type!==commandType||row.payload_hash!==payloadHash||(eventId&&row.event_id!==eventId))throw conflict('calendar_event_idempotency_conflict');
 return row.result;
}
async function storeCommandResult(client,principal,requestId,commandType,eventId,payloadHash,result){
 await client.query('INSERT INTO key_calendar_event_command_idempotency(actor_id,request_id,command_type,event_id,payload_hash,result) VALUES($1::uuid,$2,$3,$4::uuid,$5,$6::jsonb)',
  [principal.userId,requestId,commandType,eventId,payloadHash,JSON.stringify(result)]);
}
async function validateEventProperties(client,ids){
 if(!ids.length)return;
 const valid=await client.query(`SELECT p.id FROM key_properties p JOIN key_projects pr ON pr.id=p.project_id JOIN key_developers d ON d.id=pr.developer_id WHERE p.id=ANY($1::uuid[]) AND p.external_availability='available' AND pr.status IN ('active','completed') AND d.status='active' FOR SHARE OF p,pr,d`,[ids]);
 if(valid.rowCount!==ids.length)throw invalid('unknown_or_unavailable_property');
}
async function syncEventProperties(client,eventId,ids,actorId){
 await client.query(`UPDATE key_calendar_event_properties SET removed_at=now() WHERE event_id=$1::uuid AND removed_at IS NULL AND NOT (property_id=ANY($2::uuid[]))`,[eventId,ids]);
 for(const id of ids)await client.query(`INSERT INTO key_calendar_event_properties(event_id,property_id,linked_by) VALUES($1::uuid,$2::uuid,$3::uuid) ON CONFLICT(event_id,property_id) DO UPDATE SET removed_at=NULL,linked_by=EXCLUDED.linked_by`,[eventId,id,actorId]);
}
async function readEventProperties(db,eventId){
 const r=await db.query(`SELECT p.id,p.project_id,pr.name AS project_name,p.unit_number,p.building,p.section,p.external_availability AS status
  FROM key_calendar_event_properties ep JOIN key_properties p ON p.id=ep.property_id
  JOIN key_projects pr ON pr.id=p.project_id WHERE ep.event_id=$1::uuid AND ep.removed_at IS NULL ORDER BY pr.name,p.unit_number,p.id`,[eventId]);
 return r.rows;
}
export function createCrmCalendarEventRepository(pool,{scheduleReminders=false}={}){
 const backgroundJobs=createBackgroundJobRepository(pool);
 async function enqueueMeetingReminders(client,event,recipientIds){
  if(!scheduleReminders||event.status!=='scheduled')return 0;
  let count=0;
  for(const recipientId of recipientIds){
   for(const reminderOffsetHours of [24,1]){
    const runAt=new Date(new Date(event.starts_at).getTime()-reminderOffsetHours*3600000);
    const result=await backgroundJobs.enqueue({
     jobType:'calendar.meeting_reminder.v1',
     payload:{eventId:event.id,eventVersion:event.version,recipientId,reminderOffsetHours},
     payloadVersion:1,priority:20,runAt,maxAttempts:5,
     idempotencyKey:'meeting:'+event.id+':v'+event.version+':'+recipientId+':'+reminderOffsetHours+'h',
     correlationId:event.id,queryable:client
    });
    if(result.created)count++;
   }
  }
  return count;
 }
 if(!pool||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
 return Object.freeze({
  async list(principal,{from,to,assigneeId=null}={}){
   principalOk(principal);
   const a=iso(from,'from'),b=iso(to,'to');if(Date.parse(b)<=Date.parse(a)||Date.parse(b)-Date.parse(a)>42*86400000)throw invalid('invalid_calendar_range');
   if(principal.role==='agent'&&assigneeId)throw denied();
   if(assigneeId&&!UUID.test(assigneeId))throw invalid('invalid_assignee');
   const scope=principal.role==='manager'
    ? '($3::uuid IS NOT NULL AND ($4::uuid IS NULL OR (e.event_purpose=\'showing\' AND e.responsible_agent_id=$4::uuid) OR (e.event_purpose=\'meeting\' AND (e.created_by=$4::uuid OR EXISTS(SELECT 1 FROM key_calendar_event_attendees x WHERE x.event_id=e.id AND x.user_id=$4::uuid AND x.removed_at IS NULL)))))'
    : '($4::uuid IS NULL AND (l.responsible_user_id=$3::uuid OR e.responsible_agent_id=$3::uuid OR EXISTS(SELECT 1 FROM key_calendar_event_attendees x WHERE x.event_id=e.id AND x.user_id=$3::uuid AND x.removed_at IS NULL)))';
   const r=await pool.query(`SELECT 'calendar_event'::text AS event_type,e.id,e.lead_id,
      CASE WHEN $5::text='agent' THEN e.contact_id ELSE NULL::uuid END AS contact_id,
      CASE WHEN $5::text='agent' THEN e.title WHEN e.event_purpose='showing' THEN 'Показ недвижимости' ELSE 'Встреча' END AS title,
      CASE WHEN $5::text='agent' THEN e.description ELSE '' END AS description,
      e.starts_at,e.ends_at,e.status,
      CASE WHEN $5::text='agent' THEN e.location ELSE '' END AS location,
      e.event_purpose,e.responsible_agent_id,e.attendance_result,e.created_by,e.version,
      CASE WHEN $5::text='agent' THEN COALESCE(c.name,'') ELSE '' END AS contact_name,COALESCE(u.display_name,'') AS creator_name,
      COALESCE(ru.display_name,'') AS responsible_agent_name,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('user_id',au.id,'name',au.display_name,'response',x.response) ORDER BY au.display_name)
        FROM key_calendar_event_attendees x JOIN key_users au ON au.id=x.user_id WHERE x.event_id=e.id AND x.removed_at IS NULL),'[]'::jsonb) AS attendees,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'project_id',p.project_id,'project_name',pr.name,'unit_number',p.unit_number,'building',p.building,'section',p.section,'status',p.external_availability) ORDER BY pr.name,p.unit_number,p.id)
        FROM key_calendar_event_properties ep JOIN key_properties p ON p.id=ep.property_id JOIN key_projects pr ON pr.id=p.project_id WHERE ep.event_id=e.id AND ep.removed_at IS NULL),'[]'::jsonb) AS properties
     FROM key_calendar_events e JOIN key_leads l ON l.lead_id=e.lead_id
     LEFT JOIN key_contact_identity_roots identity_roots ON identity_roots.id=e.contact_id
     LEFT JOIN key_contacts c ON c.id=identity_roots.root_id LEFT JOIN key_users u ON u.id=e.created_by
     LEFT JOIN key_users ru ON ru.id=e.responsible_agent_id
     WHERE e.starts_at >= $1::timestamptz AND e.starts_at < $2::timestamptz AND ${scope}
     ORDER BY e.starts_at,e.id LIMIT 500`,[a,b,principal.userId,assigneeId,principal.role]);
   return r.rows;
  },
  async create(principal,input){
   principalOk(principal);
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['leadId','startsAt','endsAt','title','description','location','attendeeIds','requestId','eventPurpose','responsibleAgentId','propertyIds'].includes(k)))throw invalid('invalid_event_fields');
   if(typeof input.requestId!=='string'||!input.requestId.trim()||input.requestId.length>200)throw invalid('invalid_request_id');
   const requestId=validRequestId(input.requestId);
   const leadId=input?.leadId,startsAt=iso(input?.startsAt,'starts_at'),endsAt=iso(input?.endsAt,'ends_at');
   if(!UUID.test(leadId||'')||Date.parse(endsAt)<=Date.parse(startsAt)||Date.parse(endsAt)-Date.parse(startsAt)>86400000)throw invalid('invalid_event_time');
   const purpose=input.eventPurpose??'meeting';
   if(!['meeting','showing'].includes(purpose))throw invalid('invalid_event_purpose');
   if(purpose==='meeting'&&input.responsibleAgentId!=null)throw invalid('meeting_has_no_responsible_agent');
   if(purpose==='showing'&&principal.role!=='agent'&&input.responsibleAgentId!=null&&!UUID.test(input.responsibleAgentId))throw invalid('invalid_responsible_agent');
   if(principal.role==='agent'&&input.responsibleAgentId!=null&&input.responsibleAgentId!==principal.userId)throw denied();
   const title=text(input.title,'title',200,true),description=text(input.description??'','description',4000),location=text(input.location??'','location',500),users=attendees(input.attendeeIds),selectedPropertyIds=propertyIds(input.propertyIds);
   const payloadHash=commandPayloadHash({leadId,startsAt,endsAt,title,description,location,attendeeIds:[...users].sort(),eventPurpose:purpose,responsibleAgentId:input.responsibleAgentId??null,propertyIds:[...selectedPropertyIds].sort()});
   if(purpose!=='showing'&&selectedPropertyIds.length)throw invalid('properties_only_for_showings');
   if(purpose==='showing'&&!selectedPropertyIds.length)throw invalid('showing_requires_property');
   const client=await pool.connect();try{await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',['calendar-event-command:'+principal.userId+':'+requestId]);
    const prior=await findPriorCommand(client,principal,requestId,'create',payloadHash);
    if(prior){await client.query('COMMIT');return {...prior,duplicate:true};}
    const lead=await client.query(`SELECT lead_id,contact_id,responsible_user_id FROM key_leads WHERE lead_id=$1::uuid FOR UPDATE`,[leadId]);
    if(!lead.rowCount||(principal.role==='agent'&&lead.rows[0].responsible_user_id!==principal.userId))throw notFound();
    let responsibleAgentId=null;
    if(purpose==='showing'){
     responsibleAgentId=principal.role==='agent'?principal.userId:(input.responsibleAgentId||lead.rows[0].responsible_user_id);
     if(!responsibleAgentId)throw invalid('showing_responsible_agent_required');
     if(responsibleAgentId!==lead.rows[0].responsible_user_id)throw invalid('showing_agent_must_own_lead');
     const valid=await client.query(`SELECT id FROM key_users WHERE id=$1::uuid AND role='agent' AND active=true`,[responsibleAgentId]);
     if(!valid.rowCount)throw invalid('responsible_agent_not_active_agent');
    }
    const ids=[...new Set([...users,principal.userId,...(responsibleAgentId?[responsibleAgentId]:[])])];
    const validAttendees=await client.query(`SELECT id FROM key_users WHERE id=ANY($1::uuid[]) AND active=true`,[ids]);
    if(validAttendees.rowCount!==ids.length)throw invalid('inactive_or_unknown_attendee');
    if(selectedPropertyIds.length)await validateEventProperties(client,selectedPropertyIds);
    const created=await client.query(`INSERT INTO key_calendar_events(lead_id,contact_id,title,description,starts_at,ends_at,location,created_by,updated_by,event_purpose,responsible_agent_id)
      VALUES($1::uuid,$2::uuid,$3,$4,$5::timestamptz,$6::timestamptz,$7,$8::uuid,$8::uuid,$9,$10::uuid)
      RETURNING id,lead_id,contact_id,title,description,starts_at,ends_at,status,location,event_purpose,responsible_agent_id,attendance_result,created_by,version`,
      [leadId,lead.rows[0].contact_id,title,description,startsAt,endsAt,location,principal.userId,purpose,responsibleAgentId]);
    for(const id of ids)await client.query('INSERT INTO key_calendar_event_attendees(event_id,user_id) VALUES($1::uuid,$2::uuid)',[created.rows[0].id,id]);
    if(selectedPropertyIds.length)await syncEventProperties(client,created.rows[0].id,selectedPropertyIds,principal.userId);
    await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id)
      VALUES($1::uuid,'calendar_event.created','calendar_event',$2::uuid,'{}'::jsonb,$3::jsonb,$4)`,
      [principal.userId,created.rows[0].id,JSON.stringify({leadId,startsAt,endsAt,eventPurpose:purpose,responsibleAgentId,attendeeIds:ids,propertyIds:selectedPropertyIds}),requestId]);
    if(scheduleReminders)await enqueueMeetingReminders(client,created.rows[0],ids);
    const linkedProperties=await readEventProperties(client,created.rows[0].id);
    const result={...created.rows[0],properties:linkedProperties};
    await storeCommandResult(client,principal,requestId,'create',created.rows[0].id,payloadHash,result);
    await client.query('COMMIT');return result;
   }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
  },
  async update(principal,eventId,input){
   principalOk(principal);if(!UUID.test(eventId||'')||!input||!Number.isSafeInteger(input.expectedVersion)||input.expectedVersion<1)throw invalid('invalid_event_update');
   const allowed=['title','description','startsAt','endsAt','location','status','attendeeIds','responsibleAgentId','propertyIds'];
   if(Object.keys(input).some(k=>!['expectedVersion','requestId',...allowed].includes(k))||!allowed.some(k=>k in input))throw invalid('invalid_event_fields');
   const requestId=validRequestId(input.requestId);
   const payloadHash=commandPayloadHash({eventId,expectedVersion:input.expectedVersion,fields:commandFields(input)});
   const client=await pool.connect();try{await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',['calendar-event-command:'+principal.userId+':'+requestId]);
    const prior=await findPriorCommand(client,principal,requestId,'update',payloadHash,eventId);
    if(prior){await client.query('COMMIT');return {...prior,duplicate:true};}
    const q=await client.query(`SELECT e.*,l.responsible_user_id AS lead_responsible_user_id FROM key_calendar_events e JOIN key_leads l ON l.lead_id=e.lead_id
      WHERE e.id=$1::uuid AND ($2::text='manager' OR l.responsible_user_id=$3::uuid OR e.responsible_agent_id=$3::uuid OR
       (e.event_purpose='meeting' AND (e.created_by=$3::uuid OR EXISTS(SELECT 1 FROM key_calendar_event_attendees x WHERE x.event_id=e.id AND x.user_id=$3::uuid AND x.removed_at IS NULL))))
      FOR UPDATE OF e`,[eventId,principal.role,principal.userId]);
    if(!q.rowCount)throw notFound();const old=q.rows[0];if(old.version!==input.expectedVersion)throw Object.assign(new Error('calendar_event_version_conflict'),{status:409});
    const showing=old.event_purpose==='showing';
    const selectedPropertyIds='propertyIds'in input?propertyIds(input.propertyIds):null;
    if(selectedPropertyIds?.length&&!showing)throw invalid('properties_only_for_showings');
    if(showing&&selectedPropertyIds!==null&&!selectedPropertyIds.length)throw invalid('showing_requires_property');
    const now=await client.query('SELECT clock_timestamp() AS now');const dbNow=now.rows[0].now;
    if(showing&&principal.role==='agent'&&(old.responsible_agent_id!==principal.userId||old.status!=='scheduled'))throw denied();
    if(showing&&old.status!=='scheduled'&&('title'in input||'description'in input||'startsAt'in input||'endsAt'in input||'location'in input||'attendeeIds'in input||'responsibleAgentId'in input))throw Object.assign(new Error('showing_event_is_terminal'),{status:409});
    if(showing&&('startsAt'in input||'endsAt'in input||'responsibleAgentId'in input||'title'in input||'description'in input||'location'in input||'attendeeIds'in input||'propertyIds'in input)&&dbNow>=old.starts_at)throw Object.assign(new Error('showing_schedule_or_details_frozen'),{status:409});
    if(showing&&principal.role==='agent'&&(input.status==='cancelled')&&dbNow>=old.starts_at)throw denied();
    if(showing&&'responsibleAgentId'in input&&principal.role!=='manager')throw denied();
    if(!showing&&'responsibleAgentId'in input)throw invalid('responsible_agent_only_for_showing');
    const next={title:'title'in input?text(input.title,'title',200,true):old.title,description:'description'in input?text(input.description,'description',4000):old.description,
      startsAt:'startsAt'in input?iso(input.startsAt,'starts_at'):old.starts_at.toISOString(),endsAt:'endsAt'in input?iso(input.endsAt,'ends_at'):old.ends_at.toISOString(),
      location:'location'in input?text(input.location,'location',500):old.location,status:'status'in input?input.status:old.status};
    if(!['scheduled','completed','cancelled'].includes(next.status)||Date.parse(next.endsAt)<=Date.parse(next.startsAt)||Date.parse(next.endsAt)-Date.parse(next.startsAt)>86400000)throw invalid('invalid_event_state');
    if(showing){
     if(old.status==='cancelled'&&next.status!=='cancelled')throw Object.assign(new Error('cancelled_event_is_terminal'),{status:409});
     if(old.status==='completed'&&next.status!=='completed')throw Object.assign(new Error('completed_event_is_terminal'),{status:409});
     if(old.status==='scheduled'&&next.status==='completed'&&dbNow<old.ends_at)throw invalid('showing_cannot_complete_before_end');
    }else if(principal.role==='agent'&&old.created_by!==principal.userId&&('status'in input||'attendeeIds'in input))throw denied();
    let responsibleAgentId=old.responsible_agent_id;
    if('responsibleAgentId'in input){
     responsibleAgentId=input.responsibleAgentId;
     if(!UUID.test(responsibleAgentId||''))throw invalid('invalid_responsible_agent');
     const valid=await client.query(`SELECT id FROM key_users WHERE id=$1::uuid AND role='agent' AND active=true`,[responsibleAgentId]);
     if(!valid.rowCount)throw invalid('responsible_agent_not_active_agent');
    }
    if(showing&&responsibleAgentId!==old.lead_responsible_user_id)throw invalid('showing_agent_must_own_lead');
    if(selectedPropertyIds?.length)await validateEventProperties(client,selectedPropertyIds);
    const previousAttendees=await client.query('SELECT user_id FROM key_calendar_event_attendees WHERE event_id=$1::uuid AND removed_at IS NULL ORDER BY user_id FOR UPDATE',[eventId]);
    const previousProperties=await readEventProperties(client,eventId);
    const upd=await client.query(`UPDATE key_calendar_events SET title=$2,description=$3,starts_at=$4::timestamptz,ends_at=$5::timestamptz,location=$6,status=$7,
      responsible_agent_id=$8::uuid,updated_by=$9::uuid,version=version+1,updated_at=now() WHERE id=$1::uuid AND version=$10 RETURNING *`,
      [eventId,next.title,next.description,next.startsAt,next.endsAt,next.location,next.status,responsibleAgentId,principal.userId,input.expectedVersion]);
    if(!upd.rowCount)throw Object.assign(new Error('calendar_event_version_conflict'),{status:409});
    if('attendeeIds'in input||responsibleAgentId!==old.responsible_agent_id){
      const baseAttendees='attendeeIds'in input?attendees(input.attendeeIds):previousAttendees.rows.map(row=>row.user_id);
      const ids=[...new Set([...baseAttendees,old.created_by,...(responsibleAgentId?[responsibleAgentId]:[])])];
      const valid=await client.query('SELECT id FROM key_users WHERE id=ANY($1::uuid[]) AND active=true',[ids]);if(valid.rowCount!==ids.length)throw invalid('inactive_or_unknown_attendee');
      await client.query(`UPDATE key_calendar_event_attendees SET removed_at=now() WHERE event_id=$1::uuid AND removed_at IS NULL AND NOT (user_id=ANY($2::uuid[]))`,[eventId,ids]);
      for(const id of ids)await client.query(`INSERT INTO key_calendar_event_attendees(event_id,user_id) VALUES($1::uuid,$2::uuid) ON CONFLICT(event_id,user_id) DO UPDATE SET removed_at=NULL,response=CASE WHEN key_calendar_event_attendees.removed_at IS NOT NULL THEN 'pending' ELSE key_calendar_event_attendees.response END`,[eventId,id]);
    }
    const currentAttendees=await client.query('SELECT user_id FROM key_calendar_event_attendees WHERE event_id=$1::uuid AND removed_at IS NULL ORDER BY user_id',[eventId]);
    if(selectedPropertyIds)await syncEventProperties(client,eventId,selectedPropertyIds,principal.userId);
    const currentProperties=selectedPropertyIds?await readEventProperties(client,eventId):previousProperties;
    await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id)
      VALUES($1::uuid,'calendar_event.updated','calendar_event',$2::uuid,$3::jsonb,$4::jsonb,$5)`,
      [principal.userId,eventId,JSON.stringify({version:old.version,status:old.status,eventPurpose:old.event_purpose,responsibleAgentId:old.responsible_agent_id,attendanceResult:old.attendance_result,startsAt:old.starts_at,endsAt:old.ends_at,attendeeIds:previousAttendees.rows.map(row=>row.user_id),propertyIds:previousProperties.map(row=>row.id)}),
       JSON.stringify({version:upd.rows[0].version,status:upd.rows[0].status,eventPurpose:upd.rows[0].event_purpose,responsibleAgentId:upd.rows[0].responsible_agent_id,attendanceResult:upd.rows[0].attendance_result,startsAt:upd.rows[0].starts_at,endsAt:upd.rows[0].ends_at,attendeeIds:currentAttendees.rows.map(row=>row.user_id),propertyIds:currentProperties.map(row=>row.id)}),requestId]);
    if(scheduleReminders)await enqueueMeetingReminders(client,upd.rows[0],currentAttendees.rows.map(row=>row.user_id));
    const result={...upd.rows[0],properties:currentProperties};
    await storeCommandResult(client,principal,requestId,'update',eventId,payloadHash,result);
    await client.query('COMMIT');return result;
   }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
  },
  async recordAttendance(principal,eventId,input){
   principalOk(principal);
   if(!UUID.test(eventId||'')||!input||typeof input!=='object'||Array.isArray(input)||
      Object.keys(input).some(k=>!['expectedVersion','attendanceResult','correctionReason','requestId'].includes(k))||
      !Number.isSafeInteger(input.expectedVersion)||input.expectedVersion<1||
      !['held','buyer_no_show','other_not_held'].includes(input.attendanceResult)||
      typeof input.requestId!=='string'||!input.requestId.trim()||input.requestId.length>200||
      (input.correctionReason!=null&&(typeof input.correctionReason!=='string'||input.correctionReason.trim().length>1000)))throw invalid('invalid_attendance_payload');
   const requestId=validRequestId(input.requestId,'invalid_attendance_payload');
   const payloadHash=commandPayloadHash({eventId,expectedVersion:input.expectedVersion,attendanceResult:input.attendanceResult,correctionReason:input.correctionReason??null});
   const client=await pool.connect();try{await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',['calendar-event-command:'+principal.userId+':'+requestId]);
    const prior=await findPriorCommand(client,principal,requestId,'attendance',payloadHash,eventId);
    if(prior){await client.query('COMMIT');return {...prior,duplicate:true};}
    const q=await client.query('SELECT * FROM key_calendar_events WHERE id=$1::uuid FOR UPDATE',[eventId]);
    if(!q.rowCount)throw notFound();const old=q.rows[0];
    if(old.event_purpose!=='showing'||old.status!=='completed')throw Object.assign(new Error('showing_not_completed'),{status:409});
    const clock=await client.query('SELECT clock_timestamp() AS now');
    if(clock.rows[0].now<old.ends_at)throw Object.assign(new Error('showing_window_not_ended'),{status:409});
    const correction=old.attendance_result!==null&&old.attendance_result!==input.attendanceResult;
    if(correction){
     if(principal.role!=='manager'||!input.correctionReason?.trim())throw denied();
     const downstream=await client.query(
      `SELECT
         EXISTS(SELECT 1 FROM key_interactions WHERE calendar_event_id=$1::uuid) AS has_linked_interaction,
         EXISTS(SELECT 1 FROM key_interactions i JOIN key_tasks t ON t.interaction_id=i.id WHERE i.calendar_event_id=$1::uuid AND t.status<>'cancelled') AS has_active_event_task`,
      [eventId]
     );
     if(downstream.rows[0].has_linked_interaction||downstream.rows[0].has_active_event_task){
      throw Object.assign(new Error('showing_outcome_already_used'),{status:409});
     }
    }else if(principal.role==='agent'&&old.responsible_agent_id!==principal.userId)throw denied();
    else if(principal.role!=='manager'&&principal.role!=='agent')throw denied();
    if(old.attendance_result===input.attendanceResult){const result={...old,duplicate:true};await storeCommandResult(client,principal,requestId,'attendance',eventId,payloadHash,result);await client.query('COMMIT');return result;}
    if(old.version!==input.expectedVersion)throw Object.assign(new Error('calendar_event_version_conflict'),{status:409});
    const upd=await client.query(`UPDATE key_calendar_events SET attendance_result=$2,updated_by=$3::uuid,version=version+1,updated_at=now()
      WHERE id=$1::uuid AND version=$4 RETURNING *`,[eventId,input.attendanceResult,principal.userId,input.expectedVersion]);
    if(!upd.rowCount)throw Object.assign(new Error('calendar_event_version_conflict'),{status:409});
    await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id)
      VALUES($1::uuid,$2,'calendar_event',$3::uuid,$4::jsonb,$5::jsonb,$6)`,
      [principal.userId,correction?'calendar_event.attendance_corrected':'calendar_event.attendance_recorded',eventId,
       JSON.stringify({version:old.version,attendanceResult:old.attendance_result}),
       JSON.stringify({version:upd.rows[0].version,attendanceResult:upd.rows[0].attendance_result,correctionReason:correction?input.correctionReason.trim():undefined}),requestId]);
    await storeCommandResult(client,principal,requestId,'attendance',eventId,payloadHash,upd.rows[0]);
    await client.query('COMMIT');return upd.rows[0];
   }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
  },
  async respond(principal,eventId,input){
   principalOk(principal);
   if(!UUID.test(eventId||'')||!input||typeof input!=='object'||Array.isArray(input)||
      Object.keys(input).some(k=>!['response','requestId'].includes(k))||
      !['accepted','declined'].includes(input.response)||
      typeof input.requestId!=='string'||!input.requestId.trim()||input.requestId.length>200)throw invalid('invalid_calendar_event_response');
   const requestId=validRequestId(input.requestId,'invalid_calendar_event_response');
   const payloadHash=commandPayloadHash({eventId,response:input.response});
   const client=await pool.connect();try{await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',['calendar-event-command:'+principal.userId+':'+requestId]);
    const prior=await findPriorCommand(client,principal,requestId,'response',payloadHash,eventId);
    if(prior){await client.query('COMMIT');return {...prior,duplicate:true};}
    const event=await client.query(`SELECT id,status FROM key_calendar_events WHERE id=$1::uuid FOR UPDATE`,[eventId]);
    if(!event.rowCount)throw notFound();
    if(event.rows[0].status!=='scheduled')throw Object.assign(new Error('calendar_event_not_respondable'),{status:409});
    const attendee=await client.query(`SELECT response FROM key_calendar_event_attendees WHERE event_id=$1::uuid AND user_id=$2::uuid AND removed_at IS NULL FOR UPDATE`,[eventId,principal.userId]);
    if(!attendee.rowCount)throw denied();
    const previous=attendee.rows[0].response;
    if(previous!==input.response){
     await client.query(`UPDATE key_calendar_event_attendees SET response=$3 WHERE event_id=$1::uuid AND user_id=$2::uuid`,[eventId,principal.userId,input.response]);
     await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id)
       VALUES($1::uuid,'calendar_event.responded','calendar_event',$2::uuid,$3::jsonb,$4::jsonb,$5)`,
       [principal.userId,eventId,JSON.stringify({response:previous}),JSON.stringify({response:input.response}),input.requestId]);
    }
    const result={eventId,userId:principal.userId,response:input.response,changed:previous!==input.response};
    await storeCommandResult(client,principal,requestId,'response',eventId,payloadHash,result);
    await client.query('COMMIT');
    return result;
   }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
  },

 });
}