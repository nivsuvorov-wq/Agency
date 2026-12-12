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
   if(sql.includes('FROM key_marketing_campaign_utm_mappings')&&sql.includes('WHERE created_by'))return {rowCount:0,rows:[]};
   if(sql.includes('SELECT id,display_name FROM key_marketing_campaigns'))return {rowCount:1,rows:[{id:'00000000-0000-4000-8000-000000000099',display_name:'Winter campaign'}]};
   if(sql.includes('SELECT id,campaign_id FROM key_marketing_campaign_utm_mappings'))return {rowCount:0,rows:[]};
   if(sql.includes('INSERT INTO key_marketing_campaign_utm_mappings'))return {rowCount:1,rows:[{id:'00000000-0000-4000-8000-000000000098',campaign_id:'00000000-0000-4000-8000-000000000099',utm_source:'meta',utm_medium:'paid',utm_campaign:'winter-2026',effective_from:'2026-01-01',created_by:principal.userId,created_at:'2026-01-01T00:00:00Z'}]};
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

test('observed UTM candidates are grouped for manager review without automatic campaign assignment',async()=>{
 const f=fixture();
 await f.repository.listObservedUtm(principal,{from:'2026-01-01',to:'2026-01-31'});
 const query=f.statements.find(x=>x.sql.includes('FROM key_leads l'));
 assert.match(query.sql,/LEFT JOIN key_marketing_campaign_utm_mappings/);
 assert.match(query.sql,/review_status/);
 assert.match(query.sql,/LIMIT 500/);
 assert.equal(query.values[0],'2026-01-01');
});

test('reviewed UTM mapping requires exact complete tuple and explicit effective date',async()=>{
 const f=fixture();
 const result=await f.repository.createUtmMapping(principal,{
  campaignId:'00000000-0000-4000-8000-000000000099',
  utmSource:'meta',utmMedium:'paid',utmCampaign:'winter-2026',
  effectiveFrom:'2026-01-01',idempotencyKey:'utm-map-1'
 });
 assert.equal(result.duplicate,false);
 assert.equal(result.item.utm_campaign,'winter-2026');
 const insert=f.statements.find(x=>x.sql.includes('INSERT INTO key_marketing_campaign_utm_mappings'));
 assert.equal(insert.values[3],'winter-2026');
 assert.equal(insert.values[4],'2026-01-01');
 assert.ok(f.statements.some(x=>x.sql.includes('marketing.campaign.utm_mapping_created')));
 assert.ok(!f.statements.some(x=>/UPDATE key_leads|UPDATE key_marketing_spend_entries/.test(x.sql)));
});

test('UTM mapping rejects invalid effective date and incomplete identifiers before transaction',async()=>{
 const f=fixture();
 await assert.rejects(()=>f.repository.createUtmMapping(principal,{
  campaignId:'00000000-0000-4000-8000-000000000099',utmSource:'meta',utmMedium:'paid',
  utmCampaign:'winter',effectiveFrom:'2026-02-30',idempotencyKey:'bad-date'
 }),{status:400});
 assert.equal(f.statements.length,0);
});
