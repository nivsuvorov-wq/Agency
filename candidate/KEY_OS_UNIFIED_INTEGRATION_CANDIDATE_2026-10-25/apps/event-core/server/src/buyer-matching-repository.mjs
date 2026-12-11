import { explainBuyerPropertyMatch } from './buyer-matching-explainer.mjs';
import { evaluateBuyerPropertyMatchV2 } from './buyer-matching-v2-evaluator.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code),{status:422});
const REQUIREMENT_FIELDS=Object.freeze({
 propertyType:'property_type',propertyTypeExplicit:'property_type_explicit',criterionImportance:'criterion_importance',city:'city',districts:'districts',budgetMin:'budget_min',budgetMax:'budget_max',
 roomsMin:'rooms_min',roomsMax:'rooms_max',areaMinSqm:'area_min_sqm',areaMaxSqm:'area_max_sqm',
 paymentMethods:'payment_methods',mortgagePreferred:'mortgage_preferred',desiredMoveIn:'desired_move_in',
 notes:'notes',status:'status'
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
 const n=Number(value);
 if(!Number.isFinite(n)||n<0||(integer&&!Number.isInteger(n)))throw invalid('invalid_'+key);
 return n;
}
function stringArray(value,key,maxItems=20){
 if(value==null)return [];
 if(!Array.isArray(value)||value.length>maxItems||value.some(v=>typeof v!=='string'||!v.trim()||v.trim().length>80))throw invalid('invalid_'+key);
 return [...new Set(value.map(v=>v.trim()))];
}
const IMPORTANCE_KEYS=new Set(['city','districts','budget','rooms','area','propertyType','paymentMethods','mortgagePreferred','desiredMoveIn']);
function normalizeImportance(value){
 if(value==null)return {};
 if(!value||typeof value!=='object'||Array.isArray(value))throw invalid('invalid_criterionImportance');
 const out={};
 for(const [key,importance] of Object.entries(value)){
  if(!IMPORTANCE_KEYS.has(key)||!['required','preferred','informational'].includes(importance))throw invalid('invalid_criterionImportance');
  out[key]=importance;
 }
 return out;
}
function normalizeRequirement(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw invalid('invalid_requirement_payload');
 const allowed=[...Object.keys(REQUIREMENT_FIELDS),'requestId'];
 if(Object.keys(input).some(k=>!allowed.includes(k)))throw invalid('invalid_requirement_fields');
 const out={};
 for(const [key,column] of Object.entries(REQUIREMENT_FIELDS)){
  if(!(key in input))continue;
  if(['budgetMin','budgetMax','roomsMin','roomsMax','areaMinSqm','areaMaxSqm'].includes(key))out[column]=amount(input[key],key);
  else if(key==='propertyTypeExplicit'){
   if(typeof input[key]!=='boolean')throw invalid('invalid_propertyTypeExplicit');
   out[column]=input[key];
  }else if(key==='criterionImportance')out[column]=normalizeImportance(input[key]);
  else if(['districts','paymentMethods'].includes(key))out[column]=stringArray(input[key],key);
  else if(key==='mortgagePreferred'){
   if(input[key]!==null&&typeof input[key]!=='boolean')throw invalid('invalid_mortgagePreferred');
   out[column]=input[key];
  }else if(key==='desiredMoveIn'){
   const v=input[key];if(v==null||v==='')out[column]=null;
   else if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v+'T00:00:00Z')))throw invalid('invalid_desiredMoveIn');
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
 if('position'in input){const n=Number(input.position);if(!Number.isInteger(n)||n<0||n>10000)throw invalid('invalid_shortlist_position');out.position=n;}
 if('note'in input)out.note=boundedText(input.note,'note',1000);
 return out;
}
export function createBuyerMatchingRepository(pool){
 if(!pool||typeof pool.query!=='function'||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
 async function lockLead(client,principal,leadId){
  const result=await client.query(
   `SELECT l.lead_id FROM key_leads l
    WHERE l.lead_id=$1::uuid
      AND ( ($2='manager') OR ($2='agent' AND l.responsible_user_id=$3::uuid) )
    FOR UPDATE`,[leadId,principal.role,principal.userId]);
  return result.rowCount>0;
 }
 async function read(client,leadId){
  const req=await client.query('SELECT * FROM key_buyer_requirements WHERE lead_id=$1::uuid',[leadId]);
  if(!req.rowCount)return null;
  const items=await client.query(
   `SELECT si.id,si.property_id,si.status,si.position,si.note,si.created_at,si.updated_at,
           p.unit_number,p.building,p.section,p.rooms,p.area_sqm,p.floor,p.floors_total,p.price,p.currency,p.finishing,p.layout_url,p.status AS property_status,
           pr.id AS project_id,pr.name AS project_name,pr.city,pr.address,
           d.id AS developer_id,d.name AS developer_name,
           latest_feedback.reaction AS latest_buyer_reaction,
           latest_feedback.created_at AS latest_buyer_reaction_at,
           latest_feedback.event_id AS latest_buyer_reaction_event_id,
           COALESCE(feedback_history.entries,'[]'::jsonb) AS buyer_feedback_history
    FROM key_buyer_shortlist_items si
    JOIN key_properties p ON p.id=si.property_id
    JOIN key_projects pr ON pr.id=p.project_id
    JOIN key_developers d ON d.id=pr.developer_id
    LEFT JOIN LATERAL (
      SELECT f.reaction,f.created_at,f.event_id
      FROM key_calendar_event_property_feedback f
      JOIN key_calendar_events e ON e.id=f.event_id
      WHERE e.lead_id=$2::uuid
        AND f.property_id=si.property_id
      ORDER BY f.created_at DESC,f.version DESC,f.id DESC
      LIMIT 1
    ) latest_feedback ON TRUE
    LEFT JOIN LATERAL (
      SELECT jsonb_agg(jsonb_build_object(
        'eventId',f.event_id,
        'eventTitle',e.title,
        'eventStartsAt',e.starts_at,
        'version',f.version,
        'reaction',f.reaction,
        'createdAt',f.created_at
      ) ORDER BY e.starts_at ASC,f.created_at ASC,f.version ASC,f.id ASC) AS entries
      FROM key_calendar_event_property_feedback f
      JOIN key_calendar_events e ON e.id=f.event_id
      WHERE e.lead_id=$2::uuid
        AND e.event_purpose='showing'
        AND e.status='completed'
        AND e.attendance_result='held'
        AND f.property_id=si.property_id
    ) feedback_history ON TRUE
    WHERE si.requirement_id=$1::uuid
    ORDER BY si.position,si.created_at,si.id`,[req.rows[0].id,leadId]);
  return {requirement:req.rows[0],items:items.rows};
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
   const client=await pool.connect();try{
    await client.query('BEGIN');
    if(!await lockLead(client,principal,leadId)){await client.query('ROLLBACK');return null;}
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
     [principal.userId,before?'buyer_requirement.updated':'buyer_requirement.created',after.id,JSON.stringify(auditView(before)),JSON.stringify(auditView(after)),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    const resultView=await read(client,leadId);
    await client.query('COMMIT');return resultView;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async addProperty(principal,leadId,propertyId,input={}){
   validate(principal);if(!UUID.test(leadId||'')||!UUID.test(propertyId||''))throw invalid('invalid_resource_id');
   if(input&&Object.keys(input).some(k=>!['propertyId','position','note','requestId'].includes(k)))throw invalid('invalid_shortlist_fields');
   const data=normalizeShortlist({position:input.position,note:input.note,requestId:input.requestId,status:'proposed'});
   const client=await pool.connect();try{
    await client.query('BEGIN');
    if(!await lockLead(client,principal,leadId)){await client.query('ROLLBACK');return null;}
    const req=await client.query('SELECT id,status FROM key_buyer_requirements WHERE lead_id=$1::uuid FOR UPDATE',[leadId]);
    if(!req.rowCount)throw invalid('buyer_requirement_required');
    if(req.rows[0].status!=='active')throw invalid('buyer_requirement_not_active');
    const property=await client.query("SELECT id FROM key_properties WHERE id=$1::uuid AND status='available' FOR SHARE",[propertyId]);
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
      [principal.userId,item.id,JSON.stringify({status:existing.rows[0]?.status||null}),JSON.stringify({status:item.status,position:item.position}),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    }
    await client.query('COMMIT');return {item,duplicate:!created&&existing.rows[0]?.status!=='removed'};
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async suggest(principal,leadId,{limit=20}={}){
   validate(principal);if(!UUID.test(leadId||''))throw invalid('invalid_lead_id');
   if(!Number.isInteger(limit)||limit<1||limit>50)throw invalid('invalid_suggestion_limit');
   const client=await pool.connect();try{
    await client.query('BEGIN');
    if(!await lockLead(client,principal,leadId)){await client.query('ROLLBACK');return null;}
    const requirement=await client.query('SELECT * FROM key_buyer_requirements WHERE lead_id=$1::uuid FOR SHARE',[leadId]);
    if(!requirement.rowCount||requirement.rows[0].status!=='active'){await client.query('COMMIT');return {requirement:requirement.rows[0]||null,items:[]};}
    const r=requirement.rows[0];
    const searchableCriteriaCount=[typeof r.city==='string'&&r.city.trim().length>0,r.budget_min!=null||r.budget_max!=null,r.rooms_min!=null||r.rooms_max!=null,r.area_min_sqm!=null||r.area_max_sqm!=null].filter(Boolean).length;
    const unsupportedCriteria=[];
    if(r.property_type_explicit)unsupportedCriteria.push('propertyType');
    if(r.payment_methods?.length)unsupportedCriteria.push('paymentMethods');
    if(r.mortgage_preferred!=null)unsupportedCriteria.push('mortgagePreferred');
    if(r.desired_move_in)unsupportedCriteria.push('desiredMoveIn');
    const hasSearchableCriteria=searchableCriteriaCount>0;
    if(!hasSearchableCriteria){
     await client.query('COMMIT');
     return {requirement:r,matching:{contractVersion:'buyer-matching-v2',scoreVersion:'buyer-fit-v2',status:'insufficient_criteria',searchableCriteriaCount,unsupportedCriteria,warnings:[...(r.districts?.length?['Район не имеет структурированного идентификатора и не используется как подтверждённый фильтр.']:[]),'Нет критериев, которые каталог может использовать для поиска кандидатов.']},items:[]};
    }
    const result=await client.query(
     `WITH candidates AS (
       SELECT p.id,p.project_id,p.unit_number,p.building,p.section,p.rooms,p.area_sqm,p.floor,p.floors_total,p.price,p.currency,p.finishing,p.layout_url,p.status,p.updated_at,
              pr.name AS project_name,pr.city,pr.address,d.name AS developer_name
       FROM key_properties p
       JOIN key_projects pr ON pr.id=p.project_id
       JOIN key_developers d ON d.id=pr.developer_id
       WHERE p.status='available'
         AND pr.status IN ('active','completed')
         AND d.status='active'
         AND NOT EXISTS (
           SELECT 1 FROM key_buyer_shortlist_items si
           WHERE si.requirement_id=$1::uuid
             AND si.property_id=p.id
             AND si.status<>'removed'
         )
      ), criteria AS (
       SELECT c.*,
              v.criterion_key,v.importance,v.criterion_status
       FROM candidates c
       CROSS JOIN LATERAL (VALUES
         ('city',COALESCE($14::jsonb->>'city','preferred'),
           CASE WHEN NULLIF(btrim(regexp_replace($2::text,'[[:space:]]+',' ','g')),'') IS NULL THEN NULL
                WHEN NULLIF(btrim(regexp_replace(c.city,'[[:space:]]+',' ','g')),'') IS NULL THEN 'unknown'
                WHEN replace(lower(btrim(regexp_replace(c.city,'[[:space:]]+',' ','g'))),'ё','е')=
                     replace(lower(btrim(regexp_replace($2::text,'[[:space:]]+',' ','g'))),'ё','е') THEN 'match'
                ELSE 'mismatch' END),
         ('districts',COALESCE($14::jsonb->>'districts','informational'),
           CASE WHEN cardinality($3::text[])>0 THEN 'unknown' ELSE NULL END),
         ('budget',COALESCE($14::jsonb->>'budget','preferred'),
           CASE WHEN $4::numeric IS NULL AND $5::numeric IS NULL THEN NULL
                WHEN c.price IS NULL OR c.currency IS DISTINCT FROM 'RUB' THEN 'unknown'
                WHEN ($4::numeric IS NULL OR c.price >= $4::numeric)
                 AND ($5::numeric IS NULL OR c.price <= $5::numeric) THEN 'match'
                ELSE 'mismatch' END),
         ('rooms',COALESCE($14::jsonb->>'rooms','preferred'),
           CASE WHEN $6::numeric IS NULL AND $7::numeric IS NULL THEN NULL
                WHEN c.rooms IS NULL THEN 'unknown'
                WHEN ($6::numeric IS NULL OR c.rooms >= $6::numeric)
                 AND ($7::numeric IS NULL OR c.rooms <= $7::numeric) THEN 'match'
                ELSE 'mismatch' END),
         ('area',COALESCE($14::jsonb->>'area','preferred'),
           CASE WHEN $8::numeric IS NULL AND $9::numeric IS NULL THEN NULL
                WHEN c.area_sqm IS NULL THEN 'unknown'
                WHEN ($8::numeric IS NULL OR c.area_sqm >= $8::numeric)
                 AND ($9::numeric IS NULL OR c.area_sqm <= $9::numeric) THEN 'match'
                ELSE 'mismatch' END),
         ('propertyType',COALESCE($14::jsonb->>'propertyType','informational'),
           CASE WHEN $10::boolean IS TRUE AND NULLIF(trim($15::text),'') IS NOT NULL THEN 'unsupported' ELSE NULL END),
         ('paymentMethods',COALESCE($14::jsonb->>'paymentMethods','informational'),
           CASE WHEN cardinality($11::text[])>0 THEN 'unsupported' ELSE NULL END),
         ('mortgagePreferred',COALESCE($14::jsonb->>'mortgagePreferred','informational'),
           CASE WHEN $12::boolean IS NOT NULL THEN 'unsupported' ELSE NULL END),
         ('desiredMoveIn',COALESCE($14::jsonb->>'desiredMoveIn','informational'),
           CASE WHEN $13::date IS NOT NULL THEN 'unsupported' ELSE NULL END)
       ) AS v(criterion_key,importance,criterion_status)
       WHERE v.criterion_status IS NOT NULL
      ), metrics AS (
       SELECT id,
         COUNT(*) AS applicable_count,
         COUNT(*) FILTER (WHERE criterion_status IN ('match','mismatch')) AS evaluated_count,
         COUNT(*) FILTER (WHERE criterion_status='match') AS matched_count,
         COUNT(*) FILTER (WHERE criterion_status='mismatch') AS mismatched_count,
         COUNT(*) FILTER (WHERE criterion_status='unknown') AS unknown_count,
         COUNT(*) FILTER (WHERE criterion_status='unsupported') AS unsupported_count,
         COUNT(*) FILTER (WHERE importance='required') AS required_count,
         COUNT(*) FILTER (WHERE importance='required' AND criterion_status='mismatch') AS required_mismatch_count,
         COUNT(*) FILTER (WHERE importance='required' AND criterion_status IN ('unknown','unsupported')) AS required_unknown_count,
         COUNT(*) FILTER (WHERE importance='preferred' AND criterion_status IN ('match','mismatch')) AS preferred_evaluated_count,
         COUNT(*) FILTER (WHERE importance='preferred' AND criterion_status='match') AS preferred_matched_count
       FROM criteria
       GROUP BY id
      ), ranked AS (
       SELECT c.*,
         COALESCE(m.applicable_count,0) AS applicable_count,
         COALESCE(m.evaluated_count,0) AS evaluated_count,
         COALESCE(m.matched_count,0) AS matched_count,
         COALESCE(m.mismatched_count,0) AS mismatched_count,
         COALESCE(m.unknown_count,0) AS unknown_count,
         COALESCE(m.unsupported_count,0) AS unsupported_count,
         CASE WHEN COALESCE(m.preferred_evaluated_count,0)=0 THEN NULL
              ELSE round(100.0*m.preferred_matched_count/m.preferred_evaluated_count)::int END AS preference_score,
         CASE WHEN COALESCE(m.applicable_count,0)=0 THEN 0
              ELSE round(100.0*m.evaluated_count/m.applicable_count)::int END AS coverage_percent,
         CASE WHEN COALESCE(m.required_count,0)=0 THEN NULL
              WHEN COALESCE(m.required_mismatch_count,0)=0 AND COALESCE(m.required_unknown_count,0)=0 THEN true
              ELSE false END AS required_criteria_passed,
         CASE WHEN COALESCE(m.applicable_count,0)=0 OR COALESCE(m.evaluated_count,0)=0 THEN 'needs_review'
              WHEN COALESCE(m.required_mismatch_count,0)>0 THEN 'near_match'
              WHEN COALESCE(m.required_unknown_count,0)>0 THEN 'needs_review'
              ELSE 'qualified' END AS disposition,
         CASE WHEN COALESCE(m.evaluated_count,0)=0 THEN 'insufficient'
              WHEN round(100.0*m.evaluated_count/NULLIF(m.applicable_count,0))>=80 THEN 'high'
              WHEN round(100.0*m.evaluated_count/NULLIF(m.applicable_count,0))>=50 THEN 'medium'
              ELSE 'low' END AS data_confidence
       FROM candidates c
       LEFT JOIN metrics m ON m.id=c.id
      )
      SELECT *,matched_count AS matched_criteria,applicable_count AS total_criteria
      FROM ranked
      ORDER BY CASE disposition WHEN 'qualified' THEN 0 WHEN 'needs_review' THEN 1 WHEN 'near_match' THEN 2 ELSE 3 END,
               CASE WHEN required_criteria_passed IS TRUE THEN 0 ELSE 1 END,
               preference_score DESC NULLS LAST,
               coverage_percent DESC,
               CASE data_confidence WHEN 'high' THEN 0 WHEN 'medium' THEN 1 WHEN 'low' THEN 2 ELSE 3 END,
               price ASC NULLS LAST,
               updated_at DESC,
               id ASC
      LIMIT $16`,
     [r.id,r.city,r.districts,r.budget_min,r.budget_max,r.rooms_min,r.rooms_max,r.area_min_sqm,r.area_max_sqm,r.property_type_explicit,r.payment_methods,r.mortgage_preferred,r.desired_move_in,JSON.stringify(r.criterion_importance||{}),r.property_type,limit]);
    const ranked=result.rows.map(property=>{
     const explanation=explainBuyerPropertyMatch(r,property);
     const matchingV2=evaluateBuyerPropertyMatchV2(r,property);
     const matchingV2SqlMetrics={
      disposition:property.disposition,
      requiredCriteriaPassed:property.required_criteria_passed,
      matchedCount:Number(property.matched_count),
      mismatchedCount:Number(property.mismatched_count),
      unknownCount:Number(property.unknown_count),
      unsupportedCount:Number(property.unsupported_count),
      evaluatedCount:Number(property.evaluated_count),
      applicableCount:Number(property.applicable_count),
      coveragePercent:Number(property.coverage_percent),
      preferenceScore:property.preference_score==null?null:Number(property.preference_score),
      dataConfidence:property.data_confidence
     };
     return {...property,...explanation,matchingV2,matchingV2SqlMetrics,matched_criteria:explanation.matchedCount,total_criteria:explanation.evaluatedCount,match_score:explanation.score};
    }); // SQL owns canonical ordering; do not reorder the limited page in JavaScript.
    const items=ranked.slice(0,limit);
    await client.query('COMMIT');return {requirement:r,matching:{contractVersion:'buyer-matching-v2',scoreVersion:'buyer-fit-v2',status:'ready',searchableCriteriaCount,unsupportedCriteria,warnings:r.districts?.length?['Район проверяется только как текстовая подсказка; принадлежность не подтверждена.']:[]},items};
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async updateItem(principal,leadId,itemId,input){
   validate(principal);if(!UUID.test(leadId||'')||!UUID.test(itemId||''))throw invalid('invalid_resource_id');
   const data=normalizeShortlist(input);if(!Object.keys(data).length)throw invalid('empty_shortlist_update');
   const client=await pool.connect();try{
    await client.query('BEGIN');
    if(!await lockLead(client,principal,leadId)){await client.query('ROLLBACK');return null;}
    const requirement=await client.query(
     'SELECT id,status FROM key_buyer_requirements WHERE lead_id=$1::uuid FOR UPDATE',[leadId]);
    if(!requirement.rowCount){await client.query('ROLLBACK');return null;}
    const current=await client.query(`SELECT si.* FROM key_buyer_shortlist_items si
      WHERE si.requirement_id=$1::uuid AND si.id=$2::uuid FOR UPDATE OF si`,[requirement.rows[0].id,itemId]);
    if(!current.rowCount){await client.query('ROLLBACK');return null;}
    const before=current.rows[0];
    if(['presented','interested'].includes(data.status)&&requirement.rows[0].status!=='active')
     throw invalid('buyer_requirement_not_active');
    if(data.status==='presented'){
     const showing=await client.query(
      `SELECT e.id FROM key_calendar_events e
       JOIN key_calendar_event_properties ep ON ep.event_id=e.id
       WHERE e.lead_id=$1::uuid AND ep.property_id=$2::uuid
         AND e.event_purpose='showing' AND e.status='completed'
         AND e.attendance_result='held'
       ORDER BY e.ends_at DESC,e.id ASC LIMIT 1
       FOR SHARE OF e`,[leadId,before.property_id]);
     if(!showing.rowCount)throw invalid('shortlist_item_not_presented_at_held_showing');
    }
    if(data.status==='interested'){
     const property=await client.query(
      `SELECT p.id FROM key_properties p
       JOIN key_projects pr ON pr.id=p.project_id
       JOIN key_developers d ON d.id=pr.developer_id
       WHERE p.id=$1::uuid AND p.status='available'
         AND pr.status IN ('active','completed') AND d.status='active'
       FOR SHARE OF p,pr,d`,[before.property_id]);
     if(!property.rowCount)throw invalid('property_not_available');
    }
    const keys=Object.keys(data),values=keys.map(k=>data[k]);
    const sets=keys.map((k,i)=>k+'=$'+(i+1));
    values.push(principal.userId,itemId);
    const updated=await client.query('UPDATE key_buyer_shortlist_items SET '+sets.join(',')+',updated_by=$'+(values.length-1)+'::uuid,updated_at=now() WHERE id=$'+values.length+'::uuid RETURNING *',values);
    const after=updated.rows[0];
    await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
      VALUES($1::uuid,'buyer_shortlist_item.updated','buyer_shortlist_item',$2::uuid,$3::jsonb,$4::jsonb,$5,now())`,
     [principal.userId,after.id,JSON.stringify({status:before.status,position:before.position,note_changed:false}),JSON.stringify({status:after.status,position:after.position,note_changed:before.note!==after.note}),typeof input.requestId==='string'?input.requestId.slice(0,200):'']);
    await client.query('COMMIT');return after;
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
