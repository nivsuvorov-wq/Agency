import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmWidgetAggregationRepository } from '../src/crm-widget-aggregation-repository.mjs';

const manager={userId:'c8b0d1e2-1234-4234-9234-123456789abc',role:'manager',active:true};
const period={from:'2026-01-01',to:'2026-01-31'};
function sources(){
 const calls=[];
 return {calls,
  salesAnalyticsRepository:{async getSalesAnalytics(principal,range){calls.push(['sales',principal,range]);return {from:range.from,to:range.to,summary:{leads_received:100,leads_with_booking:20,bookings:24,leads_completed:12,completed_deals:15,cancelled_bookings:3,active_bookings:6},agents:[{agent_id:'agent-1',agent_name:'Agent A',bookings:4}],agentActivity:[{agent_id:'agent-1',outbound_interactions:30}],stageDurations:[{stage:'booking_confirmed',average_hours:48} ]};}},
  marketingAnalyticsRepository:{async getMarketingAnalytics(principal,range){calls.push(['marketing',principal,range]);return {summary:{utm_attributed_leads:70},sources:[{source:'Avito',channel:'web',leads:50,leads_with_booking:10,bookings:12,completed_deals:6}],campaigns:[],spendRows:[]};}}
 };
}
test('widget aggregation combines canonical sales and marketing reports into metric cards and funnel',async()=>{
 const deps=sources(),repo=createCrmWidgetAggregationRepository(deps);
 const result=await repo.getDashboard(manager,period);
 assert.deepEqual(deps.calls.map(x=>x[0]),['sales','marketing']);
 assert.equal(result.metrics.find(x=>x.key==='booking_conversion').value,20);
 assert.equal(result.metrics.find(x=>x.key==='completion_conversion').value,62.5);
 assert.deepEqual(result.funnel.map(x=>x.value),[100,20,12]);
 assert.equal(result.sources[0].booking_conversion_percent,20);
 assert.equal(result.sources[0].completion_percent,50);
 assert.equal(result.agents[0].outbound_interactions,30);
 assert.deepEqual(result.stageDurations,[{stage:'booking_confirmed',average_hours:48}]);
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
