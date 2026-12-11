import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createCrmSalesAnalyticsRepository } from '../src/crm-sales-analytics-repository.mjs';

const manager={userId:'c8b0d1e2-1234-4234-9234-123456789abc',role:'manager',active:true};

test('sales analytics returns first-response summary from the canonical lead cohort',async()=>{
 let queryText,queryValues;
 const pool={async query(text,values){
  queryText=text;queryValues=values;
  return {rows:[{
   summary:{leads_received:10,leads_with_booking:2,bookings:2,leads_won:1,won_deals:1,leads_completed:1,completed_deals:1,cancelled_bookings:0,active_bookings:1},
   response_summary:{leads_with_first_response:7,average_first_response_hours:2.4,median_first_response_hours:1.1},
   agents:[],stage_counts:[],stage_bottlenecks:[{stage:'registration',active_deals:4,average_age_hours:80,median_age_hours:48,max_age_hours:170,deals_older_than_24h:3,deals_older_than_72h:2,deals_older_than_7d:1}],stage_durations:[],stage_transitions:[{stage:'documents_preparation',to_stage:'mortgage_approval',entered_deals:10,transitioned_deals:6,not_advanced_by_period_end:0,transition_rate_percent:60},{stage:'documents_preparation',to_stage:null,entered_deals:10,transitioned_deals:6,not_advanced_by_period_end:4,transition_rate_percent:null}],agent_activity:[]
  }]};
 }};
 const result=await createCrmSalesAnalyticsRepository(pool).getSalesAnalytics(manager,{from:'2026-01-01',to:'2026-01-31'});
 assert.deepEqual(queryValues,['2026-01-01','2026-01-31']);
 assert.match(queryText,/response_summary AS \(/);
 assert.match(queryText,/FROM first_responses\s*\),\s*interaction_activity AS/);
 assert.match(queryText,/row_to_json\(response_summary\) FROM response_summary\) AS response_summary/);
 assert.deepEqual(result.responseSummary,{leads_with_first_response:7,average_first_response_hours:2.4,median_first_response_hours:1.1});
 assert.match(queryText,/COALESCE\(current_event\.created_at,d\.booked_at\) AS stage_since/);
 assert.match(queryText,/e\.to_status='contract_signed'/);
 assert.match(queryText,/COALESCE\(e\.signed_at,e\.created_at\) AS confirmed_at/);
 assert.match(queryText,/COALESCE\(e\.signed_at,e\.created_at\) < b\.until_at/);
 assert.match(queryText,/signed_at is the business milestone date/);
 assert.match(queryText,/signed_event\.confirmed_at AS won_at/);
 assert.match(queryText,/AS won_deals/);
 assert.equal(result.summary.won_deals,1,'won is derived from the signed-contract milestone, independently of operational completion');
 assert.match(queryText,/stage_bottlenecks AS \(/);
 assert.match(queryText,/stage_age_hours >= 168/);
 assert.match(queryText,/stage_transition_events AS \(/);
 assert.match(queryText,/LEAD\(e\.to_status\) OVER \(PARTITION BY e\.deal_id ORDER BY e\.sequence_no\)/);
 assert.match(queryText,/e\.created_at >= b\.from_at/);
 assert.match(queryText,/from_stage NOT IN \('completed','cancelled'\)/);
 assert.match(queryText,/next_created_at IS NULL/);
 assert.match(queryText,/NULLIF\(s\.entered_deals,0\)/);
 assert.deepEqual(result.stageTransitions,[{stage:'documents_preparation',to_stage:'mortgage_approval',entered_deals:10,transitioned_deals:6,not_advanced_by_period_end:0,transition_rate_percent:60},{stage:'documents_preparation',to_stage:null,entered_deals:10,transitioned_deals:6,not_advanced_by_period_end:4,transition_rate_percent:null}]);
 assert.match(queryText,/current_status NOT IN \('completed','cancelled'\)/);
 assert.deepEqual(result.stageBottlenecks,[{stage:'registration',active_deals:4,average_age_hours:80,median_age_hours:48,max_age_hours:170,deals_older_than_24h:3,deals_older_than_72h:2,deals_older_than_7d:1}]);
});

test('first-response cohort includes responses after the reporting period closes', async () => {
 const [salesSource,kpiSource] = await Promise.all([
  readFile(new URL('../src/crm-sales-analytics-repository.mjs', import.meta.url), 'utf8'),
  readFile(new URL('../src/agent-kpi-repository.mjs', import.meta.url), 'utf8')
 ]);
 const cohortSql=salesSource.split('first_responses AS (')[1].split('period_first_responses AS (')[0];
 assert.match(cohortSql,/l\.received_at >= b\.from_at AND l\.received_at < b\.until_at/);
 assert.match(cohortSql,/i\.occurred_at >= l\.received_at/);
 assert.match(cohortSql,/i\.occurred_at <= now\(\)/);
 assert.doesNotMatch(cohortSql,/i\.occurred_at < b\.until_at/);
 assert.match(salesSource,/period_first_responses AS \(/);
 assert.match(salesSource,/i\.occurred_at >= b\.from_at AND i\.occurred_at < b\.until_at/);
 assert.match(salesSource,/FROM period_first_responses/);
 assert.match(salesSource,/prior\.occurred_at,prior\.id\) < \(i\.occurred_at,i\.id/);
 assert.match(kpiSource,/i\.occurred_at>=b\.from_at AND i\.occurred_at<b\.until_at/);
 assert.match(kpiSource,/NOT EXISTS \(/);
 assert.match(kpiSource,/prior\.occurred_at,prior\.id\)<\(i\.occurred_at,i\.id/);
 assert.doesNotMatch(kpiSource,/l\.received_at>=b\.from_at AND l\.received_at<b\.until_at/);
});

test('sales analytics defaults first-response summary safely when the query returns no row',async()=>{
 const pool={async query(){return {rows:[]};}};
 const result=await createCrmSalesAnalyticsRepository(pool).getSalesAnalytics(manager,{from:'2026-01-01',to:'2026-01-31'});
 assert.deepEqual(result.responseSummary,{leads_with_first_response:0,average_first_response_hours:null,median_first_response_hours:null});
 assert.deepEqual(result.summary,{leads_received:0,leads_with_booking:0,bookings:0,leads_won:0,won_deals:0,leads_completed:0,completed_deals:0,cancelled_bookings:0,active_bookings:0});
 assert.deepEqual(result.stageBottlenecks,[]);
 assert.deepEqual(result.stageTransitions,[]);
});

test('sales analytics rejects invalid date ranges before querying',async()=>{
 let calls=0;
 const pool={async query(){calls++;return {rows:[]};}};
 const repo=createCrmSalesAnalyticsRepository(pool);
 await assert.rejects(()=>repo.getSalesAnalytics(manager,{from:'2026-02-30',to:'2026-03-01'}),{status:400});
 await assert.rejects(()=>repo.getSalesAnalytics(manager,{from:'2026-02-02',to:'2026-02-01'}),{status:400});
 assert.equal(calls,0);
});
