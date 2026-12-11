/**
 * Conservative query-level scope for the first CRM authorization slice.
 * Agents read only their assigned leads. Managers have the owner-approved read scope across all agency leads,
 * including unassigned leads. No admin/operations scope is inferred from role names.
 * The authenticated CRM HTTP handler uses these methods; contact fields are joined only after the lead scope predicate is defined.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { code: 'forbidden', status: 403 });
const invalidQuery = code => Object.assign(new Error(code || 'invalid_query'), { code: code || 'invalid_query', status: 422 });

function validCursor(cursor, idKey) {
  if (!cursor || typeof cursor !== 'object' || Array.isArray(cursor)) return false;
  if (!UUID.test(cursor[idKey] || '')) return false;
  const time = cursor.receivedAt;
  return typeof time === 'string' && Number.isFinite(Date.parse(time));
}

function validatePrincipal(principal) {
  if (!principal || principal.active !== true || principal.role !== 'agent' || !UUID.test(principal.userId || '')) {
    throw denied();
  }
}

function validateManagerPrincipal(principal) {
  if (!principal || principal.active !== true || principal.role !== 'manager' || !UUID.test(principal.userId || '')) {
    throw denied();
  }
}

const FILTER_COLUMN = Object.freeze({
  status: 'l.status',
  source: 'l.source',
  property: 'l.property',
  interest: 'l.interest',
  contact_name: 'c.name',
  responsible_user_id: 'l.responsible_user_id'
});
const SORT_COLUMN = Object.freeze({
  received: 'filtered.received_at',
  contact_name: 'filtered.contact_name',
  status: 'filtered.status',
  source: 'filtered.source',
  owner: 'filtered.responsible_user_id',
  next_action_at: 'filtered.next_action_at'
});
const GROUP_COLUMN = Object.freeze({
  status: "COALESCE(l.status::text, '')",
  source: "COALESCE(NULLIF(BTRIM(l.source), ''), '')",
  owner: "COALESCE(l.responsible_user_id::text, '')"
});
const VALID_FILTER_OPS = new Set(['eq','contains','empty','not_empty']);
export const LEAD_QUERY_LIMITS = Object.freeze({ maxPageSize: 100, maxOffset: 10000, maxFlatFilters: 8, maxSorts: 3, maxCustomColumns: 30, maxFilterValueLength: 120 });
const VALID_FILTER_LOGICS = new Set(['and','or']);
const LEAD_STATUSES = new Set(['all','new','in_progress','qualified','closed','unassigned','active','paused','inactive_exchange','completed']);
export const LEAD_QUERY_CAPABILITIES = Object.freeze({
  filters: Object.freeze(Object.keys(FILTER_COLUMN)),
  sorts: Object.freeze(Object.keys(SORT_COLUMN)),
  groupBy: Object.freeze(Object.keys(GROUP_COLUMN)),
  filterModes: Object.freeze(['flat']),
  operators: Object.freeze([...VALID_FILTER_OPS]),
  extensions: Object.freeze({
    customFields: Object.freeze({ columns: true, filters: true, sorts: true, groupBy: true }),
    relatedFields: Object.freeze({ filters: false, sorts: false, groupBy: false })
  }),
  limits: LEAD_QUERY_LIMITS
});
function validateListOptions(options = {}) {
  const { limit = 50, offset = 0, before = null, filters = [], filterLogic = 'and', sorts = [{field:'received',direction:'desc'}], customColumns = [], status = 'all', groupBy = 'none' } = options;
  if (!Number.isInteger(limit) || limit < 1 || limit > LEAD_QUERY_LIMITS.maxPageSize ||
      !Number.isInteger(offset) || offset < 0 || offset > LEAD_QUERY_LIMITS.maxOffset ||
      !Array.isArray(filters) || filters.length > LEAD_QUERY_LIMITS.maxFlatFilters ||
      !VALID_FILTER_LOGICS.has(filterLogic) || !(['none','status','source','owner'].includes(groupBy) || /^custom:[a-z][a-z0-9_]{1,62}$/.test(groupBy)) ||
      !Array.isArray(sorts) || sorts.length < 1 || sorts.length > LEAD_QUERY_LIMITS.maxSorts || !Array.isArray(customColumns) || customColumns.length > LEAD_QUERY_LIMITS.maxCustomColumns || customColumns.some(key => typeof key !== 'string' || !/^custom:[a-z][a-z0-9_]{1,62}$/.test(key)) || new Set(customColumns).size !== customColumns.length || !LEAD_STATUSES.has(status)) throw denied();
  if (before !== null && (!validCursor(before, 'leadId') || offset !== 0 || sorts.length !== 1 || sorts[0]?.field !== 'received' || sorts[0]?.direction !== 'desc')) throw denied();
  for (const filter of filters) {
    if (!filter || typeof filter !== 'object' || Array.isArray(filter) ||
        Object.keys(filter).some(key => !['field','op','value'].includes(key)) ||
        !(Object.hasOwn(FILTER_COLUMN, filter.field) || /^custom:[a-z][a-z0-9_]{1,62}$/.test(filter.field || '')) ||
        !VALID_FILTER_OPS.has(filter.op) ||
        (filter.op !== 'empty' && filter.op !== 'not_empty' &&
          (typeof filter.value !== 'string' || filter.value.length > LEAD_QUERY_LIMITS.maxFilterValueLength))) throw denied();
  }
  for (const sort of sorts) {
    if (!sort || typeof sort !== 'object' || Array.isArray(sort) ||
        Object.keys(sort).some(key => !['field','direction'].includes(key)) ||
        !(Object.hasOwn(SORT_COLUMN, sort.field) || /^custom:[a-z][a-z0-9_]{1,62}$/.test(sort.field || '')) || !['asc','desc'].includes(sort.direction)) throw denied();
  }
  if (new Set(sorts.map(item => item.field)).size !== sorts.length) throw denied();
  return { limit, offset, filters, filterLogic, sorts, customColumns, status, groupBy };
}
function buildLeadListQuery(principal, role, options = {}) {
  if (role === 'manager') validateManagerPrincipal(principal); else validatePrincipal(principal);
  const normalized = validateListOptions(options);
  const values = [];
  const clauses = [];
  if (role === 'agent') {
    values.push(principal.userId);
    clauses.push(`l.responsible_user_id = $${values.length}::uuid`);
  }
  const { filters, filterLogic, sorts, limit, offset, before, status, groupBy } = normalized;
  if (status === 'unassigned') clauses.push('l.responsible_user_id IS NULL');
  else if (status !== 'all') {
    values.push(status);
    clauses.push(`l.status::text = $${values.length}`);
  }
  const filterClauses = filters.map(filter => {
    const isCustom = filter.field.startsWith('custom:');
    if (isCustom) {
      const fieldKey = filter.field.slice('custom:'.length);
      values.push(fieldKey);
      const fieldParam = `$${values.length}`;
      const roleParam = `$${values.length + 1}`;
      const customVisibility = `(${roleParam} <> 'agent' OR f.settings->>'agentVisible' IS DISTINCT FROM 'false') AND (${roleParam} <> 'manager' OR f.settings->>'managerVisible' IS DISTINCT FROM 'false')`;
      const customExists = `EXISTS (SELECT 1 FROM key_object_metadata o JOIN key_field_metadata f ON f.object_metadata_id=o.id AND f.is_active=true AND f.is_system=false JOIN key_custom_field_values v ON v.object_metadata_id=o.id AND v.field_metadata_id=f.id AND v.record_id=l.lead_id WHERE o.object_key='leads' AND o.is_active=true AND f.field_key=${fieldParam} AND ${customVisibility}`;
      values.push(role);
      if (filter.op === 'empty') return `NOT ${customExists})`;
      if (filter.op === 'not_empty') return `${customExists})`;
      values.push(filter.op === 'contains' ? `%${filter.value}%` : filter.value);
      const valueParam = `$${values.length}`;
      const comparison = filter.op === 'contains'
        ? `v.value #>> '{}' ILIKE ${valueParam}`
        : `v.value #>> '{}' = ${valueParam}`;
      return `${customExists} AND ${comparison})`;
    }
    const column = FILTER_COLUMN[filter.field];
    if (filter.op === 'empty') return `(${column} IS NULL OR BTRIM(${column}::text) = '')`;
    if (filter.op === 'not_empty') return `(${column} IS NOT NULL AND BTRIM(${column}::text) <> '')`;
    values.push(filter.op === 'contains' ? `%${filter.value}%` : filter.value);
    return filter.op === 'contains'
      ? `${column}::text ILIKE $${values.length}`
      : `${column}::text = $${values.length}`;
  });
  if (filterClauses.length) clauses.push(`(${filterClauses.join(filterLogic === 'or' ? ' OR ' : ' AND ')})`);
  if (before) {
    values.push(new Date(before.receivedAt).toISOString(), before.leadId);
    clauses.push(`(l.received_at, l.lead_id) < ($${values.length - 1}::timestamptz, $${values.length}::uuid)`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const countValues = [...values];
  let groupExpression = GROUP_COLUMN[groupBy] || null;
  if (groupBy.startsWith('custom:')) {
    values.push(groupBy.slice('custom:'.length), role);
    const fieldParam = `$${values.length - 1}`, roleParam = `$${values.length}`;
    groupExpression = `COALESCE((SELECT v.value #>> '{}' FROM key_object_metadata o JOIN key_field_metadata f ON f.object_metadata_id=o.id AND f.is_active=true AND f.is_system=false JOIN key_custom_field_values v ON v.object_metadata_id=o.id AND v.field_metadata_id=f.id AND v.record_id=l.lead_id WHERE o.object_key='leads' AND o.is_active=true AND f.field_key=${fieldParam} AND (${roleParam}<>'agent' OR f.settings->>'agentVisible' IS DISTINCT FROM 'false') AND (${roleParam}<>'manager' OR f.settings->>'managerVisible' IS DISTINCT FROM 'false') LIMIT 1), '')`;
  }
  const order = groupBy === 'none' ? [] : ['filtered.group_key ASC'];
  order.push(...sorts.map(item => {
    if (!item.field.startsWith('custom:')) return `${SORT_COLUMN[item.field]} ${item.direction.toUpperCase()} NULLS LAST`;
    values.push(item.field.slice('custom:'.length), role);
    const fieldParam = `$${values.length - 1}`;
    const roleParam = `$${values.length}`;
    return `(SELECT v.value #>> '{}' FROM key_object_metadata o JOIN key_field_metadata f ON f.object_metadata_id=o.id AND f.is_active=true AND f.is_system=false JOIN key_custom_field_values v ON v.object_metadata_id=o.id AND v.field_metadata_id=f.id AND v.record_id=filtered.lead_id WHERE o.object_key='leads' AND o.is_active=true AND f.field_key=${fieldParam} AND (${roleParam} <> 'agent' OR f.settings->>'agentVisible' IS DISTINCT FROM 'false') AND (${roleParam} <> 'manager' OR f.settings->>'managerVisible' IS DISTINCT FROM 'false') LIMIT 1) ${item.direction.toUpperCase()} NULLS LAST`;
  }));
  order.push('filtered.received_at DESC','filtered.lead_id DESC');
  const customColumnKeys = customColumns.map(key => key.slice('custom:'.length));
  let customFieldsSql = "'{}'::jsonb AS custom_fields";
  if (customColumnKeys.length) {
    values.push(customColumnKeys, role);
    const keysParam = `$${values.length - 1}::text[]`, roleParam = `$${values.length}::text`;
    customFieldsSql = `COALESCE((SELECT jsonb_object_agg(f.field_key,v.value) FROM key_object_metadata o JOIN key_field_metadata f ON f.object_metadata_id=o.id AND f.is_active=true AND f.is_system=false JOIN key_custom_field_values v ON v.object_metadata_id=o.id AND v.field_metadata_id=f.id AND v.record_id=l.lead_id WHERE o.object_key='leads' AND o.is_active=true AND f.field_key=ANY(${keysParam}) AND (${roleParam}<>'agent' OR f.settings->>'agentVisible' IS DISTINCT FROM 'false') AND (${roleParam}<>'manager' OR f.settings->>'managerVisible' IS DISTINCT FROM 'false')), '{}'::jsonb) AS custom_fields`;
  }
  const countSql = `WITH filtered AS (
    SELECT l.lead_id
    FROM key_leads AS l
    JOIN key_contacts AS c ON c.id = l.contact_id
    ${where}
  ) SELECT COUNT(*)::integer AS total_count FROM filtered`;
  values.push(limit, offset);
  const limitParam = values.length - 1, offsetParam = values.length;
  return { countSql, countValues,
    sql: `WITH filtered AS (
            SELECT l.lead_id, l.contact_id, l.received_at, l.source, l.channel,
                   l.property, l.interest_type, l.interest, l.status,
                   l.qualification_status, l.next_action, l.next_action_at,
                   l.responsible_user_id, l.assignment_version,
                   c.name AS contact_name, c.phone AS contact_phone, c.email AS contact_email,
                   ${groupBy === 'none' ? "NULL::text AS group_key, NULL::integer AS group_count" : `${groupExpression} AS group_key, COUNT(*) OVER (PARTITION BY ${groupExpression})::integer AS group_count`},
                   ${customFieldsSql}
            FROM key_leads AS l
            JOIN key_contacts AS c ON c.id = l.contact_id
            ${where}
          )
          SELECT filtered.*, (SELECT COUNT(*) FROM filtered)::integer AS total_count
          FROM filtered
          ORDER BY ${order.join(', ')}
          LIMIT $${limitParam} OFFSET $${offsetParam}`,
    values
  };
}
async function runLeadList(pool, principal, role, options) {
  const query = buildLeadListQuery(principal, role, options);
  const result = await pool.query(query.sql, query.values);
  let total = result.rows.length ? result.rows[0].total_count : 0;
  if (!result.rows.length) {
    const countResult = await pool.query(query.countSql, query.countValues);
    total = countResult.rows[0]?.total_count ?? 0;
  }
  return { items: result.rows.map(({total_count,...item}) => item), total };
}

export function createLeadScopeRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');
  return Object.freeze({
    async listAssignedLeads(principal, options = {}) {
      return runLeadList(pool, principal, 'agent', options);
    },
    async listAllLeadsForManager(principal, options = {}) {
      return runLeadList(pool, principal, 'manager', options);
    },
    async getAssignedLead(principal, leadId) {
      validatePrincipal(principal);
      if (!UUID.test(leadId || '')) throw denied();
      const result = await pool.query(
        `SELECT l.lead_id, l.contact_id, l.received_at, l.source, l.channel,
                l.property, l.interest_type, l.interest, l.status,
                l.qualification_status, l.next_action, l.next_action_at,
                l.responsible_user_id, l.assignment_version,
                c.name AS contact_name, c.phone AS contact_phone, c.email AS contact_email
         FROM key_leads AS l
         JOIN key_contacts AS c ON c.id = l.contact_id
         WHERE l.lead_id = $1::uuid AND l.responsible_user_id = $2::uuid
         LIMIT 1`,
        [leadId, principal.userId]
      );
      return result.rows[0] ?? null;
    },
    async getLeadForManager(principal, leadId) {
      validateManagerPrincipal(principal);
      if (!UUID.test(leadId || '')) throw denied();
      const result = await pool.query(
        `SELECT l.lead_id, l.contact_id, l.received_at, l.source, l.channel,
                l.property, l.interest_type, l.interest, l.status,
                l.qualification_status, l.next_action, l.next_action_at,
                l.responsible_user_id, l.assignment_version,
                c.name AS contact_name, c.phone AS contact_phone, c.email AS contact_email
         FROM key_leads AS l
         JOIN key_contacts AS c ON c.id = l.contact_id
         WHERE l.lead_id = $1::uuid
         LIMIT 1`,
        [leadId]
      );
      return result.rows[0] ?? null;
    },
  });
}
