const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code),{status:422});
const text=(value,field,max,{required=false}={})=>{
  if(value==null&&!required)return '';
  if(typeof value!=='string'||value.trim().length>max||(required&&!value.trim()))throw invalid('invalid_'+field);
  return value.trim();
};
const date=(value)=>{
  if(value==null||value==='')return null;
  const parsed=new Date(value);
  if(Number.isNaN(parsed.getTime()))throw invalid('invalid_due_at');
  return parsed.toISOString();
};
const priorities=new Set(['low','normal','high','urgent']);
function manager(principal){
  if(!principal||principal.active!==true||principal.role!=='manager'||!UUID.test(principal.userId||''))throw denied();
}
export function createCrmRecordCommandRepository(pool){
  if(!pool||typeof pool.connect!=='function')throw new TypeError('transaction_capable_pool_required');
  async function audit(client,actorId,type,entityType,entityId,before,after,requestId){
    await client.query(`INSERT INTO key_audit_events(actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
      VALUES($1::uuid,$2,$3,$4::uuid,$5::jsonb,$6::jsonb,$7,now())`,
      [actorId,type,entityType,entityId,JSON.stringify(before),JSON.stringify(after),requestId]);
  }
  return Object.freeze({
    async createTask(principal,input){
      manager(principal);
      if(!input||typeof input!=='object'||Array.isArray(input))throw invalid('invalid_task_payload');
      const leadId=input.leadId, assignedTo=input.assignedTo||principal.userId;
      if(!UUID.test(leadId||'')||!UUID.test(assignedTo||''))throw invalid('invalid_task_reference');
      const title=text(input.title,'title',200,{required:true});
      const description=text(input.description,'description',2000);
      const dueAt=date(input.dueAt);
      const priority=input.priority||'normal';
      if(!priorities.has(priority))throw invalid('invalid_priority');
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const lead=await client.query('SELECT lead_id,contact_id FROM key_leads WHERE lead_id=$1::uuid FOR SHARE',[leadId]);
        if(!lead.rowCount)throw Object.assign(new Error('not_found'),{status:404});
        const assignee=await client.query("SELECT id FROM key_users WHERE id=$1::uuid AND active=true AND role='agent'",[assignedTo]);
        if(!assignee.rowCount)throw invalid('invalid_task_assignee');
        const inserted=await client.query(`INSERT INTO key_tasks(contact_id,lead_id,title,description,assigned_to,created_by,due_at,priority)
          VALUES($1::uuid,$2::uuid,$3,$4,$5::uuid,$6::uuid,$7::timestamptz,$8)
          RETURNING id,contact_id,lead_id,title,description,assigned_to,created_by,due_at,priority,status,created_at,updated_at`,
          [lead.rows[0].contact_id,leadId,title,description,assignedTo,principal.userId,dueAt,priority]);
        const item=inserted.rows[0];
        await audit(client,principal.userId,'task.created','task',item.id,{},{
          leadId,contactId:item.contact_id,assignedTo,dueAt,priority,status:item.status
        },input.requestId||'');
        await client.query('COMMIT');
        return item;
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
      finally{client.release();}
    },
    async updateTaskDetails(principal,taskId,input){
      manager(principal);
      if(!UUID.test(taskId||'')||!input||typeof input!=='object'||Array.isArray(input))throw invalid('invalid_task_payload');
      const allowed=['title','description','dueAt','priority','assignedTo'];
      const keys=Object.keys(input).filter(key=>key!=='requestId');
      if(!keys.length||keys.some(key=>!allowed.includes(key)))throw invalid('invalid_task_fields');
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const current=await client.query(`SELECT t.id,t.title,t.description,t.due_at,t.priority,t.assigned_to,t.status,t.lead_id,t.contact_id
          FROM key_tasks t JOIN key_leads l ON l.lead_id=t.lead_id WHERE t.id=$1::uuid FOR UPDATE OF t`,[taskId]);
        if(!current.rowCount)throw Object.assign(new Error('not_found'),{status:404});
        const before=current.rows[0],values=[taskId],sets=[];
        for(const key of keys){
          let value;
          if(key==='title')value=text(input[key],'title',200,{required:true});
          if(key==='description')value=text(input[key],'description',2000);
          if(key==='dueAt')value=date(input[key]);
          if(key==='priority'){value=input[key];if(!priorities.has(value))throw invalid('invalid_priority');}
          if(key==='assignedTo'){
            value=input[key];if(!UUID.test(value||''))throw invalid('invalid_task_assignee');
            const assignee=await client.query("SELECT id FROM key_users WHERE id=$1::uuid AND active=true AND role='agent'",[value]);
            if(!assignee.rowCount)throw invalid('invalid_task_assignee');
          }
          values.push(value);
          sets.push((key==='dueAt'?'due_at':key==='assignedTo'?'assigned_to':key)+'=$'+(values.length)+(key==='assignedTo'?'::uuid':key==='dueAt'?'::timestamptz':''));
        }
        sets.push('updated_at=now()');
        const updated=await client.query(`UPDATE key_tasks SET ${sets.join(',')} WHERE id=$1::uuid
          RETURNING id,contact_id,lead_id,title,description,assigned_to,created_by,due_at,priority,status,created_at,updated_at`,values);
        await audit(client,principal.userId,'task.details_updated','task',taskId,
          {title:before.title,description:before.description,dueAt:before.due_at,priority:before.priority,assignedTo:before.assigned_to},
          {changedFields:keys},input.requestId||'');
        await client.query('COMMIT');
        return updated.rows[0];
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
      finally{client.release();}
    },
    async updateContactDetails(principal,contactId,input){
      manager(principal);
      if(!UUID.test(contactId||'')||!input||typeof input!=='object'||Array.isArray(input))throw invalid('invalid_contact_payload');
      const allowed=['name','phone','email'],keys=Object.keys(input).filter(key=>key!=='requestId');
      if(!keys.length||keys.some(key=>!allowed.includes(key)))throw invalid('invalid_contact_fields');
      const client=await pool.connect();
      try{
        await client.query('BEGIN');
        const current=await client.query('SELECT id,name,phone,email FROM key_contacts WHERE id=$1::uuid FOR UPDATE',[contactId]);
        if(!current.rowCount)throw Object.assign(new Error('not_found'),{status:404});
        const before=current.rows[0],values=[contactId],sets=[];
        for(const key of keys){
          const value=text(input[key],key,key==='name'?120:key==='phone'?40:160,{required:key==='name'});
          if(key==='email'&&value&&!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value))throw invalid('invalid_email');
          values.push(value);sets.push(key+'=$'+values.length);
        }
        sets.push('updated_at=now()');
        const updated=await client.query(`UPDATE key_contacts SET ${sets.join(',')} WHERE id=$1::uuid
          RETURNING id,name,phone,email,created_at,updated_at`,values);
        await audit(client,principal.userId,'contact.details_updated','contact',contactId,
          Object.fromEntries(keys.map(key=>[key,before[key]])),{changedFields:keys},input.requestId||'');
        await client.query('COMMIT');
        return updated.rows[0];
      }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}
      finally{client.release();}
    }
  });
}
