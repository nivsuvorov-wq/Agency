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
cohort_leads AS (
 SELECT l.lead_id
 FROM key_leads l CROSS JOIN bounds b
 WHERE l.received_at >= b.from_at AND l.received_at < b.until_at
),
cohort_deals AS (
 SELECT d.id,d.lead_id,d.booking_agent_id,d.booked_at,
        COALESCE(current_event.to_status,'booking_confirmed') AS current_status,
        COALESCE(current_event.created_at,d.booked_at) AS stage_since,
        signed_event.confirmed_at AS won_at,
        GREATEST(0,EXTRACT(EPOCH FROM (b.until_at-COALESCE(current_event.created_at,d.booked_at)))/3600.0) AS stage_age_hours
 FROM key_deals d
 JOIN cohort_leads l ON l.lead_id=d.lead_id
 CROSS JOIN bounds b
 LEFT JOIN LATERAL (
   SELECT e.to_status,e.created_at
   FROM key_deal_lifecycle_events e
   WHERE e.deal_id=d.id AND e.created_at < b.until_at
   ORDER BY e.sequence_no DESC LIMIT 1
 ) current_event ON TRUE
 LEFT JOIN LATERAL (
   -- signed_at is the business milestone date; created_at is when the
   -- manager recorded that milestone. Fall back for pre-signed_at history.
   SELECT COALESCE(e.signed_at,e.created_at) AS confirmed_at
   FROM key_deal_lifecycle_events e
   WHERE e.deal_id=d.id AND e.to_status='contract_signed'
     AND COALESCE(e.signed_at,e.created_at) < b.until_at
   ORDER BY e.sequence_no ASC LIMIT 1
 ) signed_event ON TRUE
 WHERE d.booked_at < b.until_at
),
summary AS (
 SELECT
  (SELECT count(*)::int FROM cohort_leads) AS leads_received,
  (SELECT count(DISTINCT lead_id)::int FROM cohort_deals) AS leads_with_booking,
  (SELECT count(*)::int FROM cohort_deals) AS bookings,
  (SELECT count(DISTINCT lead_id)::int FROM cohort_deals WHERE won_at IS NOT NULL) AS leads_won,
  (SELECT count(*)::int FROM cohort_deals WHERE won_at IS NOT NULL) AS won_deals,
  (SELECT count(DISTINCT lead_id)::int FROM cohort_deals WHERE current_status='completed') AS leads_completed,
  (SELECT count(*)::int FROM cohort_deals WHERE current_status='completed') AS completed_deals,
  (SELECT count(*)::int FROM cohort_deals WHERE current_status='cancelled') AS cancelled_bookings,
  (SELECT count(*)::int FROM cohort_deals WHERE current_status NOT IN ('completed','cancelled')) AS active_bookings
),
stage_counts AS (
 SELECT current_status AS stage,count(*)::int AS deals
 FROM cohort_deals
 GROUP BY current_status
),
stage_bottlenecks AS (
 SELECT current_status AS stage,count(*)::int AS active_deals,
        round(avg(stage_age_hours)::numeric,1) AS average_age_hours,
        round(percentile_cont(0.5) WITHIN GROUP (ORDER BY stage_age_hours)::numeric,1) AS median_age_hours,
        round(max(stage_age_hours)::numeric,1) AS max_age_hours,
        count(*) FILTER(WHERE stage_age_hours >= 24)::int AS deals_older_than_24h,
        count(*) FILTER(WHERE stage_age_hours >= 72)::int AS deals_older_than_72h,
        count(*) FILTER(WHERE stage_age_hours >= 168)::int AS deals_older_than_7d
 FROM cohort_deals
 WHERE current_status NOT IN ('completed','cancelled')
 GROUP BY current_status
),
agents AS (
 SELECT u.id AS agent_id,u.display_name AS agent_name,
        count(d.id)::int AS bookings,
        count(d.id) FILTER (WHERE d.won_at IS NOT NULL)::int AS won,
        count(d.id) FILTER (WHERE d.current_status='completed')::int AS completed,
        count(d.id) FILTER (WHERE d.current_status='cancelled')::int AS cancelled,
        count(d.id) FILTER (WHERE d.current_status NOT IN ('completed','cancelled'))::int AS active
 FROM key_users u
 LEFT JOIN cohort_deals d ON d.booking_agent_id=u.id
 WHERE u.role='agent'
 GROUP BY u.id,u.display_name
 HAVING count(d.id)>0
),
stage_spans AS (
 SELECT e.to_status AS stage,
        EXTRACT(EPOCH FROM (LEAD(e.created_at) OVER (PARTITION BY e.deal_id ORDER BY e.sequence_no)-e.created_at))/3600.0 AS duration_hours,
        e.created_at
 FROM key_deal_lifecycle_events e
 JOIN cohort_deals d ON d.id=e.deal_id
 CROSS JOIN bounds b
 WHERE e.created_at < b.until_at
),
stage_transition_events AS (
 SELECT e.deal_id,e.to_status AS from_stage,e.created_at,
        LEAD(e.to_status) OVER (PARTITION BY e.deal_id ORDER BY e.sequence_no) AS to_stage,
        LEAD(e.created_at) OVER (PARTITION BY e.deal_id ORDER BY e.sequence_no) AS next_created_at
 FROM key_deal_lifecycle_events e
 JOIN cohort_deals d ON d.id=e.deal_id
 CROSS JOIN bounds b
 WHERE e.created_at < b.until_at
),
stage_entry_cohort AS (
 SELECT e.deal_id,e.from_stage,e.to_stage,e.next_created_at
 FROM stage_transition_events e CROSS JOIN bounds b
 WHERE e.created_at >= b.from_at
   AND e.from_stage NOT IN ('completed','cancelled')
),
stage_entry_summary AS (
 SELECT from_stage AS stage,count(DISTINCT deal_id)::int AS entered_deals,
        count(DISTINCT deal_id) FILTER (WHERE next_created_at IS NOT NULL)::int AS transitioned_deals,
        count(DISTINCT deal_id) FILTER (WHERE next_created_at IS NULL)::int AS not_advanced_by_period_end
 FROM stage_entry_cohort
 GROUP BY from_stage
),
stage_transition_pairs AS (
 SELECT from_stage AS stage,to_stage,count(DISTINCT deal_id)::int AS transitioned_deals
 FROM stage_entry_cohort
 WHERE next_created_at IS NOT NULL
 GROUP BY from_stage,to_stage
),
stage_transitions AS (
 SELECT s.stage,NULL::text AS to_stage,s.entered_deals,s.transitioned_deals,
        s.not_advanced_by_period_end,NULL::numeric AS transition_rate_percent
 FROM stage_entry_summary s
 UNION ALL
 SELECT s.stage,p.to_stage,s.entered_deals,p.transitioned_deals,0::int AS not_advanced_by_period_end,
        round(p.transitioned_deals::numeric/NULLIF(s.entered_deals,0)*100,1) AS transition_rate_percent
 FROM stage_transition_pairs p
 JOIN stage_entry_summary s ON s.stage=p.stage
),
durations AS (
 SELECT stage,count(*)::int AS samples,round(avg(duration_hours)::numeric,1) AS average_hours,
        round(percentile_cont(0.5) WITHIN GROUP (ORDER BY duration_hours)::numeric,1) AS median_hours
 FROM stage_spans s CROSS JOIN bounds b
 WHERE s.duration_hours IS NOT NULL AND s.created_at >= b.from_at
   AND s.stage NOT IN ('completed','cancelled')
 GROUP BY stage
),
first_responses AS (
 SELECT DISTINCT ON (i.lead_id)
        i.lead_id,i.actor_id,i.occurred_at,l.received_at
 FROM key_interactions i
 JOIN key_leads l ON l.lead_id=i.lead_id
 CROSS JOIN bounds b
 WHERE i.direction='outbound'
   AND i.occurred_at >= l.received_at
   AND i.occurred_at <= now()
   AND l.received_at >= b.from_at AND l.received_at < b.until_at
 ORDER BY i.lead_id,i.occurred_at,i.id
),
period_first_responses AS (
 SELECT DISTINCT ON (i.lead_id)
        i.lead_id,i.actor_id,i.occurred_at,l.received_at
 FROM key_interactions i
 JOIN key_leads l ON l.lead_id=i.lead_id
 CROSS JOIN bounds b
 WHERE i.direction='outbound'
   AND i.occurred_at >= l.received_at
   AND i.occurred_at >= b.from_at AND i.occurred_at < b.until_at
   AND i.occurred_at <= now()
   AND NOT EXISTS (
     SELECT 1 FROM key_interactions prior
     WHERE prior.lead_id=i.lead_id AND prior.direction='outbound'
       AND prior.occurred_at >= l.received_at
       AND (prior.occurred_at,prior.id) < (i.occurred_at,i.id)
   )
 ORDER BY i.lead_id,i.occurred_at,i.id
),
response_activity AS (
 SELECT actor_id,
        count(*)::int AS first_responses,
        round(avg(EXTRACT(EPOCH FROM (occurred_at-received_at))/3600)::numeric,1) AS average_first_response_hours,
        round(percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (occurred_at-received_at))/3600)::numeric,1) AS median_first_response_hours
 FROM period_first_responses
 GROUP BY actor_id
),
response_summary AS (
 SELECT count(*)::int AS leads_with_first_response,
        round(avg(EXTRACT(EPOCH FROM (occurred_at-received_at))/3600)::numeric,1) AS average_first_response_hours,
        round(percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (occurred_at-received_at))/3600)::numeric,1) AS median_first_response_hours
 FROM first_responses
),
interaction_activity AS (
 SELECT i.actor_id,
        count(*) FILTER (WHERE i.direction='outbound')::int AS outbound_interactions,
        count(*) FILTER (WHERE i.direction='outbound' AND i.channel='meeting')::int AS meetings_logged
 FROM key_interactions i CROSS JOIN bounds b
 WHERE i.occurred_at >= b.from_at AND i.occurred_at < b.until_at
 GROUP BY i.actor_id
),
task_activity AS (
 SELECT t.assigned_to AS agent_id,
        count(*) FILTER (WHERE t.status='completed' AND t.updated_at >= b.from_at AND t.updated_at < b.until_at)::int AS completed_tasks,
        count(*) FILTER (WHERE t.status='open' AND t.due_at < now())::int AS overdue_open_tasks
 FROM key_tasks t CROSS JOIN bounds b
 WHERE (t.status='completed' AND t.updated_at >= b.from_at AND t.updated_at < b.until_at)
    OR (t.status='open' AND t.due_at < now())
 GROUP BY t.assigned_to
),
agent_activity AS (
 SELECT u.id AS agent_id,u.display_name AS agent_name,
        COALESCE(ia.outbound_interactions,0) AS outbound_interactions,
        COALESCE(ia.meetings_logged,0) AS meetings_logged,
        COALESCE(ra.first_responses,0) AS first_responses,
        ra.average_first_response_hours,
        ra.median_first_response_hours,
        COALESCE(ta.completed_tasks,0) AS completed_tasks,
        COALESCE(ta.overdue_open_tasks,0) AS overdue_open_tasks
 FROM key_users u
 LEFT JOIN interaction_activity ia ON ia.actor_id=u.id
 LEFT JOIN response_activity ra ON ra.actor_id=u.id
 LEFT JOIN task_activity ta ON ta.agent_id=u.id
 WHERE u.role='agent'
   AND (ia.actor_id IS NOT NULL OR ra.actor_id IS NOT NULL OR ta.agent_id IS NOT NULL)
),
showing_task_rollup AS (
 SELECT t.calendar_event_id,
        count(*) FILTER (WHERE t.status<>'cancelled')::int AS active_task_count,
        count(*) FILTER (WHERE t.status='open' AND t.due_at<now())::int AS overdue_task_count
 FROM key_tasks t
 JOIN key_calendar_events e ON e.id=t.calendar_event_id
 CROSS JOIN bounds b
 WHERE e.event_purpose='showing'
   AND e.starts_at>=b.from_at AND e.starts_at<b.until_at
 GROUP BY t.calendar_event_id
),
showing_events AS (
 SELECT e.id,e.responsible_agent_id,e.status,e.starts_at,e.ends_at,e.attendance_result,
        COALESCE(t.active_task_count,0) AS active_task_count,
        COALESCE(t.overdue_task_count,0) AS overdue_task_count
 FROM key_calendar_events e
 CROSS JOIN bounds b
 LEFT JOIN showing_task_rollup t ON t.calendar_event_id=e.id
 WHERE e.event_purpose='showing'
   AND e.starts_at>=b.from_at AND e.starts_at<b.until_at
),
showing_summary AS (
 SELECT
  count(*)::int AS appointments,
  count(*) FILTER (WHERE status='scheduled' AND starts_at>=now())::int AS upcoming,
  count(*) FILTER (WHERE ends_at<now() AND status<>'cancelled' AND attendance_result IS NULL)::int AS awaiting_result,
  count(*) FILTER (WHERE attendance_result='held')::int AS held,
  count(*) FILTER (WHERE attendance_result='buyer_no_show')::int AS buyer_no_show,
  count(*) FILTER (WHERE attendance_result='other_not_held')::int AS other_not_held,
  count(*) FILTER (WHERE status='cancelled')::int AS cancelled,
  count(*) FILTER (WHERE attendance_result='held')::int AS held_follow_up_denominator,
  count(*) FILTER (WHERE attendance_result='held' AND active_task_count>0)::int AS held_follow_up_covered,
  count(*) FILTER (WHERE attendance_result='buyer_no_show')::int AS no_show_recontact_required,
  count(*) FILTER (WHERE attendance_result='buyer_no_show' AND active_task_count>0)::int AS no_show_recontact_covered,
  COALESCE(sum(overdue_task_count),0)::int AS overdue_follow_up_tasks
 FROM showing_events
),
showing_agent_activity AS (
 SELECT e.responsible_agent_id AS agent_id,
        COALESCE(u.display_name,'Агент') AS agent_name,
        count(*)::int AS appointments,
        count(*) FILTER (WHERE e.status='scheduled' AND e.starts_at>=now())::int AS upcoming,
        count(*) FILTER (WHERE e.ends_at<now() AND e.status<>'cancelled' AND e.attendance_result IS NULL)::int AS awaiting_result,
        count(*) FILTER (WHERE e.attendance_result='held')::int AS held,
        count(*) FILTER (WHERE e.attendance_result='buyer_no_show')::int AS buyer_no_show,
        count(*) FILTER (WHERE e.attendance_result='other_not_held')::int AS other_not_held,
        count(*) FILTER (WHERE e.status='cancelled')::int AS cancelled,
        count(*) FILTER (WHERE e.attendance_result='held' AND e.active_task_count>0)::int AS held_follow_up_covered,
        count(*) FILTER (WHERE e.attendance_result='buyer_no_show' AND e.active_task_count>0)::int AS no_show_recontact_covered,
        COALESCE(sum(e.overdue_task_count),0)::int AS overdue_follow_up_tasks
 FROM showing_events e
 LEFT JOIN key_users u ON u.id=e.responsible_agent_id
 GROUP BY e.responsible_agent_id,u.display_name
)
SELECT
 (SELECT row_to_json(summary) FROM summary) AS summary,
 (SELECT row_to_json(showing_summary) FROM showing_summary) AS showing_summary,
 COALESCE((SELECT json_agg(showing_agent_activity ORDER BY agent_name,agent_id) FROM showing_agent_activity),'[]'::json) AS showing_agent_activity,
 (SELECT row_to_json(response_summary) FROM response_summary) AS response_summary,
 COALESCE((SELECT json_agg(agents ORDER BY bookings DESC,agent_name) FROM agents),'[]'::json) AS agents,
 COALESCE((SELECT json_agg(stage_counts ORDER BY deals DESC,stage) FROM stage_counts),'[]'::json) AS stage_counts,
 COALESCE((SELECT json_agg(stage_bottlenecks ORDER BY active_deals DESC,average_age_hours DESC,stage) FROM stage_bottlenecks),'[]'::json) AS stage_bottlenecks,
 COALESCE((SELECT json_agg(durations ORDER BY average_hours DESC,stage) FROM durations),'[]'::json) AS stage_durations,
 COALESCE((SELECT json_agg(stage_transitions ORDER BY entered_deals DESC,stage,to_stage NULLS LAST) FROM stage_transitions),'[]'::json) AS stage_transitions,
 COALESCE((SELECT json_agg(agent_activity ORDER BY first_responses DESC,outbound_interactions DESC,agent_name) FROM agent_activity),'[]'::json) AS agent_activity
