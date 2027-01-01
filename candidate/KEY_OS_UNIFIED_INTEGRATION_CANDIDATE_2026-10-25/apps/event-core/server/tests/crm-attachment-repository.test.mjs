import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCrmAttachmentRepository } from '../src/crm-attachment-repository.mjs';

const userId='b4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const dealId='c4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const propertyId='d4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const otherPropertyId='e4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const attachmentId='a4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const baseRow={
 id:attachmentId,parent_type:'deal',parent_id:dealId,original_filename:'contract.pdf',
 detected_media_type:'application/pdf',byte_size:1234,state:'available',review_status:'changes_requested',
 review_note:'Пожалуйста, исправьте страницу с подписью.',created_at:'2026-12-12T10:00:00.000Z',
 scanned_at:'2026-12-12T10:01:00.000Z',reviewed_by:'d4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c',
 reviewed_at:'2026-12-12T10:02:00.000Z',uploaded_by:'e4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c',
 verified_at:'2026-12-12T10:00:30.000Z'
};

function fixture(role='agent',currentAssigneeId=userId,assignedPropertyId=propertyId,propertyWork='deal',attachmentParentType='deal',attachmentParentId=dealId,bookingAgentId=userId){
 const calls=[];
 let downloadUrlCalls=0;
 const client={
  async query(sql,values=[]){
   calls.push({sql,values});
   if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rowCount:0,rows:[]};
   if(sql.includes('pg_advisory_xact_lock'))return {rowCount:0,rows:[]};
   if(sql.includes("FROM key_crm_attachments WHERE id=$1::uuid AND state<>'deleted' FOR UPDATE")){
    return {rowCount:1,rows:[{id:attachmentId,parent_type:attachmentParentType,parent_id:attachmentParentId,state:'available'}]};
   }
   if(sql.includes('FROM key_crm_attachments WHERE uploaded_by='))return {rowCount:0,rows:[]};
   if(sql.includes('SELECT gen_random_uuid()'))return {rowCount:1,rows:[{id:attachmentId}]};
   if(sql.includes('INSERT INTO key_crm_attachments'))return {rowCount:1,rows:[{id:attachmentId,parent_type:'deal',parent_id:dealId,original_filename:'evidence.pdf',detected_media_type:'application/pdf',byte_size:100,state:'pending',created_at:'2027-01-01T00:00:00.000Z'}]};
   if(sql.includes('INSERT INTO key_crm_attachment_audit'))return {rowCount:1,rows:[]};
   if(sql.includes('FROM key_crm_attachments WHERE id=$1::uuid FOR SHARE')){
    return {rowCount:1,rows:[{id:attachmentId,parent_type:attachmentParentType,parent_id:attachmentParentId,state:'available'}]};
   }
   if(sql.includes('FROM key_deals d')&&sql.includes('WHERE d.id=$1::uuid')){
    const allowed=role==='manager'||(sql.includes('responsible_user_id=$2::uuid')&&values[1]===currentAssigneeId)||(sql.includes('booking_agent_id=$2::uuid')&&values[1]===bookingAgentId);
    return allowed?{rowCount:1,rows:[{id:dealId}]}:{rowCount:0,rows:[]};
   }
   if(sql.includes('FROM key_properties p')&&sql.includes('WHERE p.id=$1::uuid')){
    const dealScope=sql.includes('FROM key_deals d')&&propertyWork==='deal';
    const showingScope=sql.includes('FROM key_calendar_event_properties ep')&&propertyWork==='showing';
    const scoped=sql.includes('EXISTS(')&&sql.includes('key_calendar_event_attendees');
    const allowed=role==='manager'||(scoped&&values[0]===assignedPropertyId&&values[1]===currentAssigneeId&&(dealScope||showingScope));
    return allowed?{rowCount:1,rows:[{id:propertyId}]}:{rowCount:0,rows:[]};
   }
   if(sql.includes('FROM key_crm_attachments WHERE parent_type=')){
    const selected=sql.match(/^SELECT ([\s\S]*?)\s+FROM key_crm_attachments/m)?.[1]||'';
    const fields=selected.split(',').map(value=>value.trim());
    return {rowCount:1,rows:[Object.fromEntries(fields.filter(field=>Object.hasOwn(baseRow,field)).map(field=>[field,baseRow[field]]))]};
   }
   throw new Error('unexpected_sql:'+sql);
  },
  release(){}
 };
 const pool={connect:async()=>client,query:async()=>({rowCount:0,rows:[]})};
 const storage={
  createUploadUrl:async()=>({url:'signed-upload',headers:{'content-type':'application/pdf'},storageKey:'attachments/'+attachmentId+'/quarantine',expiresIn:120}),createDownloadUrl:async()=>{downloadUrlCalls++;return {url:'signed',expiresIn:60};},headObject:async()=>({}),
  readObject:async()=>({}),promoteObject:async()=>({}),deleteObject:async()=>({})
 };
 return {repository:createCrmAttachmentRepository(pool,{storage}),calls,get downloadUrlCalls(){return downloadUrlCalls;}};
}

