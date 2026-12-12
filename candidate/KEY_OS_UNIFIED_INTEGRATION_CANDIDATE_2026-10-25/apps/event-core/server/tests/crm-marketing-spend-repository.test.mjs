import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmMarketingSpendRepository } from '../src/crm-marketing-spend-repository.mjs';

function fixture(){
 const statements=[];
 let connects=0;
 const pool={
  async connect(){
   connects++;
   return {
    async query(sql,values=[]){
     statements.push({sql,values});
     if(sql==='SELECT id,role,active FROM key_users WHERE id=$1::uuid FOR SHARE'){
      return {rowCount:1,rows:[{id:values[0],role:'manager',active:true}]};
     }
     if(sql.includes('INSERT INTO key_marketing_spend_entries')){
      return {rowCount:1,rows:[{id:'00000000-0000-4000-8000-000000000099',amount:values[5]}]};
     }
     return {rowCount:1,rows:[]};
    },
    release(){}
   };
  }
 };
 return {repository:createCrmMarketingSpendRepository(pool),statements,get connects(){return connects;}};
}

const principal={userId:'00000000-0000-4000-8000-000000000001',role:'manager',active:true};
const base={spendDate:'2026-12-11',source:'Avito',currency:'RUB'};

test('marketing spend preserves valid two-decimal amounts without binary-float rejection',async()=>{
 for(const [input,expected] of [[1.15,'1.15'],[2.55,'2.55'],[0.01,'0.01'],[100.1,'100.10'],['123.4','123.40']]){
  const f=fixture();
  await f.repository.create(principal,{...base,amount:input});
  const insert=f.statements.find(x=>x.sql.includes('INSERT INTO key_marketing_spend_entries'));
  assert.ok(insert,'spend insert should be issued');
  assert.equal(insert.values[5],expected);
 }
});

test('marketing spend rejects zero, negative, excess precision and values above the cap before opening a transaction',async()=>{
 for(const amount of [0,-1,'1.155','1.001',1000000000000.01,'1000000000000.01']){
  const f=fixture();
  await assert.rejects(()=>f.repository.create(principal,{...base,amount}),/invalid_amount/);
  assert.equal(f.connects,0,'invalid amount must be rejected before acquiring a DB connection');
 }
});

test('marketing spend can be allocated to a canonical expense without recording a payment',async()=>{
 const statements=[];
 const item={id:'00000000-0000-4000-8000-000000000088',marketing_spend_id:'00000000-0000-4000-8000-000000000077',expense_id:'00000000-0000-4000-8000-000000000066',allocated_amount:'75.00',currency:'RUB'};
 const pool={async connect(){return {async query(sql,values=[]){
  statements.push({sql,values});
  if(sql.includes('SELECT id,role,active FROM key_users'))return {rowCount:1,rows:[{id:principal.userId,role:'manager',active:true}]};
  if(sql.includes('SELECT id,marketing_spend_id,expense_id'))return {rowCount:0,rows:[]};
  if(sql.includes('INSERT INTO key_marketing_spend_expense_allocations'))return {rowCount:1,rows:[item]};
  return {rowCount:1,rows:[]};
 },release(){}};}};
 const repository=createCrmMarketingSpendRepository(pool);
 const result=await repository.allocateToExpense(principal,item.marketing_spend_id,{
  expenseId:item.expense_id,allocatedAmount:'75.00',currency:'RUB',idempotencyKey:'marketing-allocation-1'
 });
 assert.equal(result.duplicate,false);
 assert.equal(result.item.expense_id,item.expense_id);
 assert.ok(statements.some(x=>x.sql.includes('key_audit_events')));
 assert.ok(!statements.some(x=>/INSERT INTO key_finance_movements/.test(x.sql)));
});

test('marketing expense allocation rejects invalid identifiers and amount before acquiring a connection',async()=>{
 let connects=0;
 const repository=createCrmMarketingSpendRepository({async connect(){connects++;throw new Error('must_not_connect');}});
 await assert.rejects(()=>repository.allocateToExpense(principal,'bad',{expenseId:'bad',allocatedAmount:'0',currency:'RUB',idempotencyKey:'x'}),/invalid_marketing_spend_id/);
 assert.equal(connects,0);
});

test('marketing spend stores an explicitly supplied stable campaign id without rewriting raw campaign labels',async()=>{
 const f=fixture();
 const campaignId='00000000-0000-4000-8000-000000000123';
 await f.repository.create(principal,{...base,campaign:'Winter promo',campaignId,amount:'99.00'});
 const insert=f.statements.find(x=>x.sql.includes('INSERT INTO key_marketing_spend_entries'));
 assert.match(insert.sql,/campaign_id/);
 assert.equal(insert.values[4],campaignId);
 assert.equal(insert.values[3],'Winter promo');
 assert.equal(insert.values[5],'99.00');
 assert.match(f.statements.find(x=>x.sql.includes('key_audit_events')).values[2],/campaignId/);
});

test('marketing spend rejects malformed campaign id before opening a transaction',async()=>{
 const f=fixture();
 await assert.rejects(()=>f.repository.create(principal,{...base,campaignId:'not-a-uuid',amount:'10'}),/invalid_campaign_id/);
 assert.equal(f.connects,0);
});
