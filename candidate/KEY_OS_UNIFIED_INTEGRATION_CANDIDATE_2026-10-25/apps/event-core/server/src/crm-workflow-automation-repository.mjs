const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const POLICY_KEYS=new Set(['first_response','lead_inactivity','task_overdue']);
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code),{status:400});
function manager(p){if(!p||p.active!==true||p.role!=='manager'||!UUID.test(p.userId||''))throw denied();}
export function createCrmWorkflowAutomationRepository(pool){
 if(!pool||typeof pool.connect!=='function'||typeof pool.query!=='function')throw new TypeError('transaction_capable_pool_required');
 return Object.freeze({
  async listPolicies(principal){
   manager(principal);
   const result=await pool.query(`
    SELECT policy_key,enabled,threshold_minutes,updated_by,updated_at
    FROM key_crm_workflow_policies ORDER BY policy_key
   `);
   return result.rows;
  },
  async updatePolicy(principal,input){
   manager(principal);
   if(!input||typeof input!=='object'||Array.isArray(input)||
      Object.keys(input).some(k=>!['policyKey','enabled','thresholdMinutes','requestId'].includes(k))||
      !POLICY_KEYS.has(input.policyKey)||typeof input.enabled!=='boolean'||
      !Number.isInteger(input.thresholdMinutes)||input.thresholdMinutes<1||input.thresholdMinutes>10080||
      typeof input.requestId!=='string'||!input.requestId.trim()||input.requestId.length>200)throw invalid('invalid_workflow_policy');
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const before=await client.query('SELECT policy_key,enabled,threshold_minutes FROM key_crm_workflow_policies WHERE policy_key=$1 FOR UPDATE',[input.policyKey]);
    const saved=await client.query(`
     INSERT INTO key_crm_workflow_policies(policy_key,enabled,threshold_minutes,updated_by,updated_at)
     VALUES($1,$2,$3,$4::uuid,now())
     ON CONFLICT(policy_key) DO UPDATE SET enabled=EXCLUDED.enabled,
       threshold_minutes=EXCLUDED.threshold_minutes,updated_by=EXCLUDED.updated_by,updated_at=now()
     RETURNING policy_key,enabled,threshold_minutes,updated_by,updated_at
    `,[input.policyKey,input.enabled,input.thresholdMinutes,principal.userId]);
    await client.query(`
     INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
     VALUES($1::uuid,'workflow.policy_updated','workflow_policy',$2::uuid,$3::jsonb,$4::jsonb,$5,now())
    `,[principal.userId,policyAuditId(input.policyKey),
      JSON.stringify(before.rows[0]||{}),
      JSON.stringify({policyKey:input.policyKey,enabled:input.enabled,thresholdMinutes:input.thresholdMinutes}),
      input.requestId]);
    await client.query('COMMIT');
    return saved.rows[0];
   }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
   finally{client.release();}
  },
  async preview(principal,{limit=100}={}){
   manager(principal);
   if(!Number.isInteger(limit)||limit<1||limit>200)throw invalid('invalid_workflow_limit');
   const policies=await this.listPolicies(principal);
   const byKey=new Map(policies.map(p=>[p.policy_key,p]));
   const candidates=[];
   const first=byKey.get('first_response');
   if(first?.enabled){
    const r=await pool.query(`
     SELECT 'first_response' AS policy_key,l.lead_id AS entity_id,'lead' AS entity_type,
       COALESCE(c.name,'') AS subject,l.received_at AS reference_at,
       EXTRACT(epoch FROM (now()-l.received_at))/60 AS elapsed_minutes,
       l.responsible_user_id AS assigned_to,
       'Проверить первый исходящий контакт' AS suggested_action
     FROM key_leads l LEFT JOIN key_contacts c ON c.id=l.contact_id
     WHERE l.responsible_user_id IS NOT NULL
       AND l.received_at<now()-($1::int*interval '1 minute')
       AND NOT EXISTS(SELECT 1 FROM key_interactions i WHERE i.lead_id=l.lead_id AND i.direction='outbound')
     ORDER BY l.received_at ASC LIMIT $2
    `,[first.threshold_minutes,limit]);
    candidates.push(...r.rows);
   }
   const inactivity=byKey.get('lead_inactivity');
   if(inactivity?.enabled){
    const r=await pool.query(`
     SELECT 'lead_inactivity' AS policy_key,l.lead_id AS entity_id,'lead' AS entity_type,
       COALESCE(c.name,'') AS subject,last_touch.occurred_at AS reference_at,
       EXTRACT(epoch FROM (now()-last_touch.occurred_at))/60 AS elapsed_minutes,
       l.responsible_user_id AS assigned_to,
       'Связаться с клиентом и зафиксировать результат' AS suggested_action
     FROM key_leads l JOIN key_contacts c ON c.id=l.contact_id
     JOIN LATERAL (SELECT i.occurred_at FROM key_interactions i
       WHERE i.lead_id=l.lead_id AND i.direction='outbound'
       ORDER BY i.occurred_at DESC LIMIT 1) last_touch ON true
     WHERE l.responsible_user_id IS NOT NULL
       AND last_touch.occurred_at<now()-($1::int*interval '1 minute')
     ORDER BY last_touch.occurred_at ASC LIMIT $2
    `,[inactivity.threshold_minutes,limit]);
    candidates.push(...r.rows);
   }
   const overdue=byKey.get('task_overdue');
   if(overdue?.enabled){
    const r=await pool.query(`
     SELECT 'task_overdue' AS policy_key,t.id AS entity_id,'task' AS entity_type,
       t.title AS subject,t.due_at AS reference_at,
       EXTRACT(epoch FROM (now()-t.due_at))/60 AS elapsed_minutes,
       t.assigned_to,
       'Проверить просрочку и согласовать следующий шаг' AS suggested_action
     FROM key_tasks t WHERE t.status='open'
       AND t.due_at<now()-($1::int*interval '1 minute')
     ORDER BY t.due_at ASC LIMIT $2
    `,[overdue.threshold_minutes,limit]);
    candidates.push(...r.rows);
   }
   candidates.sort((a,b)=>new Date(a.reference_at)-new Date(b.reference_at));
   return {generatedAt:new Date().toISOString(),policies,candidates:candidates.slice(0,limit)};
  }
 });
}
function policyAuditId(key){
 // Stable UUID namespace for audit entity identity; policy names are fixed allowlisted constants.
 return ({first_response:'00000000-0000-4000-8000-000000000031',lead_inactivity:'00000000-0000-4000-8000-000000000032',task_overdue:'00000000-0000-4000-8000-000000000033'})[key];
}