test('agent attachment list keeps actionable review feedback but omits internal reviewer/uploader metadata',async()=>{
 const f=fixture('agent');
 const result=await f.repository.list({userId,role:'agent',active:true},{parentType:'deal',parentId:dealId});
 assert.equal(result.length,1);
 assert.equal(result[0].review_status,'changes_requested');
 assert.equal(result[0].review_note,baseRow.review_note);
 assert.equal(result[0].original_filename,baseRow.original_filename);
 assert.equal(result[0].scanned_at,baseRow.scanned_at);
 for(const key of ['reviewed_by','reviewed_at','uploaded_by','verified_at'])assert.equal(Object.hasOwn(result[0],key),false,key+' must not be returned to agents');
 const sql=f.calls.find(call=>call.sql.includes('FROM key_crm_attachments WHERE parent_type=')).sql;
 for(const key of ['reviewed_by','reviewed_at','uploaded_by','verified_at'])assert.equal(sql.includes(key),false,key+' must not be selected for agents');
 const dealScopeQuery=f.calls.find(call=>call.sql.includes('FROM key_deals d')&&call.sql.includes('WHERE d.id=$1::uuid'));
 assert.match(dealScopeQuery.sql,/responsible_user_id/);
});

test('former booking agent can list and download deal attachments but cannot upload or delete them',async()=>{
 const previousAgent='f4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
 const currentAgent='e4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
 const former=fixture('agent',currentAgent,propertyId,'deal','deal',dealId,previousAgent);
 const principal={userId:previousAgent,role:'agent',active:true};
 const rows=await former.repository.list(principal,{parentType:'deal',parentId:dealId});
 assert.equal(rows.length,1);
 const downloaded=await former.repository.createDownload(principal,attachmentId);
 assert.equal(downloaded.url,'signed');
 assert.equal(former.downloadUrlCalls,1);
 await assert.rejects(
  former.repository.createUploadIntent(principal,{parentType:'deal',parentId:dealId,filename:'evidence.pdf',mediaType:'application/pdf',byteSize:100,idempotencyKey:'former-agent-upload-1'}),
  error=>error?.status===404
 );
 await assert.rejects(
  former.repository.delete(principal,attachmentId),
  error=>error?.status===404
 );
});
test('manager upload intent binds exactly the parameters referenced by its parent authorization query',async()=>{
 const f=fixture('manager');
 const result=await f.repository.createUploadIntent({userId,role:'manager',active:true},{
  parentType:'deal',parentId:dealId,filename:'evidence.pdf',mediaType:'application/pdf',
  byteSize:100,idempotencyKey:'manager-upload-intent-1'
 });
 assert.equal(result.attachment.id,attachmentId);
 assert.deepEqual(result.upload.headers,{'content-type':'application/pdf'},'presigned content-type headers must reach the browser unchanged');
 const scope=f.calls.find(call=>call.sql.includes('FROM key_deals d')&&call.sql.includes('WHERE d.id=$1::uuid'));
 assert.deepEqual(scope.values,[dealId]);
 assert.equal((scope.sql.match(/\\$[0-9]+/g)||[]).length,1);
});

test('manager attachment list preserves the existing review and audit metadata projection',async()=>{
 const f=fixture('manager');
 const result=await f.repository.list({userId,role:'manager',active:true},{parentType:'deal',parentId:dealId});
 for(const key of ['reviewed_by','reviewed_at','uploaded_by','verified_at'])assert.equal(result[0][key],baseRow[key]);
 const sql=f.calls.find(call=>call.sql.includes('FROM key_crm_attachments WHERE parent_type=')).sql;
 for(const key of ['reviewed_by','reviewed_at','uploaded_by','verified_at'])assert.equal(sql.includes(key),true,key+' remains in manager projection');
 assert.doesNotMatch(f.calls.find(call=>call.sql.includes('FROM key_deals d WHERE d.id=$1::uuid')).sql,/responsible_user_id/);
});

