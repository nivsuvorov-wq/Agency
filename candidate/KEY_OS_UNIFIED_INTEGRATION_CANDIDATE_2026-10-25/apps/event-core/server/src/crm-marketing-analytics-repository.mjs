const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code),{status:400});
function validate(principal){
 if(!principal||principal.active!==true||principal.role!=='manager'||!UUID.test(principal.userId||''))throw denied();
}
function date(value,name){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw invalid('invalid_'+name);
 const parsed=new Date(value+'T00:00:00.000Z');
 if(Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==value)throw invalid('invalid_'+name);
 return value;
}
const REPORT_SQL=`
WITH bounds AS (
 SELECT ($1::date::timestamp AT TIME ZONE 'UTC') AS from_at,
        (($2::date + 1)::timestamp AT TIME ZONE 'UTC') AS until_at
),
cohort AS (
 SELECT l.lead_id,l.received_at,
   COALESCE(NULLIF(btrim(l.source),''),'Не указан') AS source,
   COALESCE(NULLIF(btrim(l.channel),''),'Не указан') AS channel,
   COALESCE(NULLIF(btrim(l.raw_metadata->>'utm_source'),''),NULLIF(btrim(l.raw_metadata#>>'{utm,source}'),'')) AS utm_source,
   COALESCE(NULLIF(btrim(l.raw_metadata->>'utm_medium'),''),NULLIF(btrim(l.raw_metadata#>>'{utm,medium}'),'')) AS utm_medium,
   COALESCE(NULLIF(btrim(l.raw_metadata->>'utm_campaign'),''),NULLIF(btrim(l.raw_metadata#>>'{utm,campaign}'),'')) AS utm_campaign,
   COALESCE(NULLIF(btrim(l.raw_metadata->>'utm_content'),''),NULLIF(btrim(l.raw_metadata#>>'{utm,content}'),'')) AS utm_content,
   COALESCE(NULLIF(btrim(l.raw_metadata->>'utm_term'),''),NULLIF(btrim(l.raw_metadata#>>'{utm,term}'),'')) AS utm_term,
   COALESCE(NULLIF(btrim(l.raw_metadata->>'landing_page'),''),NULLIF(btrim(l.raw_metadata->>'landingPage'),'')) AS landing_page,
   COALESCE(NULLIF(btrim(l.raw_metadata->>'referrer'),''),NULLIF(btrim(l.raw_metadata->>'referer'),'')) AS referrer
 FROM key_leads l CROSS JOIN bounds b
 WHERE l.received_at>=b.from_at AND l.received_at<b.until_at
),
deal_state AS (
 SELECT d.id,d.lead_id,d.booked_at,COALESCE(e.to_status,'booking_confirmed') AS status,
        completed_event.completed_at
 FROM key_deals d JOIN cohort c ON c.lead_id=d.lead_id
 CROSS JOIN bounds b
 LEFT JOIN LATERAL (
   SELECT le.to_status FROM key_deal_lifecycle_events le
   WHERE le.deal_id=d.id AND le.created_at<b.until_at
   ORDER BY le.sequence_no DESC LIMIT 1
 ) e ON TRUE
 LEFT JOIN LATERAL (
   SELECT min(le.created_at) AS completed_at
   FROM key_deal_lifecycle_events le
   WHERE le.deal_id=d.id AND le.to_status='completed' AND le.created_at<b.until_at
 ) completed_event ON TRUE
 WHERE d.booked_at<b.until_at
),
outcomes AS (
 SELECT c.lead_id,c.received_at,count(d.id)::int AS bookings,
   count(d.id) FILTER(WHERE d.status='completed')::int AS completed_deals,
   count(d.id) FILTER(WHERE d.status='cancelled')::int AS cancelled_bookings,
   min(d.booked_at) AS first_booked_at,
   EXTRACT(EPOCH FROM (min(d.booked_at)-c.received_at))/3600.0 AS lead_to_booking_hours
 FROM cohort c LEFT JOIN deal_state d ON d.lead_id=c.lead_id
 GROUP BY c.lead_id,c.received_at
),
deal_completion_timing AS (
 SELECT d.lead_id,EXTRACT(EPOCH FROM (d.completed_at-d.booked_at))/3600.0 AS duration_hours
 FROM deal_state d
 WHERE d.status='completed' AND d.completed_at IS NOT NULL AND d.completed_at>=d.booked_at
),
source_completion_timing AS (
 SELECT c.source,c.channel,
   round(avg(t.duration_hours)::numeric,1) AS average_booking_to_completion_hours,
   round(percentile_cont(0.5) WITHIN GROUP (ORDER BY t.duration_hours)::numeric,1) AS median_booking_to_completion_hours
 FROM cohort c JOIN deal_completion_timing t ON t.lead_id=c.lead_id
 GROUP BY c.source,c.channel
),
campaign_completion_timing AS (
 SELECT c.utm_source,c.utm_medium,c.utm_campaign,
   round(avg(t.duration_hours)::numeric,1) AS average_booking_to_completion_hours,
   round(percentile_cont(0.5) WITHIN GROUP (ORDER BY t.duration_hours)::numeric,1) AS median_booking_to_completion_hours
 FROM cohort c JOIN deal_completion_timing t ON t.lead_id=c.lead_id
 GROUP BY c.utm_source,c.utm_medium,c.utm_campaign
),
first_responses AS (
 SELECT DISTINCT ON (i.lead_id)
   i.lead_id,i.occurred_at,l.received_at
 FROM key_interactions i
 JOIN cohort l ON l.lead_id=i.lead_id
 CROSS JOIN bounds b
 WHERE i.direction='outbound'
   AND i.occurred_at>=l.received_at
   AND i.occurred_at<b.until_at
 ORDER BY i.lead_id,i.occurred_at,i.id
),
source_rows AS (
 SELECT c.source,c.channel,count(*)::int AS leads,
   count(*) FILTER(WHERE o.bookings>0)::int AS leads_with_booking,
   count(*) FILTER(WHERE o.completed_deals>0)::int AS leads_with_completed_deal,
   count(*) FILTER(WHERE o.cancelled_bookings>0)::int AS leads_with_cancelled_booking,
   COALESCE(sum(o.bookings),0)::int AS bookings,
   COALESCE(sum(o.completed_deals),0)::int AS completed_deals,
   COALESCE(sum(o.cancelled_bookings),0)::int AS cancelled_bookings,
   round(COALESCE(sum(o.cancelled_bookings),0)::numeric/NULLIF(sum(o.bookings),0)*100,1) AS booking_cancellation_rate_percent,
   round(COALESCE(sum(o.completed_deals),0)::numeric/NULLIF(sum(o.bookings),0)*100,1) AS booking_completion_rate_percent,
   round(avg(o.lead_to_booking_hours) FILTER(WHERE o.first_booked_at IS NOT NULL)::numeric,1) AS average_lead_to_booking_hours,
   round(percentile_cont(0.5) WITHIN GROUP (ORDER BY o.lead_to_booking_hours) FILTER(WHERE o.first_booked_at IS NOT NULL)::numeric,1) AS median_lead_to_booking_hours,
   sct.average_booking_to_completion_hours,
   sct.median_booking_to_completion_hours,
   count(fr.lead_id)::int AS leads_with_first_response,
   round(avg(EXTRACT(EPOCH FROM (fr.occurred_at-fr.received_at))/3600)::numeric,1) AS average_first_response_hours,
   round(percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (fr.occurred_at-fr.received_at))/3600)::numeric,1) AS median_first_response_hours
 FROM cohort c JOIN outcomes o USING(lead_id)
 LEFT JOIN first_responses fr ON fr.lead_id=c.lead_id
 LEFT JOIN source_completion_timing sct ON sct.source=c.source AND sct.channel=c.channel
 GROUP BY c.source,c.channel,sct.average_booking_to_completion_hours,sct.median_booking_to_completion_hours
),
campaign_rows AS (
 SELECT c.utm_source,c.utm_medium,c.utm_campaign,
   count(*)::int AS leads,
   count(*) FILTER(WHERE o.bookings>0)::int AS leads_with_booking,
   count(*) FILTER(WHERE o.completed_deals>0)::int AS leads_with_completed_deal,
   count(*) FILTER(WHERE o.cancelled_bookings>0)::int AS leads_with_cancelled_booking,
   COALESCE(sum(o.bookings),0)::int AS bookings,
   COALESCE(sum(o.completed_deals),0)::int AS completed_deals,
   COALESCE(sum(o.cancelled_bookings),0)::int AS cancelled_bookings,
   round(COALESCE(sum(o.cancelled_bookings),0)::numeric/NULLIF(sum(o.bookings),0)*100,1) AS booking_cancellation_rate_percent,
   round(COALESCE(sum(o.completed_deals),0)::numeric/NULLIF(sum(o.bookings),0)*100,1) AS booking_completion_rate_percent,
   round(avg(o.lead_to_booking_hours) FILTER(WHERE o.first_booked_at IS NOT NULL)::numeric,1) AS average_lead_to_booking_hours,
   round(percentile_cont(0.5) WITHIN GROUP (ORDER BY o.lead_to_booking_hours) FILTER(WHERE o.first_booked_at IS NOT NULL)::numeric,1) AS median_lead_to_booking_hours,
   cct.average_booking_to_completion_hours,
   cct.median_booking_to_completion_hours
 FROM cohort c JOIN outcomes o USING(lead_id)
 LEFT JOIN campaign_completion_timing cct ON cct.utm_source IS NOT DISTINCT FROM c.utm_source AND cct.utm_medium IS NOT DISTINCT FROM c.utm_medium AND cct.utm_campaign IS NOT DISTINCT FROM c.utm_campaign
 WHERE c.utm_source IS NOT NULL OR c.utm_medium IS NOT NULL OR c.utm_campaign IS NOT NULL
 GROUP BY c.utm_source,c.utm_medium,c.utm_campaign,cct.average_booking_to_completion_hours,cct.median_booking_to_completion_hours
),
canonical_campaign_rows AS (
 SELECT m.campaign_id,mc.display_name AS campaign_name,'exact_reviewed_utm_tuple'::text AS mapping_basis,
   count(*)::int AS leads,
   count(*) FILTER(WHERE o.bookings>0)::int AS leads_with_booking,
   count(*) FILTER(WHERE o.completed_deals>0)::int AS leads_with_completed_deal,
   count(*) FILTER(WHERE o.cancelled_bookings>0)::int AS leads_with_cancelled_booking,
   COALESCE(sum(o.bookings),0)::int AS bookings,
   COALESCE(sum(o.completed_deals),0)::int AS completed_deals,
   COALESCE(sum(o.cancelled_bookings),0)::int AS cancelled_bookings
 FROM cohort c
 JOIN outcomes o USING(lead_id)
 JOIN key_marketing_campaign_utm_mappings m
   ON m.utm_source=c.utm_source AND m.utm_medium=c.utm_medium
  AND m.utm_campaign=c.utm_campaign AND c.received_at >= (m.effective_from::timestamp AT TIME ZONE 'UTC')
 JOIN key_marketing_campaigns mc ON mc.id=m.campaign_id
 GROUP BY m.campaign_id,mc.display_name
),
canonical_campaign_deals AS (
 SELECT DISTINCT m.campaign_id,mc.display_name AS campaign_name,d.id AS deal_id
 FROM cohort c
 JOIN key_marketing_campaign_utm_mappings m
   ON m.utm_source=c.utm_source AND m.utm_medium=c.utm_medium
  AND m.utm_campaign=c.utm_campaign
  AND c.received_at >= (m.effective_from::timestamp AT TIME ZONE 'UTC')
 JOIN key_marketing_campaigns mc ON mc.id=m.campaign_id
 JOIN key_deals d ON d.lead_id=c.lead_id
 CROSS JOIN bounds b
 WHERE d.booked_at < b.until_at
),
campaign_deal_completeness AS (
 SELECT cd.campaign_id,cd.campaign_name,
   count(DISTINCT cd.deal_id)::int AS canonical_deals,
   count(DISTINCT cd.deal_id) FILTER(WHERE EXISTS (
     SELECT 1 FROM key_finance_movements r
     WHERE r.deal_id=cd.deal_id AND r.movement_type='commission_receipt'
       AND r.direction='inflow' AND r.reconciliation_status='reconciled'
       AND r.movement_date >= $1::date AND r.movement_date <= $2::date
   ))::int AS deals_with_reconciled_receipt_in_period,
   count(DISTINCT cd.deal_id) FILTER(WHERE NOT EXISTS (
     SELECT 1 FROM key_finance_movements r
     WHERE r.deal_id=cd.deal_id AND r.movement_type='commission_receipt'
       AND r.direction='inflow' AND r.reconciliation_status='reconciled'
       AND r.movement_date >= $1::date AND r.movement_date <= $2::date
   ))::int AS deals_without_reconciled_receipt_in_period,
   count(DISTINCT cd.deal_id) FILTER(WHERE EXISTS (
     SELECT 1 FROM key_finance_movements r
     WHERE r.deal_id=cd.deal_id AND r.movement_type='commission_receipt'
       AND r.direction='inflow' AND r.reconciliation_status='reconciled'
       AND r.movement_date >= $1::date AND r.movement_date <= $2::date
   ) AND EXISTS (
     SELECT 1 FROM key_finance_movements r
     WHERE r.deal_id=cd.deal_id AND r.movement_type='commission_receipt'
       AND r.direction='inflow' AND r.reconciliation_status='reconciled'
       AND r.movement_date >= $1::date AND r.movement_date <= $2::date
       AND NOT EXISTS (
         SELECT 1 FROM key_finance_agent_commission_allocations a
         WHERE a.deal_id=cd.deal_id AND a.currency=r.currency
       )
   ))::int AS receipt_deals_missing_agent_allocation
 FROM canonical_campaign_deals cd
 GROUP BY cd.campaign_id,cd.campaign_name
),
campaign_spend_period AS (
 SELECT campaign_id,currency,count(*)::int AS spend_entries,
   sum(amount)::numeric(24,6) AS recorded_spend
 FROM key_marketing_spend_entries
 WHERE spend_date >= $1::date AND spend_date <= $2::date
 GROUP BY campaign_id,currency
),
campaign_expense_allocation_period AS (
 SELECT s.campaign_id,a.currency,count(a.id)::int AS expense_allocations,
   COALESCE(sum(a.allocated_amount),0)::numeric(24,6) AS allocated_amount
 FROM key_marketing_spend_entries s
 JOIN key_marketing_spend_expense_allocations a ON a.marketing_spend_id=s.id
 WHERE s.spend_date >= $1::date AND s.spend_date <= $2::date
 GROUP BY s.campaign_id,a.currency
),
campaign_spend_coverage AS (
 SELECT cc.campaign_id,cc.campaign_name,cc.leads,sp.currency,
   COALESCE(sp.spend_entries,0)::int AS spend_entries,
   COALESCE(sp.recorded_spend,0)::numeric(24,6)::text AS recorded_spend,
   COALESCE(ap.expense_allocations,0)::int AS expense_allocations,
   CASE WHEN COALESCE(sp.spend_entries,0)=0 THEN 'no_spend_entries'
        WHEN COALESCE(ap.expense_allocations,0)=0 THEN 'spend_without_expense_allocation'
        WHEN COALESCE(ap.allocated_amount,0)<COALESCE(sp.recorded_spend,0) THEN 'partially_allocated'
        ELSE 'spend_entries_present' END AS spend_coverage_status
 FROM canonical_campaign_rows cc
 LEFT JOIN campaign_spend_period sp ON sp.campaign_id=cc.campaign_id
 LEFT JOIN campaign_expense_allocation_period ap
   ON ap.campaign_id=sp.campaign_id AND ap.currency=sp.currency
),
unassigned_marketing_spend AS (
 SELECT currency,count(*)::int AS entries,sum(amount)::numeric(24,6)::text AS recorded_spend
 FROM key_marketing_spend_entries
 WHERE campaign_id IS NULL AND spend_date >= $1::date AND spend_date <= $2::date
 GROUP BY currency
),
unattributed_direct_expenses AS (
 SELECT e.currency,count(*)::int AS expenses,
   count(DISTINCT e.deal_id)::int AS deals,
   sum(e.amount)::numeric(24,6)::text AS accrued_amount
 FROM key_finance_expenses e
 JOIN key_deals d ON d.id=e.deal_id
 JOIN cohort c ON c.lead_id=d.lead_id
 WHERE e.cost_class='direct_deal_cost' AND e.status='accrued'
   AND e.incurred_date >= $1::date AND e.incurred_date <= $2::date
   AND NOT EXISTS (SELECT 1 FROM canonical_campaign_deals cd WHERE cd.deal_id=d.id)
 GROUP BY e.currency
),
campaign_receipts AS (
 SELECT cd.campaign_id,m.currency,
   sum(m.amount)::numeric(24,6)::text AS reconciled_commission_receipts,
   count(*)::int AS reconciled_receipt_movements,
   count(DISTINCT m.deal_id)::int AS deals_with_reconciled_receipts
 FROM canonical_campaign_deals cd
 JOIN key_finance_movements m ON m.deal_id=cd.deal_id
 WHERE m.movement_type='commission_receipt' AND m.direction='inflow'
   AND m.reconciliation_status='reconciled'
   AND m.movement_date >= $1::date AND m.movement_date <= $2::date
 GROUP BY cd.campaign_id,m.currency
),
campaign_direct_costs AS (
 SELECT cd.campaign_id,e.currency,
   sum(e.amount)::numeric(24,6)::text AS accrued_direct_deal_costs,
   count(*)::int AS accrued_direct_expense_count,
   count(DISTINCT e.deal_id)::int AS deals_with_accrued_direct_costs
 FROM canonical_campaign_deals cd
 JOIN key_finance_expenses e ON e.deal_id=cd.deal_id
 WHERE e.cost_class='direct_deal_cost' AND e.status='accrued'
   AND e.incurred_date >= $1::date AND e.incurred_date <= $2::date
 GROUP BY cd.campaign_id,e.currency
),
campaign_agent_shares AS (
 SELECT cd.campaign_id,m.currency,
   sum(m.amount*a.rate_percent/100)::numeric(24,6)::text AS derived_agent_commission_share,
   count(DISTINCT m.deal_id)::int AS deals_with_agent_allocation
 FROM canonical_campaign_deals cd
 JOIN key_finance_movements m ON m.deal_id=cd.deal_id
   AND m.movement_type='commission_receipt' AND m.direction='inflow'
   AND m.reconciliation_status='reconciled'
   AND m.movement_date >= $1::date AND m.movement_date <= $2::date
 JOIN key_finance_agent_commission_allocations a ON a.deal_id=m.deal_id
   AND a.currency=m.currency
 GROUP BY cd.campaign_id,m.currency
),
campaign_marketing_costs AS (
 SELECT s.campaign_id,a.currency,
   COALESCE(sum(a.allocated_amount) FILTER(WHERE s.spend_date >= $1::date AND s.spend_date <= $2::date),0)::numeric(24,6)::text AS allocated_marketing_spend,
   COALESCE(sum(CASE WHEN e.status='accrued' AND e.incurred_date >= $1::date AND e.incurred_date <= $2::date THEN a.allocated_amount ELSE 0 END),0)::numeric(24,6)::text AS accrued_allocated_marketing_cost,
   sum(GREATEST(LEAST(COALESCE(pay.reconciled_paid_through_period,0),e.amount)-LEAST(COALESCE(pay.reconciled_paid_before_period,0),e.amount),0)*a.allocated_amount/e.amount)::numeric(24,6)::text AS reconciled_allocated_marketing_cash_cost,
   sum(COALESCE(pay.unreconciled_payment_amount,0)*a.allocated_amount/e.amount)::numeric(24,6)::text AS unreconciled_allocated_payment_amount,
   count(DISTINCT e.id) FILTER(WHERE s.spend_date >= $1::date AND s.spend_date <= $2::date)::int AS allocated_expense_count,
   count(DISTINCT e.id) FILTER(WHERE COALESCE(pay.reconciled_paid_through_period,0)>e.amount)::int AS overpaid_expense_count
 FROM key_marketing_spend_expense_allocations a
 JOIN key_marketing_spend_entries s ON s.id=a.marketing_spend_id
 JOIN key_finance_expenses e ON e.id=a.expense_id
 LEFT JOIN LATERAL (
   SELECT COALESCE(sum(m.amount) FILTER(WHERE m.reconciliation_status='reconciled' AND m.movement_date < $1::date),0) AS reconciled_paid_before_period,
          COALESCE(sum(m.amount) FILTER(WHERE m.reconciliation_status='reconciled' AND m.movement_date <= $2::date),0) AS reconciled_paid_through_period,
          COALESCE(sum(m.amount) FILTER(WHERE m.reconciliation_status='unreconciled' AND m.movement_date >= $1::date AND m.movement_date <= $2::date),0) AS unreconciled_payment_amount
   FROM key_finance_movements m
   WHERE m.expense_id=e.id AND m.movement_type='expense_payment' AND m.direction='outflow'
 ) pay ON TRUE
 WHERE s.campaign_id IS NOT NULL
 GROUP BY s.campaign_id,a.currency
 HAVING COALESCE(sum(a.allocated_amount) FILTER(WHERE s.spend_date >= $1::date AND s.spend_date <= $2::date),0)>0
     OR COALESCE(sum(CASE WHEN e.status='accrued' AND e.incurred_date >= $1::date AND e.incurred_date <= $2::date THEN a.allocated_amount ELSE 0 END),0)>0
     OR COALESCE(sum(GREATEST(LEAST(COALESCE(pay.reconciled_paid_through_period,0),e.amount)-LEAST(COALESCE(pay.reconciled_paid_before_period,0),e.amount),0)*a.allocated_amount/e.amount),0)>0
     OR COALESCE(sum(COALESCE(pay.unreconciled_payment_amount,0)*a.allocated_amount/e.amount),0)>0
     OR count(DISTINCT e.id) FILTER(WHERE COALESCE(pay.reconciled_paid_through_period,0)>e.amount)>0
),
campaign_finance_keys AS (
 SELECT campaign_id,currency FROM campaign_receipts
 UNION SELECT campaign_id,currency FROM campaign_direct_costs
 UNION SELECT campaign_id,currency FROM campaign_agent_shares
 UNION SELECT campaign_id,currency FROM campaign_marketing_costs
),
canonical_campaign_financial_rows AS (
 SELECT k.campaign_id,campaign.display_name AS campaign_name,k.currency,
   COALESCE(r.reconciled_commission_receipts,'0') AS reconciled_commission_receipts,
   COALESCE(r.reconciled_receipt_movements,0)::int AS reconciled_receipt_movements,
   COALESCE(r.deals_with_reconciled_receipts,0)::int AS deals_with_reconciled_receipts,
   COALESCE(e.accrued_direct_deal_costs,'0') AS accrued_direct_deal_costs,
   COALESCE(e.accrued_direct_expense_count,0)::int AS accrued_direct_expense_count,
   COALESCE(e.deals_with_accrued_direct_costs,0)::int AS deals_with_accrued_direct_costs,
   COALESCE(a.derived_agent_commission_share,'0') AS derived_agent_commission_share,
   COALESCE(a.deals_with_agent_allocation,0)::int AS deals_with_agent_allocation,
   CASE WHEN COALESCE(r.deals_with_reconciled_receipts,0)=0 THEN 'not_applicable'
        WHEN COALESCE(a.deals_with_agent_allocation,0)=r.deals_with_reconciled_receipts THEN 'complete'
        ELSE 'missing_agent_allocations' END AS agent_share_status,
   COALESCE(mcost.allocated_marketing_spend,'0') AS allocated_marketing_spend,
   COALESCE(mcost.accrued_allocated_marketing_cost,'0') AS accrued_allocated_marketing_cost,
   COALESCE(mcost.reconciled_allocated_marketing_cash_cost,'0') AS reconciled_allocated_marketing_cash_cost,
   COALESCE(mcost.unreconciled_allocated_payment_amount,'0') AS unreconciled_allocated_payment_amount,
   COALESCE(mcost.allocated_expense_count,0)::int AS allocated_expense_count,
   COALESCE(mcost.overpaid_expense_count,0)::int AS overpaid_expense_count,
   CASE WHEN COALESCE(mcost.overpaid_expense_count,0)>0 THEN 'overpaid_expense_review_required'
        WHEN COALESCE(mcost.unreconciled_allocated_payment_amount,'0')::numeric>0 THEN 'unreconciled_payment_present'
        WHEN COALESCE(mcost.allocated_expense_count,0)=0 THEN 'no_expense_allocation'
        ELSE 'allocation_present' END AS marketing_cost_reconciliation_status,
   'cash_receipts_and_accrued_cost_components_separate;not_profit_or_romi'::text AS accounting_basis
 FROM campaign_finance_keys k
 JOIN key_marketing_campaigns campaign ON campaign.id=k.campaign_id
 LEFT JOIN campaign_receipts r ON r.campaign_id=k.campaign_id AND r.currency=k.currency
 LEFT JOIN campaign_direct_costs e ON e.campaign_id=k.campaign_id AND e.currency=k.currency
 LEFT JOIN campaign_agent_shares a ON a.campaign_id=k.campaign_id AND a.currency=k.currency
 LEFT JOIN campaign_marketing_costs mcost ON mcost.campaign_id=k.campaign_id AND mcost.currency=k.currency
),
campaign_performance_keys AS (
 SELECT cc.campaign_id,sp.currency
 FROM canonical_campaign_rows cc
 LEFT JOIN campaign_spend_period sp ON sp.campaign_id=cc.campaign_id
 UNION
 SELECT campaign_id,currency FROM campaign_finance_keys
 UNION
 SELECT campaign_id,currency FROM campaign_spend_period WHERE campaign_id IS NOT NULL
),
campaign_performance_rows AS (
 SELECT k.campaign_id,campaign.display_name AS campaign_name,k.currency,
   COALESCE(cc.leads,0)::int AS leads,
   COALESCE(cc.leads_with_booking,0)::int AS leads_with_booking,
   COALESCE(cc.leads_with_completed_deal,0)::int AS leads_with_completed_deal,
   COALESCE(cc.leads_with_cancelled_booking,0)::int AS leads_with_cancelled_booking,
   COALESCE(cc.bookings,0)::int AS bookings,
   COALESCE(cc.completed_deals,0)::int AS completed_deals,
   COALESCE(cc.cancelled_bookings,0)::int AS cancelled_bookings,
   round(COALESCE(cc.leads_with_booking,0)::numeric/NULLIF(cc.leads,0)*100,1) AS lead_to_booking_percent,
   round(COALESCE(cc.leads_with_completed_deal,0)::numeric/NULLIF(cc.leads,0)*100,1) AS lead_to_completed_deal_percent,
   round(COALESCE(cc.completed_deals,0)::numeric/NULLIF(cc.bookings,0)*100,1) AS booking_to_completed_deal_percent,
   COALESCE(sp.recorded_spend,0)::numeric(24,6)::text AS recorded_marketing_spend,
   COALESCE(ap.allocated_amount,0)::numeric(24,6)::text AS allocated_to_expense,
   GREATEST(COALESCE(sp.recorded_spend,0)-COALESCE(ap.allocated_amount,0),0)::numeric(24,6)::text AS unallocated_recorded_spend,
   COALESCE(mcost.reconciled_allocated_marketing_cash_cost,'0') AS reconciled_marketing_cash_cost,
   COALESCE(mcost.unreconciled_allocated_payment_amount,'0') AS unreconciled_marketing_payment_amount,
   COALESCE(fin.reconciled_commission_receipts,'0') AS reconciled_commission_receipts,
   COALESCE(fin.accrued_direct_deal_costs,'0') AS accrued_direct_deal_costs,
   COALESCE(fin.derived_agent_commission_share,'0') AS derived_agent_commission_share,
   COALESCE(comp.canonical_deals,0)::int AS canonical_deals,
   COALESCE(comp.deals_without_reconciled_receipt_in_period,0)::int AS deals_without_reconciled_receipt_in_period,
   COALESCE(comp.receipt_deals_missing_agent_allocation,0)::int AS receipt_deals_missing_agent_allocation,
   CASE WHEN COALESCE(cc.leads,0)>0
        THEN round(COALESCE(sp.recorded_spend,0)/cc.leads,2)::text END AS recorded_spend_per_lead,
   CASE WHEN COALESCE(cc.leads,0)>0
        THEN round(COALESCE(mcost.reconciled_allocated_marketing_cash_cost,'0')::numeric/cc.leads,2)::text END AS reconciled_cash_cost_per_lead,
   CASE WHEN COALESCE(sp.spend_entries,0)=0 THEN 'no_spend_entries'
        WHEN COALESCE(sp.recorded_spend,0)>COALESCE(ap.allocated_amount,0) THEN 'spend_partially_unallocated'
        WHEN COALESCE(mcost.overpaid_expense_count,0)>0 THEN 'overpaid_expense_review_required'
        WHEN COALESCE(mcost.unreconciled_allocated_payment_amount,'0')::numeric>0 THEN 'unreconciled_payment_present'
        WHEN COALESCE(ap.expense_allocations,0)=0 THEN 'spend_without_expense_allocation'
        ELSE 'linked_spend' END AS spend_evidence_status,
   'not_available_no_campaign_budget_register'::text AS budget_status,
   NULL::numeric(24,6)::text AS campaign_budget,
   'not_calculated'::text AS contribution_margin_status,
   'not_calculated'::text AS romi_status
 FROM campaign_performance_keys k
 JOIN key_marketing_campaigns campaign ON campaign.id=k.campaign_id
 LEFT JOIN canonical_campaign_rows cc ON cc.campaign_id=k.campaign_id
 LEFT JOIN campaign_spend_period sp ON sp.campaign_id=k.campaign_id AND sp.currency IS NOT DISTINCT FROM k.currency
 LEFT JOIN campaign_expense_allocation_period ap ON ap.campaign_id=k.campaign_id AND ap.currency IS NOT DISTINCT FROM k.currency
 LEFT JOIN canonical_campaign_financial_rows fin ON fin.campaign_id=k.campaign_id AND fin.currency IS NOT DISTINCT FROM k.currency
 LEFT JOIN campaign_marketing_costs mcost ON mcost.campaign_id=k.campaign_id AND mcost.currency IS NOT DISTINCT FROM k.currency
 LEFT JOIN campaign_deal_completeness comp ON comp.campaign_id=k.campaign_id
),
summary AS (
 SELECT count(*)::int AS leads,
   count(*) FILTER(WHERE c.utm_source IS NOT NULL OR c.utm_medium IS NOT NULL OR c.utm_campaign IS NOT NULL)::int AS utm_observed_leads,
   count(*) FILTER(WHERE c.utm_source IS NOT NULL OR c.utm_medium IS NOT NULL OR c.utm_campaign IS NOT NULL)::int AS utm_attributed_leads, -- legacy compatibility alias; counts observations, not reviewed attribution
   count(*) FILTER(WHERE o.bookings>0)::int AS leads_with_booking,
   COALESCE(sum(o.bookings),0)::int AS bookings,
   COALESCE(sum(o.completed_deals),0)::int AS completed_deals,
   COALESCE(sum(o.cancelled_bookings),0)::int AS cancelled_bookings,
   count(*) FILTER(WHERE o.cancelled_bookings>0)::int AS leads_with_cancelled_booking,
   round(COALESCE(sum(o.cancelled_bookings),0)::numeric/NULLIF(sum(o.bookings),0)*100,1) AS booking_cancellation_rate_percent,
   round(COALESCE(sum(o.completed_deals),0)::numeric/NULLIF(sum(o.bookings),0)*100,1) AS booking_completion_rate_percent
 FROM cohort c JOIN outcomes o USING(lead_id)
)
SELECT (SELECT row_to_json(summary) FROM summary) AS summary,
 COALESCE((SELECT json_agg(source_rows ORDER BY leads DESC,source,channel) FROM source_rows),'[]'::json) AS sources,
 COALESCE((SELECT json_agg(campaign_rows ORDER BY leads DESC,utm_campaign NULLS LAST) FROM campaign_rows),'[]'::json) AS campaigns,
 COALESCE((SELECT json_agg(canonical_campaign_rows ORDER BY leads DESC,campaign_name) FROM canonical_campaign_rows),'[]'::json) AS canonical_campaigns,
 COALESCE((SELECT json_agg(canonical_campaign_financial_rows ORDER BY campaign_name,currency) FROM canonical_campaign_financial_rows),'[]'::json) AS canonical_campaign_financials, 
 COALESCE((SELECT json_agg(campaign_performance_rows ORDER BY campaign_name,currency NULLS FIRST) FROM campaign_performance_rows),'[]'::json) AS campaign_performance_rows,
 COALESCE((SELECT json_agg(campaign_deal_completeness ORDER BY campaign_name) FROM campaign_deal_completeness),'[]'::json) AS campaign_deal_completeness,
 COALESCE((SELECT json_agg(campaign_spend_coverage ORDER BY campaign_name) FROM campaign_spend_coverage),'[]'::json) AS campaign_spend_coverage,
 COALESCE((SELECT json_agg(unassigned_marketing_spend ORDER BY currency) FROM unassigned_marketing_spend),'[]'::json) AS unassigned_marketing_spend,
 COALESCE((SELECT json_agg(unattributed_direct_expenses ORDER BY currency) FROM unattributed_direct_expenses),'[]'::json) AS unattributed_direct_expenses,
 COALESCE((SELECT json_agg(spend_rows ORDER BY total_spend DESC,source,channel,currency) FROM (
   SELECT campaign_id,source,channel,campaign,currency,sum(amount)::numeric(18,2)::text AS total_spend,count(*)::int AS entries
   FROM key_marketing_spend_entries CROSS JOIN bounds
   WHERE spend_date >= $1::date AND spend_date <= $2::date
   GROUP BY campaign_id,source,channel,campaign,currency
 ) spend_rows),'[]'::json) AS spend_rows,
 COALESCE((SELECT json_agg(reconciliation ORDER BY total_spend DESC,campaign_name,currency) FROM (
   SELECT spend.campaign_id,COALESCE(campaign_match.campaign_name,'Unassigned campaign') AS campaign_name,
          spend.source,spend.channel,spend.campaign,spend.currency,spend.total_spend,spend.entries,
          COALESCE(allocation.allocated_amount,'0') AS allocated_to_expense,
          GREATEST(spend.total_spend::numeric-COALESCE(allocation.allocated_amount,'0')::numeric,0)::numeric(24,6)::text AS unallocated_recorded_spend,
          CASE WHEN COALESCE(allocation.allocated_amount,'0')::numeric=0 THEN 'no_expense_allocation'
               WHEN COALESCE(allocation.allocated_amount,'0')::numeric<spend.total_spend::numeric THEN 'partially_allocated'
               ELSE 'fully_allocated' END AS expense_allocation_status,
          COALESCE(campaign_match.leads,0)::int AS campaign_attributed_leads,
          CASE
            WHEN spend.campaign_id IS NULL THEN 'campaign_id_missing'
            WHEN COALESCE(campaign_match.leads,0)>0 THEN 'explicit_utm_mapping'
            ELSE 'no_matching_leads_for_campaign'
          END AS match_status
   FROM (
     SELECT campaign_id,currency,
            string_agg(DISTINCT source,', ' ORDER BY source) AS source,
            string_agg(DISTINCT channel,', ' ORDER BY channel) AS channel,
            string_agg(DISTINCT campaign,', ' ORDER BY campaign) AS campaign,
            sum(amount)::numeric(18,2)::text AS total_spend,count(*)::int AS entries
     FROM key_marketing_spend_entries CROSS JOIN bounds
     WHERE spend_date >= $1::date AND spend_date <= $2::date
     GROUP BY campaign_id,currency
   ) spend
   LEFT JOIN (
     SELECT s.campaign_id,a.currency,sum(a.allocated_amount)::numeric(24,6)::text AS allocated_amount
     FROM key_marketing_spend_expense_allocations a
     JOIN key_marketing_spend_entries s ON s.id=a.marketing_spend_id
     WHERE s.spend_date >= $1::date AND s.spend_date <= $2::date
     GROUP BY s.campaign_id,a.currency
   ) allocation ON allocation.campaign_id=spend.campaign_id AND allocation.currency=spend.currency
   LEFT JOIN canonical_campaign_rows campaign_match
     ON campaign_match.campaign_id=spend.campaign_id
 ) reconciliation),'[]'::json) AS spend_reconciliation
`;
export function createCrmMarketingAnalyticsRepository(pool){
 if(!pool||typeof pool.query!=='function')throw new TypeError('query_capable_pool_required');
 return Object.freeze({
  async getMarketingAnalytics(principal,{from,to}={}){
   validate(principal);
   const fromDate=date(from,'from_date'),toDate=date(to,'to_date');
   if(fromDate>toDate)throw invalid('invalid_date_range');
   const span=(Date.parse(toDate+'T00:00:00Z')-Date.parse(fromDate+'T00:00:00Z'))/86400000;
   if(span>365)throw invalid('date_range_too_large');
   const result=await pool.query(REPORT_SQL,[fromDate,toDate]);
   const row=result.rows[0]||{};
   return Object.freeze({
    from:fromDate,to:toDate,
    summary:row.summary||{leads:0,utm_observed_leads:0,utm_attributed_leads:0,leads_with_booking:0,bookings:0,completed_deals:0,cancelled_bookings:0,leads_with_cancelled_booking:0,booking_cancellation_rate_percent:null,booking_completion_rate_percent:null},
    sources:Array.isArray(row.sources)?row.sources:[],
    campaigns:Array.isArray(row.campaigns)?row.campaigns:[],
    canonicalCampaigns:Array.isArray(row.canonical_campaigns)?row.canonical_campaigns:[],
    canonicalCampaignFinancials:Array.isArray(row.canonical_campaign_financials)?row.canonical_campaign_financials:[], 
    campaignPerformanceRows:Array.isArray(row.campaign_performance_rows)?row.campaign_performance_rows:[],
    campaignDealCompleteness:Array.isArray(row.campaign_deal_completeness)?row.campaign_deal_completeness:[],
    campaignSpendCoverage:Array.isArray(row.campaign_spend_coverage)?row.campaign_spend_coverage:[],
    unassignedMarketingSpend:Array.isArray(row.unassigned_marketing_spend)?row.unassigned_marketing_spend:[],
    unattributedDirectExpenses:Array.isArray(row.unattributed_direct_expenses)?row.unattributed_direct_expenses:[],
    spendRows:Array.isArray(row.spend_rows)?row.spend_rows:[],
    spendReconciliation:Array.isArray(row.spend_reconciliation)?row.spend_reconciliation:[],
    spendBasis:'recorded_marketing_spend_not_reconciled_cash',
    marketingCashBasis:'reconciled_expense_payments_allocated_pro_rata_to_campaign_spend_expense_allocations',
    budgetBasis:'not_available_no_campaign_budget_register',
    contributionMarginBasis:'not_calculated_policy_not_approved',
    romiBasis:'not_calculated_incomplete_contribution_margin_and_cost_coverage',
    romi:{status:'not_calculated',value:null,reason:'Campaign financial components are shown separately: reconciled commission cash receipts, accrued direct deal costs, derived agent commission share and campaign-allocated reconciled marketing cash cost. Contribution-margin policy and complete cost attribution are not yet established; ROMI remains not_calculated.'}
   });
  }
 });
}
