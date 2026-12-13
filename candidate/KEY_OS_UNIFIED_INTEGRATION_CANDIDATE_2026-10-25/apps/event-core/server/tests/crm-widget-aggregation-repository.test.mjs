import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmWidgetAggregationRepository } from '../src/crm-widget-aggregation-repository.mjs';

const manager={userId:'c8b0d1e2-1234-4234-9234-123456789abc',role:'manager',active:true};
const period={from:'2026-01-01',to:'2026-01-31'};
function sources(){
 const calls=[];
 return {calls,
  salesAnalyticsRepository:{async getSalesAnalytics(principal,range){calls.push(['sales',principal,range]);return {from:range.from,to:range.to,summary:{leads_received:100,leads_with_booking:20,bookings:24,leads_completed:12,completed_deals:15,cancelled_bookings:3,active_bookings:6},responseSummary:{leads_with_first_response:50,average_first_response_hours:2.5,median_first_response_hours:1.2},agents:[{agent_id:'agent-1',agent_name:'Agent A',bookings:4}],agentActivity:[{agent_id:'agent-1',outbound_interactions:30}],stageDurations:[{stage:'booking_confirmed',average_hours:48}],stageBottlenecks:[{stage:'registration',active_deals:4,average_age_hours:80,median_age_hours:48,max_age_hours:170,deals_older_than_24h:3,deals_older_than_72h:2,deals_older_than_7d:1}]};}},
  marketingAnalyticsRepository:{async getMarketingAnalytics(principal,range){calls.push(['marketing',principal,range]);return {summary:{utm_attributed_leads:70,leads_with_cancelled_booking:3,booking_cancellation_rate_percent:25,booking_completion_rate_percent:50},sources:[{source:'Avito',channel:'web',leads:50,leads_with_booking:10,leads_with_completed_deal:5,leads_with_cancelled_booking:3,bookings:12,completed_deals:6,cancelled_bookings:3,average_lead_to_booking_hours:24,median_lead_to_booking_hours:12,average_booking_to_completion_hours:120,median_booking_to_completion_hours:96}],campaigns:[{utm_source:'avito',utm_medium:'cpc',utm_campaign:'winter',leads:50,leads_with_booking:10,leads_with_completed_deal:5,leads_with_cancelled_booking:3,bookings:12,completed_deals:6,cancelled_bookings:3}],spendRows:[]};}}
 };
}
test('widget aggregation combines canonical sales and marketing reports into metric cards and funnel',async()=>{
 const deps=sources(),repo=createCrmWidgetAggregationRepository(deps);
 const result=await repo.getDashboard(manager,period);
 assert.deepEqual(deps.calls.map(x=>x[0]),['sales','marketing']);
 assert.equal(result.metrics.find(x=>x.key==='booking_conversion').value,20);
 assert.equal(result.metrics.find(x=>x.key==='completion_conversion').value,62.5);
 assert.equal(result.metrics.find(x=>x.key==='leads_with_first_response').value,50);
 assert.equal(result.metrics.find(x=>x.key==='first_response_rate').value,50);
 assert.equal(result.metrics.find(x=>x.key==='average_first_response_hours').value,2.5);
 assert.equal(result.metrics.find(x=>x.key==='median_first_response_hours').value,1.2);
 assert.equal(result.metrics.find(x=>x.key==='booking_cancellation_rate').value,25);
 assert.equal(result.metrics.find(x=>x.key==='booking_completion_rate').value,50);
 assert.equal(result.metrics.find(x=>x.key==='leads_with_cancelled_booking').value,3);
 assert.equal(result.sources[0].booking_cancellation_rate_percent,25);
 assert.equal(result.sources[0].booking_completion_rate_percent,50);
 assert.deepEqual(result.funnel.map(x=>x.value),[100,20,12]);
 assert.equal(result.sources[0].booking_conversion_percent,20);
 assert.equal(result.sources[0].completed_lead_conversion_percent,10);
 assert.equal(result.sources[0].completion_percent,50);
 assert.equal(result.sources[0].booking_cancellation_rate_percent,25);
 assert.equal(result.sources[0].booking_completion_rate_percent,50);
 assert.equal(result.sources[0].average_lead_to_booking_hours,24);
 assert.equal(result.sources[0].median_lead_to_booking_hours,12);
 assert.equal(result.campaigns[0].booking_cancellation_rate_percent,25);
 assert.equal(result.campaigns[0].booking_completion_rate_percent,50);
 assert.equal(result.campaigns.length,0);
 assert.equal(result.agents[0].outbound_interactions,30);
 assert.deepEqual(result.stageDurations,[{stage:'booking_confirmed',average_hours:48}]);
 assert.deepEqual(result.stageBottlenecks,[{stage:'registration',active_deals:4,average_age_hours:80,median_age_hours:48,max_age_hours:170,deals_older_than_24h:3,deals_older_than_72h:2,deals_older_than_7d:1}]);
 assert.deepEqual(result.period,period);
});
test('widget aggregation returns null percentages for zero denominators',async()=>{
 const deps=sources();
 deps.salesAnalyticsRepository.getSalesAnalytics=async(_p,range)=>({from:range.from,to:range.to,summary:{},agents:[],agentActivity:[],stageDurations:[]});
 deps.marketingAnalyticsRepository.getMarketingAnalytics=async()=>({summary:{},sources:[{leads:0,leads_with_booking:0,bookings:0}],campaigns:[],spendRows:[]});
 const result=await createCrmWidgetAggregationRepository(deps).getDashboard(manager,period);
 assert.equal(result.metrics.find(x=>x.key==='booking_conversion').value,null);
 assert.equal(result.sources[0].booking_conversion_percent,null);
 assert.equal(result.sources[0].completion_percent,null);
 assert.equal(result.sources[0].booking_cancellation_rate_percent,null);
 assert.equal(result.sources[0].booking_completion_rate_percent,null);
});
test('widget aggregation denies non-manager principals and requires both canonical sources',async()=>{
 const deps=sources(),repo=createCrmWidgetAggregationRepository(deps);
 await assert.rejects(()=>repo.getDashboard({...manager,role:'agent'},period),{status:403});
 assert.throws(()=>createCrmWidgetAggregationRepository({salesAnalyticsRepository:deps.salesAnalyticsRepository}),/widget_aggregation_sources_required/);
});

