import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmSalesAnalyticsRepository } from '../src/crm-sales-analytics-repository.mjs';

const manager={userId:'c8b0d1e2-1234-4234-9234-123456789abc',role:'manager',active:true};

test('sales analytics returns stage counts from the selected lead cohort as of the period end',async()=>{
 let call;
 const pool={async query(sql,values){call={sql,values};return {rows:[{
  summary:{leads_received:5,bookings:4},
  stage_counts:[{stage:'registration',deals:2},{stage:'booking_confirmed',deals:1},{stage:'completed',deals:1}],
  agents:[],stage_durations:[],agent_activity:[]
 }]};}};
 const report=await createCrmSalesAnalyticsRepository(pool).getSalesAnalytics(manager,{from:'2026-01-01',to:'2026-01-31'});
 assert.deepEqual(call.values,['2026-01-01','2026-01-31']);
 assert.match(call.sql,/stage_counts AS \([\s\S]*FROM cohort_deals[\s\S]*GROUP BY current_status/);
 assert.match(call.sql,/json_agg\(stage_counts ORDER BY deals DESC,stage\)/);
 assert.deepEqual(report.stageCounts,[{stage:'registration',deals:2},{stage:'booking_confirmed',deals:1},{stage:'completed',deals:1}]);
});

test('sales analytics defaults stage counts to an empty list and rejects agent access',async()=>{
 const pool={async query(){return {rows:[{}]};}};
 const repository=createCrmSalesAnalyticsRepository(pool);
 const report=await repository.getSalesAnalytics(manager,{from:'2026-01-01',to:'2026-01-31'});
 assert.deepEqual(report.stageCounts,[]);
 await assert.rejects(()=>repository.getSalesAnalytics({...manager,role:'agent'},{from:'2026-01-01',to:'2026-01-31'}),{status:403});
});
