import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmSalesAnalyticsRepository } from '../src/crm-sales-analytics-repository.mjs';

const manager={userId:'c8b0d1e2-1234-4234-9234-123456789abc',role:'manager',active:true};

test('sales analytics returns first-response summary from the canonical lead cohort',async()=>{
 let queryText,queryValues;
 const pool={async query(text,values){
  queryText=text;queryValues=values;
  return {rows:[{
   summary:{leads_received:10,leads_with_booking:2,bookings:2,leads_completed:1,completed_deals:1,cancelled_bookings:0,active_bookings:1},
   response_summary:{leads_with_first_response:7,average_first_response_hours:2.4,median_first_response_hours:1.1},
   agents:[],stage_counts:[],stage_durations:[],agent_activity:[]
  }]};
 }};
 const result=await createCrmSalesAnalyticsRepository(pool).getSalesAnalytics(manager,{from:'2026-01-01',to:'2026-01-31'});
 assert.deepEqual(queryValues,['2026-01-01','2026-01-31']);
 assert.match(queryText,/response_summary AS \(/);
 assert.match(queryText,/FROM first_responses\s*\),\s*interaction_activity AS/);
 assert.match(queryText,/row_to_json\(response_summary\) FROM response_summary\) AS response_summary/);
 assert.deepEqual(result.responseSummary,{leads_with_first_response:7,average_first_response_hours:2.4,median_first_response_hours:1.1});
});

test('sales analytics defaults first-response summary safely when the query returns no row',async()=>{
 const pool={async query(){return {rows:[]};}};
 const result=await createCrmSalesAnalyticsRepository(pool).getSalesAnalytics(manager,{from:'2026-01-01',to:'2026-01-31'});
 assert.deepEqual(result.responseSummary,{leads_with_first_response:0,average_first_response_hours:null,median_first_response_hours:null});
});

test('sales analytics rejects invalid date ranges before querying',async()=>{
 let calls=0;
 const pool={async query(){calls++;return {rows:[]};}};
 const repo=createCrmSalesAnalyticsRepository(pool);
 await assert.rejects(()=>repo.getSalesAnalytics(manager,{from:'2026-02-30',to:'2026-03-01'}),{status:400});
 await assert.rejects(()=>repo.getSalesAnalytics(manager,{from:'2026-02-02',to:'2026-02-01'}),{status:400});
 assert.equal(calls,0);
});
