import { normalizeFilterGroup } from './crm-filter-group.mjs';

const CUSTOM_FIELD_KEY = /^custom:[a-z][a-z0-9_]{1,62}$/;
const RELATION_FIELD = /^relation:([a-z][a-z0-9_]{1,62})(?:\.([a-z][a-z0-9_]{1,62}))?$/;
const RELATED_OBJECTS = Object.freeze({
  contacts:{table:'key_contacts',id:'id',fields:{name:'name',phone:'phone',email:'email',created_at:'created_at'},scope:"EXISTS(SELECT 1 FROM key_leads sl WHERE sl.contact_id=x.id AND sl.responsible_user_id=$1::uuid)"},
  tasks:{table:'key_tasks',id:'id',fields:{title:'title',description:'description',status:'status',priority:'priority',due_at:'due_at',created_at:'created_at'},scope:"(x.assigned_to=$1::uuid OR EXISTS(SELECT 1 FROM key_leads sl WHERE sl.lead_id=x.lead_id AND sl.responsible_user_id=$1::uuid))"},
  deals:{table:'key_deals',id:'id',fields:{booked_at:'booked_at',project_ref:'project_ref',property_ref:'property_ref',booking_agent_id:'booking_agent_id',created_at:'created_at'},scope:"EXISTS(SELECT 1 FROM key_leads sl WHERE sl.lead_id=x.lead_id AND sl.responsible_user_id=$1::uuid)"},
  interactions:{table:'key_interactions',id:'id',fields:{occurred_at:'occurred_at',channel:'channel',direction:'direction',outcome:'outcome'},scope:"EXISTS(SELECT 1 FROM key_leads sl WHERE sl.lead_id=x.lead_id AND sl.responsible_user_id=$1::uuid)"},
  leads:{table:'key_leads',id:'lead_id',fields:{source:'source',property:'property',interest:'interest',status:'status',received_at:'received_at',responsible_user_id:'responsible_user_id'},scope:"x.responsible_user_id=$1::uuid"}
});

/**
 * Compile a normalized recursive filter tree into a parameterized SQL fragment.
 * SQL identifiers are accepted only from trusted server-owned field maps.
 */