test('agent property attachments require a property linked to the agent current assigned deal',async()=>{
 const assigned=fixture('agent',userId,propertyId,'deal');
 const visible=await assigned.repository.list({userId,role:'agent',active:true},{parentType:'property',parentId:propertyId});
 assert.equal(visible.length,1);
 const scopeSql=assigned.calls.find(call=>call.sql.includes('FROM key_properties p')&&call.sql.includes('WHERE p.id=$1::uuid')).sql;
 assert.match(scopeSql,/FROM key_deals d JOIN key_leads l/);
 assert.match(scopeSql,/l\.responsible_user_id=\$2::uuid/);
 assert.match(scopeSql,/key_calendar_event_properties/);
 const outside=fixture('agent',userId,otherPropertyId,'deal');
 await assert.rejects(
  outside.repository.list({userId,role:'agent',active:true},{parentType:'property',parentId:propertyId}),
  error=>error?.status===404
 );
 const downloadOutside=fixture('agent',userId,otherPropertyId,'deal','property',propertyId);
 await assert.rejects(
  downloadOutside.repository.createDownload({userId,role:'agent',active:true},attachmentId),
  error=>error?.status===404
 );
 assert.equal(downloadOutside.downloadUrlCalls,0,'out-of-scope property download must not issue a signed URL');
});

test('agent property attachments are visible for an explicitly assigned showing',async()=>{
 const f=fixture('agent',userId,propertyId,'showing');
 const visible=await f.repository.list({userId,role:'agent',active:true},{parentType:'property',parentId:propertyId});
 assert.equal(visible.length,1);
 const scopeSql=f.calls.find(call=>call.sql.includes('FROM key_properties p')&&call.sql.includes('WHERE p.id=$1::uuid')).sql;
 assert.match(scopeSql,/e\.event_purpose='showing'/);
 assert.match(scopeSql,/e\.status IN \('scheduled','completed'\)/);
 assert.match(scopeSql,/e\.responsible_agent_id=\$2::uuid/);
 assert.match(scopeSql,/key_calendar_event_attendees/);
});

test('manager property attachment access remains agency-wide and agent property writes remain denied',async()=>{
 const manager=fixture('manager');
 const visible=await manager.repository.list({userId,role:'manager',active:true},{parentType:'property',parentId:propertyId});
 assert.equal(visible.length,1);
 const managerSql=manager.calls.find(call=>call.sql.includes('FROM key_properties p')&&call.sql.includes('WHERE p.id=$1::uuid')).sql;
 assert.doesNotMatch(managerSql,/key_deals|key_calendar_event_properties/);
 const agent=fixture('agent');
 await assert.rejects(
  agent.repository.createUploadIntent({userId,role:'agent',active:true},{parentType:'property',parentId:propertyId,filename:'plan.pdf',mediaType:'application/pdf',byteSize:100,idempotencyKey:'property-test-1'}),
  error=>error?.status===403
 );
});

test('attachment list rejects roles outside the first-slice scope before database access',async()=>{
 const f=fixture('operations');
 await assert.rejects(
  f.repository.list({userId,role:'operations',active:true},{parentType:'deal',parentId:dealId}),
  error=>error?.status===403
 );
 assert.equal(f.calls.length,0);
});

test('reassigned deal attachments are no longer visible to the previous agent',async()=>{
 const previous=fixture('agent','f4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c',propertyId,'deal','deal',dealId,'e4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c');
 await assert.rejects(
  previous.repository.list({userId,role:'agent',active:true},{parentType:'deal',parentId:dealId}),
  error=>error?.status===404
 );
 const current=fixture('agent',userId);
 const visible=await current.repository.list({userId,role:'agent',active:true},{parentType:'deal',parentId:dealId});
 assert.equal(visible.length,1);
});


test('download authorization locks attachment availability against concurrent deletion',()=>{
 const source=readFileSync(new URL('../src/crm-attachment-repository.mjs',import.meta.url),'utf8');
 const start=source.indexOf('async createDownload(');
 const end=source.indexOf('async delete(',start);
 assert.ok(start>=0&&end>start,'download and delete methods must remain identifiable');
 const download=source.slice(start,end);
 assert.ok(download.includes('withTransaction(pool,async client=>'),'download authorization must use a transaction');
 assert.ok(download.includes('FOR SHARE'),'download authorization must hold a shared attachment lock');
 assert.ok(download.indexOf('FOR SHARE')<download.indexOf('storage.createDownloadUrl'),'attachment lock must precede URL issuance');
 assert.ok(download.indexOf("row.state!=='available'")<download.indexOf('storage.createDownloadUrl'),'availability must be checked before URL issuance');
});

