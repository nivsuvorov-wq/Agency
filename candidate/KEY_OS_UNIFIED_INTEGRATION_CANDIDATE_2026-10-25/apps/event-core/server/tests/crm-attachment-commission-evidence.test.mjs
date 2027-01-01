import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCrmAttachmentRepository } from '../src/crm-attachment-repository.mjs';

const actorId='b4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const dealId='c4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const basisId='d4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const attachmentId='a4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';

function fixture({prior=null,existing=false,insertError=null}={}){
 const calls=[];
 const client={
  async query(sql,values=[]){
   calls.push({sql,values});
   if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rowCount:0,rows:[]};
   if(sql.includes('pg_advisory_xact_lock'))return {rowCount:0,rows:[]};
   if(sql.includes('SELECT d.id FROM key_deals d WHERE d.id=$1::uuid'))return {rowCount:1,rows:[{id:dealId}]};
   if(sql.includes('SELECT id FROM key_finance_commission_bases WHERE deal_id=$1::uuid FOR SHARE'))return {rowCount:1,rows:[{id:basisId}]};
   if(sql.includes('WHERE linked_by=$1::uuid AND idempotency_key=$2'))return prior?{rowCount:1,rows:[prior]}:{rowCount:0,rows:[]};
   if(sql.includes('WHERE commission_basis_id=$1::uuid AND attachment_id=$2::uuid'))return existing?{rowCount:1,rows:[{linked_by:actorId}]}:{rowCount:0,rows:[]};
   if(sql.includes('INSERT INTO key_finance_commission_basis_evidence')){
    if(insertError)throw insertError;
    return {rowCount:1,rows:[{commission_basis_id:basisId,attachment_id:attachmentId}]};
   }
   throw new Error('unexpected_sql:'+sql);
  },
  release(){}
 };
 const pool={connect:async()=>client,query:async()=>({rowCount:0,rows:[]})};
 const storage={createUploadUrl:async()=>({}),createDownloadUrl:async()=>({}),headObject:async()=>({}),readObject:async()=>({}),promoteObject:async()=>({}),deleteObject:async()=>({})};
 return {repository:createCrmAttachmentRepository(pool,{storage}),calls};
}

const command={dealId,attachmentId,idempotencyKey:'commission-evidence-link-1',requestId:'commission-evidence-request-1'};
const manager={userId:actorId,role:'manager',active:true};
const agent={userId:actorId,role:'agent',active:true};

test('only an active manager can link a reviewed deal attachment to commission basis',async()=>{
 const f=fixture();
 await assert.rejects(f.repository.linkCommissionBasisEvidence(agent,command),error=>error.status===403);
 assert.equal(f.calls.length,0);
 const m=await f.repository.linkCommissionBasisEvidence(manager,command);
 assert.deepEqual(m,{duplicate:false,commissionBasisId:basisId,attachmentId});
 assert.ok(f.calls.some(x=>x.sql.includes('INSERT INTO key_finance_commission_basis_evidence')));
 assert.ok(f.calls.some(x=>x.sql.includes('FROM key_deals d WHERE d.id=$1::uuid')));
 assert.ok(f.calls.some(x=>x.sql==='COMMIT'));
});

test('same idempotency key and same attachment is an idempotent replay',async()=>{
 const f=fixture({prior:{commission_basis_id:basisId,attachment_id:attachmentId}});
 const result=await f.repository.linkCommissionBasisEvidence(manager,command);
 assert.equal(result.duplicate,true);
 assert.equal(f.calls.some(x=>x.sql.includes('INSERT INTO key_finance_commission_basis_evidence')),false);
});

test('idempotency key cannot be reused for a different attachment or basis',async()=>{
 const f=fixture({prior:{commission_basis_id:basisId,attachment_id:'e4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c'}});
 await assert.rejects(f.repository.linkCommissionBasisEvidence(manager,command),error=>error.status===409);
 assert.equal(f.calls.some(x=>x.sql.includes('INSERT INTO key_finance_commission_basis_evidence')),false);
});

test('an attachment cannot be linked twice under a different idempotency key',async()=>{
 const f=fixture({existing:true});
 await assert.rejects(f.repository.linkCommissionBasisEvidence(manager,{...command,idempotencyKey:'commission-evidence-link-2'}),error=>error.status===409);
 assert.equal(f.calls.some(x=>x.sql.includes('INSERT INTO key_finance_commission_basis_evidence')),false);
});

test('database rejects unapproved or cross-deal evidence and repository returns a conflict',async()=>{
 const f=fixture({insertError:Object.assign(new Error('commission_basis_evidence_requires_clean_attachment_on_same_deal'),{code:'23514'})});
 await assert.rejects(f.repository.linkCommissionBasisEvidence(manager,command),error=>error.status===409);
 assert.ok(f.calls.some(x=>x.sql==='ROLLBACK'));
});

test('commission-linked attachments are retained even after revocation',()=>{
 const source=readFileSync(new URL('../src/crm-attachment-repository.mjs',import.meta.url),'utf8');
 assert.ok(source.includes('SELECT 1 FROM key_finance_commission_basis_evidence WHERE attachment_id=$1::uuid LIMIT 1'));
 assert.match(source,/commission_basis_evidence_retention_required/);
});

test('agent attachment projections never return manager review notes and review audit is database-owned',()=>{
 const source=readFileSync(new URL('../src/crm-attachment-repository.mjs',import.meta.url),'utf8');
 const agentProjection=source.match(/const agentProjection='([^']+)'/)?.[1]||'';
 assert.equal(agentProjection.includes('review_note'),false);
 assert.equal(source.includes('JSON.stringify({decision,note})'),false);
});
