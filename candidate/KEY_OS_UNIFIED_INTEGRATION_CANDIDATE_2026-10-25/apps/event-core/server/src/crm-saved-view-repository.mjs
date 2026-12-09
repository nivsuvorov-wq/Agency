const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VIEW_TYPES = new Set(['table','kanban','calendar']);
const STATUSES = new Set(['all','new','in_progress','qualified','closed','unassigned','active','paused','inactive_exchange','completed']);
const SORTS = new Set(['received_desc','received_asc','name_asc','name_desc']);
const denied = () => Object.assign(new Error('forbidden'), { status: 403 });
const invalid = code => Object.assign(new Error(code || 'invalid_saved_view'), { status: 422 });

function validatePrincipal(principal) {
  if (!principal || principal.active !== true || !['agent','manager'].includes(principal.role) || !UUID.test(principal.userId || '')) throw denied();
}
function normalizeDefinition(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !['view','status','sort'].includes(key))) throw invalid();
  const view = input.view || 'table', status = input.status || 'all', sort = input.sort || 'received_desc';
  if (!VIEW_TYPES.has(view) || !STATUSES.has(status) || !SORTS.has(sort)) throw invalid();
  if (view === 'calendar') throw invalid('calendar_view_not_available_for_saved_leads');
  return { view, status, sort };
}
function mapView(row) {
  return { id: row.id, name: row.name, visibility: row.visibility, objectKey: row.object_key,
    definition: row.definition, ownerUserId: row.owner_user_id, createdAt: row.created_at, updatedAt: row.updated_at };
}

export function createCrmSavedViewRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');
  return Object.freeze({
    async list(principal) {
      validatePrincipal(principal);
      const result = await pool.query(`SELECT id,name,visibility,object_key,definition,owner_user_id,created_at,updated_at
        FROM key_crm_saved_views
        WHERE owner_user_id=$1::uuid OR visibility='shared'
        ORDER BY CASE WHEN visibility='shared' THEN 0 ELSE 1 END, name ASC, updated_at DESC
        LIMIT 100`, [principal.userId]);
      return result.rows.map(mapView);
    },
    async create(principal, input) {
      validatePrincipal(principal);
      if (!input || typeof input !== 'object' || Array.isArray(input) ||
          Object.keys(input).some(key => !['id','name','visibility','objectKey','definition'].includes(key)) ||
          (input.id != null && !UUID.test(input.id)) ||
          typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 60 ||
          (input.visibility != null && !['personal','shared'].includes(input.visibility)) ||
          (input.objectKey != null && input.objectKey !== 'leads')) throw invalid();
      const visibility = input.visibility || 'personal';
      if (visibility === 'shared' && principal.role !== 'manager') throw denied();
      const definition = normalizeDefinition(input.definition);
      const result = await pool.query(`INSERT INTO key_crm_saved_views
        (id,owner_user_id,name,visibility,object_key,definition)
        VALUES(COALESCE($1::uuid,gen_random_uuid()),$2::uuid,$3,$4,'leads',$5::jsonb)
        RETURNING id,name,visibility,object_key,definition,owner_user_id,created_at,updated_at`,
        [input.id || null,principal.userId,input.name.trim(),visibility,JSON.stringify(definition)]);
      return mapView(result.rows[0]);
    },
    async remove(principal, viewId) {
      validatePrincipal(principal);
      if (!UUID.test(viewId || '')) throw invalid('invalid_saved_view_id');
      const result = await pool.query(`DELETE FROM key_crm_saved_views
        WHERE id=$1::uuid AND (owner_user_id=$2::uuid OR ($3::boolean AND visibility='shared'))
        RETURNING id`, [viewId,principal.userId,principal.role === 'manager']);
      return result.rowCount > 0;
    }
  });
}
