import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmMarketingCampaignRepository } from '../src/crm-marketing-campaign-repository.mjs';

const principal={userId:'00000000-0000-4000-8000-000000000001',role:'manager',active:true};
function fixture(){
 const statements=[];
 const pool={
  async query(sql,values=[]){statements.push({sql,values});return {rows:[]};},
  async connect(){return {async query(sql,values=[]){
   statements.push({sql,values});
   if(sql.includes('SELECT id,role,active FROM key_users'))return {rowCount:1,rows:[{id:principal.userId,role:'manager',active:true}]};
   if(sql.includes('WHERE c.created_by'))return {rowCount:0,rows:[]};
   if(sql.includes('INSERT INTO key_marketing_campaigns'))return {rowCount:1,rows:[{id:'00000000-0000-4000-8000-000000000099',display_name:'Winter campaign',description:'Q1'}]};
   if(sql.includes('INSERT INTO key_marketing_campaign_external_ids'))return {rowCount:1,rows:[{id:'external-1',provider:'meta',provider_account_key:'account-1',external_campaign_id:'cmp-42'}]};
   return {rowCount:1,rows:[]};
  },release(){}};}
 };
 return {repository:createCrmMarketingCampaignRepository(pool),statements};
}

test('campaign creation assigns a stable internal ID and scopes provider identity by account',async()=>{
 const f=fixture();
 const result=await f.repository.create(principal,{displayName:'Winter campaign',description:'Q1',idempotencyKey:'campaign-1',provider:'meta',providerAccountKey:'account-1',externalCampaignId:'cmp-42'});
 assert.equal(result.duplicate,false);
 assert.equal(result.item.id,'00000000-0000-4000-8000-000000000099');
 assert.equal(result.item.externalId.externalCampaignId,'cmp-42');
 assert.ok(f.statements.some(x=>x.sql.includes('marketing.campaign.created')));
 assert.ok(!f.statements.some(x=>/key_finance_movements/.test(x.sql)));
});

test('campaign creation requires provider, account and external id together',async()=>{
 const f=fixture();
 await assert.rejects(()=>f.repository.create(principal,{displayName:'Campaign',idempotencyKey:'campaign-2',provider:'meta'}),{status:400});
 assert.equal(f.statements.length,0);
});

test('campaign registry is manager-only',async()=>{
 const f=fixture();
 await assert.rejects(()=>f.repository.create({...principal,role:'agent'},{displayName:'Campaign',idempotencyKey:'campaign-3'}),{status:403});
 assert.equal(f.statements.length,0);
});
