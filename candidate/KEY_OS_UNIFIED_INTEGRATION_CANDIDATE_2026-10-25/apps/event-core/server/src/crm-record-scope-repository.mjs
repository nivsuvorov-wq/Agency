const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { status: 403 });
const OBJECTS = Object.freeze({
  contacts: {
    id: 'id', order: 'created_at',
    select: 'r.id,r.name,r.phone,r.email,r.created_at,r.updated_at',
    from: 'key_contacts r',
    join: 'JOIN key_leads l ON l.contact_id=r.id',
    scope: 'l.responsible_user_id=$1::uuid',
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
function validate(principal) {
  if (!principal || principal.active !== true || !['agent','manager'].includes(principal.role) || !UUID.test(principal.userId || '')) throw denied();
}
export function createCrmRecordScopeRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');
  return Object.freeze({
    async list(principal, objectKey, { limit=50, offset=0 }={}) {
      validate(principal);
      const spec=OBJECTS[objectKey];
      if (!spec || !Number.isInteger(limit) || limit<1 || limit>100 || !Number.isInteger(offset) || offset<0 || offset>10000) throw Object.assign(new Error('invalid_record_query'),{status:400});
      const scope=principal.role==='manager'?spec.managerScope:spec.scope;
      const result=await pool.query(`SELECT DISTINCT ${spec.select} FROM ${spec.from} ${spec.join}
        WHERE ${scope} ORDER BY r.${spec.order} DESC,r.${spec.id} DESC LIMIT $2 OFFSET $3`,
        [principal.userId,limit,offset]);
      return result.rows;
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