test('widget aggregation accepts canonical UUID managers and rejects malformed principal ids',async()=>{
 const deps=sources(),repo=createCrmWidgetAggregationRepository(deps);
 const result=await repo.getDashboard(manager,period);
 assert.equal(result.period.from,period.from);
 await assert.rejects(()=>repo.getDashboard({...manager,userId:'c8b0d1e2-123-1234-9234-123456789abc'},period),{status:403});
});

test('widget aggregation compares equal-length previous periods and reports safe deltas',async()=>{
 const deps=sources();
 const originalSales=deps.salesAnalyticsRepository.getSalesAnalytics;
 const originalMarketing=deps.marketingAnalyticsRepository.getMarketingAnalytics;
 deps.salesAnalyticsRepository.getSalesAnalytics=async(principal,range)=>{
  const current=range.from==='2026-01-01';
  if(current)return originalSales(principal,range);
  return {from:range.from,to:range.to,summary:{leads_received:80,leads_with_booking:10,bookings:12,leads_completed:5,completed_deals:6,cancelled_bookings:2,active_bookings:4},responseSummary:{leads_with_first_response:32,average_first_response_hours:4,median_first_response_hours:3},agents:[],agentActivity:[],stageDurations:[]};
 };
 deps.marketingAnalyticsRepository.getMarketingAnalytics=async(principal,range)=>{
  if(range.from==='2026-01-01')return originalMarketing(principal,range);
  return {summary:{utm_attributed_leads:40},sources:[],campaigns:[],spendRows:[]};
 };
 const result=await createCrmWidgetAggregationRepository(deps).getDashboard(manager,{...period,compare:'previous'});
 assert.deepEqual(deps.calls.filter(x=>x[0]==='sales').map(x=>x[2]),[
  period,{from:'2025-12-02',to:'2025-12-31'}
 ]);
 assert.deepEqual(result.comparison.period,{from:'2025-12-02',to:'2025-12-31'});
 assert.deepEqual(result.comparison.metrics.leads_received,{current:100,previous:80,delta:20,deltaPercent:25});
 assert.deepEqual(result.comparison.metrics.booking_conversion,{current:20,previous:12.5,delta:7.5,deltaPercent:60});
 assert.deepEqual(result.comparison.metrics.first_response_rate,{current:50,previous:40,delta:10,deltaPercent:25});
 assert.deepEqual(result.comparison.metrics.average_first_response_hours,{current:2.5,previous:4,delta:-1.5,deltaPercent:-37.5});
});
test('widget aggregation keeps comparison optional and avoids percentage division by zero',async()=>{
 const deps=sources();
 deps.salesAnalyticsRepository.getSalesAnalytics=async(_p,range)=>({from:range.from,to:range.to,summary:{leads_received:0,leads_with_booking:0,bookings:0},agents:[],agentActivity:[],stageDurations:[]});
 deps.marketingAnalyticsRepository.getMarketingAnalytics=async(_p,range)=>({summary:{utm_attributed_leads:0},sources:[],campaigns:[],spendRows:[]});
 const result=await createCrmWidgetAggregationRepository(deps).getDashboard(manager,{...period,compare:'previous'});
 assert.equal(result.comparison.metrics.booking_conversion.current,null);
 assert.equal(result.comparison.metrics.booking_conversion.previous,null);
 assert.equal(result.comparison.metrics.booking_conversion.delta,null);
 assert.equal(result.comparison.metrics.utm_attributed_leads.deltaPercent,null);
});

