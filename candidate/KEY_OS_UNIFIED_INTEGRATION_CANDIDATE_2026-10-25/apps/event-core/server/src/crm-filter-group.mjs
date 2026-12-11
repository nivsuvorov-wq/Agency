export const FILTER_GROUP_LOGICAL_OPERATORS = Object.freeze(['and', 'or']);
export const FILTER_GROUP_FILTER_OPERATORS = Object.freeze(['eq', 'contains', 'empty', 'not_empty', 'has_related', 'not_related']);
const LOGICAL_OPERATORS = new Set(FILTER_GROUP_LOGICAL_OPERATORS);
const FILTER_OPERATORS = new Set(FILTER_GROUP_FILTER_OPERATORS);
const RELATION_FIELD = /^relation:[a-z][a-z0-9_]{1,62}(?:\.[a-z][a-z0-9_]{1,62})?$/;
const CUSTOM_FIELD_KEY = /^custom:[a-z][a-z0-9_]{1,62}$/;

export const FILTER_GROUP_LIMITS = Object.freeze({
  maxDepth: 4,
  maxGroups: 16,
  maxFilters: 32,
  maxValueLength: 120
});

const invalid = code => Object.assign(new Error(code), { status: 422 });

/**
 * Validate and normalize a Twenty-style recursive filter tree.
 *
 * The caller must pass the server-side allowlist for the selected object.
 * This helper never translates client-provided field names into SQL.
 */
export function normalizeFilterGroup(input, {
  allowedFields,
  allowCustomFields = true,
  allowEmptyRoot = true
} = {}) {
  if (!(allowedFields instanceof Set) || !allowedFields.size) {
    throw new TypeError('filter_group_field_allowlist_required');
  }

  let groupCount = 0;
  let filterCount = 0;

  function visit(group, depth, isRoot) {
    if (!group || typeof group !== 'object' || Array.isArray(group)) {
      throw invalid('invalid_filter_group');
    }
    if (depth > FILTER_GROUP_LIMITS.maxDepth) {
      throw invalid('filter_group_depth_exceeded');
    }
    if (Object.keys(group).some(key => !['operator', 'filters', 'groups'].includes(key))) {
      throw invalid('invalid_filter_group_keys');
    }

    groupCount += 1;
    if (groupCount > FILTER_GROUP_LIMITS.maxGroups) {
      throw invalid('filter_group_count_exceeded');
    }

    const operator = String(group.operator || '').toLowerCase();
    const filters = group.filters == null ? [] : group.filters;
    const groups = group.groups == null ? [] : group.groups;

    if (!LOGICAL_OPERATORS.has(operator)) {
      throw invalid('invalid_filter_group_operator');
    }
    if (!Array.isArray(filters) || !Array.isArray(groups)) {
      throw invalid('invalid_filter_group_children');
    }
    if (!isRoot && filters.length === 0 && groups.length === 0) {
      throw invalid('empty_filter_group');
    }

    const normalizedFilters = filters.map(filter => {
      filterCount += 1;
      if (filterCount > FILTER_GROUP_LIMITS.maxFilters) {
        throw invalid('filter_count_exceeded');
      }
      if (!filter || typeof filter !== 'object' || Array.isArray(filter) ||
          Object.keys(filter).some(key => !['field', 'op', 'value'].includes(key))) {
        throw invalid('invalid_filter');
      }

      const field = filter.field;
      const op = String(filter.op || '').toLowerCase();
      const isCustom = typeof field === 'string' && CUSTOM_FIELD_KEY.test(field);
      const isRelation = typeof field === 'string' && RELATION_FIELD.test(field);
      if (typeof field !== 'string' ||
          !(allowedFields.has(field) || (allowCustomFields && isCustom) || isRelation)) {
        throw invalid('invalid_filter_field');
      }
      if (!FILTER_OPERATORS.has(op)) {
        throw invalid('invalid_filter_operator');
      }
      if (isRelation) {
        const relatedField = field.includes('.');
        if ((!relatedField && !['has_related','not_related'].includes(op)) || (relatedField && !['eq','contains','empty','not_empty'].includes(op)) || ((op==='empty'||op==='not_empty'||op==='has_related'||op==='not_related') && Object.hasOwn(filter,'value') && filter.value != null && filter.value !== '')) throw invalid('invalid_relation_filter');
        if (op==='eq' || op==='contains') {
          if (typeof filter.value!=='string' || filter.value.length>FILTER_GROUP_LIMITS.maxValueLength || (op==='eq'&&!filter.value.trim())) throw invalid('invalid_filter_value');
          return {field,op,value:filter.value};
        }
        return { field, op };
      }
      if (op === 'has_related' || op === 'not_related') throw invalid('invalid_relation_filter');

      if (op === 'empty' || op === 'not_empty') {
        if (Object.hasOwn(filter, 'value') && filter.value != null && filter.value !== '') {
          throw invalid('unexpected_filter_value');
        }
        return { field, op };
      }

      if (typeof filter.value !== 'string' ||
          filter.value.length > FILTER_GROUP_LIMITS.maxValueLength ||
          (op === 'eq' && !filter.value.trim())) {
        throw invalid('invalid_filter_value');
      }
      return { field, op, value: filter.value };
    });

    return {
      operator,
      filters: normalizedFilters,
      groups: groups.map(child => visit(child, depth + 1, false))
    };
  }

  const normalized = visit(input, 1, true);
  if (!allowEmptyRoot && normalized.filters.length === 0 && normalized.groups.length === 0) {
    throw invalid('empty_filter_group');
  }
  return normalized;
}
