import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCrmAttachmentRepository } from '../src/crm-attachment-repository.mjs';

const userId='b4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const dealId='c4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const attachmentId='a4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const baseRow={
 id:attachmentId,parent_type:'deal',parent_id:dealId,original_filename:'contract.pdf',
 detected_media_type:'application/pdf',byte_size:1234,state:'available',review_status:'changes_requested',
 review_note:'Пожалуйста, исправьте страницу с подписью.',created_at:'2026-12-12T10:00:00.000Z',
 scanned_at:'2026-12-12T10:01:00.000Z',reviewed_by:'d4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c',
 reviewed_at:'2026-12-12T10:02:00.000Z',uploaded_by:'e4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c',
 verified_at:'2026-12-12T10:00:30.000Z'
};

function fixture(role='agent',currentAssigneeId=userId){
 const calls=[];
 const client={
  async query(sql,values=[]){
   calls.push({sql,values});
   if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rowCount:0,rows:[]};
   if(sql.includes('FROM key_deals d')&&sql.includes('WHERE d.id=$1::uuid')){
    const allowed=role==='manager'||(sql.includes('responsible_user_id=$2::uuid')&&values[1]===currentAssigneeId);
    return allowed?{rowCount:1,rows:[{id:dealId}]}:{rowCount:0,rows:[]};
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
  createUploadUrl:async()=>({}),createDownloadUrl:async()=>({}),headObject:async()=>({}),
  readObject:async()=>({}),promoteObject:async()=>({}),deleteObject:async()=>({})
 };
 return {repository:createCrmAttachmentRepository(pool,{storage}),calls};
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
 assert.match(f.calls.find(call=>call.sql.includes('FROM key_deals d WHERE d.id=$1::uuid')).sql,/responsible_user_id/);
});

test('manager attachment list preserves the existing review and audit metadata projection',async()=>{
 const f=fixture('manager');
 const result=await f.repository.list({userId,role:'manager',active:true},{parentType:'deal',parentId:dealId});
 for(const key of ['reviewed_by','reviewed_at','uploaded_by','verified_at'])assert.equal(result[0][key],baseRow[key]);
 const sql=f.calls.find(call=>call.sql.includes('FROM key_crm_attachments WHERE parent_type=')).sql;
 for(const key of ['reviewed_by','reviewed_at','uploaded_by','verified_at'])assert.equal(sql.includes(key),true,key+' remains in manager projection');
 assert.doesNotMatch(f.calls.find(call=>call.sql.includes('FROM key_deals d WHERE d.id=$1::uuid')).sql,/responsible_user_id/);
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
 const previous=fixture('agent','f4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c');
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
