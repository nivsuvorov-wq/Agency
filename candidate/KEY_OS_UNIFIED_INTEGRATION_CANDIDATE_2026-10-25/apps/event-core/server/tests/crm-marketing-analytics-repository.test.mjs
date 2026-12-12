import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmMarketingAnalyticsRepository } from '../src/crm-marketing-analytics-repository.mjs';

const manager={userId:'c8b0d1e2-1234-4234-9234-123456789abc',role:'manager',active:true};
const period={from:'2026-01-01',to:'2026-01-31'};

test('marketing analytics groups first-response metrics by canonical source and channel',async()=>{
 let captured;
 const pool={async query(sql,params){captured={sql,params};return {rows:[{
  summary:{leads:3,utm_observed_leads:1,utm_attributed_leads:1,leads_with_booking:1,bookings:2,completed_deals:1,cancelled_bookings:1,leads_with_cancelled_booking:1,booking_cancellation_rate_percent:50,booking_completion_rate_percent:50},
  sources:[{source:'Avito',channel:'web',leads:2,leads_with_booking:1,leads_with_completed_deal:1,leads_with_cancelled_booking:1,bookings:2,completed_deals:1,cancelled_bookings:1,average_lead_to_booking_hours:18,median_lead_to_booking_hours:18,average_booking_to_completion_hours:72,median_booking_to_completion_hours:72,leads_with_first_response:1,average_first_response_hours:1.5,median_first_response_hours:1.5}],
  campaigns:[{utm_source:'avito',utm_medium:'cpc',utm_campaign:'winter',leads:2,leads_with_booking:1,leads_with_completed_deal:1,leads_with_cancelled_booking:1,bookings:2,completed_deals:1,cancelled_bookings:1,booking_cancellation_rate_percent:50,booking_completion_rate_percent:50,average_lead_to_booking_hours:18,median_lead_to_booking_hours:18,average_booking_to_completion_hours:72,median_booking_to_completion_hours:72}],spend_rows:[],
  spend_reconciliation:[{campaign_id:'campaign-1',campaign_name:'Winter',currency:'RUB',total_spend:'12000.00',entries:2,allocated_to_expense:'9000.00',unallocated_recorded_spend:'3000.00',expense_allocation_status:'partially_allocated',campaign_attributed_leads:1,match_status:'explicit_utm_mapping'}],
  campaign_performance_rows:[{campaign_id:'campaign-1',campaign_name:'Winter',currency:'RUB',leads:20,leads_with_booking:8,leads_with_completed_deal:4,bookings:10,completed_deals:5,lead_to_booking_percent:'40.0',lead_to_completed_deal_percent:'20.0',booking_to_completed_deal_percent:'50.0',recorded_marketing_spend:'12000.00',allocated_to_expense:'9000.00',unallocated_recorded_spend:'3000.00',reconciled_marketing_cash_cost:'7000.00',unreconciled_marketing_payment_amount:'1000.00',reconciled_commission_receipts:'500000.00',accrued_direct_deal_costs:'25000.00',derived_agent_commission_share:'100000.00',recorded_spend_per_lead:'600.00',reconciled_cash_cost_per_lead:'350.00',spend_evidence_status:'spend_partially_unallocated',budget_status:'not_available_no_campaign_budget_register',campaign_budget:null,contribution_margin_status:'not_calculated',romi_status:'not_calculated'}],campaign_deal_completeness:[{campaign_id:'campaign-1',campaign_name:'Winter',canonical_deals:3,deals_with_reconciled_receipt_in_period:2,deals_without_reconciled_receipt_in_period:1,receipt_deals_missing_agent_allocation:1}],campaign_spend_coverage:[{campaign_id:'campaign-1',campaign_name:'Winter',leads:5,spend_entries:0,recorded_spend:'0',expense_allocations:0,spend_coverage_status:'no_spend_entries'}],unassigned_marketing_spend:[{currency:'RUB',entries:2,recorded_spend:'5000.00'}],unattributed_direct_expenses:[{currency:'RUB',expenses:1,deals:1,accrued_amount:'7000.00'}],canonical_campaign_financials:[{campaign_id:'campaign-1',campaign_name:'Winter',currency:'RUB',reconciled_commission_receipts:'500000.00',reconciled_receipt_movements:2,deals_with_reconciled_receipts:1,accrued_direct_deal_costs:'25000.00',accrued_direct_expense_count:1,deals_with_accrued_direct_costs:1,derived_agent_commission_share:'100000.00',deals_with_agent_allocation:1,agent_share_status:'complete',accounting_basis:'cash_receipts_and_accrued_cost_components_separate;not_profit_or_romi',allocated_marketing_spend:'15000.00',accrued_allocated_marketing_cost:'15000.00',reconciled_allocated_marketing_cash_cost:'12000.00',unreconciled_allocated_payment_amount:'1000.00',allocated_expense_count:1,overpaid_expense_count:0,marketing_cost_reconciliation_status:'unreconciled_payment_present'}]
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
 assert.equal(result.summary.utm_observed_leads,1);
 assert.equal(result.summary.booking_cancellation_rate_percent,50);
 assert.equal(result.summary.booking_completion_rate_percent,50);
 assert.equal(result.summary.leads_with_cancelled_booking,1);
 assert.equal(result.campaigns[0].utm_campaign,'winter');
 assert.equal(result.campaigns[0].booking_cancellation_rate_percent,50);
 assert.equal(result.campaigns[0].median_booking_to_completion_hours,72);
 assert.match(captured.sql,/spend_reconciliation/);
 assert.match(captured.sql,/SELECT campaign_id,source,channel,campaign,currency/);
 assert.match(captured.sql,/spend\.campaign_id/);
 assert.equal(result.spendReconciliation[0].match_status,'explicit_utm_mapping');
 assert.equal(result.spendReconciliation[0].campaign_attributed_leads,1);
 assert.equal(result.spendReconciliation[0].campaign_id,'campaign-1');
 assert.equal(result.spendReconciliation[0].allocated_to_expense,'9000.00');
 assert.equal(result.spendReconciliation[0].unallocated_recorded_spend,'3000.00');
 assert.equal(result.spendReconciliation[0].expense_allocation_status,'partially_allocated');
 assert.equal(result.spendBasis,'recorded_marketing_spend_not_reconciled_cash');
 assert.deepEqual(result.romi,{status:'not_calculated',value:null,reason:'Campaign financial components are shown separately: reconciled commission cash receipts, accrued direct deal costs, derived agent commission share and campaign-allocated reconciled marketing cash cost. Contribution-margin policy and complete cost attribution are not yet established; ROMI remains not_calculated.'});
 assert.equal(result.canonicalCampaignFinancials[0].reconciled_commission_receipts,'500000.00');
 assert.equal(result.canonicalCampaignFinancials[0].accrued_direct_deal_costs,'25000.00');
 assert.equal(result.canonicalCampaignFinancials[0].derived_agent_commission_share,'100000.00');
 assert.equal(result.canonicalCampaignFinancials[0].agent_share_status,'complete');
 assert.equal(result.canonicalCampaignFinancials[0].reconciled_allocated_marketing_cash_cost,'12000.00');
 assert.equal(result.canonicalCampaignFinancials[0].unreconciled_allocated_payment_amount,'1000.00');
 assert.equal(result.canonicalCampaignFinancials[0].marketing_cost_reconciliation_status,'unreconciled_payment_present');
 assert.equal(result.campaignDealCompleteness[0].deals_without_reconciled_receipt_in_period,1);
 assert.equal(result.campaignPerformanceRows[0].lead_to_booking_percent,'40.0');
 assert.equal(result.campaignPerformanceRows[0].recorded_spend_per_lead,'600.00');
 assert.equal(result.campaignPerformanceRows[0].reconciled_cash_cost_per_lead,'350.00');
 assert.equal(result.campaignPerformanceRows[0].campaign_budget,null);
 assert.equal(result.campaignPerformanceRows[0].romi_status,'not_calculated');
 assert.equal(result.campaignDealCompleteness[0].receipt_deals_missing_agent_allocation,1);
 assert.equal(result.campaignSpendCoverage[0].spend_coverage_status,'no_spend_entries');
 assert.equal(result.unassignedMarketingSpend[0].recorded_spend,'5000.00');
 assert.equal(result.unattributedDirectExpenses[0].accrued_amount,'7000.00');
 assert.equal(result.marketingCashBasis,'reconciled_expense_payments_allocated_pro_rata_to_campaign_spend_expense_allocations');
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
 assert.match(captured.sql,/canonical_campaign_deals AS/);
 assert.match(captured.sql,/d\.booked_at < b\.until_at/);
 assert.match(captured.sql,/m\.movement_type='commission_receipt'/);
 assert.match(captured.sql,/m\.reconciliation_status='reconciled'/);
 assert.match(captured.sql,/e\.cost_class='direct_deal_cost' AND e\.status='accrued'/);
 assert.match(captured.sql,/key_finance_agent_commission_allocations/);
 assert.match(captured.sql,/missing_agent_allocations/);
 assert.match(captured.sql,/canonical_campaign_financials/);
 assert.match(captured.sql,/campaign_performance_keys AS/);
 assert.match(captured.sql,/campaign_performance_rows AS/);
 assert.match(captured.sql,/lead_to_booking_percent/);
 assert.match(captured.sql,/recorded_spend_per_lead/);
 assert.match(captured.sql,/reconciled_cash_cost_per_lead/);
 assert.match(captured.sql,/not_available_no_campaign_budget_register/);
 assert.match(captured.sql,/contribution_margin_status/);
 assert.match(captured.sql,/campaign_deal_completeness AS/);
 assert.match(captured.sql,/deals_without_reconciled_receipt_in_period/);
 assert.match(captured.sql,/receipt_deals_missing_agent_allocation/);
 assert.match(captured.sql,/a\.currency=r\.currency/);
 assert.match(captured.sql,/campaign_spend_coverage AS/);
 assert.match(captured.sql,/campaign_spend_period AS/);
 assert.match(captured.sql,/campaign_expense_allocation_period AS/);
 assert.match(captured.sql,/unassigned_marketing_spend AS/);
 assert.match(captured.sql,/unattributed_direct_expenses AS/);
 assert.match(captured.sql,/campaign_marketing_costs AS/);
 assert.match(captured.sql,/LEFT JOIN campaign_marketing_costs mcost/);
 assert.doesNotMatch(captured.sql,/JOIN key_marketing_campaigns mc ON mc\.id=k\.campaign_id[\s\S]*LEFT JOIN campaign_marketing_costs mc ON/);
 assert.match(captured.sql,/key_marketing_spend_expense_allocations/);
 assert.match(captured.sql,/m\.movement_type='expense_payment'/);
 assert.match(captured.sql,/m\.direction='outflow'/);
 assert.match(captured.sql,/m\.reconciliation_status='reconciled'/);
 assert.match(captured.sql,/reconciled_paid_through_period/);
 assert.match(captured.sql,/reconciled_paid_before_period/);
 assert.match(captured.sql,/m\.movement_date <= \$2::date/);
 assert.match(captured.sql,/s\.spend_date >= \$1::date AND s\.spend_date <= \$2::date/);
 assert.match(captured.sql,/e\.incurred_date >= \$1::date AND e\.incurred_date <= \$2::date/);
 assert.match(captured.sql,/HAVING COALESCE\(sum\(a\.allocated_amount\)/);
 assert.match(captured.sql,/GREATEST\(LEAST\(COALESCE\(pay\.reconciled_paid_through_period,0\),e\.amount\)-LEAST\(COALESCE\(pay\.reconciled_paid_before_period,0\),e\.amount\),0\)\*a\.allocated_amount\/e\.amount/);
 assert.match(captured.sql,/overpaid_expense_review_required/);
 assert.doesNotMatch(captured.sql,/commission_refund/);
 assert.match(captured.sql,/campaign_match\.campaign_id=spend\.campaign_id/);
 assert.match(captured.sql,/allocated_to_expense/);
 assert.match(captured.sql,/unallocated_recorded_spend/);
 assert.match(captured.sql,/expense_allocation_status/);
 assert.match(captured.sql,/key_marketing_spend_expense_allocations/);
 assert.doesNotMatch(captured.sql,/campaign_match\.utm_campaign=spend\.campaign/i);
 assert.doesNotMatch(captured.sql,/source_match\.source=spend\.source/i);
 assert.ok(Array.isArray(result.canonicalCampaigns));
 assert.ok(Array.isArray(result.campaignDealCompleteness));
 assert.ok(Array.isArray(result.campaignPerformanceRows));
 assert.ok(Array.isArray(result.campaignSpendCoverage));
 assert.ok(Array.isArray(result.unassignedMarketingSpend));
 assert.ok(Array.isArray(result.unattributedDirectExpenses));
 assert.equal(result.romi.status,'not_calculated');
});

test('campaign financial components remain separated and do not claim profit or ROMI',async()=>{
 const captured={};
 const pool={async query(sql,values){captured.sql=sql;return{rows:[{canonical_campaign_financials:[]}]};}};
 const result=await createCrmMarketingAnalyticsRepository(pool).getMarketingAnalytics(manager,period);
 assert.match(captured.sql,/movement_type='commission_receipt' AND m\.direction='inflow'/);
 assert.match(captured.sql,/m\.reconciliation_status='reconciled'/);
 assert.match(captured.sql,/e\.status='accrued'/);
 assert.match(captured.sql,/e\.cost_class='direct_deal_cost'/);
 assert.match(captured.sql,/rate_percent/);
 assert.match(captured.sql,/key_marketing_spend_expense_allocations/);
 assert.match(captured.sql,/reconciled_paid_through_period/);
 assert.match(captured.sql,/reconciled_paid_before_period/);
 assert.match(captured.sql,/unreconciled_payment_present/);
 assert.equal(result.romi.status,'not_calculated');
 assert.ok(Array.isArray(result.canonicalCampaignFinancials));
 assert.deepEqual(result.campaignDealCompleteness,[]);
 assert.deepEqual(result.campaignPerformanceRows,[]);
 assert.deepEqual(result.campaignSpendCoverage,[]);
 assert.deepEqual(result.unassignedMarketingSpend,[]);
 assert.deepEqual(result.unattributedDirectExpenses,[]);
 assert.equal(result.canonicalCampaignFinancials.length,0);
});
