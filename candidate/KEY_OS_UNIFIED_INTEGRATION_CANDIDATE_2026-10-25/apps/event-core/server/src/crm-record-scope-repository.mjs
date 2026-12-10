import { compileFilterGroup } from './crm-filter-group-sql.mjs';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { status: 403 });
const SORT_DIRECTIONS = new Set(['asc','desc']);
const FILTER_OPS = new Set(['eq','contains','empty','not_empty']);
const CUSTOM_FIELD_KEY = /^custom:[a-z][a-z0-9_]{1,62}$/;
const OBJECTS = Object.freeze({
  contacts: {
    id: 'id', order: 'created_at',
    select: 'r.id,r.name,r.phone,r.email,r.created_at,r.updated_at',
    from: 'key_contacts r',
    join: '',
    scope: 'EXISTS (SELECT 1 FROM key_leads l WHERE l.contact_id=r.id AND l.responsible_user_id=$1::uuid)',
    managerScope: 'EXISTS (SELECT 1 FROM key_users u WHERE u.id=$1::uuid AND u.role=\'manager\' AND u.active=true)'
  },
  tasks: {
    id: 'id', order: 'created_at',
    select: 'r.id,r.contact_id,r.lead_id,r.interaction_id,r.title,r.description,r.assigned_to,r.created_by,r.due_at,r.priority,r.status,r.created_at,r.updated_at',
    from: 'key_tasks r',
    join: 'LEFT JOIN key_leads l ON l.lead_id=r.lead_id',
    scope: '(r.assigned_to=$1::uuid OR l.responsible_user_id=$1::uuid)',
    managerScope: 'EXISTS (SELECT 1 FROM key_users u WHERE u.id=$1::uuid AND u.role=\'manager\' AND u.active=true)'
  },
  interactions: {
    id: 'id', order: 'occurred_at',
    select: 'r.id,r.contact_id,r.lead_id,r.actor_id,r.channel,r.direction,r.outcome,r.notes,r.occurred_at,r.created_at',
    from: 'key_interactions r',
    join: 'JOIN key_leads l ON l.lead_id=r.lead_id',
    scope: 'l.responsible_user_id=$1::uuid',
    managerScope: 'EXISTS (SELECT 1 FROM key_users u WHERE u.id=$1::uuid AND u.role=\'manager\' AND u.active=true)'
  },
  deals: {
    id: 'id', order: 'booked_at',
    select: 'r.id,r.lead_id,r.booked_at,r.project_ref,r.property_ref,r.booking_agent_id,r.created_at',
    from: 'key_deals r',
    join: 'JOIN key_leads l ON l.lead_id=r.lead_id',
    scope: 'l.responsible_user_id=$1::uuid',
    managerScope: 'EXISTS (SELECT 1 FROM key_users u WHERE u.id=$1::uuid AND u.role=\'manager\' AND u.active=true)'
  }
});
const FIELD_COLUMNS = Object.freeze({
  contacts: { name:'r.name', phone:'r.phone', email:'r.email', created_at:'r.created_at' },
  tasks: { title:'r.title', description:'r.description', status:'r.status', priority:'r.priority', due_at:'r.due_at', created_at:'r.created_at' },
  deals: { booked_at:'r.booked_at', project_ref:'r.project_ref', property_ref:'r.property_ref', booking_agent_id:'r.booking_agent_id', created_at:'r.created_at' },
  interactions: { occurred_at:'r.occurred_at', channel:'r.channel', direction:'r.direction', outcome:'r.outcome' }
});
function validate(principal) {
  if (!principal || principal.active !== true || !['agent','manager'].includes(principal.role) || !UUID.test(principal.userId || '')) throw denied();
}
export function createCrmRecordScopeRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');
  return Object.freeze({
    async list(principal, objectKey, { limit=50, offset=0, filters=[], filterLogic='and', filterGroups=null, sorts=null, customColumns=[], groupBy='none' }={}) {
      validate(principal);
      const spec=OBJECTS[objectKey], fields=FIELD_COLUMNS[objectKey];
      if (!spec || !fields || !Number.isInteger(limit) || limit<1 || limit>100 || !Number.isInteger(offset) || offset<0 || offset>10000 || !Array.isArray(filters) || filters.length>8 || !['and','or'].includes(filterLogic) || (filterGroups != null && (!filterGroups || typeof filterGroups !== 'object' || Array.isArray(filterGroups) || filters.length>0)) || !Array.isArray(customColumns) || customColumns.length>30 || customColumns.some(key=>!CUSTOM_FIELD_KEY.test(key)) || new Set(customColumns).size!==customColumns.length || !(groupBy==='none' || Object.hasOwn(fields,groupBy) || CUSTOM_FIELD_KEY.test(groupBy||''))) throw Object.assign(new Error('invalid_record_query'),{status:400});
      const sortList=sorts == null ? [{field:spec.order,direction:'desc'}] : sorts;
      if (!Array.isArray(sortList) || !sortList.length || sortList.length>3 || sortList.some(item=>!item || !(Object.hasOwn(fields,item.field) || CUSTOM_FIELD_KEY.test(item.field||'')) || !SORT_DIRECTIONS.has(item.direction)) || new Set(sortList.map(item=>item.field)).size!==sortList.length) throw Object.assign(new Error('invalid_record_sorts'),{status:400});
      const dollar=String.fromCharCode(36);
      const values=[principal.userId], clauses=[principal.role==='manager'?spec.managerScope:spec.scope];
      if (filterGroups != null) {
        const compiled = compileFilterGroup(filterGroups, {
          fields, objectKey, recordIdExpression: 'r.' + spec.id, role: principal.role, values
        });
        values.splice(0, values.length, ...compiled.values);
        clauses.push(compiled.sql);
      }
      for(const filter of (filterGroups == null ? filters : [])){
        if(!filter || !(Object.hasOwn(fields,filter.field) || CUSTOM_FIELD_KEY.test(filter.field||'')) || !FILTER_OPS.has(filter.op) || (filter.op!=='empty'&&filter.op!=='not_empty'&&(typeof filter.value!=='string'||filter.value.length>120))) throw Object.assign(new Error('invalid_record_filters'),{status:400});
        if(CUSTOM_FIELD_KEY.test(filter.field)){
          const fieldKey=filter.field.slice(7);values.push(fieldKey);const fieldParam=dollar+values.length;
          values.push(principal.role);const roleParam=dollar+values.length;
          const visible="("+roleParam+" <> 'agent' OR f.settings->>'agentVisible' IS DISTINCT FROM 'false') AND ("+roleParam+" <> 'manager' OR f.settings->>'managerVisible' IS DISTINCT FROM 'false')";
          const exists="EXISTS (SELECT 1 FROM key_object_metadata o JOIN key_field_metadata f ON f.object_metadata_id=o.id AND f.is_active=true AND f.is_system=false JOIN key_custom_field_values v ON v.object_metadata_id=o.id AND v.field_metadata_id=f.id AND v.record_id=r."+spec.id+" WHERE o.object_key='"+objectKey+"' AND o.is_active=true AND f.field_key="+fieldParam+" AND "+visible;
          if(filter.op==='empty') clauses.push('NOT '+exists+')');
          else if(filter.op==='not_empty') clauses.push(exists+')');
          else {values.push(filter.op==='contains'?'%'+filter.value+'%':filter.value);const valueParam=dollar+values.length;clauses.push(exists+' AND '+(filter.op==='contains'?"v.value #>> '{}' ILIKE "+valueParam:"v.value #>> '{}' = "+valueParam)+')');}
        } else {
          const column=fields[filter.field];
          if(filter.op==='empty'||filter.op==='not_empty') clauses.push("NULLIF(BTRIM("+column+"::text),'') IS "+(filter.op==='empty'?'':'NOT ')+'NULL');
          else { values.push(filter.value); const param=dollar+values.length; clauses.push(filter.op==='eq'?column+'::text='+param:"COALESCE("+column+"::text,'') ILIKE '%' || "+param+" || '%'"); }
        }
      }
      const baseWhere=clauses[0], filterClauses=clauses.slice(1);
      const where=filterClauses.length?baseWhere+' AND ('+filterClauses.join(filterLogic==='or'?' OR ':' AND ')+')':baseWhere;
      const countValues=values.slice();
      const order=sortList.map(item=>{
        if(!CUSTOM_FIELD_KEY.test(item.field))return fields[item.field]+' '+item.direction.toUpperCase()+' NULLS LAST';
        values.push(item.field.slice(7));const fieldParam=dollar+values.length;values.push(principal.role);const roleParam=dollar+values.length;
        return "(SELECT v.value #>> '{}' FROM key_object_metadata o JOIN key_field_metadata f ON f.object_metadata_id=o.id AND f.is_active=true AND f.is_system=false JOIN key_custom_field_values v ON v.object_metadata_id=o.id AND v.field_metadata_id=f.id AND v.record_id=r."+spec.id+" WHERE o.object_key='"+objectKey+"' AND o.is_active=true AND f.field_key="+fieldParam+" AND ("+roleParam+" <> 'agent' OR f.settings->>'agentVisible' IS DISTINCT FROM 'false') AND ("+roleParam+" <> 'manager' OR f.settings->>'managerVisible' IS DISTINCT FROM 'false') LIMIT 1) "+item.direction.toUpperCase()+" NULLS LAST";
      });
      order.push('r.'+spec.id+' DESC');
      const countSql='SELECT COUNT(DISTINCT r.'+spec.id+')::integer AS total_count FROM '+spec.from+' '+spec.join+' WHERE '+where;
      const countResult=await pool.query(countSql,countValues);
      let customSelect='';
      if(customColumns.length){
        values.push(customColumns.map(key=>key.slice(7)));const keysParam=dollar+values.length;
        values.push(principal.role);const roleParam=dollar+values.length;
        customSelect=",COALESCE((SELECT jsonb_object_agg(f.field_key,v.value #>> '{}') FROM key_object_metadata o JOIN key_field_metadata f ON f.object_metadata_id=o.id AND f.is_active=true AND f.is_system=false JOIN key_custom_field_values v ON v.object_metadata_id=o.id AND v.field_metadata_id=f.id AND v.record_id=r."+spec.id+" WHERE o.object_key='"+objectKey+"' AND o.is_active=true AND f.field_key=ANY("+keysParam+"::text[]) AND ("+roleParam+" <> 'agent' OR f.settings->>'agentVisible' IS DISTINCT FROM 'false') AND ("+roleParam+" <> 'manager' OR f.settings->>'managerVisible' IS DISTINCT FROM 'false')),'{}'::jsonb) AS custom_fields";
      }
      values.push(limit,offset);
      const sql='SELECT DISTINCT '+spec.select+customSelect+' FROM '+spec.from+' '+spec.join+' WHERE '+where+' ORDER BY '+order.join(',')+' LIMIT '+dollar+(values.length-1)+' OFFSET '+dollar+values.length;
      const result=await pool.query(sql,values);
      const total=Number(countResult.rows[0]?.total_count||0);
      let groups=[];
      if(groupBy!=='none'){
        const groupValues=countValues.slice();let groupExpression;
        if(CUSTOM_FIELD_KEY.test(groupBy)){
          groupValues.push(groupBy.slice(7));const fieldParam=dollar+groupValues.length;groupValues.push(principal.role);const roleParam=dollar+groupValues.length;
          groupExpression="(SELECT v.value #>> '{}' FROM key_object_metadata o JOIN key_field_metadata f ON f.object_metadata_id=o.id AND f.is_active=true AND f.is_system=false JOIN key_custom_field_values v ON v.object_metadata_id=o.id AND v.field_metadata_id=f.id AND v.record_id=r."+spec.id+" WHERE o.object_key='"+objectKey+"' AND o.is_active=true AND f.field_key="+fieldParam+" AND ("+roleParam+" <> 'agent' OR f.settings->>'agentVisible' IS DISTINCT FROM 'false') AND ("+roleParam+" <> 'manager' OR f.settings->>'managerVisible' IS DISTINCT FROM 'false') LIMIT 1)";
        } else groupExpression=fields[groupBy]+"::text";
        const grouped=await pool.query("SELECT COALESCE(NULLIF(BTRIM("+groupExpression+"::text),''),'Без значения') AS group_key,COUNT(DISTINCT r."+spec.id+")::integer AS group_count FROM "+spec.from+" "+spec.join+" WHERE "+where+" GROUP BY 1 ORDER BY 1 ASC",groupValues);
        groups=grouped.rows.map(row=>({key:String(row.group_key),label:String(row.group_key),count:Number(row.group_count)}));
      }
      return {items:result.rows,total,groups};
    },
    async listContactLeads(principal, contactId) {
      validate(principal);
      if (!UUID.test(contactId || '')) throw Object.assign(new Error('invalid_record_reference'),{status:400});
      const scope = principal.role === 'manager'
        ? "EXISTS (SELECT 1 FROM key_users u WHERE u.id=$2::uuid AND u.role='manager' AND u.active=true)"
        : 'l.responsible_user_id=$2::uuid';
      const result = await pool.query(`SELECT l.lead_id,l.contact_id,l.received_at,l.source,l.property,l.interest,l.status,l.responsible_user_id
        FROM key_leads l
        JOIN key_contacts c ON c.id=l.contact_id
        WHERE c.id=$1::uuid AND ${scope}
        ORDER BY l.received_at DESC,l.lead_id DESC LIMIT 100`,[contactId,principal.userId]);
      return result.rows;
    },
    async get(principal, objectKey, recordId) {
      validate(principal);
      const spec=OBJECTS[objectKey];
      if (!spec || !UUID.test(recordId || '')) throw Object.assign(new Error('invalid_record_reference'),{status:400});
      const scope=principal.role==='manager'?spec.managerScope:spec.scope;
      const result=await pool.query(`SELECT DISTINCT ${spec.select} FROM ${spec.from} ${spec.join}
        WHERE r.${spec.id}=$2::uuid AND ${scope} LIMIT 1`,[principal.userId,recordId]);
      return result.rows[0] ?? null;
    }
  });
}
+values.length; clauses.push(filter.op==='eq'?`${column}::text=${param}`:`COALESCE(${column}::text,'') ILIKE '%' || ${param} || '%'`); }
      }
      const baseWhere=clauses[0], filterClauses=clauses.slice(1);
      const where=filterClauses.length?`${baseWhere} AND (${filterClauses.join(filterLogic==='or'?' OR ':' AND ')})`:baseWhere;
      const order=sortList.map(item=>`${fields[item.field]} ${item.direction.toUpperCase()} NULLS LAST`);
      order.push(`r.${spec.id} DESC`);
      values.push(limit,offset);
      const result=await pool.query(`SELECT DISTINCT ${spec.select},COUNT(*) OVER()::integer AS total_count FROM ${spec.from} ${spec.join}
        WHERE ${where} ORDER BY ${order.join(',')} LIMIT ${values.length-1} OFFSET ${values.length}`,
        values);
      const total=Number(result.rows[0]?.total_count||0);
      return {items:result.rows.map(({total_count,...item})=>item),total};
    },
    async listContactLeads(principal, contactId) {
      validate(principal);
      if (!UUID.test(contactId || '')) throw Object.assign(new Error('invalid_record_reference'),{status:400});
      const scope = principal.role === 'manager'
        ? "EXISTS (SELECT 1 FROM key_users u WHERE u.id=$2::uuid AND u.role='manager' AND u.active=true)"
        : 'l.responsible_user_id=$2::uuid';
      const result = await pool.query(`SELECT l.lead_id,l.contact_id,l.received_at,l.source,l.property,l.interest,l.status,l.responsible_user_id
        FROM key_leads l
        JOIN key_contacts c ON c.id=l.contact_id
        WHERE c.id=$1::uuid AND ${scope}
        ORDER BY l.received_at DESC,l.lead_id DESC LIMIT 100`,[contactId,principal.userId]);
      return result.rows;
    },
    async get(principal, objectKey, recordId) {
      validate(principal);
      const spec=OBJECTS[objectKey];
      if (!spec || !UUID.test(recordId || '')) throw Object.assign(new Error('invalid_record_reference'),{status:400});
      const scope=principal.role==='manager'?spec.managerScope:spec.scope;
      const result=await pool.query(`SELECT DISTINCT ${spec.select} FROM ${spec.from} ${spec.join}
        WHERE r.${spec.id}=$2::uuid AND ${scope} LIMIT 1`,[principal.userId,recordId]);
      return result.rows[0] ?? null;
    }
  });
}
+(values.length-1), offsetParam='
        values);
      const total=Number(result.rows[0]?.total_count||0);
      return {items:result.rows.map(({total_count,...item})=>item),total};
    },
    async listContactLeads(principal, contactId) {
      validate(principal);
      if (!UUID.test(contactId || '')) throw Object.assign(new Error('invalid_record_reference'),{status:400});
      const scope = principal.role === 'manager'
        ? "EXISTS (SELECT 1 FROM key_users u WHERE u.id=$2::uuid AND u.role='manager' AND u.active=true)"
        : 'l.responsible_user_id=$2::uuid';
      const result = await pool.query(`SELECT l.lead_id,l.contact_id,l.received_at,l.source,l.property,l.interest,l.status,l.responsible_user_id
        FROM key_leads l
        JOIN key_contacts c ON c.id=l.contact_id
        WHERE c.id=$1::uuid AND ${scope}
        ORDER BY l.received_at DESC,l.lead_id DESC LIMIT 100`,[contactId,principal.userId]);
      return result.rows;
    },
    async get(principal, objectKey, recordId) {
      validate(principal);
      const spec=OBJECTS[objectKey];
      if (!spec || !UUID.test(recordId || '')) throw Object.assign(new Error('invalid_record_reference'),{status:400});
      const scope=principal.role==='manager'?spec.managerScope:spec.scope;
      const result=await pool.query(`SELECT DISTINCT ${spec.select} FROM ${spec.from} ${spec.join}
        WHERE r.${spec.id}=$2::uuid AND ${scope} LIMIT 1`,[principal.userId,recordId]);
      return result.rows[0] ?? null;
    }
  });
}
+values.length; clauses.push(filter.op==='eq'?`${column}::text=${param}`:`COALESCE(${column}::text,'') ILIKE '%' || ${param} || '%'`); }
      }
      const baseWhere=clauses[0], filterClauses=clauses.slice(1);
      const where=filterClauses.length?`${baseWhere} AND (${filterClauses.join(filterLogic==='or'?' OR ':' AND ')})`:baseWhere;
      const order=sortList.map(item=>`${fields[item.field]} ${item.direction.toUpperCase()} NULLS LAST`);
      order.push(`r.${spec.id} DESC`);
      values.push(limit,offset);
      const result=await pool.query(`SELECT DISTINCT ${spec.select},COUNT(*) OVER()::integer AS total_count FROM ${spec.from} ${spec.join}
        WHERE ${where} ORDER BY ${order.join(',')} LIMIT ${values.length-1} OFFSET ${values.length}`,
        values);
      const total=Number(result.rows[0]?.total_count||0);
      return {items:result.rows.map(({total_count,...item})=>item),total};
    },
    async listContactLeads(principal, contactId) {
      validate(principal);
      if (!UUID.test(contactId || '')) throw Object.assign(new Error('invalid_record_reference'),{status:400});
      const scope = principal.role === 'manager'
        ? "EXISTS (SELECT 1 FROM key_users u WHERE u.id=$2::uuid AND u.role='manager' AND u.active=true)"
        : 'l.responsible_user_id=$2::uuid';
      const result = await pool.query(`SELECT l.lead_id,l.contact_id,l.received_at,l.source,l.property,l.interest,l.status,l.responsible_user_id
        FROM key_leads l
        JOIN key_contacts c ON c.id=l.contact_id
        WHERE c.id=$1::uuid AND ${scope}
        ORDER BY l.received_at DESC,l.lead_id DESC LIMIT 100`,[contactId,principal.userId]);
      return result.rows;
    },
    async get(principal, objectKey, recordId) {
      validate(principal);
      const spec=OBJECTS[objectKey];
      if (!spec || !UUID.test(recordId || '')) throw Object.assign(new Error('invalid_record_reference'),{status:400});
      const scope=principal.role==='manager'?spec.managerScope:spec.scope;
      const result=await pool.query(`SELECT DISTINCT ${spec.select} FROM ${spec.from} ${spec.join}
        WHERE r.${spec.id}=$2::uuid AND ${scope} LIMIT 1`,[principal.userId,recordId]);
      return result.rows[0] ?? null;
    }
  });
}
+values.length;
      const result=await pool.query(`SELECT DISTINCT ${spec.select},COUNT(*) OVER()::integer AS total_count FROM ${spec.from} ${spec.join}
        WHERE ${where} ORDER BY ${order.join(',')} LIMIT ${limitParam} OFFSET ${offsetParam}`,
        values);
      const total=Number(result.rows[0]?.total_count||0);
      return {items:result.rows.map(({total_count,...item})=>item),total};
    },
    async listContactLeads(principal, contactId) {
      validate(principal);
      if (!UUID.test(contactId || '')) throw Object.assign(new Error('invalid_record_reference'),{status:400});
      const scope = principal.role === 'manager'
        ? "EXISTS (SELECT 1 FROM key_users u WHERE u.id=$2::uuid AND u.role='manager' AND u.active=true)"
        : 'l.responsible_user_id=$2::uuid';
      const result = await pool.query(`SELECT l.lead_id,l.contact_id,l.received_at,l.source,l.property,l.interest,l.status,l.responsible_user_id
        FROM key_leads l
        JOIN key_contacts c ON c.id=l.contact_id
        WHERE c.id=$1::uuid AND ${scope}
        ORDER BY l.received_at DESC,l.lead_id DESC LIMIT 100`,[contactId,principal.userId]);
      return result.rows;
    },
    async get(principal, objectKey, recordId) {
      validate(principal);
      const spec=OBJECTS[objectKey];
      if (!spec || !UUID.test(recordId || '')) throw Object.assign(new Error('invalid_record_reference'),{status:400});
      const scope=principal.role==='manager'?spec.managerScope:spec.scope;
      const result=await pool.query(`SELECT DISTINCT ${spec.select} FROM ${spec.from} ${spec.join}
        WHERE r.${spec.id}=$2::uuid AND ${scope} LIMIT 1`,[principal.userId,recordId]);
      return result.rows[0] ?? null;
    }
  });
}
+values.length; clauses.push(filter.op==='eq'?`${column}::text=${param}`:`COALESCE(${column}::text,'') ILIKE '%' || ${param} || '%'`); }
      }
      const baseWhere=clauses[0], filterClauses=clauses.slice(1);
      const where=filterClauses.length?`${baseWhere} AND (${filterClauses.join(filterLogic==='or'?' OR ':' AND ')})`:baseWhere;
      const order=sortList.map(item=>`${fields[item.field]} ${item.direction.toUpperCase()} NULLS LAST`);
      order.push(`r.${spec.id} DESC`);
      values.push(limit,offset);
      const result=await pool.query(`SELECT DISTINCT ${spec.select},COUNT(*) OVER()::integer AS total_count FROM ${spec.from} ${spec.join}
        WHERE ${where} ORDER BY ${order.join(',')} LIMIT ${values.length-1} OFFSET ${values.length}`,
        values);
      const total=Number(result.rows[0]?.total_count||0);
      return {items:result.rows.map(({total_count,...item})=>item),total};
    },
    async listContactLeads(principal, contactId) {
      validate(principal);
      if (!UUID.test(contactId || '')) throw Object.assign(new Error('invalid_record_reference'),{status:400});
      const scope = principal.role === 'manager'
        ? "EXISTS (SELECT 1 FROM key_users u WHERE u.id=$2::uuid AND u.role='manager' AND u.active=true)"
        : 'l.responsible_user_id=$2::uuid';
      const result = await pool.query(`SELECT l.lead_id,l.contact_id,l.received_at,l.source,l.property,l.interest,l.status,l.responsible_user_id
        FROM key_leads l
        JOIN key_contacts c ON c.id=l.contact_id
        WHERE c.id=$1::uuid AND ${scope}
        ORDER BY l.received_at DESC,l.lead_id DESC LIMIT 100`,[contactId,principal.userId]);
      return result.rows;
    },
    async get(principal, objectKey, recordId) {
      validate(principal);
      const spec=OBJECTS[objectKey];
      if (!spec || !UUID.test(recordId || '')) throw Object.assign(new Error('invalid_record_reference'),{status:400});
      const scope=principal.role==='manager'?spec.managerScope:spec.scope;
      const result=await pool.query(`SELECT DISTINCT ${spec.select} FROM ${spec.from} ${spec.join}
        WHERE r.${spec.id}=$2::uuid AND ${scope} LIMIT 1`,[principal.userId,recordId]);
      return result.rows[0] ?? null;
    }
  });
}
