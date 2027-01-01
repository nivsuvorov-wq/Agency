import test from 'node:test';
import assert from 'node:assert/strict';
import { createAgentKpiRepository } from '../src/agent-kpi-repository.mjs';

const principal={userId:'00000000-0000-4000-8000-000000000001',role:'manager',active:true};
const agentId='00000000-0000-4000-8000-000000000002';
const key='kpi-command-123';

function fixture(priorTargets){
 const statements=[];
 const pool={
  async query(){throw new Error('pool_query_not_expected_for_transactional_create');},
  async connect(){
   return {
    async query(sql,values=[]){
     statements.push({sql,values});
     if(sql.includes('SELECT id FROM key_users'))return {rowCount:1,rows:[{id:agentId}]};
     if(sql.includes('SELECT id,agent_id,period_month,version FROM key_agent_kpi_plans')){
      return {rowCount:1,rows:[{id:'00000000-0000-4000-8000-000000000003',agent_id:agentId,period_month:'2026-12-01',version:1}]};
     }
     if(sql.includes('SELECT metric_key,target_value FROM key_agent_kpi_plan_targets')){
      return {rowCount:priorTargets.length,rows:priorTargets.map(([metric_key,target_value])=>({metric_key,target_value}))};
     }
     return {rowCount:1,rows:[]};
    },
    release(){}
   };
  }
 };
 return {repository:createAgentKpiRepository(pool),statements};
}

test('KPI plan retry with same key and same targets is a duplicate regardless of target order',async()=>{
 const f=fixture([['bookings','3'],['leads_received','10']]);
 const result=await f.repository.createPlan(principal,{agentId,periodMonth:'2026-12-01',idempotencyKey:key,targets:[{metric:'leads_received',target:10},{metric:'bookings',target:3}]});
 assert.equal(result.duplicate,true);
});

test('KPI plan retry with same key but changed targets is an idempotency conflict',async()=>{
 const f=fixture([['bookings','3'],['leads_received','10']]);
 await assert.rejects(
  ()=>f.repository.createPlan(principal,{agentId,periodMonth:'2026-12-01',idempotencyKey:key,targets:[{metric:'leads_received',target:12},{metric:'bookings',target:3}]}),
  error=>error?.status===409&&error?.message==='idempotency_conflict'
 );
 assert.ok(f.statements.some(({sql})=>sql==='ROLLBACK'),'a changed idempotency payload must roll back');
 assert.equal(f.statements.some(({sql})=>sql==='COMMIT'),false,'a changed idempotency payload must never commit as a duplicate');
});
