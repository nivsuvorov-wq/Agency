import { normalizeFilterGroup, FILTER_GROUP_LIMITS, FILTER_GROUP_LOGICAL_OPERATORS, FILTER_GROUP_FILTER_OPERATORS } from './crm-filter-group.mjs';
export const CRM_SAVED_VIEW_LIMITS = Object.freeze({ maxFlatFilters: 8, maxSorts: 3, maxPinnedColumns: 3, maxCustomColumns: 30, maxRelatedColumns: 30, maxLeadCustomColumns: 50, maxFilterValueLength: 120 });

export const LEAD_SAVED_VIEW_CAPABILITIES = Object.freeze({
  columns: Object.freeze(['contact','phone','source','owner','status','received','property','interest']),
  filters: Object.freeze(['status','source','property','interest','contact_name','responsible_user_id']),
  sorts: Object.freeze(['received','contact_name','status','source','owner','next_action_at']),
  groupBy: Object.freeze(['status','source','owner']),
  views: Object.freeze(['table','kanban','calendar']),
  filterModes: Object.freeze(['flat']),
  extensions: Object.freeze({
    customFields: Object.freeze({ columns: true, filters: true, sorts: true, groupBy: true }),
    relatedFields: Object.freeze({ columns: false, filters: false, sorts: false, groupBy: false })
  }),
  limits: Object.freeze({ maxFlatFilters: CRM_SAVED_VIEW_LIMITS.maxFlatFilters, maxSorts: CRM_SAVED_VIEW_LIMITS.maxSorts, maxPinnedColumns: CRM_SAVED_VIEW_LIMITS.maxPinnedColumns, maxCustomColumns: CRM_SAVED_VIEW_LIMITS.maxLeadCustomColumns, maxFilterValueLength: CRM_SAVED_VIEW_LIMITS.maxFilterValueLength })
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VIEW_TYPES = new Set(LEAD_SAVED_VIEW_CAPABILITIES.views);
const STATUSES = new Set(['all','new','in_progress','qualified','closed','unassigned','active','paused','inactive_exchange','completed']);
const SORTS = new Set(['received_desc','received_asc','name_asc','name_desc']);
const SORT_FIELDS = new Set(LEAD_SAVED_VIEW_CAPABILITIES.sorts);
const SORT_DIRECTIONS = new Set(['asc','desc']);
const RELATED_SORT_FIELD = /^relation:([a-z][a-z0-9_]{1,62})\.([a-z][a-z0-9_]{1,62})$/;
const RELATED_SORT_OBJECTS = Object.freeze({
  contacts: new Set(['name','phone','email','created_at']),
  tasks: new Set(['title','description','status','priority','due_at','created_at']),
  deals: new Set(['booked_at','project_ref','property_ref','booking_agent_id','created_at']),
  interactions: new Set(['occurred_at','channel','direction','outcome']),
  leads: new Set(['source','property','interest','status','received_at','responsible_user_id'])
});
const RELATED_SORT_FIELDS = new Set(Object.values(RELATED_SORT_OBJECTS).flatMap(fields => [...fields]));
const relatedFieldAdapterCount = field => Object.values(RELATED_SORT_OBJECTS).filter(fields => fields.has(field)).length;
const isRelatedSort = value => {
  const match = (value || '').match(RELATED_SORT_FIELD);
  return Boolean(match && RELATED_SORT_FIELDS.has(match[2]) && relatedFieldAdapterCount(match[2]) === 1);
};
const FILTER_LOGICS = new Set(['and','or']);
const FILTER_FIELDS = new Set(LEAD_SAVED_VIEW_CAPABILITIES.filters);
const FILTER_OPS = new Set(['eq','contains','empty','not_empty']);
const COLUMNS = new Set(LEAD_SAVED_VIEW_CAPABILITIES.columns);
const GROUPS = new Set(['none',...LEAD_SAVED_VIEW_CAPABILITIES.groupBy]);
const isValidGroup = value => GROUPS.has(value) || /^custom:[a-z][a-z0-9_]{1,62}$/.test(value || '');
export const OBJECT_VIEW_CONFIG = Object.freeze({
  contacts: Object.freeze({ columns: Object.freeze(['name','phone','email','created_at']), sorts: Object.freeze(['name','phone','email','created_at']), filters: Object.freeze(['name','phone','email']), views: Object.freeze(['table']) }),
  tasks: Object.freeze({ columns: Object.freeze(['title','description','status','priority','due_at','created_at']), sorts: Object.freeze(['title','status','priority','due_at','created_at']), filters: Object.freeze(['title','description','status','priority']), views: Object.freeze(['table','kanban','calendar']) }),
  deals: Object.freeze({ columns: Object.freeze(['booked_at','project_ref','property_ref','booking_agent_id','created_at']), sorts: Object.freeze(['booked_at','project_ref','property_ref','booking_agent_id','created_at']), filters: Object.freeze(['project_ref','property_ref','booking_agent_id']), views: Object.freeze(['table']) })
});
export const SAVED_OBJECTS = Object.freeze(['leads', ...Object.keys(OBJECT_VIEW_CONFIG)]);

export const OBJECT_SAVED_VIEW_CAPABILITIES = Object.freeze(Object.fromEntries(
  Object.entries(OBJECT_VIEW_CONFIG).map(([objectKey, config]) => [objectKey, Object.freeze({
    fields: Object.freeze({ columns: config.columns, filters: config.filters, sorts: config.sorts, groupBy: config.columns }),
    views: config.views,
    filterModes: Object.freeze(['flat', 'nested']),
    nestedFilterGroups: Object.freeze({
      logicalOperators: FILTER_GROUP_LOGICAL_OPERATORS,
      filterOperators: FILTER_GROUP_FILTER_OPERATORS,
      limits: FILTER_GROUP_LIMITS
    }),
    extensions: Object.freeze({
      customFields: Object.freeze({ columns: true, filters: true, sorts: true, groupBy: true }),
      relatedFields: Object.freeze({ columns: true, filters: 'nested_only', sorts: true, groupBy: true })
    }),
    limits: CRM_SAVED_VIEW_LIMITS
  })])
));
const SAVED_OBJECT_SET = new Set(SAVED_OBJECTS);
const denied = () => Object.assign(new Error('forbidden'), { status: 403 });
const invalid = code => Object.assign(new Error(code || 'invalid_saved_view'), { status: 422 });

function validatePrincipal(principal) {
  if (!principal || principal.active !== true || !['agent','manager'].includes(principal.role) || !UUID.test(principal.userId || '')) throw denied();
}
function normalizeDefinition(input, objectKey = 'leads') {
  if (objectKey !== 'leads') {
    const config = OBJECT_VIEW_CONFIG[objectKey];
    if (!config || !input || typeof input !== 'object' || Array.isArray(input) ||
        Object.keys(input).some(key => !['view','filters','filterLogic','filterGroups','columns','pinnedColumns','sorts','groupBy'].includes(key))) throw invalid();
    const columns = input.columns == null ? config.columns : input.columns;
    const filters = input.filters == null ? [] : input.filters;
    const filterGroups = input.filterGroups == null ? null : normalizeFilterGroup(input.filterGroups, { allowedFields: new Set(config.filters) });
    if (filterGroups != null && filters.length > 0) throw invalid('saved_view_filter_modes_are_mutually_exclusive');
    const sorts = input.sorts == null ? [{field:config.sorts[0],direction:'desc'}] : input.sorts;
    const filterLogic = input.filterLogic == null ? 'and' : input.filterLogic;
    const pinnedColumns = input.pinnedColumns == null ? [] : input.pinnedColumns;
    const groupBy = input.groupBy == null ? 'none' : input.groupBy;
    const view = input.view || 'table';
    if (!config.views.includes(view)) throw invalid('invalid_saved_view_type');
    if (!Array.isArray(columns) || !columns.length || columns.length > config.columns.length + CRM_SAVED_VIEW_LIMITS.maxCustomColumns + CRM_SAVED_VIEW_LIMITS.maxRelatedColumns || columns.some(key => !(config.columns.includes(key) || /^custom:[a-z][a-z0-9_]{1,62}$/.test(key || '') || isRelatedSort(key))) || columns.filter(key => /^custom:[a-z][a-z0-9_]{1,62}$/.test(key || '')).length > CRM_SAVED_VIEW_LIMITS.maxCustomColumns || columns.filter(key => RELATED_SORT_FIELD.test(key || '')).length > CRM_SAVED_VIEW_LIMITS.maxRelatedColumns || new Set(columns).size !== columns.length) throw invalid('invalid_saved_view_columns');
    if (!Array.isArray(filters) || filters.length > CRM_SAVED_VIEW_LIMITS.maxFlatFilters || filters.some(item => !item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).some(key => !['field','op','value'].includes(key)) || !(config.filters.includes(item.field) || /^custom:[a-z][a-z0-9_]{1,62}$/.test(item.field || '')) || !FILTER_OPS.has(item.op) || (item.op !== 'empty' && item.op !== 'not_empty' && (typeof item.value !== 'string' || item.value.length > CRM_SAVED_VIEW_LIMITS.maxFilterValueLength)) || (item.op === 'eq' && !item.value.trim()))) throw invalid('invalid_saved_view_filters');
    if (!FILTER_LOGICS.has(filterLogic)) throw invalid('invalid_saved_view_filter_logic');
    if (!Array.isArray(sorts) || !sorts.length || sorts.length > CRM_SAVED_VIEW_LIMITS.maxSorts || sorts.some(item => !item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).some(key => !['field','direction'].includes(key)) || !(config.sorts.includes(item.field) || /^custom:[a-z][a-z0-9_]{1,62}$/.test(item.field || '') || isRelatedSort(item.field)) || !SORT_DIRECTIONS.has(item.direction)) || new Set(sorts.map(item => item.field)).size !== sorts.length) throw invalid('invalid_saved_view_sorts');
    if (!Array.isArray(pinnedColumns) || pinnedColumns.length > CRM_SAVED_VIEW_LIMITS.maxPinnedColumns || pinnedColumns.some(key => !columns.includes(key)) || new Set(pinnedColumns).size !== pinnedColumns.length) throw invalid('invalid_saved_view_pinned_columns');
    if (!(groupBy === 'none' || config.columns.includes(groupBy) || /^custom:[a-z][a-z0-9_]{1,62}$/.test(groupBy || '') || isRelatedSort(groupBy))) throw invalid('invalid_saved_view_grouping');
    return { view, filters, filterLogic, ...(filterGroups == null ? {} : { filterGroups }), columns, pinnedColumns, sorts, groupBy };
  }
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !['view','status','sort','sorts','filters','filterLogic','columns','pinnedColumns','groupBy','calendarView','calendarEventTypes'].includes(key))) throw invalid();
  const view = input.view || 'table', status = input.status || 'all', sort = input.sort || 'received_desc';
  if (!VIEW_TYPES.has(view) || !STATUSES.has(status) || !SORTS.has(sort)) throw invalid();
  const filters = input.filters == null ? [] : input.filters;
  const filterLogic = input.filterLogic == null ? 'and' : input.filterLogic;
  const legacySort = sort === 'received_asc' ? [{ field: 'received', direction: 'asc' }] :
    sort === 'name_asc' ? [{ field: 'contact_name', direction: 'asc' }] :
    sort === 'name_desc' ? [{ field: 'contact_name', direction: 'desc' }] :
    [{ field: 'received', direction: 'desc' }];
  const sorts = input.sorts == null ? legacySort : input.sorts;
  const columns = input.columns == null ? ['contact','phone','source','owner','status','received'] : input.columns;
  const groupBy = input.groupBy == null ? 'none' : input.groupBy;
  const pinnedColumns = input.pinnedColumns == null ? [] : input.pinnedColumns;
  if (!Array.isArray(filters) || filters.length > CRM_SAVED_VIEW_LIMITS.maxFlatFilters || filters.some(item =>
    !item || typeof item !== 'object' || Array.isArray(item) ||
    Object.keys(item).some(key => !['field','op','value'].includes(key)) ||
    !(FILTER_FIELDS.has(item.field) || /^custom:[a-z][a-z0-9_]{1,62}$/.test(item.field || '')) || !FILTER_OPS.has(item.op) ||
    (item.op !== 'empty' && item.op !== 'not_empty' && (typeof item.value !== 'string' || item.value.length > CRM_SAVED_VIEW_LIMITS.maxFilterValueLength)) ||
    (item.op === 'eq' && !item.value.trim())
  )) throw invalid('invalid_saved_view_filters');
  if (!FILTER_LOGICS.has(filterLogic)) throw invalid('invalid_saved_view_filter_logic');
  if (!Array.isArray(sorts) || sorts.length < 1 || sorts.length > CRM_SAVED_VIEW_LIMITS.maxSorts || sorts.some(item =>
    !item || typeof item !== 'object' || Array.isArray(item) ||
    Object.keys(item).some(key => !['field','direction'].includes(key)) ||
    !(SORT_FIELDS.has(item.field) || /^custom:[a-z][a-z0-9_]{1,62}$/.test(item.field || '')) || !SORT_DIRECTIONS.has(item.direction)) ||
    new Set(sorts.map(item => item.field)).size !== sorts.length) throw invalid('invalid_saved_view_sorts');
  if (!Array.isArray(columns) || columns.length < 1 || columns.length > COLUMNS.size + CRM_SAVED_VIEW_LIMITS.maxLeadCustomColumns ||
      columns.some(column => !(COLUMNS.has(column) || /^custom:[a-z][a-z0-9_]{1,62}$/.test(column || ''))) || new Set(columns).size !== columns.length) throw invalid('invalid_saved_view_columns');
  if (!isValidGroup(groupBy)) throw invalid('invalid_saved_view_grouping');
  if (!Array.isArray(pinnedColumns) || pinnedColumns.length > CRM_SAVED_VIEW_LIMITS.maxPinnedColumns || pinnedColumns.some(column => !columns.includes(column)) || new Set(pinnedColumns).size !== pinnedColumns.length) throw invalid('invalid_saved_view_pinned_columns');
  const calendarView = input.calendarView == null ? 'month' : input.calendarView;
  const calendarEventTypes = input.calendarEventTypes == null ? ['task','interaction','deal','calendar_event'] : input.calendarEventTypes;
  if (!['month','week','day'].includes(calendarView)) throw invalid('invalid_saved_view_calendar_view');
  if (!Array.isArray(calendarEventTypes) || !calendarEventTypes.length || calendarEventTypes.length > 4 || calendarEventTypes.some(type => !['task','interaction','deal','calendar_event'].includes(type)) || new Set(calendarEventTypes).size !== calendarEventTypes.length) throw invalid('invalid_saved_view_calendar_event_types');
  return { view, status, sort, sorts, filters, filterLogic, columns, pinnedColumns, groupBy, calendarView, calendarEventTypes };
}
function mapView(row) {
  return { id: row.id, name: row.name, visibility: row.visibility, objectKey: row.object_key,
    definition: row.definition, ownerUserId: row.owner_user_id, createdAt: row.created_at, updatedAt: row.updated_at };
}

