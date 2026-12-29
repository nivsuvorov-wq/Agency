import { WORKFLOW_ACTION_REGISTRY, WORKFLOW_TRIGGER_REGISTRY, normalizeWorkflowConditions, normalizeWorkflowDefinition } from './crm-workflow-definition-contract.mjs';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EVENTS=new Set(WORKFLOW_TRIGGER_REGISTRY.map(entry=>entry.id));
const ACTIONS=new Set(WORKFLOW_ACTION_REGISTRY.map(entry=>entry.id));
function normalizeConditions(value){
 try { return { ...normalizeWorkflowConditions(value) }; }
 catch (error) {
  const condition=error?.details?.condition;
  if(error?.code==='invalid_workflow_condition_value'&&condition==='minEventAgeMinutes') throw invalid('invalid_workflow_condition_age');
  if(error?.code==='invalid_workflow_condition_value'&&condition) throw invalid('invalid_workflow_condition_'+condition);
  throw invalid('invalid_workflow_conditions');
 }
}
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
function sameConditions(a,b){const x=normalizeConditions(a),y=normalizeConditions(b);return ['source','channel','status','minEventAgeMinutes'].every(k=>x[k]===y[k]);}
const invalid=code=>Object.assign(new Error(code),{status:400});
function manager(p){if(!p||p.active!==true||p.role!=='manager'||!UUID.test(p.userId||''))throw denied();}
function validateDefinition(x){
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!['name','triggerEventType','actionType','notificationTitle','notificationMessage','enabled','conditions','requestId'].includes(k))||
 typeof x.name!=='string'||!x.name.trim()||x.name.length>120||!EVENTS.has(x.triggerEventType)||
 !ACTIONS.has(x.actionType)||typeof x.notificationTitle!=='string'||!x.notificationTitle.trim()||x.notificationTitle.length>160||
 typeof x.notificationMessage!=='string'||!x.notificationMessage.trim()||x.notificationMessage.length>1000||
 typeof x.enabled!=='boolean'||typeof x.requestId!=='string'||!x.requestId.trim()||x.requestId.length>200)throw invalid('invalid_workflow_definition');
 normalizeConditions(x.conditions);
 try {
  normalizeWorkflowDefinition({
   name:x.name,triggerEventType:x.triggerEventType,actionType:x.actionType,
   notificationTitle:x.notificationTitle,notificationMessage:x.notificationMessage,
   enabled:x.enabled,conditions:x.conditions
  });
 } catch { throw invalid('invalid_workflow_definition'); }
}
export function createCrmWorkflowEngineRepository(pool){
 if(!pool||typeof pool.connect!=='function'||typeof pool.query!=='function')throw new TypeError('transaction_capable_pool_required');
 return Object.freeze({
  async list(principal){
   manager(principal);
   const r=await pool.query(`SELECT id,name,trigger_event_type,action_type,notification_title,notification_message,conditions,enabled,version,created_at,updated_at FROM key_crm_workflows ORDER BY created_at DESC LIMIT 200`);
   return r.rows;
  },
  async create(principal,input){
   manager(principal);validateDefinition(input);
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const r=await client.query(`INSERT INTO key_crm_workflows(name,trigger_event_type,action_type,notification_title,notification_message,conditions,enabled,created_by,updated_by,idempotency_key)
      VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8::uuid,$8::uuid,$9)
      ON CONFLICT(created_by,idempotency_key) DO NOTHING
      RETURNING id,name,trigger_event_type,action_type,notification_title,notification_message,conditions,enabled,version,created_at,updated_at`,
     [input.name.trim(),input.triggerEventType,input.actionType,input.notificationTitle.trim(),input.notificationMessage.trim(),JSON.stringify(normalizeConditions(input.conditions)),input.enabled,principal.userId,input.requestId]);
    if(!r.rowCount){
     const prior=await client.query(`SELECT id,name,trigger_event_type,action_type,notification_title,notification_message,conditions,enabled,version,created_at,updated_at
       FROM key_crm_workflows WHERE created_by=$1::uuid AND idempotency_key=$2`,[principal.userId,input.requestId]);
     const existing=prior.rows[0];
     if(!existing) throw Object.assign(new Error('workflow_idempotency_record_missing'),{status:409});
     if(existing.name!==input.name.trim()||existing.trigger_event_type!==input.triggerEventType||
        existing.action_type!==input.actionType||existing.notification_title!==input.notificationTitle.trim()||
        existing.notification_message!==input.notificationMessage.trim()||!sameConditions(existing.conditions||{},input.conditions)||existing.enabled!==input.enabled){
      throw Object.assign(new Error('workflow_idempotency_conflict'),{status:409});
     }
     await client.query('COMMIT');return {...existing,duplicate:true};
    }
    const item=r.rows[0];
    await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,after_state,request_id)
      VALUES($1::uuid,'workflow.definition_created','workflow',$2::uuid,$3::jsonb,$4)`,
     [principal.userId,item.id,JSON.stringify({name:item.name,triggerEventType:input.triggerEventType,actionType:input.actionType,conditions:normalizeConditions(input.conditions),enabled:input.enabled}),input.requestId]);
    await client.query('COMMIT');return item;
   }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
  },
  async update(principal,id,input){
   manager(principal);if(!UUID.test(id||''))throw invalid('invalid_workflow_id');validateDefinition(input);
   const client=await pool.connect();
   try{
    await client.query('BEGIN');
    const before=await client.query('SELECT * FROM key_crm_workflows WHERE id=$1::uuid FOR UPDATE',[id]);
    if(!before.rowCount){await client.query('ROLLBACK');return null;}
    const r=await client.query(`UPDATE key_crm_workflows SET name=$2,trigger_event_type=$3,action_type=$4,notification_title=$5,notification_message=$6,conditions=$7::jsonb,enabled=$8,version=version+1,updated_by=$9::uuid,updated_at=now()
      WHERE id=$1::uuid RETURNING id,name,trigger_event_type,action_type,notification_title,notification_message,conditions,enabled,version,created_at,updated_at`,
     [id,input.name.trim(),input.triggerEventType,input.actionType,input.notificationTitle.trim(),input.notificationMessage.trim(),JSON.stringify(normalizeConditions(input.conditions)),input.enabled,principal.userId]);
    await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id)
      VALUES($1::uuid,'workflow.definition_updated','workflow',$2::uuid,$3::jsonb,$4::jsonb,$5)`,
     [principal.userId,id,JSON.stringify({name:before.rows[0].name,triggerEventType:before.rows[0].trigger_event_type,actionType:before.rows[0].action_type,conditions:before.rows[0].conditions||{},enabled:before.rows[0].enabled,version:before.rows[0].version}),
      JSON.stringify({name:input.name.trim(),triggerEventType:input.triggerEventType,actionType:input.actionType,conditions:normalizeConditions(input.conditions),enabled:input.enabled,version:r.rows[0].version}),input.requestId]);
    await client.query('COMMIT');return r.rows[0];
   }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
  },
  async process(principal,{limit=100}={}){
   manager(principal);if(!Number.isInteger(limit)||limit<1||limit>200)throw invalid('invalid_workflow_batch');
   const client=await pool.connect();let processed=0,notifications=0,skipped=0,deferred=0,remaining=limit;
   try{
    await client.query('BEGIN');
    const workflows=await client.query('SELECT * FROM key_crm_workflows WHERE enabled=true ORDER BY created_at,id FOR UPDATE');
    for(const workflow of workflows.rows){
     if(remaining<=0)break;
     const events=await client.query(`SELECT a.id,a.entity_type,a.entity_id,a.event_type,a.after_state,a.occurred_at
       FROM key_audit_event_runtime_projection a
       WHERE a.event_type=$1 AND a.occurred_at >= $2
         AND NOT EXISTS(SELECT 1 FROM key_crm_workflow_runs r WHERE r.workflow_id=$3::uuid AND r.source_event_id=a.id)
       ORDER BY a.id ASC LIMIT $4`,[workflow.trigger_event_type,workflow.created_at,workflow.id,remaining]);
     for(const event of events.rows){
      remaining--;
      const conditions=workflow.conditions||{};
      const needsLead=conditions.source!==undefined||conditions.channel!==undefined||conditions.status!==undefined;
      if(needsLead){
       const leadResult=await client.query(`SELECT l.lead_id,l.source,l.channel,l.status,l.responsible_user_id
        FROM key_leads l
        WHERE l.lead_id=CASE
         WHEN $1='lead' THEN $2::uuid
         WHEN $1='task' THEN (SELECT t.lead_id FROM key_tasks t WHERE t.id=$2::uuid)
         WHEN $1='interaction' THEN (SELECT i.lead_id FROM key_interactions i WHERE i.id=$2::uuid)
         ELSE NULL::uuid END`,[event.entity_type,event.entity_id]);
       const lead=leadResult.rows[0];
       const matchesLead=!!lead&&
        (conditions.source===undefined||lead.source===conditions.source)&&
        (conditions.channel===undefined||lead.channel===conditions.channel)&&
        (conditions.status===undefined||lead.status===conditions.status);
       if(!matchesLead){
        const run=await client.query(`INSERT INTO key_crm_workflow_runs(workflow_id,workflow_version,source_event_id,status,notification_count)
         VALUES($1::uuid,$2,$3,'skipped',0) ON CONFLICT(workflow_id,source_event_id) DO NOTHING RETURNING id`,
         [workflow.id,workflow.version,event.id]);
        if(run.rowCount){processed++;skipped++;}
        continue;
       }
      }
      if(conditions.minEventAgeMinutes!==undefined){
       const eventAgeMinutes=Math.max(0,Math.floor((Date.now()-Date.parse(event.occurred_at))/60000));
       if(eventAgeMinutes<conditions.minEventAgeMinutes){deferred++;continue;}
      }
      const recipients=workflow.action_type==='notify_manager'
       ? await client.query(`SELECT id FROM key_users WHERE active=true AND role='manager' ORDER BY id`)
       : await client.query(`SELECT u.id FROM key_users u WHERE u.active=true AND u.role='agent' AND u.id=COALESCE(
          CASE WHEN $1='lead' THEN (SELECT responsible_user_id FROM key_leads WHERE lead_id=$2::uuid)
               WHEN $1='task' THEN (SELECT assigned_to FROM key_tasks WHERE id=$2::uuid)
               WHEN $1='interaction' THEN (SELECT l.responsible_user_id FROM key_interactions i JOIN key_leads l ON l.lead_id=i.lead_id WHERE i.id=$2::uuid) END,
          NULL::uuid)`,[event.entity_type,event.entity_id]);
      const run=await client.query(`INSERT INTO key_crm_workflow_runs(workflow_id,workflow_version,source_event_id,status,notification_count)
       VALUES($1::uuid,$2,$3,'skipped',0) ON CONFLICT(workflow_id,source_event_id) DO NOTHING RETURNING id`,
       [workflow.id,workflow.version,event.id]);
      if(!run.rowCount)continue;
      let sent=0;
      for(const recipient of recipients.rows){
       const inserted=await client.query(`INSERT INTO key_crm_workflow_notifications(run_id,workflow_id,recipient_id,source_event_id,entity_type,entity_id,title,message)
        VALUES($1::uuid,$2::uuid,$3::uuid,$4,$5,$6::uuid,$7,$8) ON CONFLICT(run_id,recipient_id) DO NOTHING RETURNING id`,
        [run.rows[0].id,workflow.id,recipient.id,event.id,event.entity_type,event.entity_id,workflow.notification_title,workflow.notification_message]);
       sent+=inserted.rowCount;
      }
      await client.query('UPDATE key_crm_workflow_runs SET status=$2,notification_count=$3 WHERE id=$1::uuid',[run.rows[0].id,sent?'completed':'skipped',sent]);
      processed++;notifications+=sent;if(!sent)skipped++;
     }
    }
    await client.query('COMMIT');
    return {processed,notifications,skipped,deferred,limit};
   }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
  },
  async listNotifications(principal,{limit=100}={}){
   manager(principal);if(!Number.isInteger(limit)||limit<1||limit>200)throw invalid('invalid_workflow_batch');
   const r=await pool.query(`SELECT n.id,n.workflow_id,w.name AS workflow_name,n.recipient_id,u.display_name AS recipient_name,
      n.source_event_id,n.entity_type,n.entity_id,n.title,n.message,n.created_at
     FROM key_crm_workflow_notifications n JOIN key_crm_workflows w ON w.id=n.workflow_id
     JOIN key_users u ON u.id=n.recipient_id ORDER BY n.created_at DESC LIMIT $1`,[limit]);
   return r.rows;
  }
 });
}
