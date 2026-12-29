const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=()=>Object.assign(new Error('invalid_notification'),{status:400});
function validate(p){if(!p||p.active!==true||!UUID.test(p.userId||'')||!['agent','manager'].includes(p.role))throw denied();}
function currentMonth(){const d=new Date();return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-01';}
function isBehindPlan(metric,target,actual,now=new Date()){
 if(actual===null||actual===undefined)return false;
 const goal=Number(target),fact=Number(actual);
 if(!Number.isFinite(goal)||!Number.isFinite(fact)||goal<=0)return false;
 if(metric==='average_first_response_hours')return fact>goal;
 const daysInMonth=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+1,0)).getUTCDate();
 const elapsed=Math.min(daysInMonth,now.getUTCDate());
 return fact<(goal*elapsed/daysInMonth);
}
export function createCrmNotificationRepository(pool,{agentKpiRepository=null,operationsRepository=null}={}){
 if(!pool||typeof pool.query!=='function')throw new TypeError('query_capable_pool_required');
 return Object.freeze({
  async list(principal,{limit=50}={}){
   validate(principal);if(!Number.isInteger(limit)||limit<1||limit>100)throw invalid();
   const actor=principal.userId,manager=principal.role==='manager';
   const [assignments,taskChanges,taskReassignments,tasks,due,workflowNotifications,meetingInvitations,meetingReminders,firstResponse,showingCompletion,showingAttendance,showingFollowUp,showingNoShow,receipts]=await Promise.all([
    pool.query(`
     SELECT 'lead-assigned:'||a.id::text AS notification_key,
       CASE WHEN a.event_type='lead.reassigned' THEN 'lead_reassigned' ELSE 'lead_assigned' END AS kind,
       a.occurred_at AS created_at,
       CASE WHEN a.after_state->>'responsibleUserId'=$1 THEN 'Заявка назначена' ELSE 'Заявка передана другому агенту' END AS title,
       COALESCE(c.name,'') AS subject,
       CASE WHEN a.after_state->>'responsibleUserId'=$1 THEN 'Руководитель назначил вам новую заявку' ELSE 'Руководитель переназначил заявку другому агенту' END AS message,
       l.lead_id AS entity_id,'lead' AS entity_type
     FROM key_audit_event_runtime_projection a JOIN key_leads l ON l.lead_id=a.entity_id
     LEFT JOIN key_contacts c ON c.id=l.contact_id
     WHERE a.entity_type='lead' AND a.event_type IN ('lead.assigned','lead.reassigned')
       AND (a.after_state->>'responsibleUserId'=$1 OR a.after_state->>'previousAssigneeId'=$1)
       AND a.occurred_at>=now()-interval '30 days'
     ORDER BY a.occurred_at DESC LIMIT $2
    `,[actor,limit]),
    manager?pool.query(`
     SELECT 'task-status:'||a.id::text AS notification_key,'task_status_changed' AS kind,
       a.occurred_at AS created_at,'Изменён статус задачи' AS title,
       t.title AS subject,
       COALESCE(u.display_name,'Сотрудник')||' изменил статус на '||COALESCE(a.after_state->>'status','неизвестно') AS message,
       t.id AS entity_id,'task' AS entity_type
     FROM key_audit_event_runtime_projection a JOIN key_tasks t ON t.id=a.entity_id
     LEFT JOIN key_users u ON u.id=a.actor_id
     WHERE a.entity_type='task' AND a.event_type='task.status_changed'
       AND u.role='agent' AND a.occurred_at>=now()-interval '30 days'
     ORDER BY a.occurred_at DESC LIMIT $1
    `,[limit]):Promise.resolve({rows:[]}),
    pool.query(`
     SELECT 'task-reassigned:'||a.id::text AS notification_key,'task_reassigned' AS kind,
       a.occurred_at AS created_at,
       CASE WHEN a.after_state->>'assignedTo'=$1 THEN 'Задача назначена вам' ELSE 'Задача передана другому агенту' END AS title,
       t.title AS subject,
       CASE WHEN a.after_state->>'assignedTo'=$1 THEN 'Руководитель назначил вам эту задачу' ELSE 'Руководитель переназначил задачу' END AS message,
       t.id AS entity_id,'task' AS entity_type
     FROM key_audit_event_runtime_projection a JOIN key_tasks t ON t.id=a.entity_id
     WHERE a.entity_type='task' AND a.event_type='task.reassigned'
       AND (a.after_state->>'assignedTo'=$1 OR a.after_state->>'previousAssigneeId'=$1)
       AND a.occurred_at>=now()-interval '30 days'
     ORDER BY a.occurred_at DESC LIMIT $2
    `,[actor,limit]),
    pool.query(`
     SELECT 'task-created:'||t.id::text AS notification_key,'task_assigned' AS kind,
       t.created_at,'Новая задача' AS title,t.title AS subject,
       'Вам назначена задача' AS message,t.id AS entity_id,'task' AS entity_type
     FROM key_tasks t
     WHERE t.assigned_to=$1::uuid AND t.created_by<>$1::uuid
       AND t.created_at>=now()-interval '30 days'
     ORDER BY t.created_at DESC LIMIT $2
    `,[actor,limit]),
    pool.query(`
     SELECT 'task-due:'||t.id::text||':'||extract(epoch from t.due_at)::bigint::text AS notification_key,
       CASE WHEN t.due_at<now() THEN 'task_overdue' ELSE 'task_due_soon' END AS kind,
       t.due_at AS created_at,
       CASE WHEN t.due_at<now() THEN 'Просроченная задача' ELSE 'Скоро срок задачи' END AS title,
       t.title AS subject,
       CASE WHEN t.due_at<now() THEN 'Срок выполнения уже прошёл' ELSE 'Срок выполнения в ближайшие 24 часа' END AS message,
       t.id AS entity_id,'task' AS entity_type
     FROM key_tasks t
     WHERE t.status='open' AND t.due_at<now()+interval '24 hours'
       AND ($2::boolean=true OR t.assigned_to=$1::uuid)
     ORDER BY t.due_at ASC LIMIT $3
    `,[actor,manager,limit]),
    pool.query(`
     SELECT 'workflow:'||n.id::text AS notification_key,'workflow_notification' AS kind,
       n.created_at,'Автоматизация: '||w.name AS title,n.title AS subject,n.message,
       n.entity_id,n.entity_type
     FROM key_crm_workflow_notifications n
     JOIN key_crm_workflows w ON w.id=n.workflow_id
     WHERE n.recipient_id=$1::uuid AND n.created_at>=now()-interval '30 days'
     ORDER BY n.created_at DESC LIMIT $2
    `,[actor,limit]),
    pool.query(`
     SELECT 'meeting-invitation:'||e.id::text||':'||extract(epoch FROM x.added_at)::bigint::text AS notification_key,
       CASE x.response
         WHEN 'accepted' THEN 'meeting_invitation_accepted'
         WHEN 'declined' THEN 'meeting_invitation_declined'
         ELSE 'meeting_invitation'
       END AS kind,
       x.added_at AS created_at,
       CASE x.response
         WHEN 'accepted' THEN 'Участие во встрече подтверждено'
         WHEN 'declined' THEN 'Вы отказались от встречи'
         ELSE 'Приглашение на встречу'
       END AS title,
       concat_ws(' · ',NULLIF(c.name,''),e.title) AS subject,
       CASE x.response
         WHEN 'accepted' THEN 'Вы подтвердили участие в календарной встрече'
         WHEN 'declined' THEN 'Ваш отказ от участия сохранён'
         ELSE 'Вы приглашены на встречу. Откройте календарь, чтобы подтвердить участие'
       END AS message,
       e.id AS entity_id,'calendar_event' AS entity_type
     FROM key_calendar_event_attendees x
     JOIN key_calendar_events e ON e.id=x.event_id
     LEFT JOIN key_contacts c ON c.id=e.contact_id
     WHERE x.user_id=$1::uuid AND e.status='scheduled'
       AND x.added_at>=now()-interval '30 days'
     ORDER BY x.added_at DESC LIMIT $2
    `,[actor,limit]),
    pool.query(`
     SELECT notification_key,kind,created_at,title,subject,message,entity_id,entity_type
     FROM key_calendar_reminder_notifications
     WHERE actor_id=$1::uuid
     ORDER BY created_at DESC LIMIT $2
    `,[actor,limit]),
    pool.query(`
     SELECT
       'first-response:'||l.lead_id::text||':'||p.threshold_minutes::text||':'||
         extract(epoch FROM p.updated_at)::text AS notification_key,
       'first_response_sla' AS kind,
       l.received_at + (p.threshold_minutes * interval '1 minute') AS created_at,
       'Нет первого контакта по заявке' AS title,
       COALESCE(c.name,'') AS subject,
       'Не зафиксирован исходящий контакт. Прошло '||
         floor(extract(epoch FROM (now()-l.received_at))/60)::bigint::text||
         ' мин.' AS message,
       l.lead_id AS entity_id,'lead' AS entity_type
     FROM key_leads l
     JOIN key_crm_workflow_policies p
       ON p.policy_key='first_response' AND p.enabled=true
     LEFT JOIN key_contacts c ON c.id=l.contact_id
     WHERE l.responsible_user_id IS NOT NULL
       AND l.received_at < now()-(p.threshold_minutes * interval '1 minute')
       AND ($2::boolean=true OR l.responsible_user_id=$1::uuid)
       AND NOT EXISTS(
         SELECT 1 FROM key_interactions i
         WHERE i.lead_id=l.lead_id AND i.direction='outbound'
       )
     ORDER BY l.received_at ASC,l.lead_id ASC LIMIT $3
    `,[actor,manager,limit]),
    pool.query(`
     SELECT 'showing-awaiting-completion:'||e.id::text AS notification_key,
       'showing_awaiting_completion' AS kind,
       e.ends_at AS created_at,
       'Не завершён прошедший показ' AS title,
       concat_ws(' · ',NULLIF(c.name,''),e.title) AS subject,
       'Показ завершился по времени, но встреча ещё не завершена и результат не зафиксирован' AS message,
       e.id AS entity_id,'calendar_event' AS entity_type
     FROM key_calendar_events e
     LEFT JOIN key_contacts c ON c.id=e.contact_id
     WHERE e.event_purpose='showing' AND e.status='scheduled'
       AND e.ends_at<=now()
       AND ($2::boolean=true OR e.responsible_agent_id=$1::uuid)
     ORDER BY e.ends_at ASC,e.id LIMIT $3
    `,[actor,manager,limit]),
    pool.query(`
     SELECT 'showing-awaiting-attendance:'||e.id::text AS notification_key,
       'showing_awaiting_attendance' AS kind,
       e.ends_at AS created_at,
       'Не зафиксирован результат показа' AS title,
       concat_ws(' · ',NULLIF(c.name,''),e.title) AS subject,
       'Укажите: показ состоялся, клиент не пришёл или показ не состоялся по другой причине' AS message,
       e.id AS entity_id,'calendar_event' AS entity_type
     FROM key_calendar_events e
     LEFT JOIN key_contacts c ON c.id=e.contact_id
     WHERE e.event_purpose='showing' AND e.status='completed'
       AND e.attendance_result IS NULL
       AND ($2::boolean=true OR e.responsible_agent_id=$1::uuid)
     ORDER BY e.ends_at ASC,e.id LIMIT $3
    `,[actor,manager,limit]),
    pool.query(`
     SELECT 'showing-awaiting-follow-up:'||e.id::text AS notification_key,
       'showing_awaiting_follow_up' AS kind,
       e.ends_at AS created_at,
       'Нужно зафиксировать реакцию клиента' AS title,
       concat_ws(' · ',NULLIF(c.name,''),e.title) AS subject,
       'Показ состоялся. Зафиксируйте интерес клиента и следующую задачу' AS message,
       e.id AS entity_id,'calendar_event' AS entity_type
     FROM key_calendar_events e
     LEFT JOIN key_contacts c ON c.id=e.contact_id
     WHERE e.event_purpose='showing' AND e.status='completed'
       AND e.attendance_result='held'
       AND NOT EXISTS(
         SELECT 1 FROM key_interactions i WHERE i.calendar_event_id=e.id
       )
       AND ($2::boolean=true OR e.responsible_agent_id=$1::uuid)
     ORDER BY e.ends_at ASC,e.id LIMIT $3
    `,[actor,manager,limit]),
    pool.query(`
     SELECT 'showing-buyer-no-show-recontact:'||e.id::text AS notification_key,
       'showing_buyer_no_show_recontact' AS kind,
       e.ends_at AS created_at,
       'Нужно связаться с клиентом после неявки' AS title,
       concat_ws(' · ',NULLIF(c.name,''),e.title) AS subject,
       'Клиент не пришёл на показ. Создайте задачу повторного контакта и укажите срок' AS message,
       e.id AS entity_id,'calendar_event' AS entity_type
     FROM key_calendar_events e
     LEFT JOIN key_contacts c ON c.id=e.contact_id
     WHERE e.event_purpose='showing' AND e.status='completed'
       AND e.attendance_result='buyer_no_show'
       AND NOT EXISTS(
         SELECT 1 FROM key_tasks t WHERE t.calendar_event_id=e.id AND t.status <> 'cancelled'
       )
       AND ($2::boolean=true OR e.responsible_agent_id=$1::uuid)
     ORDER BY e.ends_at ASC,e.id LIMIT $3
    `,[actor,manager,limit]),
    pool.query('SELECT notification_key FROM key_notification_receipts WHERE actor_id=$1::uuid',[actor])
   ]);
   const items=[...assignments.rows,...taskChanges.rows,...taskReassignments.rows,...tasks.rows,...due.rows,...workflowNotifications.rows,...meetingInvitations.rows,...meetingReminders.rows,...firstResponse.rows,...showingCompletion.rows,...showingAttendance.rows,...showingFollowUp.rows,...showingNoShow.rows];
   if(manager&&operationsRepository){
    const overview=await operationsRepository.getManagerOverview(principal);
    const s=overview.signals||{};
    for(const [field,kind,title,message] of [
      ['overdue_tasks','manager_overdue','Просроченные задачи команды','Открытые задачи с истёкшим сроком'],
      ['unassigned_leads','manager_unassigned','Неназначенные заявки','Есть заявки без ответственного'],
      ['untouched_48h_leads','manager_inactive_leads','Заявки без контакта 48+ часов','Проверьте обработку входящих заявок']
    ])if(Number(s[field]||0)>0)items.push({notification_key:kind+':'+new Date().toISOString().slice(0,10),kind,created_at:overview.generatedAt,title,subject:String(s[field]),message,entity_id:null,entity_type:'operations'});
    if(agentKpiRepository){
     const rows=await agentKpiRepository.getPerformance(principal,{periodMonth:currentMonth()});
     for(const row of rows)for(const metric of row.metrics||[])if(isBehindPlan(metric.metric,metric.target,metric.actual)){
      const key='kpi-below:'+currentMonth()+':'+row.agent_id+':'+metric.metric;
      items.push({notification_key:key,kind:'kpi_below_target',created_at:overview.generatedAt,title:'Отклонение от плана KPI',subject:row.agent_name,message:metric.metric==='average_first_response_hours'?'Среднее время ответа: факт '+metric.actual+' ч, цель не более '+metric.target+' ч':'Темп ниже плана: факт '+metric.actual+', ориентир на сегодня '+(metric.target*Math.min(new Date().getUTCDate(),new Date(Date.UTC(new Date().getUTCFullYear(),new Date().getUTCMonth()+1,0)).getUTCDate())/new Date(Date.UTC(new Date().getUTCFullYear(),new Date().getUTCMonth()+1,0)).getUTCDate()).toFixed(1)+' из '+metric.target,entity_id:row.agent_id,entity_type:'agent'});
     }
    }
   }
   const read=new Set(receipts.rows.map(r=>r.notification_key));
   return items.map(x=>({...x,read:read.has(x.notification_key)}))
    .sort((a,b)=>new Date(b.created_at)-new Date(a.created_at))
    .slice(0,limit);
  },
  async markRead(principal,notificationKey){
   validate(principal);
   if(typeof notificationKey!=='string'||!notificationKey.trim()||notificationKey.length>240)throw invalid();
   const result=await pool.query(`
    INSERT INTO key_notification_receipts(actor_id,notification_key)
    VALUES($1::uuid,$2) ON CONFLICT(actor_id,notification_key)
    DO UPDATE SET read_at=EXCLUDED.read_at RETURNING notification_key,read_at
   `,[principal.userId,notificationKey]);
   return result.rows[0];
  }
 });
}