export function compileFilterGroup(input, {
  fields,
  objectKey,
  recordIdExpression,
  role,
  values = []
} = {}) {
  if (!fields || typeof fields !== 'object' || !['contacts','tasks','deals','interactions'].includes(objectKey) ||
      !/^r\.[a-z_][a-z0-9_]*$/.test(recordIdExpression || '') ||
      !['agent','manager'].includes(role) || !Array.isArray(values) || typeof values[0] !== 'string' || !values[0]) {
    throw new TypeError('filter_group_compiler_context_required');
  }
  const allowedFields = new Set(Object.keys(fields));
  const normalized = normalizeFilterGroup(input, { allowedFields });
  const params = [...values];
  const bind = value => {
    params.push(value);
    return '$' + params.length;
  };

  function customPredicate(field, op, value) {
    const fieldParam = bind(field.slice(7));
    const roleParam = bind(role);
    const visibility = '(' + roleParam + " <> 'agent' OR f.settings->>'agentVisible' IS DISTINCT FROM 'false') AND (" +
      roleParam + " <> 'manager' OR f.settings->>'managerVisible' IS DISTINCT FROM 'false')";
    const exists = "EXISTS (SELECT 1 FROM key_object_metadata o " +
      'JOIN key_field_metadata f ON f.object_metadata_id=o.id AND f.is_active=true AND f.is_system=false ' +
      'JOIN key_custom_field_values v ON v.object_metadata_id=o.id AND v.field_metadata_id=f.id AND v.record_id=' +
      recordIdExpression + " WHERE o.object_key='" + objectKey + "' AND o.is_active=true AND f.field_key=" +
      fieldParam + ' AND ' + visibility;
    if (op === 'empty') return 'NOT ' + exists + ')';
    if (op === 'not_empty') return exists + ')';
    const valueParam = bind(value);
    return exists + ' AND ' + (op === 'contains'
      ? "v.value #>> '{}' ILIKE '%' || " + valueParam + " || '%'"
      : "v.value #>> '{}' = " + valueParam) + ')';
  }

  function relationPredicate(field,op,value) {
    const match=field.match(RELATION_FIELD);
    const relationKey=match[1], relatedField=match[2]||null;
    const relationParam=bind(relationKey), objectParam=bind(objectKey);
    const branches=Object.entries(RELATED_OBJECTS)
      .filter(([,related])=>!relatedField||Object.hasOwn(related.fields,relatedField))
      .map(([relatedKey,related])=>{
        const visibility=role==='manager'
          ? "EXISTS(SELECT 1 FROM key_users u WHERE u.id=$1::uuid AND u.role='manager' AND u.active=true)"
          : related.scope;
        const relatedColumn=relatedField ? "x."+related.fields[relatedField] : null;
        let predicate='';
        if(relatedField){
          if(op==='empty'||op==='not_empty') predicate=" AND NULLIF(BTRIM("+relatedColumn+"::text),'') IS "+(op==='empty'?'':'NOT ')+"NULL";
          else {
            const valueParam=bind(value);
            predicate=" AND "+(op==='eq'?relatedColumn+"::text="+valueParam:"COALESCE("+relatedColumn+"::text,'') ILIKE '%' || "+valueParam+" || '%'");
          }
        }
        return "EXISTS (SELECT 1 FROM key_record_relations rr "+
          "JOIN key_relation_metadata rm ON rm.id=rr.relation_metadata_id AND rm.is_active=true "+
          "JOIN key_object_metadata so ON so.id=rm.source_object_metadata_id AND so.is_active=true "+
          "JOIN key_object_metadata to2 ON to2.id=rm.target_object_metadata_id AND to2.is_active=true "+
          "JOIN "+related.table+" x ON ((so.object_key="+objectParam+" AND rr.source_record_id="+recordIdExpression+" AND to2.object_key='"+relatedKey+"' AND x."+related.id+"=rr.target_record_id) OR "+
          "(to2.object_key="+objectParam+" AND rr.target_record_id="+recordIdExpression+" AND so.object_key='"+relatedKey+"' AND x."+related.id+"=rr.source_record_id)) "+
          "WHERE rm.relation_key="+relationParam+" AND "+visibility+predicate+")";
      });
    if(!branches.length) return op==='not_related'?'TRUE':'FALSE';
    const expression='('+branches.join(' OR ')+')';
    return op==='not_related'?'NOT '+expression:expression;
  }

  function compileLeaf(filter) {
    if (RELATION_FIELD.test(filter.field)) return relationPredicate(filter.field,filter.op,filter.value);
    if (CUSTOM_FIELD_KEY.test(filter.field)) {
      return customPredicate(filter.field, filter.op, filter.value);
    }
    const column = fields[filter.field];
    if (typeof column !== 'string' || !/^r\.[a-z_][a-z0-9_]*$/.test(column)) {
      throw new TypeError('unsafe_filter_field_mapping');
    }
    if (filter.op === 'empty' || filter.op === 'not_empty') {
      return "NULLIF(BTRIM(" + column + "::text),'') IS " +
        (filter.op === 'empty' ? '' : 'NOT ') + 'NULL';
    }
    const valueParam = bind(filter.value);
    return filter.op === 'eq'
      ? column + '::text=' + valueParam
      : "COALESCE(" + column + "::text,'') ILIKE '%' || " + valueParam + " || '%'";
  }

  function compileGroup(group) {
    const children = [
      ...group.filters.map(compileLeaf),
      ...group.groups.map(compileGroup)
    ];
    if (!children.length) return 'TRUE';
    return '(' + children.join(group.operator === 'or' ? ' OR ' : ' AND ') + ')';
  }

  return { sql: compileGroup(normalized), values: params };
}