test('widget aggregation exposes the end-of-period pipeline stage distribution',async()=>{
 const deps=sources();
 deps.salesAnalyticsRepository.getSalesAnalytics=async(_principal,range)=>({from:range.from,to:range.to,summary:{},agents:[],agentActivity:[],stageDurations:[],stageCounts:[{stage:'registration',deals:3},{stage:'completed',deals:2}]});
 const result=await createCrmWidgetAggregationRepository(deps).getDashboard(manager,period);
 assert.deepEqual(result.stageCounts,[{stage:'registration',deals:3},{stage:'completed',deals:2}]);
});

test('widget aggregation validates dates before deriving comparison boundaries',async()=>{
 const deps=sources(),repo=createCrmWidgetAggregationRepository(deps);
 await assert.rejects(()=>repo.getDashboard(manager,{from:'2026-02-30',to:'2026-03-01',compare:'previous'}),{status:400});
 await assert.rejects(()=>repo.getDashboard(manager,{from:'2026-02-02',to:'2026-02-01',compare:'previous'}),{status:400});
 await assert.rejects(()=>repo.getDashboard(manager,{...period,compare:'custom'}),{status:400});
 assert.equal(deps.calls.length,0);
});

test('widget aggregation includes active agents who have not booked a deal yet',async()=>{
 const deps=sources();
 deps.salesAnalyticsRepository.getSalesAnalytics=async()=>({
  summary:{leads_received:12,leads_with_booking:1,bookings:1},
  agents:[{agent_id:'agent-booked',agent_name:'Booked Agent',bookings:1}],
  agentActivity:[
   {agent_id:'agent-booked',agent_name:'Booked Agent',outbound_interactions:4},
   {agent_id:'agent-active-only',agent_name:'Active Agent',outbound_interactions:17,first_responses:6}
  ],
  stageCounts:[],stageBottlenecks:[],stageDurations:[]
 });
 const result=await createCrmWidgetAggregationRepository(deps).getDashboard(manager,period);
 assert.equal(result.agents.length,2);
 const activeOnly=result.agents.find(agent=>agent.agent_id==='agent-active-only');
 assert.ok(activeOnly);
 assert.equal(activeOnly.bookings,0);
 assert.equal(activeOnly.completed,0);
 assert.equal(activeOnly.cancelled,0);
 assert.equal(activeOnly.active,0);
 assert.equal(activeOnly.outbound_interactions,17);
 assert.equal(activeOnly.first_responses,6);
});

test('widget aggregation compares agent outcomes and event activity separately by stable agent id',async()=>{
 const deps=sources();
 deps.salesAnalyticsRepository.getSalesAnalytics=async(_principal,range)=>{
  if(range.from==='2026-01-01')return {
   from:range.from,to:range.to,
   summary:{leads_received:100,leads_with_booking:20,bookings:24,leads_completed:12,completed_deals:15,cancelled_bookings:3,active_bookings:6},
   agents:[{agent_id:'agent-1',agent_name:'Agent A',bookings:4,completed:2,cancelled:1,active:1}],
   agentActivity:[{agent_id:'agent-1',agent_name:'Agent A',first_responses:5,average_first_response_hours:2,median_first_response_hours:1,outbound_interactions:30,meetings_logged:3,completed_tasks:4}]
  };
  return {
   from:range.from,to:range.to,
   summary:{leads_received:80,leads_with_booking:10,bookings:12,leads_completed:5,completed_deals:6,cancelled_bookings:2,active_bookings:4},
   agents:[{agent_id:'agent-1',agent_name:'Agent A',bookings:2,completed:1,cancelled:0,active:1},{agent_id:'agent-2',agent_name:'Agent B',bookings:3,completed:1,cancelled:1,active:1}],
   agentActivity:[{agent_id:'agent-1',agent_name:'Agent A',first_responses:3,average_first_response_hours:4,median_first_response_hours:3,outbound_interactions:12,meetings_logged:1,completed_tasks:2}]
  };
 };
 const result=await createCrmWidgetAggregationRepository(deps).getDashboard(manager,{...period,compare:'previous'});
 const outcome=result.agentOutcomeComparison.find(row=>row.agent_id==='agent-1');
 assert.equal(outcome.bookings.current,4);
 assert.equal(outcome.bookings.previous,2);
 assert.equal(outcome.bookings.delta,2);
 const previousOnly=result.agentOutcomeComparison.find(row=>row.agent_id==='agent-2');
 assert.equal(previousOnly.bookings.current,0);
 assert.equal(previousOnly.bookings.previous,3);
 const activity=result.agentActivityComparison.find(row=>row.agent_id==='agent-1');
 assert.equal(activity.outbound_interactions.current,30);
 assert.equal(activity.outbound_interactions.previous,12);
 const timing=result.agentResponseTimeComparison.find(row=>row.agent_id==='agent-1');
 assert.equal(timing.average_first_response_hours.delta,-2);
 assert.equal(result.agentActivityComparison.some(row=>row.agent_id==='agent-2'),false);
});

