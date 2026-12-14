const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const DEAL_LIFECYCLE_STATUSES=Object.freeze(['booking_confirmed','documents_preparation','documents_requested','documents_received','documents_handed_to_developer','mortgage_approval','contract_preparation','contract_signed','registration','completed','cancelled']);
export const DEAL_LIFECYCLE_TRANSITIONS=Object.freeze({
 booking_confirmed:Object.freeze(['documents_requested','documents_preparation']),
 // Legacy deals move through the explicit handoff rather than bypassing it.
 documents_preparation:Object.freeze(['documents_requested']),
 documents_requested:Object.freeze(['documents_received']),
 documents_received:Object.freeze(['mortgage_approval','documents_handed_to_developer']),
 mortgage_approval:Object.freeze(['documents_handed_to_developer']),
 documents_handed_to_developer:Object.freeze(['contract_preparation']),
 contract_preparation:Object.freeze(['contract_signed']),
 contract_signed:Object.freeze(['registration']),
 registration:Object.freeze(['completed']),
 completed:Object.freeze([]),
 cancelled:Object.freeze([])
});
const STATUSES=DEAL_LIFECYCLE_STATUSES;
const NEXT=DEAL_LIFECYCLE_TRANSITIONS;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code),{status:422});
const conflict=code=>Object.assign(new Error(code),{status:409});
function validate(principal){
 if(!principal||principal.active!==true||!['agent','manager'].includes(principal.role)||!UUID.test(principal.userId||''))throw denied();
}
function text(value,name,max,{required=false}={}){
 if(value==null&&!required)return null;
 if(typeof value!=='string'||value.trim().length>max||(required&&!value.trim()))throw invalid('invalid_'+name);
 return value.trim()||null;
}
function status(value){if(typeof value!=='string'||!STATUSES.includes(value))throw invalid('invalid_status');return value;}
function signedTimestamp(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value))throw invalid('invalid_signed_at');
 const parsed=new Date(value);
 const datePart=value.slice(0,10),calendarDate=new Date(datePart+'T00:00:00.000Z');
 if(Number.isNaN(parsed.getTime())||Number.isNaN(calendarDate.getTime())||calendarDate.toISOString().slice(0,10)!==datePart)throw invalid('invalid_signed_at');
 // A signed contract date is a fact in the past, not a scheduled future milestone.
 // Allow five minutes for clock skew between the agency and developer systems.
 if(parsed.getTime()>Date.now()+5*60*1000)throw invalid('future_signed_at');
 return parsed.toISOString();
}
const SELECT=`SELECT e.id,e.deal_id,e.actor_id,e.from_status,e.to_status,e.note,e.evidence_attachment_id,e.signed_at,e.created_at,
                      u.display_name AS actor_name
               FROM key_deal_lifecycle_events e
               JOIN key_users u ON u.id=e.actor_id`;
