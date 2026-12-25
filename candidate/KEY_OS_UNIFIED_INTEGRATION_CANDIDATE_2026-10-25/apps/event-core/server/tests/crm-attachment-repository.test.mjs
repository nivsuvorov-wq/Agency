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
  createUploadUrl:async()=>({}),createDownloadUrl:async()=>{calls.push({sql:'STORAGE_CREATE_DOWNLOAD_URL',values:[]});downloadUrlCalls++;return {url:'signed',expiresIn:60};},headObject:async()=>({}),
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
 const dealScopeSql=f.calls.find(call=>call.sql.includes('FROM key_deals d')).sql;
 assert.match(dealScopeSql,/JOIN key_leads l/);
 assert.match(dealScopeSql,/FOR SHARE OF d, l/,'deal attachment reads must lock the assignment row until the read transaction commits');
 assert.match(dealScopeSql,/l\.responsible_user_id=\$2::uuid/);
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
 const scopeSql=assigned.calls.find(call=>call.sql.includes('FROM key_properties p WHERE p.id=$1::uuid')).sql;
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
 const scopeSql=f.calls.find(call=>call.sql.includes('FROM key_properties p WHERE p.id=$1::uuid')).sql;
 assert.match(scopeSql,/e\.event_purpose='showing'/);
 assert.match(scopeSql,/e\.status IN \('scheduled','completed'\)/);
 assert.match(scopeSql,/e\.responsible_agent_id=\$2::uuid/);
 assert.match(scopeSql,/key_calendar_event_attendees/);
});

test('manager property attachment access remains agency-wide and agent property writes remain denied',async()=>{
 const manager=fixture('manager');
 const visible=await manager.repository.list({userId,role:'manager',active:true},{parentType:'property',parentId:propertyId});
 assert.equal(visible.length,1);
 const managerSql=manager.calls.find(call=>call.sql.includes('FROM key_properties p WHERE p.id=$1::uuid')).sql;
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

test('lead, contact, deal and property attachment reads lock authorization rows against concurrent reassignment',()=>{
 const source=readFileSync(new URL('../src/crm-attachment-repository.mjs',import.meta.url),'utf8');
 assert.ok(source.includes('l.responsible_user_id=$2::uuid FOR SHARE OF l'),'lead reads must lock the assigned lead');
 assert.ok(source.includes('l.responsible_user_id=$2::uuid FOR SHARE OF l)'),'contact reads must lock the qualifying assigned lead');
 assert.ok(source.includes('FOR SHARE OF d, l'),'deal reads and writes must lock deal and lead assignment rows');
 assert.ok(source.includes('FOR SHARE OF ep, e, a)'),'property/showing reads must lock showing and attendee scope rows');
});

test('reassigned deal attachments are no longer visible to the previous agent',async()=>{
 const previousAgentId='f4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
  const previous=fixture('agent',previousAgentId,propertyId,'deal','deal',dealId,previousAgentId);
 await assert.rejects(
  previous.repository.list({userId,role:'agent',active:true},{parentType:'deal',parentId:dealId}),
  error=>error?.status===404
 );
 const current=fixture('agent',userId);
 const visible=await current.repository.list({userId,role:'agent',active:true},{parentType:'deal',parentId:dealId});
 assert.equal(visible.length,1);
});


test('download authorization locks attachment availability and parent assignment before issuing a signed URL',async()=>{
 const source=readFileSync(new URL('../src/crm-attachment-repository.mjs',import.meta.url),'utf8');
 const start=source.indexOf('async createDownload(');
 const end=source.indexOf('async delete(',start);
 assert.ok(start>=0&&end>start,'download and delete methods must remain identifiable');
 const download=source.slice(start,end);
 assert.ok(download.includes('withTransaction(pool,async client=>'),'download authorization must use a transaction');
 assert.ok(download.includes('FOR SHARE'),'download authorization must hold a shared attachment lock');
 assert.ok(download.indexOf('FOR SHARE')<download.indexOf('storage.createDownloadUrl'),'attachment lock must precede URL issuance');
 assert.ok(download.indexOf("row.state!=='available'")<download.indexOf('storage.createDownloadUrl'),'availability must be checked before URL issuance');
 assert.ok(download.includes('authorizeParent(client,principal,row.parent_type,row.parent_id,false)'),'download must revalidate parent scope');
 const f=fixture('agent');
 await f.repository.createDownload({userId,role:'agent',active:true},attachmentId);
 const parentLockIndex=f.calls.findIndex(call=>call.sql.includes('FROM key_deals d')&&call.sql.includes('FOR SHARE OF d, l'));
 const signedUrlIndex=f.calls.findIndex(call=>call.sql==='STORAGE_CREATE_DOWNLOAD_URL');
 assert.ok(parentLockIndex>=0,'download must lock the parent lead assignment');
 assert.ok(signedUrlIndex>parentLockIndex,'signed URL must be issued only after the parent assignment lock is held');
});
