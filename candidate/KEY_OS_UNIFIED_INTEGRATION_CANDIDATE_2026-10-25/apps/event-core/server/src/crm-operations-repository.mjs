const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
function validate(p){if(!p||p.active!==true||p.role!=='manager'||!UUID.test(p.userId||''))throw denied();}
export function createCrmOperationsRepository(pool){
 if(!pool||typeof pool.query!=='function')throw new TypeError('query_capable_pool_required');
 return Object.freeze({
  async getManagerOverview(principal,{taskLimit=100}={}){
   validate(principal);
   if(!Number.isInteger(taskLimit)||taskLimit<1||taskLimit>200)throw denied();
   const [workload,tasks,signals]=await Promise.all([
    pool.query(`
     WITH lead_load AS (
       SELECT responsible_user_id AS agent_id,count(*)::int AS active_leads
       FROM key_leads WHERE status NOT IN ('closed','converted','lost','archived')
       GROUP BY responsible_user_id
     ), task_load AS (
       SELECT assigned_to AS agent_id,
        count(*) FILTER(WHERE status='open')::int AS open_tasks,
        count(*) FILTER(WHERE status='open' AND due_at<now())::int AS overdue_tasks,
        count(*) FILTER(WHERE status='open' AND due_at>=now() AND due_at<now()+interval '24 hours')::int AS due_24h
       FROM key_tasks GROUP BY assigned_to
     )
     SELECT u.id AS agent_id,u.display_name AS agent_name,
       COALESCE(l.active_leads,0) AS active_leads,
       COALESCE(t.open_tasks,0) AS open_tasks,
       COALESCE(t.overdue_tasks,0) AS overdue_tasks,
       COALESCE(t.due_24h,0) AS due_24h
     FROM key_users u LEFT JOIN lead_load l ON l.agent_id=u.id
     LEFT JOIN task_load t ON t.agent_id=u.id
     WHERE u.role='agent' AND u.active=true
     ORDER BY overdue_tasks DESC,open_tasks DESC,active_leads DESC,u.display_name
    `),
    pool.query(`
     SELECT t.id,t.title,t.description,t.status,t.priority,t.due_at,t.created_at,
       t.assigned_to AS agent_id,u.display_name AS agent_name,
       l.lead_id,l.status AS lead_status,
       COALESCE(c.display_name,'') AS contact_name
     FROM key_tasks t
     JOIN key_leads l ON l.lead_id=t.lead_id
     LEFT JOIN key_users u ON u.id=t.assigned_to
     LEFT JOIN key_contacts c ON c.id=t.contact_id
     WHERE t.status='open' AND t.due_at<now()+interval '24 hours'
     ORDER BY (t.due_at<now()) DESC,t.due_at ASC,t.priority DESC
     LIMIT $1
    `,[taskLimit]),
    pool.query(`
     SELECT
      (SELECT count(*)::int FROM key_tasks WHERE status='open' AND due_at<now()) AS overdue_tasks,
      (SELECT count(*)::int FROM key_tasks WHERE status='open' AND due_at>=now() AND due_at<now()+interval '24 hours') AS due_24h,
      (SELECT count(*)::int FROM key_leads WHERE status NOT IN ('closed','converted','lost','archived') AND responsible_user_id IS NULL) AS unassigned_active_leads,
      (SELECT count(*)::int FROM key_leads WHERE status NOT IN ('closed','converted','lost','archived') AND created_at<now()-interval '48 hours' AND NOT EXISTS(SELECT 1 FROM key_interactions i WHERE i.lead_id=key_leads.lead_id AND i.direction='outbound')) AS untouched_48h_leads
    `)
   ]);
   return Object.freeze({generatedAt:new Date().toISOString(),workload:workload.rows,tasks:tasks.rows,signals:signals.rows[0]||{}});
  }
 });
}
