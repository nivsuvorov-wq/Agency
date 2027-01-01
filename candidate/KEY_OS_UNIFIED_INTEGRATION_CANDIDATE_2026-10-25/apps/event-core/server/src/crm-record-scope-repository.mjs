import { compileFilterGroup } from './crm-filter-group-sql.mjs';
import { FILTER_GROUP_LIMITS, FILTER_GROUP_LOGICAL_OPERATORS, FILTER_GROUP_FILTER_OPERATORS } from './crm-filter-group.mjs';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { status: 403 });
const SORT_DIRECTIONS = new Set(['asc','desc']);
const FILTER_OPS = new Set(['eq','contains','empty','not_empty']);
const CUSTOM_FIELD_KEY = /^custom:[a-z][a-z0-9_]{1,62}$/;
const RELATED_SORT_FIELD = /^relation:([a-z][a-z0-9_]{1,62})\.([a-z][a-z0-9_]{1,62})$/;
const RELATED_SORT_OBJECTS = Object.freeze({
  contacts:{table:'key_contacts',id:'id',fields:{name:'name',created_at:'created_at'},scope:"EXISTS(SELECT 1 FROM key_leads sl JOIN key_contact_identity_roots lr ON lr.id=sl.contact_id WHERE lr.root_id=x.id AND sl.responsible_user_id=$1::uuid)",managerScope:'false'},
  tasks:{table:'key_tasks',id:'id',fields:{title:'title',description:'description',status:'status',priority:'priority',due_at:'due_at',created_at:'created_at'},scope:"(x.assigned_to=$1::uuid OR EXISTS(SELECT 1 FROM key_leads sl WHERE sl.lead_id=x.lead_id AND sl.responsible_user_id=$1::uuid))"},
  deals:{table:'key_deals',id:'id',fields:{booked_at:'booked_at',project_ref:'project_ref',property_ref:'property_ref',booking_agent_id:'booking_agent_id',created_at:'created_at'},scope:"EXISTS(SELECT 1 FROM key_leads sl WHERE sl.lead_id=x.lead_id AND sl.responsible_user_id=$1::uuid)"},
  interactions:{table:'key_interactions',id:'id',fields:{occurred_at:'occurred_at',channel:'channel',direction:'direction',outcome:'outcome'},scope:"EXISTS(SELECT 1 FROM key_leads sl WHERE sl.lead_id=x.lead_id AND sl.responsible_user_id=$1::uuid)"},
  leads:{table:'key_leads',id:'lead_id',fields:{source:'source',property:'property',interest:'interest',status:'status',received_at:'received_at',responsible_user_id:'responsible_user_id'},scope:"x.responsible_user_id=$1::uuid"}
});
const OBJECTS = Object.freeze({
  contacts: {
    id: 'id', order: 'created_at',
    select: "r.id,r.name,COALESCE(phone_points.display_values[1],'') AS phone,COALESCE(email_points.display_values[1],'') AS email,r.created_at,r.updated_at",
    from: 'key_contacts r JOIN key_contact_identity_roots roots ON roots.id=r.id AND roots.root_id=r.id',
    join: "LEFT JOIN key_contact_identity_point_values phone_points ON phone_points.contact_id=r.id AND phone_points.kind='phone' LEFT JOIN key_contact_identity_point_values email_points ON email_points.contact_id=r.id AND email_points.kind='email'",
    scope: 'EXISTS (SELECT 1 FROM key_leads l JOIN key_contact_identity_roots lr ON lr.id=l.contact_id WHERE lr.root_id=r.id AND l.responsible_user_id=$1::uuid)',
    managerScope: 'false'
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
  contacts: { name:'r.name', phone:'phone_points.display_values[1]', email:'email_points.display_values[1]', created_at:'r.created_at' },
  tasks: { title:'r.title', description:'r.description', status:'r.status', priority:'r.priority', due_at:'r.due_at', created_at:'r.created_at' },
  deals: { booked_at:'r.booked_at', project_ref:'r.project_ref', property_ref:'r.property_ref', booking_agent_id:'r.booking_agent_id', created_at:'r.created_at' },
  interactions: { occurred_at:'r.occurred_at', channel:'r.channel', direction:'r.direction', outcome:'r.outcome' }
});

// Public, immutable query metadata is derived from the exact native field map
// used by the SQL compiler. It describes capabilities, not authorization.
export const CRM_RECORD_QUERY_FIELDS = Object.freeze(Object.fromEntries(
  Object.entries(FIELD_COLUMNS).map(([objectKey, fields]) => [
    objectKey, Object.freeze(Object.keys(fields))
  ])
));

export const CRM_RECORD_QUERY_LIMITS = Object.freeze({
  maxLimit: 100,
  maxOffset: 10000,
  maxFilters: 8,
  maxSorts: 3,
  maxCustomColumns: 30,
  maxRelatedColumns: 30,
  maxFilterValueLength: 120
});

const CRM_RECORD_QUERY_NESTED_FILTER_GROUPS = Object.freeze({
  logicalOperators: FILTER_GROUP_LOGICAL_OPERATORS,
  filterOperators: FILTER_GROUP_FILTER_OPERATORS,
  limits: FILTER_GROUP_LIMITS
});

export const CRM_RECORD_QUERY_CAPABILITIES = Object.freeze(Object.fromEntries(
  Object.entries(CRM_RECORD_QUERY_FIELDS).map(([objectKey, fields]) => [
    objectKey,
    Object.freeze({
      fields: Object.freeze({
        columns: fields,
        filters: fields,
        sorts: fields,
        groupBy: fields
      }),
      filterModes: Object.freeze(['flat', 'nested']),
      flatFilterOperators: Object.freeze([...FILTER_OPS]),
      nestedFilterGroups: CRM_RECORD_QUERY_NESTED_FILTER_GROUPS,
      extensions: Object.freeze({
        customFields: Object.freeze({ columns: true, filters: true }),
        relatedFields: Object.freeze({ columns: true, filters: 'nested_only', sorts: true, groupBy: true })
      }),
      limits: CRM_RECORD_QUERY_LIMITS
    })
  ])
));
function relatedValueExpression(field, objectKey, principal, values) {
  const match=field.match(RELATED_SORT_FIELD);
  if(!match) return null;
  const [,relationKey,relatedField]=match;
  const relation=values.length+1; values.push(relationKey);
  const object=values.length+1; values.push(objectKey);
  const branches=Object.entries(RELATED_SORT_OBJECTS)
    .filter(([,spec])=>Object.hasOwn(spec.fields,relatedField))
    .map(([relatedKey,spec])=>{
      const visibility=principal.role==='manager'
        ? (spec.managerScope || "EXISTS(SELECT 1 FROM key_users u WHERE u.id=$1::uuid AND u.role='manager' AND u.active=true)")
        : spec.scope;
      const column='x.'+spec.fields[relatedField]+'::text';
      return "SELECT "+column+" AS related_value FROM key_record_relations rr "+
        "JOIN key_relation_metadata rm ON rm.id=rr.relation_metadata_id AND rm.is_active=true "+
        "JOIN key_object_metadata so ON so.id=rm.source_object_metadata_id AND so.is_active=true "+
        "JOIN key_object_metadata to2 ON to2.id=rm.target_object_metadata_id AND to2.is_active=true "+
        "JOIN "+spec.table+" x ON x."+spec.id+"=rr.target_record_id "+
        "WHERE rm.relation_key=$"+relation+" AND so.object_key=$"+object+
        " AND to2.object_key='"+relatedKey+"' AND rr.source_record_id=r."+OBJECTS[objectKey].id+" AND "+visibility+
        " UNION ALL SELECT "+column+" AS related_value FROM key_record_relations rr "+
        "JOIN key_relation_metadata rm ON rm.id=rr.relation_metadata_id AND rm.is_active=true "+
        "JOIN key_object_metadata so ON so.id=rm.source_object_metadata_id AND so.is_active=true "+
        "JOIN key_object_metadata to2 ON to2.id=rm.target_object_metadata_id AND to2.is_active=true "+
        "JOIN "+spec.table+" x ON x."+spec.id+"=rr.source_record_id "+
        "WHERE rm.relation_key=$"+relation+" AND to2.object_key=$"+object+
        " AND so.object_key='"+relatedKey+"' AND rr.target_record_id=r."+OBJECTS[objectKey].id+" AND "+visibility;
    });
  if(!branches.length) return 'NULL';
  return "(SELECT MIN(related_value) FROM ("+branches.join(' UNION ALL ')+") related_values)";
}
function isSupportedRelatedSortField(field) {
  const match=field.match(RELATED_SORT_FIELD);
  return Boolean(match && Object.values(RELATED_SORT_OBJECTS).filter(spec=>Object.hasOwn(spec.fields,match[2])).length===1);
}
function validate(principal) {
  if (!principal || principal.active !== true || !['agent','manager'].includes(principal.role) || !UUID.test(principal.userId || '')) throw denied();
}
const NATIVE_COLUMN_LABELS = Object.freeze({
  contacts:{name:'Имя контакта',phone:'Телефон',email:'Электронная почта',created_at:'Создан'},
  tasks:{title:'Название задачи',description:'Описание',status:'Статус',priority:'Приоритет',due_at:'Срок',created_at:'Создан'},
  deals:{booked_at:'Дата бронирования',project_ref:'Проект',property_ref:'Объект',booking_agent_id:'Агент бронирования',created_at:'Создан'},
  interactions:{occurred_at:'Дата активности',channel:'Канал',direction:'Направление',outcome:'Результат'}
});
const NATIVE_COLUMN_TYPES = Object.freeze({
  contacts:{name:'text',phone:'phone',email:'email',created_at:'datetime'},
  tasks:{title:'text',description:'long_text',status:'select',priority:'select',due_at:'datetime',created_at:'datetime'},
  deals:{booked_at:'datetime',project_ref:'text',property_ref:'text',booking_agent_id:'text',created_at:'datetime'},
  interactions:{occurred_at:'datetime',channel:'select',direction:'select',outcome:'select'}
});
const RELATED_COLUMN_LABELS = Object.freeze({
  contacts:{name:'Имя контакта',phone:'Телефон',email:'Электронная почта',created_at:'Создан'},
  tasks:{title:'Название задачи',description:'Описание',status:'Статус',priority:'Приоритет',due_at:'Срок',created_at:'Создан'},
  deals:{booked_at:'Дата бронирования',project_ref:'Проект',property_ref:'Объект',booking_agent_id:'Агент бронирования',created_at:'Создан'},
  interactions:{occurred_at:'Дата активности',channel:'Канал',direction:'Направление',outcome:'Результат'},
  leads:{source:'Источник',property:'Недвижимость',interest:'Интерес',status:'Статус',received_at:'Получен',responsible_user_id:'Ответственный'}
});
export function createCrmRecordScopeRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');
  return Object.freeze({
    async listAvailableColumns(principal, objectKey) {
      validate(principal);
      if (!OBJECTS[objectKey]) throw Object.assign(new Error('invalid_object_key'),{status:400});
      const native = Object.entries(FIELD_COLUMNS[objectKey]).map(([key])=>({
        key,label:NATIVE_COLUMN_LABELS[objectKey][key] || key,type:NATIVE_COLUMN_TYPES[objectKey][key] || 'text',
        kind:'native',sortable:true,groupable:true,filterable:true
      }));
      const customResult = await pool.query(`SELECT f.field_key,f.label,f.field_type
        FROM key_object_metadata o
        JOIN key_field_metadata f ON f.object_metadata_id=o.id AND f.is_active=true AND f.is_system=false AND f.field_type<>'relation'
        WHERE o.object_key=$1 AND o.is_active=true
          AND ($2::text <> 'agent' OR f.settings->>'agentVisible' IS DISTINCT FROM 'false')
          AND ($2::text <> 'manager' OR f.settings->>'managerVisible' IS DISTINCT FROM 'false')
        ORDER BY f.position,f.field_key`,[objectKey,principal.role]);
      const custom = customResult.rows.map(row=>({
        key:'custom:'+row.field_key,label:row.label,type:row.field_type,kind:'custom',
        sortable:true,groupable:true,filterable:true
      }));
      const relationResult = await pool.query(`SELECT rm.relation_key,rm.label,rm.inverse_label,
          so.object_key AS source_object_key,to2.object_key AS target_object_key,
          sf.is_active AS source_field_active,inf.is_active AS inverse_field_active
        FROM key_relation_metadata rm
        JOIN key_object_metadata so ON so.id=rm.source_object_metadata_id AND so.is_active=true
        JOIN key_object_metadata to2 ON to2.id=rm.target_object_metadata_id AND to2.is_active=true
        JOIN key_field_metadata sf ON sf.id=rm.source_field_metadata_id
        LEFT JOIN key_field_metadata inf ON inf.id=rm.inverse_field_metadata_id
        WHERE rm.is_active=true AND (so.object_key=$1 OR to2.object_key=$1)
        ORDER BY rm.relation_key`,[objectKey]);
      const related=[];
      for(const row of relationResult.rows){
        const forward=row.source_object_key===objectKey;
        const relatedObject=forward?row.target_object_key:row.source_object_key;
        const spec=RELATED_SORT_OBJECTS[relatedObject];
        if(!spec || (forward?row.source_field_active!==true:row.inverse_field_active===false)) continue;
        for(const [field] of Object.entries(spec.fields)){
          if(Object.values(RELATED_SORT_OBJECTS).filter(candidate=>Object.hasOwn(candidate.fields,field)).length!==1) continue;
          related.push({
            key:'relation:'+row.relation_key+'.'+field,
            label:(forward?row.label:(row.inverse_label || row.relation_key))+' · '+(RELATED_COLUMN_LABELS[relatedObject]?.[field] || field),
            type:field==='created_at'||field.endsWith('_at')?'datetime':
              ['status','priority','channel','direction','outcome'].includes(field)?'select':'text',
            kind:'relation',relationKey:row.relation_key,relatedObject,
            sortable:true,groupable:true,filterable:true,filterGroupFilterable:true,filterOperators:['eq','contains','empty','not_empty']
          });
        }
      }
      return {objectKey,columns:[...native,...custom,...related]};
    },
    async list(principal, objectKey, { limit=50, offset=0, filters=[], filterLogic='and', filterGroups=null, sorts=null, customColumns=[], relatedColumns=[], groupBy='none' }={}) {
      validate(principal);
      const spec=OBJECTS[objectKey], fields=FIELD_COLUMNS[objectKey];
      // Contact PII is available only through the dedicated manager collision-review workflow.
      // Reject before compiling filters or issuing any generic record query.
      if (objectKey === 'contacts' && principal.role === 'manager') throw denied();
      if (!spec || !fields || !Number.isInteger(limit) || limit<1 || limit>CRM_RECORD_QUERY_LIMITS.maxLimit || !Number.isInteger(offset) || offset<0 || offset>CRM_RECORD_QUERY_LIMITS.maxOffset || !Array.isArray(filters) || filters.length>CRM_RECORD_QUERY_LIMITS.maxFilters || !['and','or'].includes(filterLogic) || (filterGroups != null && (!filterGroups || typeof filterGroups !== 'object' || Array.isArray(filterGroups) || filters.length>0)) || !Array.isArray(customColumns) || customColumns.length>CRM_RECORD_QUERY_LIMITS.maxCustomColumns || customColumns.some(key=>!CUSTOM_FIELD_KEY.test(key)) || new Set(customColumns).size!==customColumns.length || !Array.isArray(relatedColumns) || relatedColumns.length>CRM_RECORD_QUERY_LIMITS.maxRelatedColumns || relatedColumns.some(key=>!isSupportedRelatedSortField(key)) || new Set(relatedColumns).size!==relatedColumns.length || !(groupBy==='none' || Object.hasOwn(fields,groupBy) || CUSTOM_FIELD_KEY.test(groupBy||'') || isSupportedRelatedSortField(groupBy||''))) throw Object.assign(new Error('invalid_record_query'),{status:400});
      const sortList=sorts == null ? [{field:spec.order,direction:'desc'}] : sorts;
      if (!Array.isArray(sortList) || !sortList.length || sortList.length>CRM_RECORD_QUERY_LIMITS.maxSorts || sortList.some(item=>!item || !(Object.hasOwn(fields,item.field) || CUSTOM_FIELD_KEY.test(item.field||'') || isSupportedRelatedSortField(item.field||'')) || !SORT_DIRECTIONS.has(item.direction)) || new Set(sortList.map(item=>item.field)).size!==sortList.length) throw Object.assign(new Error('invalid_record_sorts'),{status:400});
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
        if(!filter || !(Object.hasOwn(fields,filter.field) || CUSTOM_FIELD_KEY.test(filter.field||'')) || !FILTER_OPS.has(filter.op) || (filter.op!=='empty'&&filter.op!=='not_empty'&&(typeof filter.value!=='string'||filter.value.length>CRM_RECORD_QUERY_LIMITS.maxFilterValueLength))) throw Object.assign(new Error('invalid_record_filters'),{status:400});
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
        if(RELATED_SORT_FIELD.test(item.field)){const expression=relatedValueExpression(item.field,objectKey,principal,values);return expression+' '+item.direction.toUpperCase()+' NULLS LAST';}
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
      let relatedSelect='';
      if(relatedColumns.length){
        const entries=relatedColumns.map(key=>{
          values.push(key); const keyParam=dollar+values.length;
          const expression=relatedValueExpression(key,objectKey,principal,values);
          return keyParam+'::text,'+expression;
        });
        relatedSelect=",COALESCE(jsonb_build_object("+entries.join(',')+"),'{}'::jsonb) AS related_fields";
      }
      values.push(limit,offset);
      const sql='SELECT DISTINCT '+spec.select+customSelect+relatedSelect+' FROM '+spec.from+' '+spec.join+' WHERE '+where+' ORDER BY '+order.join(',')+' LIMIT '+dollar+(values.length-1)+' OFFSET '+dollar+values.length;
      const result=await pool.query(sql,values);
      const total=Number(countResult.rows[0]?.total_count||0);
      let groups=[];
      if(groupBy!=='none'){
        const groupValues=countValues.slice();let groupExpression;
        if(CUSTOM_FIELD_KEY.test(groupBy)){
          groupValues.push(groupBy.slice(7));const fieldParam=dollar+groupValues.length;groupValues.push(principal.role);const roleParam=dollar+groupValues.length;
          groupExpression="(SELECT v.value #>> '{}' FROM key_object_metadata o JOIN key_field_metadata f ON f.object_metadata_id=o.id AND f.is_active=true AND f.is_system=false JOIN key_custom_field_values v ON v.object_metadata_id=o.id AND v.field_metadata_id=f.id AND v.record_id=r."+spec.id+" WHERE o.object_key='"+objectKey+"' AND o.is_active=true AND f.field_key="+fieldParam+" AND ("+roleParam+" <> 'agent' OR f.settings->>'agentVisible' IS DISTINCT FROM 'false') AND ("+roleParam+" <> 'manager' OR f.settings->>'managerVisible' IS DISTINCT FROM 'false') LIMIT 1)";
        } else if(RELATED_SORT_FIELD.test(groupBy)){groupExpression=relatedValueExpression(groupBy,objectKey,principal,groupValues);}
        else groupExpression=fields[groupBy]+"::text";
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
        JOIN key_contact_identity_roots roots ON roots.id=l.contact_id
        WHERE roots.root_id=$1::uuid AND ${scope}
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