test('widget aggregation compares source response and conversion by source and channel',async()=>{
 const deps=sources();
 deps.marketingAnalyticsRepository.getMarketingAnalytics=async(_principal,range)=>({
  summary:range.from==='2026-01-01'?{utm_attributed_leads:20,booking_cancellation_rate_percent:25,booking_completion_rate_percent:50}:{utm_attributed_leads:18,booking_cancellation_rate_percent:50,booking_completion_rate_percent:25},
  sources:range.from==='2026-01-01'
   ?[{source:'Avito',channel:'web',leads:50,leads_with_first_response:25,average_first_response_hours:2,median_first_response_hours:1,leads_with_booking:10,leads_with_completed_deal:5,bookings:12,completed_deals:6,cancelled_bookings:3,average_lead_to_booking_hours:24,median_lead_to_booking_hours:12,average_booking_to_completion_hours:120,median_booking_to_completion_hours:96}]
   :[{source:'Avito',channel:'web',leads:40,leads_with_first_response:10,average_first_response_hours:4,median_first_response_hours:3,leads_with_booking:4,leads_with_completed_deal:2,bookings:8,completed_deals:2,cancelled_bookings:4,average_lead_to_booking_hours:36,median_lead_to_booking_hours:30,average_booking_to_completion_hours:180,median_booking_to_completion_hours:168}],
  campaigns:[],spendRows:[]
 });
 const result=await createCrmWidgetAggregationRepository(deps).getDashboard(manager,{...period,compare:'previous'});
 const row=result.sourceComparison.find(item=>item.source==='Avito'&&item.channel==='web');
 assert.equal(row.leads.current,50);
 assert.equal(row.leads.previous,40);
 assert.equal(row.first_response_rate.current,50);
 assert.equal(row.first_response_rate.previous,25);
 assert.equal(row.average_first_response_hours.delta,-2);
 assert.equal(row.median_first_response_hours.current,1);
 assert.equal(row.median_first_response_hours.previous,3);
 assert.equal(row.median_first_response_hours.delta,-2);
 assert.equal(row.booking_conversion.current,20);
 assert.equal(row.booking_conversion.previous,10);
 assert.equal(row.completed_lead_conversion.current,10);
 assert.equal(row.completed_lead_conversion.previous,5);
 assert.equal(row.booking_cancellation_rate.current,25);
 assert.equal(row.booking_cancellation_rate.previous,50);
 assert.equal(row.booking_completion_rate.current,50);
 assert.equal(row.booking_completion_rate.previous,25);
 assert.equal(row.average_lead_to_booking_hours.current,24);
 assert.equal(row.average_lead_to_booking_hours.previous,36);
 assert.equal(row.median_booking_to_completion_hours.current,96);
 assert.equal(row.median_booking_to_completion_hours.previous,168);
 assert.equal(result.comparison.metrics.booking_cancellation_rate.current,25);
 assert.equal(result.comparison.metrics.booking_cancellation_rate.previous,50);
 assert.equal(result.comparison.metrics.booking_completion_rate.current,50);
 assert.equal(result.comparison.metrics.booking_completion_rate.previous,25);
 assert.equal(row.booking_cancellation_rate.current,25);
 assert.equal(row.booking_cancellation_rate.previous,50);
 assert.equal(row.booking_completion_rate.current,50);
 assert.equal(row.booking_completion_rate.previous,25);
 assert.equal(row.average_lead_to_booking_hours.current,24);
 assert.equal(row.average_lead_to_booking_hours.previous,36);
 assert.equal(row.median_booking_to_completion_hours.current,96);
 assert.equal(row.median_booking_to_completion_hours.previous,168);
});

