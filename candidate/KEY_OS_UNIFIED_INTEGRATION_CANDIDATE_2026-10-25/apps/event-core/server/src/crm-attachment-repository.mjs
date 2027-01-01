import { Readable } from 'node:stream';
import { collectAttachmentStream, validateAttachmentContent } from './attachment-content-validator.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BYTES=50*1024*1024;
const MAX_ACTIVE_ATTACHMENT_PROCESSING=1;
const ALLOWED_TYPES=new Set(['application/pdf','image/jpeg','image/png','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code),{status:422});
const notFound=()=>Object.assign(new Error('not_found'),{status:404});
function textNote(value){if(typeof value!=='string'||value.trim().length>1000)throw invalid('invalid_review_note');return value.trim()||null;}
function validate(principal){
 if(!principal||principal.active!==true||!['agent','manager'].includes(principal.role)||!UUID.test(principal.userId||''))throw denied();
}
function safeName(value){
 if(typeof value!=='string')throw invalid('invalid_filename');
 const name=value.normalize('NFKC').replace(/[\/\\]/g,'_').replace(/[\x00-\x1f\x7f]/g,'_').trim();
 if(!name||name.length>255||name==='.'||name==='..')throw invalid('invalid_filename');
 return name;
}
async function withTransaction(pool,work){
 const client=await pool.connect();
 try{await client.query('BEGIN');const value=await work(client);await client.query('COMMIT');return value;}
 catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
 finally{client.release();}
}
export function createCrmAttachmentRepository(pool,{storage,scanner}={}){
 if(!pool||typeof pool.connect!=='function'||typeof pool.query!=='function')throw new TypeError('transaction_capable_pool_required');
 let activeAttachmentProcessing=0;
 if(!storage||typeof storage.createUploadUrl!=='function'||typeof storage.createDownloadUrl!=='function'||typeof storage.headObject!=='function'||typeof storage.readObject!=='function'||typeof storage.promoteObject!=='function'||typeof storage.deleteObject!=='function')throw new TypeError('attachment_storage_adapter_required');
 async function authorizeParent(client,principal,parentType,parentId,write=false){
  if(!['lead','contact','deal','property'].includes(parentType)||!UUID.test(parentId||''))throw invalid('invalid_parent_reference');
  let sql,values=principal.role==='manager'?[parentId]:[parentId,principal.userId];
  if(parentType==='lead')sql=principal.role==='manager'
   ? "SELECT l.lead_id AS id FROM key_leads l WHERE l.lead_id=$1::uuid"
   : "SELECT l.lead_id AS id FROM key_leads l WHERE l.lead_id=$1::uuid AND l.responsible_user_id=$2::uuid";
  else if(parentType==='contact')sql=principal.role==='manager'
   ? "SELECT c.id FROM key_contacts c WHERE c.id=$1::uuid AND EXISTS(SELECT 1 FROM key_leads l WHERE l.contact_id=c.id)"
   : "SELECT c.id FROM key_contacts c WHERE c.id=$1::uuid AND EXISTS(SELECT 1 FROM key_leads l WHERE l.contact_id=c.id AND l.responsible_user_id=$2::uuid)";
  else if(parentType==='deal'){
   if(principal.role==='manager')sql="SELECT d.id FROM key_deals d WHERE d.id=$1::uuid";
   else if(write)sql="SELECT d.id FROM key_deals d JOIN key_leads l ON l.lead_id=d.lead_id WHERE d.id=$1::uuid AND l.responsible_user_id=$2::uuid";
   else sql="SELECT d.id FROM key_deals d JOIN key_leads l ON l.lead_id=d.lead_id WHERE d.id=$1::uuid AND (l.responsible_user_id=$2::uuid OR d.booking_agent_id=$2::uuid)";
  }else if(parentType==='property'){
   if(write&&principal.role!=='manager')throw denied();
   if(principal.role==='manager')sql="SELECT p.id FROM key_properties p WHERE p.id=$1::uuid";
   else sql=`SELECT p.id FROM key_properties p
    WHERE p.id=$1::uuid AND (
     EXISTS(
      SELECT 1 FROM key_deals d JOIN key_leads l ON l.lead_id=d.lead_id
      WHERE d.property_id=p.id AND l.responsible_user_id=$2::uuid
     )
     OR EXISTS(
      SELECT 1 FROM key_calendar_event_properties ep
      JOIN key_calendar_events e ON e.id=ep.event_id
      WHERE ep.property_id=p.id AND e.event_purpose='showing'
       AND e.status IN ('scheduled','completed')
       AND (
        e.responsible_agent_id=$2::uuid
        OR EXISTS(SELECT 1 FROM key_leads l WHERE l.lead_id=e.lead_id AND l.responsible_user_id=$2::uuid)
        OR EXISTS(SELECT 1 FROM key_calendar_event_attendees a WHERE a.event_id=e.id AND a.user_id=$2::uuid)
       )
     )
    )`;
  }
  const result=await client.query(sql,values);
  if(!result.rowCount)throw notFound();
 }
 return Object.freeze({
  async list(principal,{parentType,parentId,limit=50}={}){
   validate(principal);
   if(!Number.isInteger(limit)||limit<1||limit>100)throw invalid('invalid_limit');
   return withTransaction(pool,async client=>{
    await authorizeParent(client,principal,parentType,parentId,false);
    const agentProjection='id,parent_type,parent_id,original_filename,detected_media_type,byte_size,state,review_status,review_note,created_at,scanned_at';
    const managerProjection='id,parent_type,parent_id,original_filename,detected_media_type,byte_size,state,review_status,reviewed_by,reviewed_at,review_note,uploaded_by,created_at,verified_at,scanned_at';
    const projection=principal.role==='manager'?managerProjection:agentProjection;
    const r=await client.query(`SELECT ${projection}
      FROM key_crm_attachments WHERE parent_type=$1 AND parent_id=$2::uuid AND state<>'deleted'
      ORDER BY created_at DESC,id DESC LIMIT $3`,[parentType,parentId,limit]);
    if(principal.role==='manager')return r.rows;
    return r.rows.map(row=>({
     id:row.id,parent_type:row.parent_type,parent_id:row.parent_id,
     original_filename:row.original_filename,detected_media_type:row.detected_media_type,
     byte_size:row.byte_size,state:row.state,review_status:row.review_status,
     review_note:row.review_note,created_at:row.created_at,scanned_at:row.scanned_at
    }));
   });
  },
  async createUploadIntent(principal,input={}){
   validate(principal);
   const parentType=input.parentType,parentId=input.parentId;
   const filename=safeName(input.filename);
   const mediaType=input.mediaType;
   const byteSize=Number(input.byteSize);
   const idempotencyKey=input.idempotencyKey;
   if(!ALLOWED_TYPES.has(mediaType))throw invalid('unsupported_file_type');
   if(!Number.isSafeInteger(byteSize)||byteSize<1||byteSize>MAX_BYTES)throw invalid('invalid_file_size');
   if(typeof idempotencyKey!=='string'||idempotencyKey.length<8||idempotencyKey.length>128)throw invalid('invalid_idempotency_key');
   return withTransaction(pool,async client=>{
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[principal.userId+':crm-attachment:'+idempotencyKey]);
    await authorizeParent(client,principal,parentType,parentId,true);
    const prior=await client.query('SELECT id,parent_type,parent_id,original_filename,detected_media_type,byte_size,state,storage_key FROM key_crm_attachments WHERE uploaded_by=$1::uuid AND idempotency_key=$2',[principal.userId,idempotencyKey]);
    if(prior.rowCount){
     const row=prior.rows[0];
     if(row.parent_type!==parentType||row.parent_id!==parentId||row.original_filename!==filename||row.detected_media_type!==mediaType||Number(row.byte_size)!==byteSize)throw Object.assign(new Error('idempotency_conflict'),{status:409});
     if(row.state!=='pending')throw Object.assign(new Error('upload_intent_already_consumed'),{status:409});
     const signed=await storage.createUploadUrl({attachmentId:row.id,contentType:mediaType,contentLength:byteSize});
     return {attachment:{id:row.id,filename:row.original_filename,state:row.state},upload:{url:signed.url,headers:signed.headers,expiresIn:signed.expiresIn}};
    }
    const created=await client.query('SELECT gen_random_uuid() AS id');
    const attachmentId=created.rows[0].id;
    const signed=await storage.createUploadUrl({attachmentId,contentType:mediaType,contentLength:byteSize});
    const inserted=await client.query(`INSERT INTO key_crm_attachments
      (id,parent_type,parent_id,storage_key,original_filename,detected_media_type,byte_size,uploaded_by,idempotency_key)
      VALUES($1::uuid,$2,$3::uuid,$4,$5,$6,$7,$8::uuid,$9)
      RETURNING id,parent_type,parent_id,original_filename,detected_media_type,byte_size,state,created_at`,
      [attachmentId,parentType,parentId,signed.storageKey,filename,mediaType,byteSize,principal.userId,idempotencyKey]);
    await client.query("INSERT INTO key_crm_attachment_audit(attachment_id,actor_id,action,details) VALUES($1::uuid,$2::uuid,'intent_created',$3::jsonb)",
      [attachmentId,principal.userId,JSON.stringify({parentType,byteSize,mediaType})]);
    return {attachment:inserted.rows[0],upload:{url:signed.url,headers:signed.headers,expiresIn:signed.expiresIn}};
   });
  },
  async completeUpload(principal,attachmentId){
   validate(principal);if(!UUID.test(attachmentId||''))throw invalid('invalid_attachment_id');
   if(!scanner||typeof scanner.scanStream!=='function')throw Object.assign(new Error('attachment_scanner_unavailable'),{status:503});
   if(activeAttachmentProcessing>=MAX_ACTIVE_ATTACHMENT_PROCESSING)throw Object.assign(new Error('attachment_scan_busy'),{status:503});
   activeAttachmentProcessing+=1;
   try{
   const claimed=await withTransaction(pool,async client=>{
    const found=await client.query("SELECT * FROM key_crm_attachments WHERE id=$1::uuid AND state IN ('pending','quarantined') FOR UPDATE",[attachmentId]);
    if(!found.rowCount)throw notFound();
    const row=found.rows[0];
    await authorizeParent(client,principal,row.parent_type,row.parent_id,true);
    const object=await storage.headObject({storageKey:row.storage_key});
    const actualSize=Number(object.ContentLength);
    if(typeof object.ETag!=='string'||!object.ETag.trim())throw Object.assign(new Error('attachment_storage_etag_unavailable'),{status:503});
    if(!Number.isSafeInteger(actualSize)||actualSize!==Number(row.byte_size)){
     await client.query("UPDATE key_crm_attachments SET state='rejected',scan_result='error',scanned_at=now() WHERE id=$1::uuid",[attachmentId]);
     await client.query("INSERT INTO key_crm_attachment_audit(attachment_id,actor_id,action,details) VALUES($1::uuid,$2::uuid,'scan_rejected',$3::jsonb)",
      [attachmentId,principal.userId,JSON.stringify({reason:'size_mismatch',expectedSize:Number(row.byte_size),actualSize:Number.isSafeInteger(actualSize)?actualSize:null})]);
     return {rejected:true,id:attachmentId,state:'rejected'};
    }
    await client.query("UPDATE key_crm_attachments SET state='scanning',verified_at=now(),scan_result=NULL,scanned_at=NULL WHERE id=$1::uuid",[attachmentId]);
    await client.query("INSERT INTO key_crm_attachment_audit(attachment_id,actor_id,action,details) VALUES($1::uuid,$2::uuid,'verified',$3::jsonb)",
      [attachmentId,principal.userId,JSON.stringify({verifiedSize:actualSize})]);
    return {id:row.id,storageKey:row.storage_key,byteSize:Number(row.byte_size),declaredMediaType:row.detected_media_type,filename:row.original_filename,sourceETag:object.ETag};
   });
   if(claimed.rejected)return claimed;

   let scan;
   try{
    const object=await storage.readObject({storageKey:claimed.storageKey});
    if(Number(object.contentLength)!==claimed.byteSize)throw new Error('attachment_stream_size_mismatch');
    if(!object.eTag||object.eTag!==claimed.sourceETag)throw new Error('attachment_object_changed');
    const bytes=await collectAttachmentStream(object.body,{maxBytes:MAX_BYTES});
    const content=validateAttachmentContent({bytes,filename:claimed.filename,declaredMediaType:claimed.declaredMediaType});
    if(content.byteSize!==claimed.byteSize)throw new Error('attachment_stream_size_mismatch');
    scan=await scanner.scanStream(Readable.from([bytes]));
    if(scan.byteSize!==claimed.byteSize||scan.sha256Hex!==content.sha256Hex)throw new Error('attachment_stream_integrity_mismatch');
   }catch(error){
    const invalidContent=error?.status===422;
    await withTransaction(pool,async client=>{
     await client.query(invalidContent
      ? "UPDATE key_crm_attachments SET state='rejected',scan_result='error',scanned_at=now(),scan_provider_ref=$2 WHERE id=$1::uuid AND state='scanning'"
      : "UPDATE key_crm_attachments SET state='quarantined',scan_result='error',scanned_at=now(),scan_provider_ref=$2 WHERE id=$1::uuid AND state='scanning'",
      [attachmentId,scanner.provider||'clamd']);
     await client.query("INSERT INTO key_crm_attachment_audit(attachment_id,actor_id,action,details) VALUES($1::uuid,$2::uuid,'scan_rejected',$3::jsonb)",
      [attachmentId,principal.userId,JSON.stringify({reason:invalidContent?'content_validation_failed':error?.message?.includes('size_mismatch')?'size_mismatch':'scanner_error'})]);
    });
    if(invalidContent)throw error;
    if(error?.message?.includes('size_mismatch'))throw invalid('attachment_stream_size_mismatch');
    throw Object.assign(new Error('attachment_scan_temporarily_unavailable'),{status:503});
   }

   if(scan.result==='infected'){
    return withTransaction(pool,async client=>{
     const updated=await client.query("UPDATE key_crm_attachments SET state='rejected',scan_result='infected',scan_provider_ref=$2,sha256_hex=$3,scanned_at=now() WHERE id=$1::uuid AND state='scanning' RETURNING id,state,scan_result,scanned_at",
      [attachmentId,scan.providerRef||scan.provider||'clamd',scan.sha256Hex]);
     if(!updated.rowCount)throw Object.assign(new Error('attachment_scan_state_changed'),{status:409});
     await client.query("INSERT INTO key_crm_attachment_audit(attachment_id,actor_id,action,details) VALUES($1::uuid,$2::uuid,'scan_rejected',$3::jsonb)",
      [attachmentId,principal.userId,JSON.stringify({reason:'malware_detected',provider:'clamd'})]);
     return updated.rows[0];
    });
   }
   if(scan.result!=='clean'||!/^[0-9a-f]{64}$/i.test(scan.sha256Hex||'')){
    await withTransaction(pool,async client=>{
     await client.query("UPDATE key_crm_attachments SET state='quarantined',scan_result='error',scanned_at=now(),scan_provider_ref=$2 WHERE id=$1::uuid AND state='scanning'",
      [attachmentId,scanner.provider||'clamd']);
     await client.query("INSERT INTO key_crm_attachment_audit(attachment_id,actor_id,action,details) VALUES($1::uuid,$2::uuid,'scan_rejected',$3::jsonb)",
      [attachmentId,principal.userId,JSON.stringify({reason:'invalid_scanner_result'})]);
    });
    throw Object.assign(new Error('attachment_scan_temporarily_unavailable'),{status:503});
   }

   const destinationKey=claimed.storageKey.replace(/\/quarantine$/,'/blob');
   try{
    await storage.promoteObject({sourceKey:claimed.storageKey,destinationKey,sourceETag:claimed.sourceETag});
   }catch(error){
    await withTransaction(pool,async client=>{
     await client.query("UPDATE key_crm_attachments SET state='quarantined',scan_result='error',scanned_at=now(),scan_provider_ref=$2 WHERE id=$1::uuid AND state='scanning'",
      [attachmentId,scan.provider||'clamd']);
     await client.query("INSERT INTO key_crm_attachment_audit(attachment_id,actor_id,action,details) VALUES($1::uuid,$2::uuid,'scan_rejected',$3::jsonb)",
      [attachmentId,principal.userId,JSON.stringify({reason:'storage_promotion_failed'})]);
    });
    throw Object.assign(new Error('attachment_storage_promotion_unavailable'),{status:503,cause:error});
   }

   const available=await withTransaction(pool,async client=>{
    const updated=await client.query("UPDATE key_crm_attachments SET storage_key=$2,state='available',sha256_hex=$3,scan_result='clean',scan_provider_ref=$4,scanned_at=now(),review_status='pending',reviewed_by=NULL,reviewed_at=NULL,review_note=NULL WHERE id=$1::uuid AND state='scanning' RETURNING id,state,byte_size,sha256_hex,scan_result,scanned_at",
     [attachmentId,destinationKey,scan.sha256Hex,scan.providerRef||'clamd:clean']);
    if(!updated.rowCount)throw Object.assign(new Error('attachment_scan_state_changed'),{status:409});
    await client.query("INSERT INTO key_crm_attachment_audit(attachment_id,actor_id,action,details) VALUES($1::uuid,$2::uuid,'scan_clean',$3::jsonb)",
     [attachmentId,principal.userId,JSON.stringify({provider:'clamd',sha256Hex:scan.sha256Hex,byteSize:scan.byteSize})]);
    return updated.rows[0];
   });
   try{
    await storage.deleteObject({storageKey:claimed.storageKey});
    await pool.query("INSERT INTO key_crm_attachment_audit(attachment_id,actor_id,action,details) VALUES($1::uuid,$2::uuid,'storage_deleted',$3::jsonb)",
     [attachmentId,principal.userId,JSON.stringify({object:'quarantine'})]);
   }catch{
    // The verified blob is already committed and remains private; a stale quarantine
    // object is safe but should be removed by the storage-retention reconciler.
   }
   return available;
   }finally{activeAttachmentProcessing-=1;}
  },
  async listReviewQueue(principal,{limit=50}={}){
   validate(principal);
   if(principal.role!=='manager')throw denied();
   if(!Number.isInteger(limit)||limit<1||limit>100)throw invalid('invalid_limit');
   const result=await pool.query(
    `SELECT id,parent_type,parent_id,original_filename,detected_media_type,byte_size,state,
            review_status,uploaded_by,created_at,scanned_at
     FROM key_crm_attachments
     WHERE state='available' AND review_status='pending'
     ORDER BY created_at ASC,id ASC LIMIT $1`,[limit]);
   return result.rows;
  },
  async review(principal,attachmentId,input={}){
   validate(principal);
   if(principal.role!=='manager')throw denied();
   if(!UUID.test(attachmentId||''))throw invalid('invalid_attachment_id');
   const decision=input.decision;
   if(!['approved','rejected','changes_requested'].includes(decision))throw invalid('invalid_review_decision');
   const note=input.note==null?null:textNote(input.note);
   if(decision!=='approved'&&!note)throw invalid('review_note_required');
   return withTransaction(pool,async client=>{
    const found=await client.query("SELECT * FROM key_crm_attachments WHERE id=$1::uuid FOR UPDATE",[attachmentId]);
    if(!found.rowCount)throw notFound();
    const row=found.rows[0];
    await authorizeParent(client,principal,row.parent_type,row.parent_id,false);
    if(row.state!=='available')throw Object.assign(new Error('attachment_not_available'),{status:409});
    if(row.review_status!=='pending')throw Object.assign(new Error('attachment_review_already_resolved'),{status:409});
    const updated=await client.query(
     `UPDATE key_crm_attachments
      SET review_status=$2,reviewed_by=$3::uuid,reviewed_at=now(),review_note=$4
      WHERE id=$1::uuid AND state='available' AND review_status='pending'
      RETURNING id,state,review_status,reviewed_by,reviewed_at,review_note`,
     [attachmentId,decision,principal.userId,note]);
    if(!updated.rowCount)throw Object.assign(new Error('attachment_review_state_changed'),{status:409});
    await client.query(
     "INSERT INTO key_crm_attachment_audit(attachment_id,actor_id,action,details) VALUES($1::uuid,$2::uuid,'manager_reviewed',$3::jsonb)",
     [attachmentId,principal.userId,JSON.stringify({decision})]);
    return updated.rows[0];
   });
  },
  async linkCommissionBasisEvidence(principal,input={}){
   validate(principal);
   if(principal.role!=='manager')throw denied();
   const dealId=input.dealId,basisId=input.basisId,attachmentId=input.attachmentId;
   const requestId=input.requestId,idempotencyKey=input.idempotencyKey;
   if(!UUID.test(dealId||'')||!UUID.test(basisId||'')||!UUID.test(attachmentId||''))throw invalid('invalid_commission_evidence_reference');
   if(typeof requestId!=='string'||!requestId.trim()||requestId.trim().length>200||Array.from(requestId).some(ch=>ch.charCodeAt(0)<32||ch.charCodeAt(0)===127))throw invalid('invalid_request_id');
   if(typeof idempotencyKey!=='string'||idempotencyKey.length<8||idempotencyKey.length>128)throw invalid('invalid_idempotency_key');
   return withTransaction(pool,async client=>{
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[principal.userId+':commission-evidence-link:'+idempotencyKey]);
    // Bind even idempotent retries to the exact deal before returning prior results.
    const scopedBasis=await client.query(
     'SELECT id FROM key_finance_commission_bases WHERE id=$1::uuid AND deal_id=$2::uuid FOR KEY SHARE',
     [basisId,dealId]);
    if(!scopedBasis.rowCount)throw notFound();
    const prior=await client.query(
     'SELECT commission_basis_id,attachment_id,request_id FROM key_finance_commission_basis_evidence WHERE linked_by=$1::uuid AND idempotency_key=$2',
     [principal.userId,idempotencyKey]);
    if(prior.rowCount){
     const row=prior.rows[0];
     if(row.commission_basis_id!==basisId||row.attachment_id!==attachmentId||row.request_id!==requestId)
      throw Object.assign(new Error('idempotency_conflict'),{status:409});
     return {duplicate:true,commissionBasisId:row.commission_basis_id,attachmentId:row.attachment_id};
    }
    const basisResult=await client.query(
     'SELECT id,deal_id,expected_commission,partner_terms_version_ref FROM key_finance_commission_bases WHERE id=$1::uuid AND deal_id=$2::uuid FOR UPDATE',
     [basisId,dealId]);
    const basis=basisResult.rows[0];
    if(!basis)throw notFound();
    if(basis.expected_commission==null||typeof basis.partner_terms_version_ref!=='string'||!basis.partner_terms_version_ref.trim())
     throw Object.assign(new Error('commission_basis_terms_and_amount_required'),{status:409});
    const attachmentResult=await client.query(
     'SELECT id,parent_type,parent_id,state,scan_result,sha256_hex,scanned_at,review_status,reviewed_by,reviewed_at FROM key_crm_attachments WHERE id=$1::uuid FOR SHARE',
     [attachmentId]);
    const attachment=attachmentResult.rows[0];
    if(!attachment||attachment.parent_type!=='deal'||attachment.parent_id!==dealId)throw notFound();
    if(attachment.state!=='available'||attachment.scan_result!=='clean'||!attachment.sha256_hex||!attachment.scanned_at||
       attachment.review_status!=='approved'||!attachment.reviewed_by||!attachment.reviewed_at)
     throw Object.assign(new Error('commission_basis_evidence_requires_manager_approved_clean_attachment'),{status:409});
    const inserted=await client.query(
     `INSERT INTO key_finance_commission_basis_evidence (commission_basis_id,attachment_id,linked_by,request_id,idempotency_key)
      VALUES($1::uuid,$2::uuid,$3::uuid,$4,$5)
      RETURNING commission_basis_id,attachment_id,linked_by,linked_at`,
     [basisId,attachmentId,principal.userId,requestId.trim(),idempotencyKey]);
    return {duplicate:false,commissionBasisId:inserted.rows[0].commission_basis_id,attachmentId:inserted.rows[0].attachment_id};
   });
  },
  async revokeCommissionBasisEvidence(principal,input={}){
   validate(principal);
   if(principal.role!=='manager')throw denied();
   const dealId=input.dealId,basisId=input.basisId,attachmentId=input.attachmentId;
   const requestId=input.requestId,idempotencyKey=input.idempotencyKey,reasonCode=input.reasonCode;
   if(!UUID.test(dealId||'')||!UUID.test(basisId||'')||!UUID.test(attachmentId||''))throw invalid('invalid_commission_evidence_reference');
   if(typeof requestId!=='string'||!requestId.trim()||requestId.trim().length>200||Array.from(requestId).some(ch=>ch.charCodeAt(0)<32||ch.charCodeAt(0)===127))throw invalid('invalid_request_id');
   if(typeof idempotencyKey!=='string'||idempotencyKey.length<8||idempotencyKey.length>128)throw invalid('invalid_idempotency_key');
   if(!['incorrect_document','replaced','expired','duplicate','other'].includes(reasonCode))throw invalid('invalid_revocation_reason');
   return withTransaction(pool,async client=>{
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[principal.userId+':commission-evidence-revoke:'+idempotencyKey]);
    const basis=await client.query('SELECT id FROM key_finance_commission_bases WHERE id=$1::uuid AND deal_id=$2::uuid FOR UPDATE',[basisId,dealId]);
    if(!basis.rowCount)throw notFound();
    const prior=await client.query(
     'SELECT commission_basis_id,attachment_id,request_id,reason_code FROM key_finance_commission_basis_evidence_revocations WHERE revoked_by=$1::uuid AND idempotency_key=$2',
     [principal.userId,idempotencyKey]);
    if(prior.rowCount){
     const row=prior.rows[0];
     if(row.commission_basis_id!==basisId||row.attachment_id!==attachmentId||row.request_id!==requestId||row.reason_code!==reasonCode)
      throw Object.assign(new Error('idempotency_conflict'),{status:409});
     return {duplicate:true,commissionBasisId:row.commission_basis_id,attachmentId:row.attachment_id};
    }
    const linked=await client.query(
     'SELECT commission_basis_id,attachment_id FROM key_finance_commission_basis_evidence WHERE commission_basis_id=$1::uuid AND attachment_id=$2::uuid',
     [basisId,attachmentId]);
    if(!linked.rowCount)throw notFound();
    const inserted=await client.query(
     `INSERT INTO key_finance_commission_basis_evidence_revocations (commission_basis_id,attachment_id,revoked_by,reason_code,request_id,idempotency_key)
      VALUES($1::uuid,$2::uuid,$3::uuid,$4,$5,$6)
      RETURNING commission_basis_id,attachment_id,revoked_by,revoked_at`,
     [basisId,attachmentId,principal.userId,reasonCode,requestId.trim(),idempotencyKey]);
    return {duplicate:false,commissionBasisId:inserted.rows[0].commission_basis_id,attachmentId:inserted.rows[0].attachment_id};
   });
  },
  async createDownload(principal,attachmentId){
   validate(principal);if(!UUID.test(attachmentId||''))throw invalid('invalid_attachment_id');
   return withTransaction(pool,async client=>{
    const r=await client.query("SELECT id,parent_type,parent_id,state FROM key_crm_attachments WHERE id=$1::uuid FOR SHARE",[attachmentId]);
    if(!r.rowCount)throw notFound();
    const row=r.rows[0];
    await authorizeParent(client,principal,row.parent_type,row.parent_id,false);
    if(row.state!=='available')throw Object.assign(new Error('attachment_not_available'),{status:409});
    const signed=await storage.createDownloadUrl({attachmentId});
    await client.query("INSERT INTO key_crm_attachment_audit(attachment_id,actor_id,action,details) VALUES($1::uuid,$2::uuid,'download_authorized','{}'::jsonb)",[attachmentId,principal.userId]);
    return {url:signed.url,expiresIn:signed.expiresIn};
   });
  },
  async delete(principal,attachmentId){
   validate(principal);if(!UUID.test(attachmentId||''))throw invalid('invalid_attachment_id');
   const deleted=await withTransaction(pool,async client=>{
    const r=await client.query("SELECT * FROM key_crm_attachments WHERE id=$1::uuid AND state<>'deleted' FOR UPDATE",[attachmentId]);
    if(!r.rowCount)throw notFound();
    const row=r.rows[0];await authorizeParent(client,principal,row.parent_type,row.parent_id,true);
    if(row.state==='scanning')throw Object.assign(new Error('attachment_scan_in_progress'),{status:409});
    const evidence=await client.query('SELECT 1 FROM key_deal_lifecycle_events WHERE evidence_attachment_id=$1::uuid LIMIT 1',[attachmentId]);
    if(evidence.rowCount)throw Object.assign(new Error('signed_contract_evidence_retention_required'),{status:409});
    const updated=await client.query("UPDATE key_crm_attachments SET state='deleted',deleted_at=now(),deleted_by=$2::uuid WHERE id=$1::uuid RETURNING id,state,deleted_at,storage_key",[attachmentId,principal.userId]);
    await client.query("INSERT INTO key_crm_attachment_audit(attachment_id,actor_id,action,details) VALUES($1::uuid,$2::uuid,'delete_requested','{}'::jsonb)",[attachmentId,principal.userId]);
    return updated.rows[0];
   });
   try{
    await storage.deleteObject({storageKey:deleted.storage_key});
    await pool.query("INSERT INTO key_crm_attachment_audit(attachment_id,actor_id,action,details) VALUES($1::uuid,$2::uuid,'storage_deleted',$3::jsonb)",
     [attachmentId,principal.userId,JSON.stringify({object:deleted.storage_key.endsWith('/blob')?'blob':'quarantine'})]);
   }catch{
    return {id:deleted.id,state:deleted.state,deleted_at:deleted.deleted_at,storageCleanupPending:true};
   }
   return {id:deleted.id,state:deleted.state,deleted_at:deleted.deleted_at};
  }
 });
}