`;
export function createCrmSalesAnalyticsRepository(pool){
 if(!pool||typeof pool.query!=='function')throw new TypeError('query_capable_pool_required');
 return Object.freeze({
  async getSalesAnalytics(principal,{from,to}={}){
   validate(principal);
   const fromDate=date(from,'from_date'),toDate=date(to,'to_date');
   if(fromDate>toDate)throw invalid('invalid_date_range');
   const span=(Date.parse(toDate+'T00:00:00Z')-Date.parse(fromDate+'T00:00:00Z'))/86400000;
   if(span>365)throw invalid('date_range_too_large');
   const result=await pool.query(REPORT_SQL,[fromDate,toDate]);
   const row=result.rows[0]||{};
   return Object.freeze({
    from:fromDate,to:toDate,
    summary:row.summary||{leads_received:0,leads_with_booking:0,bookings:0,leads_won:0,won_deals:0,leads_completed:0,completed_deals:0,cancelled_bookings:0,active_bookings:0},
    responseSummary:row.response_summary||{leads_with_first_response:0,average_first_response_hours:null,median_first_response_hours:null},
    agents:Array.isArray(row.agents)?row.agents:[],
    stageCounts:Array.isArray(row.stage_counts)?row.stage_counts:[],
    stageBottlenecks:Array.isArray(row.stage_bottlenecks)?row.stage_bottlenecks:[],
    stageDurations:Array.isArray(row.stage_durations)?row.stage_durations:[],
    stageTransitions:Array.isArray(row.stage_transitions)?row.stage_transitions:[],
    agentActivity:Array.isArray(row.agent_activity)?row.agent_activity:[],
    showings:{
     summary:row.showing_summary||{appointments:0,upcoming:0,awaiting_result:0,held:0,buyer_no_show:0,other_not_held:0,cancelled:0,held_follow_up_denominator:0,held_follow_up_covered:0,no_show_recontact_required:0,no_show_recontact_covered:0,overdue_follow_up_tasks:0},
     agentActivity:Array.isArray(row.showing_agent_activity)?row.showing_agent_activity:[]
    }
   });
  }
 });
}