const basisId='f4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const requestId='commission-evidence-link-request-1';
function evidenceFixture({role='manager',basisDealId=dealId,attachmentDealId=dealId,reviewStatus='approved',existingLink=null}={}){
 const calls=[];
 const basis={id:basisId,deal_id:basisDealId,expected_commission:'100000.00',partner_terms_version_ref:'terms-v1'};
 const attachment={id:attachmentId,parent_type:'deal',parent_id:attachmentDealId,state:'available',scan_result:'clean',sha256_hex:'a'.repeat(64),scanned_at:'2027-01-01T10:00:00Z',review_status:reviewStatus,reviewed_by:userId,reviewed_at:'2027-01-01T10:01:00Z'};
 const client={async query(sql,values=[]){
  calls.push({sql,values});
  if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rows:[],rowCount:0};
  if(sql.includes('pg_advisory_xact_lock'))return {rows:[],rowCount:1};
  if(sql.includes('FROM key_finance_commission_basis_evidence WHERE linked_by'))return existingLink?{rows:[existingLink],rowCount:1}:{rows:[],rowCount:0};
  if(sql.includes('FROM key_finance_commission_basis_evidence_revocations WHERE revoked_by'))return {rows:[],rowCount:0};
  if(sql.includes('FROM key_finance_commission_bases')&&sql.includes('FOR KEY SHARE'))return values[1]===basis.deal_id?{rows:[{id:basis.id}],rowCount:1}:{rows:[],rowCount:0};
  if(sql.includes('FROM key_finance_commission_bases')&&sql.includes('FOR UPDATE'))return sql.includes('deal_id=$2')&&values[1]===basis.deal_id?{rows:[basis],rowCount:1}:{rows:[],rowCount:0};
  if(sql.includes('FROM key_crm_attachments')&&sql.includes('FOR SHARE'))return {rows:[attachment],rowCount:1};
  if(sql.includes('INSERT INTO key_finance_commission_basis_evidence '))return {rows:[{commission_basis_id:basisId,attachment_id:attachmentId,linked_by:userId,request_id:requestId}],rowCount:1};
  if(sql.includes('INSERT INTO key_finance_commission_basis_evidence_revocations '))return {rows:[{commission_basis_id:basisId,attachment_id:attachmentId,revoked_by:userId,reason_code:values[3],request_id:requestId}],rowCount:1};
  if(sql.includes('FROM key_finance_commission_basis_evidence WHERE commission_basis_id'))return {rows:[{commission_basis_id:basisId,attachment_id:attachmentId}],rowCount:1};
  throw new Error('unexpected_sql:'+sql);
 },release(){}};
 const pool={connect:async()=>client,query:async()=>({rows:[],rowCount:0})};
 const storage={createUploadUrl:async()=>({}),createDownloadUrl:async()=>({}),headObject:async()=>({}),readObject:async()=>({}),promoteObject:async()=>({}),deleteObject:async()=>({})};
 return {repository:createCrmAttachmentRepository(pool,{storage}),calls,principal:{userId,role,active:true}};
}
test('commission evidence guards lock mutable attachments, not append-only evidence links',()=>{
 const migration=readFileSync(new URL('../sql/044_commission_evidence_immutable_link_locking.sql',import.meta.url),'utf8');
 assert.equal((migration.match(/FOR SHARE OF a;/g)||[]).length,2);
 assert.doesNotMatch(migration,/FOR SHARE OF e(?:,a)?;/);
 assert.match(migration,/commission-basis row/);
});

