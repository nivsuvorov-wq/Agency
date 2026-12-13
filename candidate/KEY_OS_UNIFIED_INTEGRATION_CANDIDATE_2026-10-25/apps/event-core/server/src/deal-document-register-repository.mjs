const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STATUSES=Object.freeze(['needed','requested','received','handed_off','acknowledged']);
const NEXT=Object.freeze({needed:['requested'],requested:['received'],received:['handed_off'],handed_off:['acknowledged'],acknowledged:[]});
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
function timestamp(value,name){
 if(value==null)return null;
 if(typeof value!=='string')throw invalid('invalid_'+name);
 const match=value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|([+-])(\d{2}):(\d{2}))$/);
 if(!match)throw invalid('invalid_'+name);
 const year=match[1],month=match[2],day=match[3],hour=match[4],minute=match[5],second=match[6],fraction=match[7],offsetHour=match[10],offsetMinute=match[11];
 const parts=[year,month,day,hour,minute,second].map(Number);
 const [y,m,d,h,mi,se]=parts;
 const calendar=new Date(Date.UTC(y,m-1,d,h,mi,se,Number((fraction||'').padEnd(3,'0'))));
 if(calendar.getUTCFullYear()!==y||calendar.getUTCMonth()!==m-1||calendar.getUTCDate()!==d||
    calendar.getUTCHours()!==h||calendar.getUTCMinutes()!==mi||calendar.getUTCSeconds()!==se||
    (offsetHour&&Number(offsetHour)>23)||(offsetMinute&&Number(offsetMinute)>59))throw invalid('invalid_'+name);
 const parsed=Date.parse(value);
 if(Number.isNaN(parsed))throw invalid('invalid_'+name);
 return new Date(parsed).toISOString();
}
const ITEM_SELECT=`SELECT i.id,i.deal_id,i.type_key,i.title,i.is_required,i.status,i.responsible_employee_id,
 i.due_at,i.requested_at,i.received_at,i.handed_off_at,i.acknowledged_at,i.version,i.created_by,i.created_at,i.updated_at,
 u.display_name AS responsible_employee_name,
 (SELECT count(*)::int FROM key_deal_document_item_attachments a WHERE a.item_id=i.id) AS attachment_count
 FROM key_deal_document_items i
 LEFT JOIN key_users u ON u.id=i.responsible_employee_id`;