export function createDealLifecycleRepository(pool,{authorizeConfirmSigned=null}={}){
 if(!pool||typeof pool.connect!=='function'||typeof pool.query!=='function')throw new TypeError('transaction_capable_pool_required');
 async function assertDealScope(client,principal,dealId,{lock=false,write=false}={}){
  const result=await client.query(
   `SELECT d.id,d.lead_id,d.property_id,d.booking_agent_id,l.responsible_user_id
    FROM key_deals d JOIN key_leads l ON l.lead_id=d.lead_id
    WHERE d.id=$1::uuid ${lock?'FOR UPDATE OF d,l':''}`,[dealId]);
  const deal=result.rows[0];
  const currentOwner=deal?.responsible_user_id===principal.userId;
  const formerBookingAgent=!write&&deal?.booking_agent_id===principal.userId;
  if(!deal||(principal.role==='agent'&&!currentOwner&&!formerBookingAgent))throw denied();
  return deal;
 }
 return Object.freeze({
  async list(principal,dealId,{sinceDays=null,limit=500}={}){
   validate(principal);if(!UUID.test(dealId||'')||!Number.isInteger(limit)||limit<1||limit>500||(sinceDays!==null&&(!Number.isInteger(sinceDays)||sinceDays<1||sinceDays>3650)))throw invalid('invalid_deal_id');
   const client=await pool.connect();
   try{
    await assertDealScope(client,principal,dealId);
    const result=await client.query(SELECT+` WHERE e.deal_id=$1::uuid AND ($2::int IS NULL OR e.created_at>=now()-($2::int*interval '1 day')) ORDER BY e.sequence_no DESC LIMIT $3`,[dealId,sinceDays,limit]);
    result.rows.reverse();
    return result.rows;
   }finally{client.release();}
  },
  async transition(principal,dealId,input={}){
   validate(principal);if(!UUID.test(dealId||''))throw invalid('invalid_deal_id');
   const toStatus=status(input.toStatus);
   const note=text(input.note,'note',2000);
   const idempotencyKey=text(input.idempotencyKey,'idempotency_key',200,{required:true});
   const evidenceAttachmentId=input.evidenceAttachmentId==null?null:input.evidenceAttachmentId;
   if(evidenceAttachmentId!==null&&!UUID.test(evidenceAttachmentId))throw invalid('invalid_evidence_attachment_id');
   const signedAt=input.signedAt==null?null:signedTimestamp(input.signedAt);
   if(toStatus==='contract_signed'&&!signedAt)throw invalid('contract_signed_signed_at_required');
   if(toStatus!=='contract_signed'&&(evidenceAttachmentId||signedAt))throw invalid('unexpected_contract_evidence');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['deal-lifecycle:'+principal.userId+':'+idempotencyKey]);
    const prior=await client.query(SELECT+` WHERE e.actor_id=$1::uuid AND e.idempotency_key=$2`,[principal.userId,idempotencyKey]);
    if(prior.rowCount){
     const event=prior.rows[0];
     if(event.deal_id!==dealId||event.to_status!==toStatus||(event.note??null)!==note||
        (event.evidence_attachment_id??null)!==evidenceAttachmentId||
        (event.signed_at?new Date(event.signed_at).toISOString():null)!==signedAt)throw conflict('idempotency_key_reused_with_different_payload');
     await assertDealScope(client,principal,dealId,{lock:true,write:true});
     if(event.to_status==='contract_signed'){
      if(principal.role!=='manager'||typeof authorizeConfirmSigned!=='function')throw denied();
      let allowed=false;try{allowed=await authorizeConfirmSigned({principal,dealId})===true;}catch{allowed=false;}
      if(!allowed)throw denied();
     }
     await client.query('COMMIT');return {duplicate:true,event};
    }
    const deal=await assertDealScope(client,principal,dealId,{lock:true,write:true});
    const latest=await client.query(`SELECT to_status,sequence_no FROM key_deal_lifecycle_events WHERE deal_id=$1::uuid ORDER BY sequence_no DESC LIMIT 1 FOR UPDATE`,[dealId]);
    const fromStatus=latest.rows[0]?.to_status;
    const sequenceNo=Number(latest.rows[0]?.sequence_no||0)+1;
    if(!fromStatus)throw invalid('deal_lifecycle_not_initialized');
    if(!NEXT[fromStatus]?.includes(toStatus)&&!(toStatus==='cancelled'&&!['completed','cancelled'].includes(fromStatus)))throw conflict('invalid_lifecycle_transition');
    if(toStatus==='contract_signed'){
     if(principal.role!=='manager'||typeof authorizeConfirmSigned!=='function')throw denied();
     let allowed=false;try{allowed=await authorizeConfirmSigned({principal,dealId})===true;}catch{allowed=false;}
     if(!allowed)throw denied();
     if(evidenceAttachmentId){
      const evidence=await client.query(
       `SELECT id,parent_type,parent_id,state FROM key_crm_attachments
        WHERE id=$1::uuid AND parent_type='deal' AND parent_id=$2::uuid
          AND state='available' AND scan_result='clean' AND sha256_hex IS NOT NULL AND scanned_at IS NOT NULL
        FOR UPDATE`,[evidenceAttachmentId,dealId]);
      if(!evidence.rowCount)throw conflict('signed_contract_attachment_not_available');
     }
    }
    const inserted=await client.query(
     `INSERT INTO key_deal_lifecycle_events(deal_id,sequence_no,actor_id,from_status,to_status,note,idempotency_key,evidence_attachment_id,signed_at)
      VALUES($1::uuid,$2,$3::uuid,$4,$5,$6,$7,$8::uuid,$9::timestamptz)
      RETURNING id,deal_id,sequence_no,actor_id,from_status,to_status,note,evidence_attachment_id,signed_at,created_at`,
     [dealId,sequenceNo,principal.userId,fromStatus,toStatus,note,idempotencyKey,evidenceAttachmentId,signedAt]);
    const event=inserted.rows[0];
    const inventoryStatus = toStatus === 'completed' ? 'sold' : toStatus === 'cancelled' ? 'available' : null;
    if (inventoryStatus && (await client.query(
      "UPDATE key_properties SET status=$2,updated_at=now() WHERE id=$1::uuid AND status='reserved' RETURNING id",
      [deal.property_id,inventoryStatus]
    )).rowCount) {
      const beforeStatus='reserved';
      await client.query(
       "INSERT INTO key_property_history(property_id,actor_id,event_type,before_state,after_state) VALUES($1::uuid,$2::uuid,'status_changed',$3::jsonb,$4::jsonb)",
       [deal.property_id,principal.userId,JSON.stringify({status:beforeStatus}),JSON.stringify({status:inventoryStatus,dealId})]);
      await client.query(
       "INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,'property.lifecycle_status_changed','property',$2::uuid,$3::jsonb,$4::jsonb,$5,now())",
       [principal.userId,deal.property_id,JSON.stringify({status:beforeStatus}),JSON.stringify({status:inventoryStatus,dealId}),idempotencyKey]);
    } else if (inventoryStatus && deal.property_id) {
      throw conflict('booked_property_not_reserved');
    }
    await client.query(
     `INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
      VALUES($1::uuid,'deal.lifecycle_changed','deal',$2::uuid,$3::jsonb,$4::jsonb,$5,now())`,
     [principal.userId,dealId,JSON.stringify({status:fromStatus}),JSON.stringify({status:toStatus,noteChanged:!!note,...(toStatus==='contract_signed'?{evidenceAttachmentId,signedAt}:{})}),idempotencyKey]);
    await client.query('COMMIT');return {duplicate:false,event};
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  }
 });
}