export function createCrmSavedViewRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');
  return Object.freeze({
    async list(principal, objectKey = null) {
      validatePrincipal(principal);
      if (objectKey != null && !SAVED_OBJECT_SET.has(objectKey)) throw invalid('invalid_saved_view_object');
      const result = await pool.query(`SELECT id,name,visibility,object_key,definition,owner_user_id,created_at,updated_at
        FROM key_crm_saved_views
        WHERE (owner_user_id=$1::uuid OR visibility='shared') AND ($2::text IS NULL OR object_key=$2)
        ORDER BY CASE
          WHEN EXISTS (SELECT 1 FROM key_crm_user_view_defaults d
            WHERE d.user_id=$1::uuid AND d.object_key=key_crm_saved_views.object_key
              AND d.saved_view_id=key_crm_saved_views.id) THEN 0
          WHEN EXISTS (SELECT 1 FROM key_crm_team_view_defaults d
            WHERE d.object_key=key_crm_saved_views.object_key
              AND d.saved_view_id=key_crm_saved_views.id) THEN 1
          WHEN visibility='shared' THEN 2
          ELSE 3
        END, name ASC, updated_at DESC
        LIMIT 100`, [principal.userId,objectKey]);
      return result.rows.map(mapView);
    },
    async get(principal, viewId) {
      validatePrincipal(principal);
      if (!UUID.test(viewId || '')) throw invalid('invalid_saved_view_id');
      const result = await pool.query(`SELECT id,name,visibility,object_key,definition,owner_user_id,created_at,updated_at
        FROM key_crm_saved_views
        WHERE id=$1::uuid
          AND (owner_user_id=$2::uuid OR visibility='shared')
        LIMIT 1`, [viewId,principal.userId]);
      return result.rows[0] ? mapView(result.rows[0]) : null;
    },
    async create(principal, input) {
      validatePrincipal(principal);
      if (!input || typeof input !== 'object' || Array.isArray(input) ||
          Object.keys(input).some(key => !['id','name','visibility','objectKey','definition'].includes(key)) ||
          (input.id != null && !UUID.test(input.id)) ||
          typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 60 ||
          (input.visibility != null && !['personal','shared'].includes(input.visibility)) ||
          (input.objectKey != null && !SAVED_OBJECT_SET.has(input.objectKey))) throw invalid();
      const visibility = input.visibility || 'personal';
      if (visibility === 'shared' && principal.role !== 'manager') throw denied();
      const objectKey = input.objectKey || 'leads';
      const definition = normalizeDefinition(input.definition, objectKey);
      const result = await pool.query(`INSERT INTO key_crm_saved_views
        (id,owner_user_id,name,visibility,object_key,definition)
        VALUES(COALESCE($1::uuid,gen_random_uuid()),$2::uuid,$3,$4,$5,$6::jsonb)
        RETURNING id,name,visibility,object_key,definition,owner_user_id,created_at,updated_at`,
        [input.id || null,principal.userId,input.name.trim(),visibility,objectKey,JSON.stringify(definition)]);
      return mapView(result.rows[0]);
    },
    async update(principal, viewId, input) {
      validatePrincipal(principal);
      if (!UUID.test(viewId || '') || !input || typeof input !== 'object' || Array.isArray(input) ||
          Object.keys(input).some(key => !['name','visibility','definition'].includes(key)) ||
          (input.name != null && (typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 60)) ||
          (input.visibility != null && !['personal','shared'].includes(input.visibility))) throw invalid();
      const current = await pool.query(`SELECT id,owner_user_id,visibility,object_key FROM key_crm_saved_views WHERE id=$1::uuid LIMIT 1`, [viewId]);
      const row = current.rows[0];
      if (!row) return null;
      const isOwner = row.owner_user_id === principal.userId;
      const isManager = principal.role === 'manager';
      if ((row.visibility === 'personal' && !isOwner) || (row.visibility === 'shared' && !isManager)) throw denied();
      const visibility = input.visibility || row.visibility;
      if (visibility === 'shared' && !isManager) throw denied();
      if (row.visibility === 'shared' && visibility === 'personal' && !isManager) throw denied();
      const definition = input.definition == null ? null : normalizeDefinition(input.definition,row.object_key);
      const result = await pool.query(`UPDATE key_crm_saved_views
        SET name=COALESCE($2,name), visibility=$3,
            definition=COALESCE($4::jsonb,definition), updated_at=now()
        WHERE id=$1::uuid
        RETURNING id,name,visibility,object_key,definition,owner_user_id,created_at,updated_at`,
        [viewId,input.name == null ? null : input.name.trim(),visibility,definition == null ? null : JSON.stringify(definition)]);
      return result.rows[0] ? mapView(result.rows[0]) : null;
    },
    async getDefaults(principal, objectKey) {
      validatePrincipal(principal);
      if (!SAVED_OBJECT_SET.has(objectKey)) throw invalid('invalid_saved_view_object');
      const [personal, team] = await Promise.all([
        pool.query(`SELECT d.saved_view_id FROM key_crm_user_view_defaults d
          JOIN key_crm_saved_views v ON v.id=d.saved_view_id
          WHERE d.user_id=$1::uuid AND d.object_key=$2 AND v.object_key=$2
            AND (v.owner_user_id=$1::uuid OR v.visibility='shared') LIMIT 1`, [principal.userId,objectKey]),
        pool.query(`SELECT d.saved_view_id
          FROM key_crm_team_view_defaults d
          JOIN key_crm_saved_views v ON v.id=d.saved_view_id
          WHERE d.object_key=$1 AND v.object_key=$1 AND v.visibility='shared'
          LIMIT 1`, [objectKey])
      ]);
      return {
        personalViewId: personal.rows[0]?.saved_view_id || null,
        teamViewId: team.rows[0]?.saved_view_id || null
      };
    },
    async setDefault(principal, objectKey, scope, viewId) {
      validatePrincipal(principal);
      if (!SAVED_OBJECT_SET.has(objectKey) || !['personal','team'].includes(scope)) throw invalid('invalid_saved_view_default');
      if (scope === 'team' && principal.role !== 'manager') throw denied();
      if (viewId !== null && !UUID.test(viewId || '')) throw invalid('invalid_saved_view_id');
      if (viewId === null) {
        if (scope === 'personal') {
          await pool.query(`DELETE FROM key_crm_user_view_defaults WHERE user_id=$1::uuid AND object_key=$2`, [principal.userId,objectKey]);
        } else {
          await pool.query(`DELETE FROM key_crm_team_view_defaults WHERE object_key=$1`, [objectKey]);
        }
        return this.getDefaults(principal, objectKey);
      }
      const target = await pool.query(`SELECT id,object_key,visibility,owner_user_id
        FROM key_crm_saved_views WHERE id=$1::uuid LIMIT 1`, [viewId]);
      const view = target.rows[0];
      if (!view || view.object_key !== objectKey ||
          (view.visibility === 'personal' && view.owner_user_id !== principal.userId) ||
          (scope === 'team' && view.visibility !== 'shared')) throw invalid('saved_view_not_available_for_default');
      if (scope === 'personal') {
        await pool.query(`INSERT INTO key_crm_user_view_defaults(user_id,object_key,saved_view_id)
          VALUES($1::uuid,$2,$3::uuid)
          ON CONFLICT(user_id,object_key) DO UPDATE SET saved_view_id=EXCLUDED.saved_view_id,updated_at=now()`,
          [principal.userId,objectKey,viewId]);
      } else {
        await pool.query(`INSERT INTO key_crm_team_view_defaults(object_key,saved_view_id,updated_by_user_id)
          VALUES($1,$2::uuid,$3::uuid)
          ON CONFLICT(object_key) DO UPDATE SET saved_view_id=EXCLUDED.saved_view_id,
            updated_by_user_id=EXCLUDED.updated_by_user_id,updated_at=now()`,
          [objectKey,viewId,principal.userId]);
      }
      return this.getDefaults(principal, objectKey);
    },
    async remove(principal, viewId) {
      validatePrincipal(principal);
      if (!UUID.test(viewId || '')) throw invalid('invalid_saved_view_id');
      const result = await pool.query(`DELETE FROM key_crm_saved_views
        WHERE id=$1::uuid AND ((visibility='personal' AND owner_user_id=$2::uuid) OR ($3::boolean AND visibility='shared'))
        RETURNING id`, [viewId,principal.userId,principal.role === 'manager']);
      return result.rowCount > 0;
    }
  });
}
