import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmMarketingAnalyticsRepository } from '../src/crm-marketing-analytics-repository.mjs';

const manager={userId:'c8b0d1e2-1234-4234-9234-123456789abc',role:'manager',active:true};
const period={from:'2026-01-01',to:'2026-01-31'};

test('marketing analytics groups first-response metrics by canonical source and channel',async()=>{
 let captured;
 const pool={async query(sql,params){captured={sql,params};return {rows:[{
  summary:{leads:3,utm_attributed_leads:1,leads_with_booking:1,bookings:2,completed_deals:1,cancelled_bookings:1,leads_with_cancelled_booking:1,booking_cancellation_rate_percent:50,booking_completion_rate_percent:50},
  sources:[{source:'Avito',channel:'web',leads:2,leads_with_booking:1,leads_with_completed_deal:1,leads_with_cancelled_booking:1,bookings:2,completed_deals:1,cancelled_bookings:1,average_lead_to_booking_hours:18,median_lead_to_booking_hours:18,average_booking_to_completion_hours:72,median_booking_to_completion_hours:72,leads_with_first_response:1,average_first_response_hours:1.5,median_first_response_hours:1.5}],
  campaigns:[{utm_source:'avito',utm_medium:'cpc',utm_campaign:'winter',leads:2,leads_with_booking:1,leads_with_completed_deal:1,leads_with_cancelled_booking:1,bookings:2,completed_deals:1,cancelled_bookings:1,booking_cancellation_rate_percent:50,booking_completion_rate_percent:50,average_lead_to_booking_hours:18,median_lead_to_booking_hours:18,average_booking_to_completion_hours:72,median_booking_to_completion_hours:72}],spend_rows:[],
  spend_reconciliation:[{source:'Avito',channel:'web',campaign:'winter',currency:'RUB',total_spend:'12000.00',entries:2,source_channel_leads:2,utm_campaign_leads:1,match_status:'exact_source_channel_and_utm_campaign'}]
 }]};}};
 const result=await createCrmMarketingAnalyticsRepository(pool).getMarketingAnalytics(manager,period);
 assert.match(captured.sql,/first_responses AS/);
 assert.match(captured.sql,/DISTINCT ON \(i\.lead_id\)/);
 assert.match(captured.sql,/LEFT JOIN first_responses fr ON fr\.lead_id=c\.lead_id/);
 assert.match(captured.sql,/GROUP BY c\.source,c\.channel/);
 assert.match(captured.sql,/completed_event\.completed_at/);
 assert.match(captured.sql,/min\(d\.booked_at\) AS first_booked_at/);
 assert.match(captured.sql,/booking_to_completion_hours/);
 assert.match(captured.sql,/leads_with_cancelled_booking/);
 assert.match(captured.sql,/percentile_cont\(0\.5\).*lead_to_booking_hours/s);
 assert.deepEqual(captured.params,[period.from,period.to]);
 assert.equal(result.sources[0].leads_with_first_response,1);
 assert.equal(result.sources[0].leads_with_completed_deal,1);
 assert.equal(result.sources[0].average_first_response_hours,1.5);
 assert.equal(result.sources[0].median_first_response_hours,1.5);
 assert.equal(result.sources[0].leads_with_cancelled_booking,1);
 assert.equal(result.sources[0].average_lead_to_booking_hours,18);
 assert.equal(result.sources[0].median_lead_to_booking_hours,18);
 assert.equal(result.sources[0].average_booking_to_completion_hours,72);
 assert.equal(result.sources[0].median_booking_to_completion_hours,72);
 assert.equal(result.summary.booking_cancellation_rate_percent,50);
 assert.equal(result.summary.booking_completion_rate_percent,50);
 assert.equal(result.summary.leads_with_cancelled_booking,1);
 assert.equal(result.campaigns[0].utm_campaign,'winter');
 assert.equal(result.campaigns[0].booking_cancellation_rate_percent,50);
 assert.equal(result.campaigns[0].median_booking_to_completion_hours,72);
 assert.match(captured.sql,/spend_reconciliation/);
 assert.match(captured.sql,/SELECT campaign_id,source,channel,campaign,currency/);
 assert.match(captured.sql,/spend\.campaign_id/);
 assert.match(captured.sql,/source_channel_only/);
 assert.match(captured.sql,/utm_campaign_only/);
 assert.match(captured.sql,/exact_source_channel_and_utm_campaign/);
 assert.match(captured.sql,/LEFT JOIN source_rows source_match/);
 assert.match(captured.sql,/LEFT JOIN campaign_rows campaign_match/);
 assert.equal(result.spendReconciliation[0].match_status,'exact_source_channel_and_utm_campaign');
 assert.equal(result.spendReconciliation[0].source_channel_leads,2);
 assert.equal(result.spendReconciliation[0].utm_campaign_leads,1);
 assert.equal(result.spendBasis,'recorded_marketing_spend_not_reconciled_cash');
 assert.deepEqual(result.romi,{status:'not_calculated',value:null,reason:'Marketing spend is not yet linked to canonical expense obligations, reconciled bank movements and attributed contribution margin.'});
 assert.match(captured.sql,/booking_cancellation_rate_percent/);
 assert.match(captured.sql,/booking_completion_rate_percent/);
});

test('marketing analytics rejects invalid ranges before querying',async()=>{
 let calls=0;
 const repository=createCrmMarketingAnalyticsRepository({async query(){calls++;return {rows:[]};}});
 await assert.rejects(()=>repository.getMarketingAnalytics(manager,{from:'2026-02-30',to:'2026-03-01'}),{status:400});
 await assert.rejects(()=>repository.getMarketingAnalytics(manager,{from:'2026-03-02',to:'2026-03-01'}),{status:400});
 assert.equal(calls,0);
});

test('marketing analytics remains manager-only',async()=>{
 const repository=createCrmMarketingAnalyticsRepository({async query(){throw new Error('must_not_query');}});
 await assert.rejects(()=>repository.getMarketingAnalytics({...manager,role:'agent'},period),{status:403});
});

test('campaign lead attribution and spend reconciliation use reviewed campaign IDs, never raw label joins',async()=>{
 const captured={};
 const pool={async query(sql,values){captured.sql=sql;captured.values=values;return{rows:[{}]};}};
 const repository=createCrmMarketingAnalyticsRepository(pool);
 const result=await repository.getMarketingAnalytics(manager,{from:'2026-01-01',to:'2026-01-31'});
 assert.match(captured.sql,/key_marketing_campaign_utm_mappings/);
 assert.match(captured.sql,/c\.received_at >= \(m\.effective_from::timestamp AT TIME ZONE 'UTC'\)/);
 assert.match(captured.sql,/exact_reviewed_utm_tuple/);
 assert.match(captured.sql,/campaign_match\.campaign_id=spend\.campaign_id/);
 assert.doesNotMatch(captured.sql,/campaign_match\.utm_campaign=spend\.campaign/i);
 assert.doesNotMatch(captured.sql,/source_match\.source=spend\.source/i);
 assert.ok(Array.isArray(result.canonicalCampaigns));
 assert.equal(result.romi.status,'not_calculated');
});