export function createDealDocumentRegisterRepository(pool){
 if(!pool||typeof pool.connect!=='function'||typeof pool.query!=='function')throw new TypeError('transaction_capable_pool_required');
 async function assertDealScope(client,principal,dealId,{lock=false,write=false}={}){
  const q=await client.query(`SELECT d.id,d.booking_agent_id,l.responsible_user_id FROM key_deals d JOIN key_leads l ON l.lead_id=d.lead_id WHERE d.id=$1::uuid ${lock?'FOR UPDATE OF d,l':''}`,[dealId]);
  const deal=q.rows[0];
  const currentOwner=deal?.responsible_user_id===principal.userId;
  const bookingAgentRead=!write&&deal?.booking_agent_id===principal.userId;
  if(!deal||(principal.role==='agent'&&!currentOwner&&!bookingAgentRead))throw denied();
  return deal;
 }
 async function assertItemScope(client,principal,dealId,itemId,{lock=false,write=false}={}){
  // Canonical write-lock order across deal operations: deal + lead first,
  // then the document item. This avoids item -> deal inversion as workflows grow.
  await assertDealScope(client,principal,dealId,{lock,write});
  const q=await client.query(`SELECT i.* FROM key_deal_document_items i WHERE i.id=$1::uuid AND i.deal_id=$2::uuid ${lock?'FOR UPDATE':''}`,[itemId,dealId]);
  if(!q.rowCount)throw Object.assign(new Error('not_found'),{status:404});
  return q.rows[0];
 }
 async function appendEvent(client,{itemId,actorId,type,fromStatus=null,toStatus=null,note=null,attachmentId=null,idempotencyKey}){
  const q=await client.query('SELECT COALESCE(max(sequence_no),0)+1 AS n FROM key_deal_document_item_events WHERE item_id=$1::uuid',[itemId]);
  const seq=Number(q.rows[0].n);
  return client.query(`INSERT INTO key_deal_document_item_events(item_id,sequence_no,actor_id,event_type,from_status,to_status,note,attachment_id,idempotency_key)
   VALUES($1::uuid,$2,$3::uuid,$4,$5,$6,$7,$8::uuid,$9) RETURNING *`,
   [itemId,seq,actorId,type,fromStatus,toStatus,note,attachmentId,idempotencyKey]);
 }
 return Object.freeze({
  async list(principal,dealId){
   validate(principal);if(!UUID.test(dealId||''))throw invalid('invalid_deal_id');
   const client=await pool.connect();let discardClientError=null;try{await assertDealScope(client,principal,dealId);
    const q=await client.query(ITEM_SELECT+` WHERE i.deal_id=$1::uuid ORDER BY i.is_required DESC,i.created_at,i.id`,[dealId]);
    return q.rows;
   }finally{client.release();}
  },
  async detail(principal,dealId,itemId){
   validate(principal);if(!UUID.test(dealId||'')||!UUID.test(itemId||''))throw invalid('invalid_resource_id');
   const client=await pool.connect();let discardClientError=null;try{await assertItemScope(client,principal,dealId,itemId);
    const [item,events,files]=await Promise.all([
     client.query(ITEM_SELECT+' WHERE i.id=$1::uuid',[itemId]),
     client.query(`SELECT e.*,u.display_name AS actor_name FROM key_deal_document_item_events e JOIN key_users u ON u.id=e.actor_id WHERE e.item_id=$1::uuid ORDER BY e.sequence_no`,[itemId]),
     client.query(`SELECT a.id,a.original_filename,a.detected_media_type,a.byte_size,a.state,a.scan_result,a.scanned_at,l.linked_by,l.linked_at
      FROM key_deal_document_item_attachments l JOIN key_crm_attachments a ON a.id=l.attachment_id WHERE l.item_id=$1::uuid ORDER BY l.linked_at,a.id`,[itemId])
    ]);
    return {item:item.rows[0],events:events.rows,attachments:files.rows};
   }finally{client.release();}
  },
  async create(principal,dealId,input={}){
   validate(principal);if(!UUID.test(dealId||''))throw invalid('invalid_deal_id');
   const title=text(input.title,'title',160,{required:true}),typeKey=text(input.typeKey,'type_key',100);
   if(typeof input.isRequired!=='boolean')throw invalid('invalid_is_required');
   const responsible=input.responsibleEmployeeId==null?null:input.responsibleEmployeeId;
   if(responsible!==null&&!UUID.test(responsible))throw invalid('invalid_responsible_employee_id');
   const dueAt=timestamp(input.dueAt,'due_at'),idempotencyKey=text(input.idempotencyKey,'idempotency_key',200,{required:true});
   if(idempotencyKey.length<8)throw invalid('invalid_idempotency_key');
   const client=await pool.connect();let discardClientError=null;try{
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['deal-document-create:'+principal.userId+':'+idempotencyKey]);
    const prior=await client.query(ITEM_SELECT+` WHERE i.created_by=$1::uuid AND i.idempotency_key=$2`,[principal.userId,idempotencyKey]);
    if(prior.rowCount){const item=prior.rows[0];if(item.deal_id!==dealId||item.title!==title||item.type_key!==typeKey||item.is_required!==input.isRequired||item.responsible_employee_id!==responsible||(item.due_at?new Date(item.due_at).toISOString():null)!==dueAt)throw conflict('idempotency_key_reused_with_different_payload');await assertDealScope(client,principal,dealId,{write:true});await client.query('COMMIT');return {duplicate:true,item};}
    await assertDealScope(client,principal,dealId,{lock:true,write:true});
    if(responsible){const u=await client.query("SELECT id FROM key_users WHERE id=$1::uuid AND active=true AND role='agent'",[responsible]);if(!u.rowCount)throw invalid('invalid_responsible_employee_id');}
    const inserted=await client.query(`INSERT INTO key_deal_document_items(deal_id,type_key,title,is_required,responsible_employee_id,due_at,created_by,idempotency_key)
     VALUES($1::uuid,$2,$3,$4,$5::uuid,$6::timestamptz,$7::uuid,$8) RETURNING id`,
     [dealId,typeKey,title,input.isRequired,responsible,dueAt,principal.userId,idempotencyKey]);
    const itemId=inserted.rows[0].id;
    await appendEvent(client,{itemId,actorId:principal.userId,type:'created',toStatus:'needed',idempotencyKey:'created:'+itemId});
    await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
      VALUES($1::uuid,'deal.document_item.created','deal_document_item',$2::uuid,'{}'::jsonb,$3::jsonb,$4,now())`,
      [principal.userId,itemId,JSON.stringify({dealId,title,isRequired:input.isRequired}),idempotencyKey]);
    const q=await client.query(ITEM_SELECT+' WHERE i.id=$1::uuid',[itemId]);await client.query('COMMIT');return {duplicate:false,item:q.rows[0]};
   }catch(e){
    try{await client.query('ROLLBACK');}
    catch(rollbackError){discardClientError=rollbackError;}
    throw e;
   }finally{client.release(discardClientError);}
  },
  async transition(principal,dealId,itemId,input={}){
   validate(principal);if(!UUID.test(dealId||'')||!UUID.test(itemId||''))throw invalid('invalid_resource_id');
   const toStatus=input.toStatus;if(!STATUSES.includes(toStatus))throw invalid('invalid_status');
   const note=text(input.note,'note',2000),idempotencyKey=text(input.idempotencyKey,'idempotency_key',200,{required:true});
   if(idempotencyKey.length<8)throw invalid('invalid_idempotency_key');
   const expectedVersion=input.expectedVersion;if(!Number.isInteger(expectedVersion)||expectedVersion<1)throw invalid('invalid_expected_version');
   const client=await pool.connect();let discardClientError=null;try{
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['deal-document-transition:'+principal.userId+':'+idempotencyKey]);
    const prior=await client.query(`SELECT e.*,i.deal_id FROM key_deal_document_item_events e JOIN key_deal_document_items i ON i.id=e.item_id WHERE e.actor_id=$1::uuid AND e.idempotency_key=$2`,[principal.userId,idempotencyKey]);
    if(prior.rowCount){const e=prior.rows[0];if(e.item_id!==itemId||e.deal_id!==dealId||e.to_status!==toStatus||(e.note??null)!==note)throw conflict('idempotency_key_reused_with_different_payload');await assertItemScope(client,principal,dealId,itemId,{write:true});const q=await client.query(ITEM_SELECT+' WHERE i.id=$1::uuid',[itemId]);await client.query('COMMIT');return {duplicate:true,item:q.rows[0],event:e};}
    const current=await assertItemScope(client,principal,dealId,itemId,{lock:true,write:true});
    if(current.version!==expectedVersion)throw conflict('document_item_version_conflict');
    if(!NEXT[current.status]?.includes(toStatus))throw conflict('invalid_document_item_transition');
    const stamp=toStatus==='requested'?'requested_at':toStatus==='received'?'received_at':toStatus==='handed_off'?'handed_off_at':toStatus==='acknowledged'?'acknowledged_at':null;
    const updated=await client.query(`UPDATE key_deal_document_items SET status=$2,version=version+1,updated_at=now()${stamp?', '+stamp+'=now()':''} WHERE id=$1::uuid AND version=$3 RETURNING id`,[itemId,toStatus,expectedVersion]);
    if(!updated.rowCount)throw conflict('document_item_version_conflict');
    const ev=await appendEvent(client,{itemId,actorId:principal.userId,type:'status_changed',fromStatus:current.status,toStatus,note,idempotencyKey});
    await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
      VALUES($1::uuid,'deal.document_item.status_changed','deal_document_item',$2::uuid,$3::jsonb,$4::jsonb,$5,now())`,
      [principal.userId,itemId,JSON.stringify({status:current.status,version:current.version}),JSON.stringify({status:toStatus,version:expectedVersion+1,note}),idempotencyKey]);
    const q=await client.query(ITEM_SELECT+' WHERE i.id=$1::uuid',[itemId]);await client.query('COMMIT');return {duplicate:false,item:q.rows[0],event:ev.rows[0]};
   }catch(e){
    try{await client.query('ROLLBACK');}
    catch(rollbackError){discardClientError=rollbackError;}
    throw e;
   }finally{client.release(discardClientError);}
  },
  async linkAttachment(principal,dealId,itemId,attachmentId,idempotencyKey){
   validate(principal);if(!UUID.test(dealId||'')||!UUID.test(itemId||'')||!UUID.test(attachmentId||''))throw invalid('invalid_resource_id');
   const key=text(idempotencyKey,'idempotency_key',200,{required:true});if(key.length<8)throw invalid('invalid_idempotency_key');
   const client=await pool.connect();let discardClientError=null;try{await client.query('BEGIN');await assertItemScope(client,principal,dealId,itemId,{lock:true,write:true});
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['deal-document-attachment:'+principal.userId+':'+key]);
    const prior=await client.query(`SELECT e.* FROM key_deal_document_item_events e WHERE e.actor_id=$1::uuid AND e.idempotency_key=$2`,[principal.userId,key]);
    if(prior.rowCount){if(prior.rows[0].item_id!==itemId||prior.rows[0].attachment_id!==attachmentId)throw conflict('idempotency_key_reused_with_different_payload');await client.query('COMMIT');return {duplicate:true,event:prior.rows[0]};}
    const a=await client.query(`SELECT id FROM key_crm_attachments WHERE id=$1::uuid AND parent_type='deal' AND parent_id=$2::uuid AND state='available' AND scan_result='clean' AND sha256_hex IS NOT NULL AND scanned_at IS NOT NULL FOR SHARE`,[attachmentId,dealId]);
    if(!a.rowCount)throw conflict('deal_attachment_not_clean_or_not_found');
    const linked=await client.query(`INSERT INTO key_deal_document_item_attachments(item_id,attachment_id,linked_by) VALUES($1::uuid,$2::uuid,$3::uuid) ON CONFLICT DO NOTHING RETURNING item_id`,[itemId,attachmentId,principal.userId]);
    if(!linked.rowCount){
     // The relationship may pre-exist under another request key. Persist this
     // request's key as an event too, so retries cannot reuse it for another file.
     const ev=await appendEvent(client,{itemId,actorId:principal.userId,type:'attachment_linked',attachmentId,idempotencyKey:key});
     await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
      VALUES($1::uuid,'deal.document_item.attachment_linked','deal_document_item',$2::uuid,'{}'::jsonb,$3::jsonb,$4,now())`,
      [principal.userId,itemId,JSON.stringify({attachmentId,alreadyLinked:true}),key]);
     await client.query('COMMIT');return {duplicate:true,event:ev.rows[0]};
    }
    const ev=await appendEvent(client,{itemId,actorId:principal.userId,type:'attachment_linked',attachmentId,idempotencyKey:key});
    await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
     VALUES($1::uuid,'deal.document_item.attachment_linked','deal_document_item',$2::uuid,'{}'::jsonb,$3::jsonb,$4,now())`,
     [principal.userId,itemId,JSON.stringify({attachmentId}),key]);
    await client.query('COMMIT');return {duplicate:false,event:ev.rows[0]};
   }catch(e){
    try{await client.query('ROLLBACK');}
    catch(rollbackError){discardClientError=rollbackError;}
    throw e;
   }finally{client.release(discardClientError);}
  }
 });
}
