import { createBackgroundJobRepository } from './background-job-repository.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code||'invalid_calendar_event'),{status:400});
const notFound=()=>Object.assign(new Error('not_found'),{status:404});
function principalOk(p){if(!p||p.active!==true||!['agent','manager'].includes(p.role)||!UUID.test(p.userId||''))throw denied();}
function iso(v,key){const d=new Date(v);if(!v||Number.isNaN(d.getTime()))throw invalid('invalid_'+key);return d.toISOString();}
function text(v,key,max,required=false){if(typeof v!=='string'||v.trim().length>max||(required&&!v.trim()))throw invalid('invalid_'+key);return v.trim();}
function attendees(v){if(v==null)return [];if(!Array.isArray(v)||v.length>20||v.some(x=>!UUID.test(x))||new Set(v).size!==v.length)throw invalid('invalid_attendees');return v;}
export function createCrmCalendarEventRepository(pool){
 const backgroundJobs=createBackgroundJobRepository(pool);
 async function enqueueMeetingReminders(client,event,recipientIds){
  if(event.status!=='scheduled')return 0;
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
   const scope=principal.role==='manager'?'($4::uuid IS NULL OR e.created_by=$4::uuid OR EXISTS(SELECT 1 FROM key_calendar_event_attendees x WHERE x.event_id=e.id AND x.user_id=$4::uuid))':'(l.responsible_user_id=$3::uuid OR EXISTS(SELECT 1 FROM key_calendar_event_attendees x WHERE x.event_id=e.id AND x.user_id=$3::uuid))';
   const r=await pool.query(`SELECT 'calendar_event'::text AS event_type,e.id,e.lead_id,e.contact_id,e.title,e.description,e.starts_at,e.ends_at,e.status,e.location,e.created_by,e.version,
      COALESCE(c.name,'') AS contact_name,COALESCE(u.display_name,'') AS creator_name,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('user_id',au.id,'name',au.display_name,'response',x.response) ORDER BY au.display_name)
        FROM key_calendar_event_attendees x JOIN key_users au ON au.id=x.user_id WHERE x.event_id=e.id),'[]'::jsonb) AS attendees
     FROM key_calendar_events e JOIN key_leads l ON l.lead_id=e.lead_id
     LEFT JOIN key_contacts c ON c.id=e.contact_id LEFT JOIN key_users u ON u.id=e.created_by
     WHERE e.starts_at >= $1::timestamptz AND e.starts_at < $2::timestamptz AND ${scope}
     ORDER BY e.starts_at,e.id LIMIT 500`,[a,b,principal.userId,assigneeId]);
   return r.rows;
  },
  async create(principal,input){
   principalOk(principal);
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['leadId','startsAt','endsAt','title','description','location','attendeeIds','requestId'].includes(k)))throw invalid('invalid_event_fields');
   if(typeof input.requestId!=='string'||!input.requestId.trim()||input.requestId.length>200)throw invalid('invalid_request_id');
   const leadId=input?.leadId,startsAt=iso(input?.startsAt,'starts_at'),endsAt=iso(input?.endsAt,'ends_at');
   if(!UUID.test(leadId||'')||Date.parse(endsAt)<=Date.parse(startsAt)||Date.parse(endsAt)-Date.parse(startsAt)>86400000)throw invalid('invalid_event_time');
   const title=text(input.title,'title',200,true),description=text(input.description??'','description',4000),location=text(input.location??'','location',500),users=attendees(input.attendeeIds);
   const client=await pool.connect();try{await client.query('BEGIN');
    const lead=await client.query(`SELECT lead_id,contact_id,responsible_user_id FROM key_leads WHERE lead_id=$1::uuid FOR UPDATE`,[leadId]);
    if(!lead.rowCount||(principal.role==='agent'&&lead.rows[0].responsible_user_id!==principal.userId))throw notFound();
    const ids=[...new Set([...users,principal.userId])];
    const valid=await client.query(`SELECT id FROM key_users WHERE id=ANY($1::uuid[]) AND active=true`,[ids]);
    if(valid.rowCount!==ids.length)throw invalid('inactive_or_unknown_attendee');
    const created=await client.query(`INSERT INTO key_calendar_events(lead_id,contact_id,title,description,starts_at,ends_at,location,created_by,updated_by)
      VALUES($1::uuid,$2::uuid,$3,$4,$5::timestamptz,$6::timestamptz,$7,$8::uuid,$8::uuid)
      RETURNING id,lead_id,contact_id,title,description,starts_at,ends_at,status,location,created_by,version`,
      [leadId,lead.rows[0].contact_id,title,description,startsAt,endsAt,location,principal.userId]);
    for(const id of ids)await client.query('INSERT INTO key_calendar_event_attendees(event_id,user_id) VALUES($1::uuid,$2::uuid)',[created.rows[0].id,id]);
    await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id)
      VALUES($1::uuid,'calendar_event.created','calendar_event',$2::uuid,'{}'::jsonb,$3::jsonb,$4)`,
      [principal.userId,created.rows[0].id,JSON.stringify({leadId,startsAt,endsAt,attendeeCount:ids.length}),input.requestId||'']);
    await enqueueMeetingReminders(client,created.rows[0],ids);
    await client.query('COMMIT');return created.rows[0];
   }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
  },
  async update(principal,eventId,input){
   principalOk(principal);if(!UUID.test(eventId||'')||!input||!Number.isSafeInteger(input.expectedVersion)||input.expectedVersion<1)throw invalid('invalid_event_update');
   const allowed=['title','description','startsAt','endsAt','location','status','attendeeIds'];if(Object.keys(input).some(k=>!['expectedVersion','requestId',...allowed].includes(k))||!allowed.some(k=>k in input))throw invalid('invalid_event_fields');
   const client=await pool.connect();try{await client.query('BEGIN');
    const q=await client.query(`SELECT e.* FROM key_calendar_events e JOIN key_leads l ON l.lead_id=e.lead_id
      WHERE e.id=$1::uuid AND ($2::text='manager' OR l.responsible_user_id=$3::uuid OR e.created_by=$3::uuid
       OR EXISTS(SELECT 1 FROM key_calendar_event_attendees x WHERE x.event_id=e.id AND x.user_id=$3::uuid))
      FOR UPDATE OF e`,[eventId,principal.role,principal.userId]);
    if(!q.rowCount)throw notFound();const old=q.rows[0];if(old.version!==input.expectedVersion)throw Object.assign(new Error('calendar_event_version_conflict'),{status:409});
    const next={title:'title'in input?text(input.title,'title',200,true):old.title,description:'description'in input?text(input.description,'description',4000):old.description,
      startsAt:'startsAt'in input?iso(input.startsAt,'starts_at'):old.starts_at.toISOString(),endsAt:'endsAt'in input?iso(input.endsAt,'ends_at'):old.ends_at.toISOString(),
      location:'location'in input?text(input.location,'location',500):old.location,status:'status'in input?input.status:old.status};
    if(!['scheduled','completed','cancelled'].includes(next.status)||Date.parse(next.endsAt)<=Date.parse(next.startsAt)||Date.parse(next.endsAt)-Date.parse(next.startsAt)>86400000)throw invalid('invalid_event_state');
    if(principal.role==='agent'&&old.created_by!==principal.userId&&('status'in input||'attendeeIds'in input))throw denied();
    const upd=await client.query(`UPDATE key_calendar_events SET title=$2,description=$3,starts_at=$4::timestamptz,ends_at=$5::timestamptz,location=$6,status=$7,
      updated_by=$8::uuid,version=version+1,updated_at=now() WHERE id=$1::uuid AND version=$9 RETURNING *`,
      [eventId,next.title,next.description,next.startsAt,next.endsAt,next.location,next.status,principal.userId,input.expectedVersion]);
    if(!upd.rowCount)throw Object.assign(new Error('calendar_event_version_conflict'),{status:409});
    if('attendeeIds'in input){const ids=[...new Set([...attendees(input.attendeeIds),old.created_by])];
      const valid=await client.query('SELECT id FROM key_users WHERE id=ANY($1::uuid[]) AND active=true',[ids]);if(valid.rowCount!==ids.length)throw invalid('inactive_or_unknown_attendee');
      await client.query('DELETE FROM key_calendar_event_attendees WHERE event_id=$1::uuid',[eventId]);
      for(const id of ids)await client.query('INSERT INTO key_calendar_event_attendees(event_id,user_id) VALUES($1::uuid,$2::uuid)',[eventId,id]);
    }
    await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id)
      VALUES($1::uuid,'calendar_event.updated','calendar_event',$2::uuid,$3::jsonb,$4::jsonb,$5)`,
      [principal.userId,eventId,JSON.stringify({version:old.version,status:old.status}),JSON.stringify({version:upd.rows[0].version,status:upd.rows[0].status}),input.requestId||'']);
    const currentAttendees=await client.query('SELECT user_id FROM key_calendar_event_attendees WHERE event_id=$1::uuid ORDER BY user_id',[eventId]);
    await enqueueMeetingReminders(client,upd.rows[0],currentAttendees.rows.map(row=>row.user_id));
    await client.query('COMMIT');return upd.rows[0];
   }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
  },

  async respond(principal,eventId,input){
   principalOk(principal);
   if(!UUID.test(eventId||'')||!input||typeof input!=='object'||Array.isArray(input)||
      Object.keys(input).some(k=>!['response','requestId'].includes(k))||
      !['accepted','declined'].includes(input.response)||
      typeof input.requestId!=='string'||!input.requestId.trim()||input.requestId.length>200)throw invalid('invalid_calendar_event_response');
   const client=await pool.connect();try{await client.query('BEGIN');
    const event=await client.query(`SELECT id,status FROM key_calendar_events WHERE id=$1::uuid FOR UPDATE`,[eventId]);
    if(!event.rowCount)throw notFound();
    if(event.rows[0].status!=='scheduled')throw Object.assign(new Error('calendar_event_not_respondable'),{status:409});
    const attendee=await client.query(`SELECT response FROM key_calendar_event_attendees WHERE event_id=$1::uuid AND user_id=$2::uuid FOR UPDATE`,[eventId,principal.userId]);
    if(!attendee.rowCount)throw denied();
    const previous=attendee.rows[0].response;
    if(previous!==input.response){
     await client.query(`UPDATE key_calendar_event_attendees SET response=$3 WHERE event_id=$1::uuid AND user_id=$2::uuid`,[eventId,principal.userId,input.response]);
     await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id)
       VALUES($1::uuid,'calendar_event.responded','calendar_event',$2::uuid,$3::jsonb,$4::jsonb,$5)`,
       [principal.userId,eventId,JSON.stringify({response:previous}),JSON.stringify({response:input.response}),input.requestId]);
    }
    await client.query('COMMIT');
    return {eventId,userId:principal.userId,response:input.response,changed:previous!==input.response};
   }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
  },

 });
}
