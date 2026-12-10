const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const METRICS=new Set(['leads_received','first_responses','average_first_response_hours','meetings_logged','bookings','completed_deals','completed_tasks']);
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code),{status:400});
function validate(principal){if(!principal||principal.active!==true||principal.role!=='manager'||!UUID.test(principal.userId||''))throw denied();}
function month(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-01$/.test(value))throw invalid('invalid_period_month');const d=new Date(value+'T00:00:00Z');if(Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==value)throw invalid('invalid_period_month');return value;}
function targets(value){if(!Array.isArray(value)||value.length<1||value.length>7)throw invalid('invalid_targets');const seen=new Set();return value.map(item=>{if(!item||typeof item!=='object'||Array.isArray(item)||!METRICS.has(item.metric)||seen.has(item.metric))throw invalid('invalid_metric');seen.add(item.metric);const n=Number(item.target);if(!Number.isFinite(n)||n<0||n>1000000000||String(item.target).length>32)throw invalid('invalid_target');return {metric:item.metric,target:n};});}
export function createAgentKpiRepository(pool){
 if(!pool||typeof pool.connect!=='function'||typeof pool.query!=='function')throw new TypeError('transaction_capable_pool_required');
 return Object.freeze({
  async listAgents(principal){validate(principal);const r=await pool.query("SELECT id AS agent_id,display_name AS agent_name,active FROM key_users WHERE role='agent' ORDER BY active DESC,display_name");return r.rows;},
  async createPlan(principal,input={}){
   validate(principal);
   if(!UUID.test(input.agentId||''))throw invalid('invalid_agent_id');
   const period=month(input.periodMonth);
   if(typeof input.idempotencyKey!=='string'||!input.idempotencyKey.trim()||input.idempotencyKey.length>200)throw invalid('invalid_idempotency_key');
   const items=targets(input.targets);
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['agent-kpi:'+input.agentId+':'+period]);
    const agent=await client.query("SELECT id FROM key_users WHERE id=$1::uuid AND role='agent' FOR UPDATE",[input.agentId]);
    if(!agent.rowCount)throw invalid('agent_not_found');
    const prior=await client.query('SELECT id,agent_id,period_month,version FROM key_agent_kpi_plans WHERE created_by=$1::uuid AND idempotency_key=$2',[principal.userId,input.idempotencyKey.trim()]);
    if(prior.rowCount){const p=prior.rows[0];if(p.agent_id!==input.agentId||new Date(p.period_month).toISOString?.().slice(0,10)!==period)throw Object.assign(new Error('idempotency_conflict'),{status:409});const rows=await client.query('SELECT metric_key,target_value FROM key_agent_kpi_plan_targets WHERE plan_id=$1::uuid ORDER BY metric_key',[p.id]);await client.query('COMMIT');return {duplicate:true,plan:{...p,targets:rows.rows}};}
    const v=await client.query('SELECT COALESCE(max(version),0)::int+1 AS version FROM key_agent_kpi_plans WHERE agent_id=$1::uuid AND period_month=$2::date',[input.agentId,period]);
    const inserted=await client.query("INSERT INTO key_agent_kpi_plans(agent_id,period_month,version,created_by,idempotency_key) VALUES($1::uuid,$2::date,$3,$4::uuid,$5) RETURNING id,agent_id,period_month,version,created_at",[input.agentId,period,v.rows[0].version,principal.userId,input.idempotencyKey.trim()]);
    for(const item of items)await client.query('INSERT INTO key_agent_kpi_plan_targets(plan_id,metric_key,target_value) VALUES($1::uuid,$2,$3)',[inserted.rows[0].id,item.metric,item.target]);
    await client.query("INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at) VALUES($1::uuid,'agent.kpi_plan.created','agent_kpi_plan',$2::uuid,'{}'::jsonb,$3::jsonb,$4,now())",[principal.userId,inserted.rows[0].id,JSON.stringify({agentId:input.agentId,periodMonth:period,version:v.rows[0].version,metricCount:items.length}),input.idempotencyKey.trim()]);
    const result={...inserted.rows[0],targets:items.map(x=>({metric_key:x.metric,target_value:String(x.target)}))};
    await client.query('COMMIT');return {duplicate:false,plan:result};
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}
  },
  async listPlans(principal,{periodMonth}={}){
   validate(principal);const period=month(periodMonth);
   const r=await pool.query(`SELECT p.id,p.agent_id,u.display_name AS agent_name,p.period_month,p.version,p.created_at,
      COALESCE(json_agg(json_build_object('metric',t.metric_key,'target',t.target_value) ORDER BY t.metric_key) FILTER(WHERE t.id IS NOT NULL),'[]'::json) AS targets
     FROM key_agent_kpi_plans p JOIN key_users u ON u.id=p.agent_id
     LEFT JOIN key_agent_kpi_plan_targets t ON t.plan_id=p.id
     WHERE p.period_month=$1::date AND p.version=(SELECT max(p2.version) FROM key_agent_kpi_plans p2 WHERE p2.agent_id=p.agent_id AND p2.period_month=p.period_month)
     GROUP BY p.id,u.display_name ORDER BY u.display_name`,[period]);
   return r.rows;
  }
 });
}
