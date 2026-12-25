const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const reactions=new Set(['interested','considering','not_interested','wants_another_showing']);
const denied=()=>Object.assign(new Error('forbidden'),{status:403,code:'KEY_CRM_PERMISSION_DENIED'});
const invalid=code=>Object.assign(new Error(code),{status:400,code:'KEY_CRM_VALIDATION_ERROR'});
const notFound=()=>Object.assign(new Error('not_found'),{status:404});
const conflict=code=>Object.assign(new Error(code),{status:409,code:'KEY_CRM_CONFLICT'});
function principalOk(p){if(!p||p.active!==true||!['agent','manager'].includes(p.role)||!UUID.test(p.userId||''))throw denied();}
function requiredText(v,key,max){if(typeof v!=='string'||!v.trim()||v.trim().length>max)throw invalid('invalid_'+key);return v.trim();}
function optionalText(v,key,max){if(v==null)return '';if(typeof v!=='string'||v.length>max)throw invalid('invalid_'+key);return v.trim();}
function validateInput(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||
  Object.keys(input).some(k=>!['reaction','notes','idempotencyKey','correctionReason'].includes(k))||
  !reactions.has(input.reaction))throw invalid('invalid_property_feedback_payload');
 return {
  reaction:input.reaction,
  notes:optionalText(input.notes,'notes',5000),
  idempotencyKey:requiredText(input.idempotencyKey,'idempotency_key',200),
  correctionReason:optionalText(input.correctionReason,'correction_reason',1000)
 };
}
export function createCrmShowingFeedbackRepository(pool){
 return {
  async list(principal,eventId){
   principalOk(principal);
   if(!UUID.test(eventId||''))throw invalid('invalid_event_id');
   const event=await pool.query(
    `SELECT id,lead_id,event_purpose,status,attendance_result,responsible_agent_id,
       EXISTS(SELECT 1 FROM key_interactions i WHERE i.calendar_event_id=key_calendar_events.id) AS has_event_summary
     FROM key_calendar_events WHERE id=$1::uuid`,[eventId]);
   if(!event.rowCount)throw notFound();
   const e=event.rows[0];
   if(e.event_purpose!=='showing')throw invalid('event_not_showing');
   if(principal.role==='agent'&&e.responsible_agent_id!==principal.userId)throw denied();
   const result=await pool.query(
    `SELECT p.id AS property_id,p.project_id,pr.name AS project_name,p.unit_number,p.building,p.section,p.external_availability AS property_status,
       latest.id AS feedback_id,latest.version,latest.reaction,latest.notes,latest.created_at,latest.actor_id,
       COALESCE(history.versions,'[]'::jsonb) AS feedback_history
     FROM key_calendar_event_properties ep
     JOIN key_properties p ON p.id=ep.property_id
     JOIN key_projects pr ON pr.id=p.project_id
     LEFT JOIN LATERAL (
       SELECT f.id,f.version,f.reaction,f.notes,f.created_at,f.actor_id
       FROM key_calendar_event_property_feedback f
       WHERE f.event_id=ep.event_id AND f.property_id=ep.property_id
       ORDER BY f.version DESC LIMIT 1
     ) latest ON TRUE
     LEFT JOIN LATERAL (
       SELECT jsonb_agg(jsonb_build_object(
         'id',f.id,'version',f.version,'reaction',f.reaction,'notes',f.notes,
         'createdAt',f.created_at,'actorId',f.actor_id,'correctionReason',f.correction_reason
       ) ORDER BY f.version DESC) AS versions
       FROM key_calendar_event_property_feedback f
       WHERE f.event_id=ep.event_id AND f.property_id=ep.property_id
     ) history ON TRUE
     WHERE ep.event_id=$1::uuid
     ORDER BY pr.name,p.unit_number,p.id`,[eventId]);
   return {eventId,leadId:e.lead_id,attendanceResult:e.attendance_result,hasEventSummary:e.has_event_summary===true,items:result.rows};
  },
  async record(principal,leadId,eventId,propertyId,input){
   principalOk(principal);
   // Managers have agency-wide read access, but feedback authorship remains with the responsible agent.
   if(principal.role!=='agent')throw denied();
   if(!UUID.test(leadId||'')||!UUID.test(eventId||'')||!UUID.test(propertyId||''))throw invalid('invalid_resource_id');
   const value=validateInput(input),client=await pool.connect();
   try{
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`showing-property-feedback:${principal.userId}:${value.idempotencyKey}`]);
    const event=await client.query(
     `SELECT id,lead_id,event_purpose,status,attendance_result,responsible_agent_id,
        (ends_at<=clock_timestamp()) AS window_ended
      FROM key_calendar_events WHERE id=$1::uuid FOR UPDATE`,[eventId]);
    if(!event.rowCount)throw notFound();
    const e=event.rows[0];
    if(e.lead_id!==leadId)throw denied();
    if(e.event_purpose!=='showing')throw invalid('event_not_showing');
    if(e.status!=='completed')throw conflict('showing_not_completed');
    if(e.attendance_result!=='held')throw conflict('showing_not_held');
    if(e.window_ended!==true)throw conflict('showing_window_not_ended');
    if(e.responsible_agent_id!==principal.userId)throw denied();
    const linked=await client.query(
     `SELECT event_id,property_id FROM key_calendar_event_properties
      WHERE event_id=$1::uuid AND property_id=$2::uuid FOR SHARE`,[eventId,propertyId]);
    if(!linked.rowCount)throw invalid('property_not_linked_to_showing');
    const prior=await client.query(
     `SELECT id,event_id,property_id,version,reaction,notes,correction_reason
      FROM key_calendar_event_property_feedback
      WHERE actor_id=$1::uuid AND idempotency_key=$2`,[principal.userId,value.idempotencyKey]);
    if(prior.rowCount){
     const old=prior.rows[0];
     if(old.event_id!==eventId||old.property_id!==propertyId||old.reaction!==value.reaction||
        old.notes!==value.notes||(old.correction_reason||'')!==value.correctionReason)
       throw conflict('idempotency_key_reused_with_different_payload');
     await client.query('COMMIT');
     return {id:old.id,propertyId,eventId,version:old.version,reaction:old.reaction,duplicate:true};
    }
    const current=await client.query(
     `SELECT id,version,reaction,notes FROM key_calendar_event_property_feedback
      WHERE event_id=$1::uuid AND property_id=$2::uuid
      ORDER BY version DESC LIMIT 1 FOR UPDATE`,[eventId,propertyId]);
    if(current.rowCount&&!value.correctionReason)throw invalid('property_feedback_correction_reason_required');
    if(!current.rowCount&&value.correctionReason)throw invalid('unexpected_property_feedback_correction_reason');
    const version=current.rowCount?current.rows[0].version+1:1;
    const inserted=await client.query(
     `INSERT INTO key_calendar_event_property_feedback
       (event_id,property_id,version,actor_id,reaction,notes,correction_reason,idempotency_key)
      VALUES($1::uuid,$2::uuid,$3,$4::uuid,$5,$6,$7,$8) RETURNING id,version,reaction`,
     [eventId,propertyId,version,principal.userId,value.reaction,value.notes,value.correctionReason||null,value.idempotencyKey]);
    const audit=await client.query(
     `INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id)
      VALUES($1::uuid,$2,'calendar_event_property_feedback',$3::uuid,$4::jsonb,$5::jsonb,$6)
      RETURNING id::text AS id,event_type,entity_type,entity_id::text AS entity_id,occurred_at,after_state`,
     [principal.userId,version===1?'calendar_event.property_feedback_recorded':'calendar_event.property_feedback_corrected',
      inserted.rows[0].id,
      JSON.stringify(current.rowCount?{version:current.rows[0].version,reaction:current.rows[0].reaction}:{}),
      JSON.stringify({eventId,propertyId,version,reaction:value.reaction,correctionReasonProvided:Boolean(value.correctionReason)}),
      value.idempotencyKey]);
    // Workflow-trigger publication remains deferred until the owner-approved trigger registry includes these event types.
    await client.query('COMMIT');
    return {id:inserted.rows[0].id,eventId,propertyId,version,reaction:inserted.rows[0].reaction,duplicate:false};
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
   finally{client.release();}
  }
 };
}
