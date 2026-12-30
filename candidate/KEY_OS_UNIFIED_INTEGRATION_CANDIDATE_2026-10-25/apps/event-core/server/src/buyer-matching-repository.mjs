import { createHash } from 'node:crypto';
import { evaluateBuyerPropertyMatchV2 } from './buyer-matching-v2-evaluator.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code),{status:422});
const idempotencyConflict=code=>Object.assign(new Error(code),{status:409,code:'KEY_BUYER_MATCHING_IDEMPOTENCY_CONFLICT'});
function normalizeRequestId(value){
 if(typeof value!=='string')throw invalid('invalid_request_id');
 const id=value.trim();
 if(!id||id.length>200||/[\u0000-\u001f\u007f]/.test(id))throw invalid('invalid_request_id');
 return id;
}
function canonical(value){
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));
 return value;
}
function commandPayloadHash(value){
 return createHash('sha256').update(JSON.stringify(canonical(value)),'utf8').digest('hex');
}
async function beginCommand(client,principal,leadId,requestId,commandType,payload){
 const payloadHash=commandPayloadHash(payload);
 const result=await client.query(
  'SELECT outcome,response_snapshot FROM key_buyer_command_begin($1::uuid,$2::uuid,$3::text,$4::text,$5::text)',
  [principal.userId,leadId,requestId,commandType,payloadHash]
 );
 const row=result.rows[0];
 if(row?.outcome==='started')return {replay:false,payloadHash};
 if(row?.outcome==='replay')return {replay:true,payloadHash,response:row.response_snapshot};
 if(row?.outcome==='conflict')throw idempotencyConflict('buyer_command_payload_conflict');
 if(row?.outcome==='expired')throw idempotencyConflict('buyer_command_replay_expired');
 throw idempotencyConflict('buyer_command_incomplete');
}
async function completeCommand(client,principal,leadId,requestId,commandType,payloadHash,response){
 const result=await client.query(
  'SELECT key_buyer_command_complete($1::uuid,$2::uuid,$3::text,$4::text,$5::text,$6::jsonb) AS completed',
  [principal.userId,leadId,requestId,commandType,payloadHash,JSON.stringify(response)]
 );
 if(result.rows[0]?.completed!==true)throw idempotencyConflict('buyer_command_completion_conflict');
}
const REQUIREMENT_FIELDS=Object.freeze({
 propertyType:'property_type',city:'city',districts:'districts',budgetMin:'budget_min',budgetMax:'budget_max',
 roomsMin:'rooms_min',roomsMax:'rooms_max',areaMinSqm:'area_min_sqm',areaMaxSqm:'area_max_sqm',
 paymentMethods:'payment_methods',mortgagePreferred:'mortgage_preferred',desiredMoveIn:'desired_move_in',
 notes:'notes',status:'status',propertyTypeExplicit:'property_type_explicit',criterionImportance:'criterion_importance'
});
function validate(principal){
 if(!principal||principal.active!==true||!['agent','manager'].includes(principal.role)||!UUID.test(principal.userId||''))throw denied();
}
function boundedText(value,key,max){
 if(value==null)return '';
 if(typeof value!=='string'||value.trim().length>max)throw invalid('invalid_'+key);
 return value.trim();
}
function amount(value,key,{integer=false}={}){
 if(value==null||value==='')return null;
 if((typeof value!=='number'&&typeof value!=='string')||(typeof value==='string'&&!value.trim()))throw invalid('invalid_'+key);
 const n=Number(value);
 if(!Number.isFinite(n)||n<0||(integer&&!Number.isInteger(n)))throw invalid('invalid_'+key);
 return n;
}
function stringArray(value,key,maxItems=20){
 if(value==null)return [];
 if(!Array.isArray(value)||value.length>maxItems||value.some(v=>typeof v!=='string'||!v.trim()||v.trim().length>80))throw invalid('invalid_'+key);
 return [...new Set(value.map(v=>v.trim()))];
}
function normalizeRequirement(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw invalid('invalid_requirement_payload');
 const allowed=[...Object.keys(REQUIREMENT_FIELDS),'requestId'];
 if(Object.keys(input).some(k=>!allowed.includes(k)))throw invalid('invalid_requirement_fields');
 const out={};
 for(const [key,column] of Object.entries(REQUIREMENT_FIELDS)){
  if(!(key in input))continue;
  if(['budgetMin','budgetMax','roomsMin','roomsMax','areaMinSqm','areaMaxSqm'].includes(key))out[column]=amount(input[key],key,{integer:key==='roomsMin'||key==='roomsMax'});
  else if(['districts','paymentMethods'].includes(key))out[column]=stringArray(input[key],key);
  else if(key==='propertyType'){
   out[column]=input[key]==null||input[key]===''?'apartment':boundedText(input[key],key,160);
  }else if(key==='propertyTypeExplicit'){
   if(typeof input[key]!=='boolean')throw invalid('invalid_propertyTypeExplicit');
   out[column]=input[key];
  }else if(key==='criterionImportance'){
   const value=input[key],allowedKeys=['city','districts','budget','rooms','area','propertyType','paymentMethods','mortgagePreferred','desiredMoveIn'];
   if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!allowedKeys.includes(k))||
      Object.values(value).some(v=>!['required','preferred','informational'].includes(v)))throw invalid('invalid_criterionImportance');
   out[column]=value;
  }else if(key==='mortgagePreferred'){
   if(input[key]!==null&&typeof input[key]!=='boolean')throw invalid('invalid_mortgagePreferred');
   out[column]=input[key];
  }else if(key==='desiredMoveIn'){
   const v=input[key];if(v==null||v==='')out[column]=null;
   else if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v+'T00:00:00Z'))||new Date(v+'T00:00:00Z').toISOString().slice(0,10)!==v)throw invalid('invalid_desiredMoveIn');
   else out[column]=v;
  }else if(key==='status'){
   if(!['active','paused','closed'].includes(input[key]))throw invalid_status();
   out[column]=input[key];
  }else out[column]=boundedText(input[key],key,key==='notes'?3000:160);
 }
 if(out.property_type&&!['apartment','house','townhouse','land','commercial','other'].includes(out.property_type))throw invalid('invalid_propertyType');
 for(const [min,max] of [['budget_min','budget_max'],['rooms_min','rooms_max'],['area_min_sqm','area_max_sqm']]){
  if(out[min]!=null&&out[max]!=null&&out[min]>out[max])throw invalid('invalid_'+min+'_range');
 }
 return out;
}
function invalid_status(){return invalid('invalid_status');}
function normalizeShortlist(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw invalid('invalid_shortlist_payload');
 const allowed=['status','position','note','requestId'];
 if(Object.keys(input).some(k=>!allowed.includes(k)))throw invalid('invalid_shortlist_fields');
 const out={};
 if('status'in input){if(!['proposed','presented','interested','rejected','removed'].includes(input.status))throw invalid('invalid_shortlist_status');out.status=input.status;}
 if('position'in input){const value=input.position;if((typeof value!=='number'&&typeof value!=='string')||(typeof value==='string'&&!value.trim()))throw invalid('invalid_shortlist_position');const n=Number(value);if(!Number.isInteger(n)||n<0||n>10000)throw invalid('invalid_shortlist_position');out.position=n;}
 if('note'in input)out.note=boundedText(input.note,'note',1000);
 return out;
}
function withoutFreeText(value){
 if(Array.isArray(value))return value.map(withoutFreeText);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([key])=>key!=='note'&&key!=='notes').map(([key,item])=>[key,withoutFreeText(item)]));
 return value;
}
function projectRequirement(row){
 if(!row)return null;
 return {
  property_type:row.property_type,city:row.city,districts:row.districts,
  budget_min:row.budget_min,budget_max:row.budget_max,rooms_min:row.rooms_min,rooms_max:row.rooms_max,
  area_min_sqm:row.area_min_sqm,area_max_sqm:row.area_max_sqm,
  payment_methods:row.payment_methods,mortgage_preferred:row.mortgage_preferred,
  desired_move_in:row.desired_move_in,notes:row.notes,status:row.status,
  property_type_explicit:row.property_type_explicit,criterion_importance:row.criterion_importance
 };
}
export function createBuyerMatchingRepository(pool){
 if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
 async function lockLead(client,principal,leadId){
  // The trusted HTTP principal may have been resolved before offboarding began.
  // Lock the active employee row first and retain it until this transaction ends.
  const actor=await client.query(
   'SELECT id,role,active FROM key_users WHERE id=$1::uuid FOR SHARE',[principal.userId]);
  if(!actor.rowCount||actor.rows[0].active!==true||actor.rows[0].role!==principal.role)throw denied();
  const result=await client.query(
   `SELECT l.lead_id FROM key_leads l
    WHERE l.lead_id=$1::uuid
      AND l.request_type='purchase'
      AND ( ($2='manager') OR ($2='agent' AND l.responsible_user_id=$3::uuid) )
    FOR UPDATE`,[leadId,principal.role,principal.userId]);
  return result.rowCount>0;
 }
 async function read(client,leadId){
  const req=await client.query(
   `SELECT id,property_type,city,districts,budget_min,budget_max,rooms_min,rooms_max,
           area_min_sqm,area_max_sqm,payment_methods,mortgage_preferred,desired_move_in,
           notes,status,property_type_explicit,criterion_importance
    FROM key_buyer_requirements WHERE lead_id=$1::uuid`,[leadId]);
  if(!req.rowCount)return null;
  const items=await client.query(
   `SELECT si.id,si.status,
           p.unit_number,p.price,p.currency,
           p.external_availability AS property_status,
           p.source_kind AS availability_source_kind,
           p.source_label AS availability_source_label,p.availability_checked_at,
           pr.name AS project_name,pr.city,d.name AS developer_name
    FROM key_buyer_shortlist_items si
    JOIN key_properties p ON p.id=si.property_id
    JOIN key_projects pr ON pr.id=p.project_id
    JOIN key_developers d ON d.id=pr.developer_id
    WHERE si.requirement_id=$1::uuid
    ORDER BY si.position,si.created_at,si.id`,[req.rows[0].id]);
  return {requirement:projectRequirement(req.rows[0]),items:items.rows};
 }
 return Object.freeze({
  async get(principal,leadId){
   validate(principal);if(!UUID.test(leadId||''))throw invalid('invalid_lead_id');
   const client=await pool.connect();try{
    await client.query('BEGIN');
    if(!await lockLead(client,principal,leadId)){await client.query('ROLLBACK');return null;}
    const result=await read(client,leadId);
    await client.query('COMMIT');return result;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async save(principal,leadId,input){
   validate(principal);if(!UUID.test(leadId||''))throw invalid('invalid_lead_id');
   const data=normalizeRequirement(input),keys=Object.keys(data);if(!keys.length)throw invalid('empty_requirement');
   const requestId=normalizeRequestId(input.requestId),commandType='buyer_requirement.save';
   const client=await pool.connect();try{
    await client.query('BEGIN');
    if(!await lockLead(client,principal,leadId)){await client.query('ROLLBACK');return null;}
    const command=await beginCommand(client,principal,leadId,requestId,commandType,{leadId,data});
    if(command.replay){await client.query('COMMIT');return command.response;}
    const current=await client.query('SELECT * FROM key_buyer_requirements WHERE lead_id=$1::uuid FOR UPDATE',[leadId]);
    const before=current.rows[0]||null;
    const columns=keys,values=keys.map(k=>data[k]);
    let query,result;
    if(before){
     const sets=columns.map((k,i)=>k+'=$'+(i+1));
     values.push(principal.userId,leadId);
     query='UPDATE key_buyer_requirements SET '+sets.join(',')+',updated_by=$'+(values.length-1)+'::uuid,updated_at=now() WHERE lead_id=$'+values.length+'::uuid RETURNING *';
     result=await client.query(query,values);
    }else{
     columns.push('lead_id','created_by','updated_by');values.push(leadId,principal.userId,principal.userId);
     const placeholders=values.map((_,i)=>'$'+(i+1)+(i===columns.length-3?'::uuid':i>=columns.length-2?'::uuid':''));
     query='INSERT INTO key_buyer_requirements('+columns.join(',')+') VALUES('+placeholders.join(',')+') RETURNING *';
     result=await client.query(query,values);
    }
    const after=result.rows[0];
    const auditView=value=>{if(!value)return {};const {notes,...safe}=value;return safe;};
    await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
      VALUES($1::uuid,$2,'buyer_requirement',$3::uuid,$4::jsonb,$5::jsonb,$6,now())`,
     [principal.userId,before?'buyer_requirement.updated':'buyer_requirement.created',after.id,JSON.stringify(auditView(before)),JSON.stringify(auditView(after)),requestId]);
    const resultView=withoutFreeText(await read(client,leadId));
    await completeCommand(client,principal,leadId,requestId,commandType,command.payloadHash,resultView);
    await client.query('COMMIT');return resultView;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async addProperty(principal,leadId,propertyId,input={}){
   validate(principal);if(!UUID.test(leadId||'')||!UUID.test(propertyId||''))throw invalid('invalid_resource_id');
   if(input&&Object.keys(input).some(k=>!['propertyId','position','note','requestId'].includes(k)))throw invalid('invalid_shortlist_fields');
   const requestId=normalizeRequestId(input.requestId),commandType='buyer_shortlist.add';
   const data=normalizeShortlist({...(input.position!==undefined?{position:input.position}:{}),...(input.note!==undefined?{note:input.note}:{}),requestId,status:'proposed'});
   const client=await pool.connect();try{
    await client.query('BEGIN');
    if(!await lockLead(client,principal,leadId)){await client.query('ROLLBACK');return null;}
    const command=await beginCommand(client,principal,leadId,requestId,commandType,{leadId,propertyId,data});
    if(command.replay){await client.query('COMMIT');return command.response;}
    const req=await client.query('SELECT id,status FROM key_buyer_requirements WHERE lead_id=$1::uuid FOR UPDATE',[leadId]);
    if(!req.rowCount)throw invalid('buyer_requirement_required');
    if(req.rows[0].status!=='active')throw invalid('buyer_requirement_not_active');
    const property=await client.query(
     `SELECT p.id
      FROM key_properties p
      JOIN key_projects pr ON pr.id=p.project_id
      JOIN key_developers d ON d.id=pr.developer_id
      WHERE p.id=$1::uuid AND p.external_availability='available' AND p.availability_checked_at IS NOT NULL
        AND pr.status IN ('active','completed') AND d.status='active'
      FOR SHARE OF p,pr,d`,
     [propertyId]
    );
    if(!property.rowCount)throw invalid('property_not_available');
    const existing=await client.query('SELECT * FROM key_buyer_shortlist_items WHERE requirement_id=$1::uuid AND property_id=$2::uuid FOR UPDATE',[req.rows[0].id,propertyId]);
    let item,created=false;
    if(existing.rowCount){
     if(existing.rows[0].status!=='removed'){item=existing.rows[0];}
     else{
      const changed=await client.query("UPDATE key_buyer_shortlist_items SET status='proposed',position=$2,note=$3,updated_by=$4::uuid,updated_at=now() WHERE id=$1::uuid RETURNING *",[existing.rows[0].id,data.position??0,data.note??'',principal.userId]);
      item=changed.rows[0];
     }
    }else{
     const ins=await client.query("INSERT INTO key_buyer_shortlist_items(requirement_id,property_id,position,note,created_by,updated_by) VALUES($1::uuid,$2::uuid,$3,$4,$5::uuid,$5::uuid) RETURNING *",
      [req.rows[0].id,propertyId,data.position??0,data.note??'',principal.userId]);
     item=ins.rows[0];created=true;
    }
    if(created||existing.rows[0]?.status==='removed'){
     await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
       VALUES($1::uuid,'buyer_shortlist_item.added','buyer_shortlist_item',$2::uuid,$3::jsonb,$4::jsonb,$5,now())`,
      [principal.userId,item.id,JSON.stringify({status:existing.rows[0]?.status||null}),JSON.stringify({status:item.status,position:item.position}),requestId]);
    }
    const response=withoutFreeText({item,duplicate:!created&&existing.rows[0]?.status!=='removed'});
    await completeCommand(client,principal,leadId,requestId,commandType,command.payloadHash,response);
    await client.query('COMMIT');return response;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async suggest(principal,leadId,{limit=20}={}){
   validate(principal);if(!UUID.test(leadId||''))throw invalid('invalid_lead_id');
   if(!Number.isInteger(limit)||limit<1||limit>50)throw invalid('invalid_suggestion_limit');
   const client=await pool.connect();try{
    await client.query('BEGIN');
    if(!await lockLead(client,principal,leadId)){await client.query('ROLLBACK');return null;}
    const requirement=await client.query(
     `SELECT id,property_type,city,districts,budget_min,budget_max,rooms_min,rooms_max,
             area_min_sqm,area_max_sqm,payment_methods,mortgage_preferred,desired_move_in,
             notes,status,property_type_explicit,criterion_importance
      FROM key_buyer_requirements WHERE lead_id=$1::uuid FOR SHARE`,[leadId]);
    if(!requirement.rowCount||requirement.rows[0].status!=='active'){await client.query('COMMIT');return {requirement:projectRequirement(requirement.rows[0]),items:[]};}
    const r=requirement.rows[0];
    const hasCriteria=Boolean((typeof r.city==='string'&&r.city.trim().length>0)||r.districts?.length||r.budget_min!=null||r.budget_max!=null||r.rooms_min!=null||r.rooms_max!=null||r.area_min_sqm!=null||r.area_max_sqm!=null||r.property_type_explicit||r.payment_methods?.length||r.mortgage_preferred!=null||r.desired_move_in);
    if(!hasCriteria){await client.query('COMMIT');return {requirement:projectRequirement(r),items:[]};}
    const result=await client.query(
     `WITH candidates AS (
       SELECT p.id,p.project_id,p.unit_number,p.building,p.section,p.rooms,p.area_sqm,p.floor,p.floors_total,p.price,p.currency,p.finishing,p.layout_url,p.external_availability AS property_status,p.source_kind AS availability_source_kind,p.source_label AS availability_source_label,p.availability_checked_at,p.updated_at,
              pr.name AS project_name,pr.city,pr.address,d.name AS developer_name
       FROM key_properties p
       JOIN key_projects pr ON pr.id=p.project_id
       JOIN key_developers d ON d.id=pr.developer_id
       WHERE p.external_availability='available' AND p.availability_checked_at IS NOT NULL
         AND pr.status IN ('active','completed')
         AND d.status='active'
         AND NOT EXISTS(
           SELECT 1 FROM key_buyer_shortlist_items si
           WHERE si.requirement_id=$1::uuid AND si.property_id=p.id AND si.status<>'removed'
         )
      ),
      criterion_rows AS (
       SELECT c.id,v.criterion_key,v.importance,v.criterion_status
       FROM candidates c
       CROSS JOIN LATERAL (
        VALUES
         ('city'::text,COALESCE(NULLIF($10::jsonb->>'city',''),'preferred'),
          NULLIF(btrim(regexp_replace($2::text,'[[:space:]]+',' ','g')),'') IS NOT NULL,
          CASE
           WHEN NULLIF(btrim(regexp_replace($2::text,'[[:space:]]+',' ','g')),'') IS NULL THEN 'unknown'
           WHEN NULLIF(btrim(regexp_replace(c.city,'[[:space:]]+',' ','g')),'') IS NULL THEN 'unknown'
           WHEN replace(lower(btrim(regexp_replace(c.city,'[[:space:]]+',' ','g'))),'ё','е') =
                replace(lower(btrim(regexp_replace($2::text,'[[:space:]]+',' ','g'))),'ё','е') THEN 'match'
           ELSE 'mismatch' END::text),
         ('districts'::text,COALESCE(NULLIF($10::jsonb->>'districts',''),'informational'),
          cardinality($3::text[])>0,'unknown'::text),
         ('budget'::text,COALESCE(NULLIF($10::jsonb->>'budget',''),'preferred'),
          ($4::numeric IS NOT NULL OR $5::numeric IS NOT NULL),
          CASE
           WHEN c.currency IS DISTINCT FROM 'RUB' OR c.price IS NULL THEN 'unknown'
           WHEN ($4::numeric IS NULL OR c.price >= $4::numeric)
             AND ($5::numeric IS NULL OR c.price <= $5::numeric) THEN 'match'
           ELSE 'mismatch' END::text),
         ('rooms'::text,COALESCE(NULLIF($10::jsonb->>'rooms',''),'preferred'),
          ($6::numeric IS NOT NULL OR $7::numeric IS NOT NULL),
          CASE
           WHEN c.rooms IS NULL THEN 'unknown'
           WHEN ($6::numeric IS NULL OR c.rooms >= $6::numeric)
             AND ($7::numeric IS NULL OR c.rooms <= $7::numeric) THEN 'match'
           ELSE 'mismatch' END::text),
         ('area'::text,COALESCE(NULLIF($10::jsonb->>'area',''),'preferred'),
          ($8::numeric IS NOT NULL OR $9::numeric IS NOT NULL),
          CASE
           WHEN c.area_sqm IS NULL THEN 'unknown'
           WHEN ($8::numeric IS NULL OR c.area_sqm >= $8::numeric)
             AND ($9::numeric IS NULL OR c.area_sqm <= $9::numeric) THEN 'match'
           ELSE 'mismatch' END::text),
         ('propertyType'::text,COALESCE(NULLIF($10::jsonb->>'propertyType',''),'informational'),
          ($11::boolean IS TRUE AND NULLIF($12::text,'') IS NOT NULL),'unsupported'::text),
         ('paymentMethods'::text,COALESCE(NULLIF($10::jsonb->>'paymentMethods',''),'informational'),
          cardinality($13::text[])>0,'unsupported'::text),
         ('mortgagePreferred'::text,COALESCE(NULLIF($10::jsonb->>'mortgagePreferred',''),'informational'),
          $14::boolean IS NOT NULL,'unsupported'::text),
         ('desiredMoveIn'::text,COALESCE(NULLIF($10::jsonb->>'desiredMoveIn',''),'informational'),
          $15::date IS NOT NULL,'unsupported'::text)
       ) AS v(criterion_key,importance,is_applicable,criterion_status)
       WHERE v.is_applicable
      ),
      metrics AS (
       SELECT c.id,
        COUNT(cr.criterion_key)::int AS applicable_count,
        COUNT(*) FILTER (WHERE cr.criterion_status IN ('match','mismatch'))::int AS evaluated_count,
        COUNT(*) FILTER (WHERE cr.criterion_status='match')::int AS matched_count,
        COUNT(*) FILTER (WHERE cr.criterion_status='mismatch')::int AS required_mismatch_count_all,
        COUNT(*) FILTER (WHERE cr.criterion_status='unknown')::int AS unknown_count,
        COUNT(*) FILTER (WHERE cr.criterion_status='unsupported')::int AS unsupported_count,
        COUNT(*) FILTER (WHERE cr.importance='required')::int AS required_count,
        COUNT(*) FILTER (WHERE cr.importance='required' AND cr.criterion_status='mismatch')::int AS required_mismatch_count,
        COUNT(*) FILTER (WHERE cr.importance='required' AND cr.criterion_status IN ('unknown','unsupported'))::int AS required_unknown_count,
        COUNT(*) FILTER (WHERE cr.importance='preferred' AND cr.criterion_status IN ('match','mismatch'))::int AS preferred_evaluated_count,
        COUNT(*) FILTER (WHERE cr.importance='preferred' AND cr.criterion_status='match')::int AS preferred_match_count
       FROM candidates c
       LEFT JOIN criterion_rows cr ON cr.id=c.id
       GROUP BY c.id
      ),
      projected AS (
       SELECT c.*,
        m.applicable_count,m.evaluated_count,m.matched_count,m.required_mismatch_count_all AS mismatched_count,
        m.unknown_count,m.unsupported_count,m.required_count,m.required_mismatch_count,m.required_unknown_count,
        CASE WHEN m.required_count=0 THEN NULL
             ELSE (m.required_mismatch_count=0 AND m.required_unknown_count=0) END AS required_criteria_passed,
        CASE WHEN m.preferred_evaluated_count=0 THEN NULL
             ELSE round(100.0*m.preferred_match_count/m.preferred_evaluated_count)::int END AS preference_score,
        CASE WHEN m.applicable_count=0 THEN 0
             ELSE round(100.0*m.evaluated_count/m.applicable_count)::int END AS coverage_percent,
        CASE WHEN m.evaluated_count=0 THEN 'insufficient'
             WHEN round(100.0*m.evaluated_count/NULLIF(m.applicable_count,0))>=80 THEN 'high'
             WHEN round(100.0*m.evaluated_count/NULLIF(m.applicable_count,0))>=50 THEN 'medium'
             ELSE 'low' END AS data_confidence
       FROM candidates c JOIN metrics m ON m.id=c.id
      ),
      ranked AS (
       SELECT projected.*,
        CASE WHEN applicable_count=0 OR evaluated_count=0 THEN 'needs_review'
             WHEN required_mismatch_count>0 THEN 'near_match'
             WHEN required_unknown_count>0 THEN 'needs_review'
             ELSE 'qualified' END AS disposition
       FROM projected
      )
      SELECT ranked.*,
       jsonb_build_object(
        'disposition',disposition,
        'requiredCriteriaPassed',required_criteria_passed,
        'matchedCount',matched_count,
        'mismatchedCount',mismatched_count,
        'unknownCount',unknown_count,
        'unsupportedCount',unsupported_count,
        'evaluatedCount',evaluated_count,
        'applicableCount',applicable_count,
        'coveragePercent',coverage_percent,
        'preferenceScore',preference_score,
        'dataConfidence',data_confidence
       ) AS matching_v2_sql_metrics
      FROM ranked
      ORDER BY CASE disposition WHEN 'qualified' THEN 0 WHEN 'needs_review' THEN 1 WHEN 'near_match' THEN 2 ELSE 3 END,
       required_criteria_passed IS TRUE DESC,
       preference_score DESC NULLS LAST,
       coverage_percent DESC,
       CASE data_confidence WHEN 'high' THEN 0 WHEN 'medium' THEN 1 WHEN 'low' THEN 2 WHEN 'insufficient' THEN 3 ELSE 4 END,
       price ASC NULLS LAST,
       updated_at DESC,
       id ASC
      LIMIT $16`,
     [r.id,r.city,r.districts,r.budget_min,r.budget_max,r.rooms_min,r.rooms_max,r.area_min_sqm,r.area_max_sqm,
      r.criterion_importance||{},r.property_type_explicit===true,r.property_type,r.payment_methods||[],r.mortgage_preferred,r.desired_move_in,limit]);
    const items=result.rows.map(item=>({
     ...item,
     matchingV2:evaluateBuyerPropertyMatchV2(r,item),
     matchingV2SqlMetrics:item.matching_v2_sql_metrics
    }));
    // SQL owns canonical ordering; do not re-sort the limited candidate page in JavaScript.
    await client.query('COMMIT');return {requirement:projectRequirement(r),items};
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async updateItem(principal,leadId,itemId,input){
   validate(principal);if(!UUID.test(leadId||'')||!UUID.test(itemId||''))throw invalid('invalid_resource_id');
   const data=normalizeShortlist(input);if(!Object.keys(data).length)throw invalid('empty_shortlist_update');
   const requestId=normalizeRequestId(input.requestId),commandType='buyer_shortlist.update';
   const client=await pool.connect();try{
    await client.query('BEGIN');
    if(!await lockLead(client,principal,leadId)){await client.query('ROLLBACK');return null;}
    const command=await beginCommand(client,principal,leadId,requestId,commandType,{leadId,itemId,data});
    if(command.replay){await client.query('COMMIT');return command.response;}
    const current=await client.query(`SELECT si.* FROM key_buyer_shortlist_items si
      JOIN key_buyer_requirements r ON r.id=si.requirement_id
      WHERE r.lead_id=$1::uuid AND si.id=$2::uuid FOR UPDATE OF si`,[leadId,itemId]);
    if(!current.rowCount){await client.query('ROLLBACK');return null;}
    const before=current.rows[0];
    if (['presented','interested'].includes(data.status)) {
     const requirement = await client.query(
      'SELECT id,status FROM key_buyer_requirements WHERE lead_id=$1::uuid FOR SHARE',
      [leadId]
     );
     if (!requirement.rowCount || requirement.rows[0].status !== 'active') {
      throw invalid('buyer_requirement_not_active');
     }
     const property = await client.query(
      `SELECT p.id
       FROM key_properties p
       JOIN key_projects pr ON pr.id=p.project_id
       JOIN key_developers d ON d.id=pr.developer_id
       WHERE p.id=$1::uuid AND p.external_availability='available' AND p.availability_checked_at IS NOT NULL
         AND pr.status IN ('active','completed') AND d.status='active'
       FOR SHARE OF p,pr,d`,
      [before.property_id]
     );
     if (!property.rowCount) throw invalid('property_not_available');
     if(data.status==='presented') {
      const evidenceSchema = await client.query(
       "SELECT to_regclass('key_calendar_event_properties') AS relation"
      );
      if (!evidenceSchema.rows[0]?.relation) {
       throw invalid('showing_evidence_unavailable');
      }
      const evidence = await client.query(
       `SELECT e.id
        FROM key_calendar_events e
        JOIN key_calendar_event_properties ep ON ep.event_id=e.id
        WHERE e.lead_id=$1::uuid AND e.event_purpose='showing' AND e.status='completed'
          AND e.attendance_result='held' AND ep.property_id=$2::uuid
        ORDER BY e.ends_at DESC,e.id
        LIMIT 1
        FOR SHARE OF e`,
       [leadId,before.property_id]
      );
      if (!evidence.rowCount) {
       throw invalid('shortlist_item_not_presented_at_held_showing');
      }
     }
    }
    const keys=Object.keys(data),values=keys.map(k=>data[k]);
    const sets=keys.map((k,i)=>k+'=$'+(i+1));values.push(principal.userId,itemId);
    const updated=await client.query('UPDATE key_buyer_shortlist_items SET '+sets.join(',')+',updated_by=$'+(values.length-1)+'::uuid,updated_at=now() WHERE id=$'+values.length+'::uuid RETURNING *',values);
    const after=updated.rows[0];
    await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
      VALUES($1::uuid,'buyer_shortlist_item.updated','buyer_shortlist_item',$2::uuid,$3::jsonb,$4::jsonb,$5,now())`,
     [principal.userId,after.id,JSON.stringify({status:before.status,position:before.position,note_changed:false}),JSON.stringify({status:after.status,position:after.position,note_changed:before.note!==after.note}),requestId]);
    const response=withoutFreeText(after);
    await completeCommand(client,principal,leadId,requestId,commandType,command.payloadHash,response);
    await client.query('COMMIT');return response;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
