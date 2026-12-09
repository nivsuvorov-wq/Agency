const UUID=/^[0-9a-f]{8}-[0-9a-f]{3}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code),{status:400});
function validate(principal){
 if(!principal||principal.active!==true||principal.role!=='manager'||!UUID.test(principal.userId||''))throw denied();
}
function date(value,name){
 if(typeof value!=='string'||!/^\\d{4}-\\d{2}-\\d{2}$/.test(value))throw invalid('invalid_'+name);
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
        COALESCE(current_event.to_status,'booking_confirmed') AS current_status
 FROM key_deals d
 JOIN cohort_leads l ON l.lead_id=d.lead_id
 CROSS JOIN bounds b
 LEFT JOIN LATERAL (
   SELECT e.to_status
   FROM key_deal_lifecycle_events e
   WHERE e.deal_id=d.id AND e.created_at < b.until_at
   ORDER BY e.sequence_no DESC LIMIT 1
 ) current_event ON TRUE
 WHERE d.booked_at < b.until_at
),
summary AS (
 SELECT
  (SELECT count(*)::int FROM cohort_leads) AS leads_received,
  (SELECT count(DISTINCT lead_id)::int FROM cohort_deals) AS leads_with_booking,
  (SELECT count(*)::int FROM cohort_deals) AS bookings,
  (SELECT count(DISTINCT lead_id)::int FROM cohort_deals WHERE current_status='completed') AS leads_completed,
  (SELECT count(*)::int FROM cohort_deals WHERE current_status='completed') AS completed_deals,
  (SELECT count(*)::int FROM cohort_deals WHERE current_status='cancelled') AS cancelled_bookings,
  (SELECT count(*)::int FROM cohort_deals WHERE current_status NOT IN ('completed','cancelled')) AS active_bookings
),
agents AS (
 SELECT u.id AS agent_id,u.display_name AS agent_name,
        count(d.id)::int AS bookings,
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
 JOIN key_deals d ON d.id=e.deal_id
 JOIN cohort_leads l ON l.lead_id=d.lead_id
 CROSS JOIN bounds b
 WHERE e.created_at < b.until_at
),
durations AS (
 SELECT stage,count(*)::int AS samples,round(avg(duration_hours)::numeric,1) AS average_hours,
        round(percentile_cont(0.5) WITHIN GROUP (ORDER BY duration_hours)::numeric,1) AS median_hours
 FROM stage_spans s CROSS JOIN bounds b
 WHERE s.duration_hours IS NOT NULL AND s.created_at >= b.from_at
   AND s.stage NOT IN ('completed','cancelled')
 GROUP BY stage
)
SELECT
 (SELECT row_to_json(summary) FROM summary) AS summary,
 COALESCE((SELECT json_agg(agents ORDER BY bookings DESC,agent_name) FROM agents),'[]'::json) AS agents,
 COALESCE((SELECT json_agg(durations ORDER BY average_hours DESC,stage) FROM durations),'[]'::json) AS stage_durations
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
    summary:row.summary||{leads_received:0,leads_with_booking:0,bookings:0,leads_completed:0,completed_deals:0,cancelled_bookings:0,active_bookings:0},
    agents:Array.isArray(row.agents)?row.agents:[],
    stageDurations:Array.isArray(row.stage_durations)?row.stage_durations:[]
   });
  }
 });
}
