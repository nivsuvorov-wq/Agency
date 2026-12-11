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
      return {rowCount:1,rows:[{id:'00000000-0000-4000-8000-000000000099',amount:values[4]}]};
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
  assert.equal(insert.values[4],expected);
 }
});

test('marketing spend rejects zero, negative, excess precision and values above the cap before opening a transaction',async()=>{
 for(const amount of [0,-1,'1.155','1.001',1000000000000.01,'1000000000000.01']){
  const f=fixture();
  await assert.rejects(()=>f.repository.create(principal,{...base,amount}),/invalid_amount/);
  assert.equal(f.connects,0,'invalid amount must be rejected before acquiring a DB connection');
 }
});