test('manager links only clean, approved evidence belonging to the exact deal',async()=>{
 const f=evidenceFixture();
 const result=await f.repository.linkCommissionBasisEvidence(f.principal,{dealId,basisId,attachmentId,requestId,idempotencyKey:'basis-link-0001'});
 assert.equal(result.duplicate,false);
 assert.equal(result.commissionBasisId,basisId);
 assert.equal(result.attachmentId,attachmentId);
 const basisLock=f.calls.find(x=>x.sql.includes('FROM key_finance_commission_bases')&&x.sql.includes('FOR UPDATE'));
 const attachmentLock=f.calls.find(x=>x.sql.includes('FROM key_crm_attachments')&&x.sql.includes('FOR SHARE'));
 const insert=f.calls.find(x=>x.sql.includes('INSERT INTO key_finance_commission_basis_evidence '));
 assert.ok(basisLock.sql.includes('FOR UPDATE'));
 assert.ok(attachmentLock.sql.includes('FOR SHARE'));
 assert.ok(insert);
});
test('agent cannot link commission evidence and performs no database work',async()=>{
 const f=evidenceFixture({role:'agent'});
 await assert.rejects(f.repository.linkCommissionBasisEvidence(f.principal,{dealId,basisId,attachmentId,requestId,idempotencyKey:'basis-link-0002'}),e=>e.status===403);
 assert.equal(f.calls.length,0);
});
test('commission evidence link rejects an attachment from another deal',async()=>{
 const f=evidenceFixture({attachmentDealId:otherPropertyId});
 await assert.rejects(f.repository.linkCommissionBasisEvidence(f.principal,{dealId,basisId,attachmentId,requestId,idempotencyKey:'basis-link-0003'}),e=>e.status===404||e.status===409);
 assert.equal(f.calls.some(x=>x.sql.includes('INSERT INTO key_finance_commission_basis_evidence ')),false);
});
test('commission evidence link rejects files without manager approval',async()=>{
 const f=evidenceFixture({reviewStatus:'pending'});
 await assert.rejects(f.repository.linkCommissionBasisEvidence(f.principal,{dealId,basisId,attachmentId,requestId,idempotencyKey:'basis-link-0004'}),e=>e.status===409);
 assert.equal(f.calls.some(x=>x.sql.includes('INSERT INTO key_finance_commission_basis_evidence ')),false);
});
test('commission evidence link idempotency returns the original matching link and rejects key reuse',async()=>{
 const same={commission_basis_id:basisId,attachment_id:attachmentId,request_id:requestId};
 const f=evidenceFixture({existingLink:same});
 const result=await f.repository.linkCommissionBasisEvidence(f.principal,{dealId,basisId,attachmentId,requestId,idempotencyKey:'basis-link-0005'});
 assert.equal(result.duplicate,true);
 assert.equal(f.calls.some(x=>x.sql.includes('INSERT INTO key_finance_commission_basis_evidence ')),false);
 const other=evidenceFixture({existingLink:{...same,attachment_id:otherPropertyId}});
 await assert.rejects(other.repository.linkCommissionBasisEvidence(other.principal,{dealId,basisId,attachmentId,requestId,idempotencyKey:'basis-link-0006'}),e=>e.status===409);
});
test('commission evidence link idempotency cannot bypass the deal-to-basis scope check',async()=>{
 const same={commission_basis_id:basisId,attachment_id:attachmentId,request_id:requestId};
 const f=evidenceFixture({existingLink:same,basisDealId:otherPropertyId});
 await assert.rejects(f.repository.linkCommissionBasisEvidence(f.principal,{
  dealId,basisId,attachmentId,requestId,idempotencyKey:'basis-link-cross-deal'
 }),e=>e.status===404);
 const scope=f.calls.findIndex(x=>x.sql.includes('FROM key_finance_commission_bases')&&x.sql.includes('FOR KEY SHARE'));
 const prior=f.calls.findIndex(x=>x.sql.includes('FROM key_finance_commission_basis_evidence WHERE linked_by'));
 assert.ok(scope>=0&&prior===-1);
});
test('manager can append an evidence revocation with a controlled reason code',async()=>{
 const f=evidenceFixture();
 const result=await f.repository.revokeCommissionBasisEvidence(f.principal,{dealId,basisId,attachmentId,requestId,idempotencyKey:'basis-revoke-0001',reasonCode:'replaced'});
 assert.equal(result.duplicate,false);
 assert.equal(result.commissionBasisId,basisId);
 assert.equal(result.attachmentId,attachmentId);
 assert.ok(f.calls.some(x=>x.sql.includes('INSERT INTO key_finance_commission_basis_evidence_revocations ')));
 const basisLockIndex=f.calls.findIndex(x=>x.sql.includes('FROM key_finance_commission_bases')&&x.sql.includes('FOR UPDATE'));
 const evidenceReadIndex=f.calls.findIndex(x=>x.sql.includes('FROM key_finance_commission_basis_evidence WHERE')&&!x.sql.includes('INSERT'));
 assert.ok(basisLockIndex>=0&&evidenceReadIndex>basisLockIndex,'basis row is locked before checking append-only evidence link');
 assert.doesNotMatch(f.calls[evidenceReadIndex].sql,/FOR SHARE|FOR UPDATE/,'append-only evidence links are read without UPDATE privilege');
});
test('commission evidence revocation rejects a basis outside the deal authorized by the HTTP route',async()=>{
 const f=evidenceFixture({basisDealId:otherPropertyId});
 await assert.rejects(f.repository.revokeCommissionBasisEvidence(f.principal,{
  dealId,basisId,attachmentId,requestId,idempotencyKey:'basis-revoke-0002',reasonCode:'replaced'
 }),e=>e.status===404);
 assert.equal(f.calls.some(x=>x.sql.includes('INSERT INTO key_finance_commission_basis_evidence_revocations ')),false);
});