test('source comparison preserves period-only sources and null rates for empty cohorts',async()=>{
 const deps=sources();
 deps.marketingAnalyticsRepository.getMarketingAnalytics=async(_principal,range)=>({
  summary:{},
  sources:range.from==='2026-01-01'
   ?[{source:'Avito',channel:'web',leads:0,leads_with_first_response:0,leads_with_booking:0,leads_with_completed_deal:0,average_first_response_hours:null}]
   :[{source:'Partner',channel:'referral',leads:8,leads_with_first_response:4,leads_with_booking:2,leads_with_completed_deal:1,average_first_response_hours:3}],
  campaigns:[],spendRows:[]
 });
 const result=await createCrmWidgetAggregationRepository(deps).getDashboard(manager,{...period,compare:'previous'});
 const currentOnly=result.sourceComparison.find(row=>row.source==='Avito');
 const previousOnly=result.sourceComparison.find(row=>row.source==='Partner');
 assert.equal(currentOnly.leads.current,0);
 assert.equal(currentOnly.leads.previous,0);
 assert.equal(currentOnly.first_response_rate.current,null);
 assert.equal(currentOnly.booking_conversion.current,null);
 assert.equal(previousOnly.leads.current,0);
 assert.equal(previousOnly.leads.previous,8);
 assert.equal(previousOnly.first_response_rate.current,null);
 assert.equal(previousOnly.first_response_rate.previous,50);
 assert.equal(previousOnly.completed_lead_conversion.previous,12.5);
});

test('widget aggregation exposes lifecycle transition conversion separately from current stage counts',async()=>{
 const deps=sources();
 deps.salesAnalyticsRepository.getSalesAnalytics=async(_principal,range)=>({
  from:range.from,to:range.to,summary:{},
  stageCounts:[{stage:'documents_preparation',deals:4}],
  stageTransitions:[{stage:'documents_preparation',to_stage:'mortgage_approval',entered_deals:10,transitioned_deals:6,not_advanced_by_period_end:0,transition_rate_percent:60},{stage:'documents_preparation',to_stage:null,entered_deals:10,transitioned_deals:6,not_advanced_by_period_end:4,transition_rate_percent:null}],
  agents:[],agentActivity:[]
 });
 const result=await createCrmWidgetAggregationRepository(deps).getDashboard(manager,period);
 assert.deepEqual(result.stageCounts,[{stage:'documents_preparation',deals:4}]);
 assert.deepEqual(result.stageTransitions,[{stage:'documents_preparation',to_stage:'mortgage_approval',entered_deals:10,transitioned_deals:6,not_advanced_by_period_end:0,transition_rate_percent:60},{stage:'documents_preparation',to_stage:null,entered_deals:10,transitioned_deals:6,not_advanced_by_period_end:4,transition_rate_percent:null}]);
});

test('widget aggregation compares stage entry and transition conversion by stage destination',async()=>{
 const deps=sources();
 deps.salesAnalyticsRepository.getSalesAnalytics=async(_principal,range)=>({
  from:range.from,to:range.to,summary:{},agents:[],agentActivity:[],
  stageTransitions:range.from==='2026-01-01'
   ?[{stage:'documents_preparation',to_stage:'mortgage_approval',entered_deals:10,transitioned_deals:6,not_advanced_by_period_end:0,transition_rate_percent:60},{stage:'documents_preparation',to_stage:null,entered_deals:10,transitioned_deals:6,not_advanced_by_period_end:4,transition_rate_percent:null}]
   :[{stage:'documents_preparation',to_stage:'mortgage_approval',entered_deals:8,transitioned_deals:2,not_advanced_by_period_end:0,transition_rate_percent:25},{stage:'documents_preparation',to_stage:null,entered_deals:8,transitioned_deals:2,not_advanced_by_period_end:6,transition_rate_percent:null}]
 });
 const result=await createCrmWidgetAggregationRepository(deps).getDashboard(manager,{...period,compare:'previous'});
 const branch=result.stageTransitionComparison.find(row=>row.to_stage==='mortgage_approval');
 assert.equal(branch.entered_deals.current,10);
 assert.equal(branch.entered_deals.previous,8);
 assert.equal(branch.transitioned_deals.delta,4);
 assert.equal(branch.transition_rate_percent.current,60);
 assert.equal(branch.transition_rate_percent.previous,25);
 assert.equal(branch.transition_rate_percent.delta,35);
 const summary=result.stageTransitionComparison.find(row=>row.to_stage===null);
 assert.equal(summary.not_advanced_by_period_end.current,4);
 assert.equal(summary.not_advanced_by_period_end.previous,6);
 assert.equal(summary.transition_rate_percent.current,null);
});
