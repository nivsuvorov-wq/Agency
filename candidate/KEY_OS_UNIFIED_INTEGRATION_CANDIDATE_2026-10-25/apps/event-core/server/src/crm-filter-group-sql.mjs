import { normalizeFilterGroup } from './crm-filter-group.mjs';

const CUSTOM_FIELD_KEY = /^custom:[a-z][a-z0-9_]{1,62}$/;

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
      !['agent','manager'].includes(role) || !Array.isArray(values)) {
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

  function compileLeaf(filter) {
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
