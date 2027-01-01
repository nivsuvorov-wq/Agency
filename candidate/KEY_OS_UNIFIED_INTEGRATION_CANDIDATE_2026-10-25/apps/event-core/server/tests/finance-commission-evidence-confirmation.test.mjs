import test from 'node:test';
import assert from 'node:assert/strict';
import { createFinanceRepository } from '../src/finance-repository.mjs';

const actorId='00000000-0000-4000-8000-000000000001';
const dealId='00000000-0000-4000-8000-000000000002';
const basisId='00000000-0000-4000-8000-000000000009';
const basePolicies={
 authorizeRecordCommissionBasis:async()=>true,
 verifyCommissionBasisEvidence:async()=>true,
 authorizeRecordExpense:async()=>true,
 authorizeRecordMovement:async()=>true,
 authorizeReconcileMovement:async()=>true
};

function fixture({confirmed=false,evidence=true,role='manager',policy=true}={}){
 const calls=[],context=[];
 const pool={
  async connect(){
   return {
    async query(sql,values=[]){
     calls.push({sql,values});
     if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rowCount:0,rows:[]};
     if(sql.includes('pg_advisory_xact_lock'))return {rowCount:0,rows:[]};
     if(sql.includes('SELECT id, role, active FROM key_users WHERE id=$1 FOR SHARE'))return {rowCount:1,rows:[{id:actorId,role,active:true}]};
     if(sql.includes('SELECT id, lead_id, booking_agent_id FROM key_deals WHERE id=$1 FOR SHARE'))return {rowCount:1,rows:[{id:dealId,lead_id:'00000000-0000-4000-8000-000000000003',booking_agent_id:actorId}]};
     if(sql.includes('FROM key_finance_commission_bases WHERE deal_id=$1 FOR UPDATE'))return {rowCount:1,rows:[{id:basisId,deal_id:dealId,deal_type:'standard',expected_commission_confirmed:confirmed,evidence_refs:['signed-agreement'],partner_terms_version_ref:'terms-v1'}]};
     if(sql.includes('UPDATE key_finance_commission_bases'))return {rowCount:1,rows:[{id:basisId,deal_id:dealId}]};
     throw new Error('unexpected_sql:'+sql);
    },
    release(){}
   };
  }
 };
 const policies={...basePolicies,
  authorizeRecordCommissionBasis:async()=>policy,
  verifyCommissionBasisEvidence:async value=>{context.push(value);return evidence;}
 };
 return {repository:createFinanceRepository(pool,policies),calls,context};
}
const command={actorId,dealId,requestId:'commission-basis-confirm-1'};

test('commission basis confirmation requires an active manager and a verified approved attachment',async()=>{
 const f=fixture();
 const result=await f.repository.confirmCommissionBasis(command);
 assert.deepEqual(result,{duplicate:false,commissionBasisId:basisId,dealId});
 assert.equal(f.context.length,1);
 assert.equal(f.context[0].deal.id,dealId);
 const update=f.calls.find(x=>x.sql.includes('UPDATE key_finance_commission_bases'));
 assert.ok(update);
 assert.match(update.sql,/expected_commission_confirmed=true/);
 assert.match(update.sql,/last_change_reason='commission_evidence_confirmed'/);
 assert.ok(f.calls.some(x=>x.sql==='COMMIT'));
});

test('commission basis cannot be confirmed when the attachment verifier is unavailable or rejects evidence',async()=>{
 const f=fixture({evidence:false});
 await assert.rejects(f.repository.confirmCommissionBasis(command),error=>error.code==='KEY_FINANCE_COMMISSION_BASIS_EVIDENCE_ATTACHMENT_REQUIRED'&&error.status===409);
 assert.equal(f.calls.some(x=>x.sql.includes('UPDATE key_finance_commission_bases')),false);
 assert.ok(f.calls.some(x=>x.sql==='ROLLBACK'));
});

test('commission basis confirmation is idempotent after a previously confirmed basis is reverified',async()=>{
 const f=fixture({confirmed:true});
 const result=await f.repository.confirmCommissionBasis(command);
 assert.deepEqual(result,{duplicate:true,commissionBasisId:basisId,dealId});
 assert.equal(f.calls.some(x=>x.sql.includes('UPDATE key_finance_commission_bases')),false);
});

test('commission basis confirmation requires the manager policy',async()=>{
 const f=fixture({policy:false});
 await assert.rejects(f.repository.confirmCommissionBasis(command),error=>error.code==='KEY_FINANCE_PERMISSION_DENIED');
 assert.equal(f.calls.some(x=>x.sql.includes('UPDATE key_finance_commission_bases')),false);
});

test('commission basis confirmation validates actor, deal and request identity before database access',async()=>{
 const f=fixture();
 await assert.rejects(f.repository.confirmCommissionBasis({...command,requestId:' '}),error=>error.code==='KEY_FINANCE_VALIDATION_ERROR');
 assert.equal(f.calls.length,0);
});

test('an agent cannot confirm commission basis even when an evidence verifier returns true',async()=>{
 const f=fixture({role:'agent'});
 await assert.rejects(f.repository.confirmCommissionBasis(command),error=>error.code==='KEY_FINANCE_PERMISSION_DENIED');
 assert.equal(f.calls.some(x=>x.sql.includes('UPDATE key_finance_commission_bases')),false);
});
