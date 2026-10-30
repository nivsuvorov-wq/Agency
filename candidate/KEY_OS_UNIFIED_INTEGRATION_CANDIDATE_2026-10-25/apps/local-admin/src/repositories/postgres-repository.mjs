import { randomUUID } from 'node:crypto';
import { encodeListCursor, LIST_DEFAULT_LIMIT, LIST_MAX_LIMIT } from '../application/list-pagination.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const collections = new Set(['leads', 'tasks', 'events', 'audit']);
const assertCollection = value => { if (!collections.has(value)) throw new Error(`Unsupported collection: ${value}`); };
const requireRole = (role, allowed, operation) => { if (!allowed.includes(role)) throw new Error(`role_not_authorized:${operation}`); };
const requireManagerOrAdmin = (role, operation) => requireRole(role, ['admin', 'manager'], operation);
const requireReadableRole = role => requireRole(role, ['admin', 'manager', 'agent'], 'read');
const requireUuid = (value, name) => { if (!UUID.test(String(value || ''))) throw new Error(`${name}_must_be_uuid`); return value; };
const iso = value => value instanceof Date ? value.toISOString() : value == null ? null : new Date(value).toISOString();
const json = value => typeof value === 'string' ? JSON.parse(value) : value;

function mapLead(row) {
  if (!row) return null;
  return { id: row.id, name: row.name, phone: row.phone || '', email: row.email || '', source: row.source || '', status: row.status, assignedTo: row.assigned_to_user_id || 'Не назначен', version: row.version, createdAt: iso(row.created_at), updatedAt: iso(row.updated_at) };
}
function mapTask(row) {
  if (!row) return null;
  return { id: row.id, leadId: row.lead_id, title: row.title, status: row.status, dueAt: iso(row.due_at), unscheduled: row.due_at == null, version: row.version, createdAt: iso(row.created_at), updatedAt: iso(row.updated_at) };
}
function mapEvent(row) {
  if (!row) return null;
  return { id: row.id, provider: row.provider, externalEventId: row.external_event_id, type: row.event_type, leadId: row.lead_id, status: row.status, deliveryCount: row.delivery_count, createdAt: iso(row.first_seen_at), lastSeenAt: iso(row.last_seen_at) };
}
function mapAudit(row) {
  if (!row) return null;
  return { id: row.id, action: row.action, entityType: row.entity_type, entityId: row.entity_id, details: json(row.details) || {}, createdAt: iso(row.created_at) };
}
function assigneeId(value) {
  if (value == null || value === '' || value === 'Не назначен') return null;
  return requireUuid(value, 'assignedToUserId');
}

async function assertActiveOrganization(client, organizationId) {
  const result = await client.query('SELECT status FROM organizations WHERE id=$1 FOR SHARE', [organizationId]);
  if (result.rows[0]?.status !== 'active') throw new Error('organization_not_active');
}

async function assertActiveMembership(client, organizationId, userId, role = null) {
  const values = [organizationId, userId];
  const result = await client.query(`SELECT m.status AS membership_status, u.status AS user_status, o.status AS organization_status, m.role
    FROM organization_memberships m
    JOIN users u ON u.id=m.user_id
    JOIN organizations o ON o.id=m.organization_id
    WHERE m.organization_id=$1 AND m.user_id=$2
    FOR SHARE OF m, u, o`, values);
  const row = result.rows[0];
  if (!row || row.membership_status !== 'active' || row.user_status !== 'active' || row.organization_status !== 'active') {
    throw new Error('active_organization_membership_required');
  }
  if (role && row.role !== role) throw new Error(`active_${role}_membership_required`);
  return row;
}

/**
 * PostgreSQL adapter for the repository contract. It is intentionally not wired into the
 * localhost server until identity/session context and organization authorization exist.
 * `pool` is a pg.Pool-compatible object; organizationId must come from trusted server context,
 * never directly from an untrusted request body.
 */
export class PostgresRepository {
  constructor({ pool, organizationId, actorUserId }) {
    if (!pool || typeof pool.connect !== 'function' || typeof pool.query !== 'function') throw new Error('postgres_pool_required');
    this.pool = pool;
    this.organizationId = requireUuid(organizationId, 'organizationId');
    this.actorUserId = requireUuid(actorUserId, 'actorUserId');
  }

  async _authorizedRead(work) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await assertActiveOrganization(client, this.organizationId);
      const membership = await assertActiveMembership(client, this.organizationId, this.actorUserId);
      requireReadableRole(membership.role);
      const result = await work(client, membership.role);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch {}
      throw error;
    } finally {
      client.release();
    }
  }

  async list(collection, { limit = LIST_DEFAULT_LIMIT, cursor = null } = {}) {
    assertCollection(collection);
    if (!Number.isInteger(limit) || limit < 1 || limit > LIST_MAX_LIMIT) throw Object.assign(new Error('invalid_limit'), { status: 400 });
    return this._authorizedRead(async (client, role) => {
      let from; let timestampColumn; let mapper; let visibility = ''; let alias;
      if (collection === 'audit') {
        requireManagerOrAdmin(role, 'audit.read');
        from = 'audit_log a'; alias = 'a'; timestampColumn = 'a.created_at'; mapper = mapAudit;
      } else if (collection === 'leads') {
        from = 'leads l'; alias = 'l'; timestampColumn = 'l.updated_at'; mapper = mapLead;
        if (role === 'agent') visibility = ' AND l.assigned_to_user_id=ACTOR_PARAM';
      } else if (collection === 'tasks') {
        from = 'tasks t'; alias = 't'; timestampColumn = 't.created_at'; mapper = mapTask;
        if (role === 'agent') visibility = ' AND EXISTS (SELECT 1 FROM leads l WHERE l.organization_id=t.organization_id AND l.id=t.lead_id AND l.assigned_to_user_id=ACTOR_PARAM)';
      } else {
        from = 'external_event_ledger e'; alias = 'e'; timestampColumn = 'e.first_seen_at'; mapper = mapEvent;
        if (role === 'agent') visibility = ' AND e.lead_id IS NOT NULL AND EXISTS (SELECT 1 FROM leads l WHERE l.organization_id=e.organization_id AND l.id=e.lead_id AND l.assigned_to_user_id=ACTOR_PARAM)';
      }
      const params = [this.organizationId, limit + 1];
      const where = [`${alias}.organization_id=$1`];
      if (cursor) {
        params.push(cursor.timestamp, cursor.id);
        where.push(`(${timestampColumn} < $3 OR (${timestampColumn} = $3 AND ${alias}.id > $4))`);
      }
      if (visibility.includes('ACTOR_PARAM')) {
        params.push(this.actorUserId);
        visibility = visibility.replaceAll('ACTOR_PARAM', `$${params.length}`);
      }
      const sql = `SELECT ${alias}.* FROM ${from} WHERE ${where.join(' AND ')}${visibility} ORDER BY ${timestampColumn} DESC, ${alias}.id ASC LIMIT $2`;
      const result = await client.query(sql, params);
      const hasMore = result.rows.length > limit;
      const rows = hasMore ? result.rows.slice(0, limit) : result.rows;
      const items = rows.map(mapper);
      return { items, page: { limit, hasMore, nextCursor: hasMore && items.length ? encodeListCursor(collection, items.at(-1)) : null } };
    });
  }
  async getDashboardSummary() {
    return this._authorizedRead(async (client, role) => {
      let counts; let recentAudit;
      if (role === 'agent') {
        counts = await client.query(`SELECT
          (SELECT count(*)::int FROM leads WHERE organization_id=$1 AND assigned_to_user_id=$2) AS leads,
          (SELECT count(*)::int FROM tasks t WHERE t.organization_id=$1 AND t.status NOT IN ('done','cancelled') AND EXISTS (SELECT 1 FROM leads l WHERE l.organization_id=t.organization_id AND l.id=t.lead_id AND l.assigned_to_user_id=$2)) AS "openTasks",
          (SELECT count(*)::int FROM tasks t WHERE t.organization_id=$1 AND t.due_at IS NULL AND t.status NOT IN ('done','cancelled') AND EXISTS (SELECT 1 FROM leads l WHERE l.organization_id=t.organization_id AND l.id=t.lead_id AND l.assigned_to_user_id=$2)) AS "unscheduledTasks",
          (SELECT count(*)::int FROM external_event_ledger e WHERE e.organization_id=$1 AND e.lead_id IS NOT NULL AND EXISTS (SELECT 1 FROM leads l WHERE l.organization_id=e.organization_id AND l.id=e.lead_id AND l.assigned_to_user_id=$2)) AS events,
          (SELECT count(*)::int FROM external_event_ledger e WHERE e.organization_id=$1 AND e.delivery_count>1 AND e.lead_id IS NOT NULL AND EXISTS (SELECT 1 FROM leads l WHERE l.organization_id=e.organization_id AND l.id=e.lead_id AND l.assigned_to_user_id=$2)) AS duplicates`, [this.organizationId, this.actorUserId]);
        recentAudit = { rows: [] };
      } else {
        counts = await client.query(`SELECT
          (SELECT count(*)::int FROM leads WHERE organization_id = $1) AS leads,
          (SELECT count(*)::int FROM tasks WHERE organization_id = $1 AND status NOT IN ('done','cancelled')) AS "openTasks",
          (SELECT count(*)::int FROM tasks WHERE organization_id = $1 AND due_at IS NULL AND status NOT IN ('done','cancelled')) AS "unscheduledTasks",
          (SELECT count(*)::int FROM external_event_ledger WHERE organization_id = $1) AS events,
          (SELECT count(*)::int FROM external_event_ledger WHERE organization_id = $1 AND delivery_count > 1) AS duplicates`, [this.organizationId]);
        recentAudit = await client.query('SELECT * FROM audit_log WHERE organization_id = $1 ORDER BY created_at DESC, id LIMIT 8', [this.organizationId]);
      }
      return { counts: counts.rows[0], recentAudit: recentAudit.rows.map(mapAudit), mode: 'POSTGRES_INTERNAL' };
    });
  }

  async transaction(work) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await assertActiveOrganization(client, this.organizationId);
      const membership = await assertActiveMembership(client, this.organizationId, this.actorUserId);
      const role = membership.role;
      const tx = {
        getLead: async id => {
          if (role === 'agent') { const r = await client.query('SELECT * FROM leads WHERE organization_id=$1 AND id=$2 AND assigned_to_user_id=$3', [this.organizationId, id, this.actorUserId]); return mapLead(r.rows[0]); }
          requireManagerOrAdmin(role, 'lead.read');
          const r = await client.query('SELECT * FROM leads WHERE organization_id=$1 AND id=$2', [this.organizationId, id]); return mapLead(r.rows[0]);
        },
        getTask: async id => {
          if (role === 'agent') { const r = await client.query('SELECT t.* FROM tasks t JOIN leads l ON l.organization_id=t.organization_id AND l.id=t.lead_id WHERE t.organization_id=$1 AND t.id=$2 AND l.assigned_to_user_id=$3', [this.organizationId, id, this.actorUserId]); return mapTask(r.rows[0]); }
          requireManagerOrAdmin(role, 'task.read');
          const r = await client.query('SELECT * FROM tasks WHERE organization_id=$1 AND id=$2', [this.organizationId, id]); return mapTask(r.rows[0]);
        },
        insertLead: async lead => {
          requireManagerOrAdmin(role, 'lead.create');
          const assignedUserId = assigneeId(lead.assignedTo);
          if (assignedUserId) await assertActiveMembership(client, this.organizationId, assignedUserId, 'agent');
          const r = await client.query(`INSERT INTO leads (id, organization_id, name, phone, email, source, status, assigned_to_user_id, created_by_user_id, updated_by_user_id, version, created_at, updated_at)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9,$10,$11,$12) RETURNING *`,
            [lead.id, this.organizationId, lead.name, lead.phone || null, lead.email || null, lead.source || null, lead.status, assignedUserId, this.actorUserId, lead.version || 1, lead.createdAt, lead.updatedAt]);
          return mapLead(r.rows[0]);
        },
        insertTask: async task => {
          requireManagerOrAdmin(role, 'task.create');
          const r = await client.query(`INSERT INTO tasks (id, organization_id, lead_id, title, status, due_at, created_by_user_id, updated_by_user_id, version, created_at)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$7,$8,$9) RETURNING *`,
            [task.id, this.organizationId, task.leadId, task.title, task.status, task.dueAt, this.actorUserId, task.version || 1, task.createdAt]);
          return mapTask(r.rows[0]);
        },
        updateLead: async (id, expectedVersion, changes) => {
          if (Object.hasOwn(changes, 'assignedTo')) {
            requireManagerOrAdmin(role, 'lead.reassign');
            const assignedUserId = assigneeId(changes.assignedTo);
          if (assignedUserId) await assertActiveMembership(client, this.organizationId, assignedUserId, 'agent');
          }
          const values = []; const sets = [];
          const allowed = { status: 'status', assignedTo: 'assigned_to_user_id', updatedAt: 'updated_at' };
          for (const [key, column] of Object.entries(allowed)) if (Object.hasOwn(changes, key)) { values.push(key === 'assignedTo' ? assigneeId(changes[key]) : changes[key]); sets.push(`${column}=$${values.length}`); }
          values.push(this.actorUserId); const actorIndex = values.length; sets.push(`updated_by_user_id=$${actorIndex}`);
          sets.push('version=version+1');
          values.push(id); const idIndex = values.length;
          values.push(this.organizationId); const orgIndex = values.length;
          values.push(expectedVersion); const versionIndex = values.length;
          const visibilityClause = role === 'agent' ? ` AND assigned_to_user_id=$${actorIndex}` : '';
          const updated = await client.query(`UPDATE leads SET ${sets.join(', ')} WHERE id=$${idIndex} AND organization_id=$${orgIndex} AND version=$${versionIndex}${visibilityClause} RETURNING *`, values);
          if (updated.rows[0]) return { kind: 'updated', item: mapLead(updated.rows[0]) };
          const current = role === 'agent'
            ? await client.query('SELECT version FROM leads WHERE id=$1 AND organization_id=$2 AND assigned_to_user_id=$3', [id, this.organizationId, this.actorUserId])
            : await client.query('SELECT version FROM leads WHERE id=$1 AND organization_id=$2', [id, this.organizationId]);
          return current.rows[0] ? { kind: 'conflict', currentVersion: current.rows[0].version } : { kind: 'not_found' };
        },
        updateTask: async (id, expectedVersion, changes) => {
          requireManagerOrAdmin(role, 'task.update');
          const values = []; const sets = [];
          const allowed = { status: 'status', dueAt: 'due_at', updatedAt: 'updated_at' };
          for (const [key, column] of Object.entries(allowed)) if (Object.hasOwn(changes, key)) { values.push(changes[key]); sets.push(`${column}=$${values.length}`); }
          values.push(this.actorUserId); sets.push(`updated_by_user_id=$${values.length}`);
          sets.push('version=version+1'); values.push(id); const idIndex = values.length;
          values.push(this.organizationId); const orgIndex = values.length; values.push(expectedVersion); const versionIndex = values.length;
          const updated = await client.query(`UPDATE tasks SET ${sets.join(', ')} WHERE id=$${idIndex} AND organization_id=$${orgIndex} AND version=$${versionIndex} RETURNING *`, values);
          if (updated.rows[0]) return { kind: 'updated', item: mapTask(updated.rows[0]) };
          const current = await client.query('SELECT version FROM tasks WHERE id=$1 AND organization_id=$2', [id, this.organizationId]);
          return current.rows[0] ? { kind: 'conflict', currentVersion: current.rows[0].version } : { kind: 'not_found' };
        },
        upsertEvent: async event => {
          requireManagerOrAdmin(role, 'event.ingest');
          const r = await client.query(`INSERT INTO external_event_ledger (id, organization_id, provider, external_event_id, event_type, lead_id, status, delivery_count, first_seen_at, last_seen_at)
            VALUES ($1,$2,$3,$4,$5,$6,$7,1,$8,$8)
            ON CONFLICT (organization_id, provider, external_event_id, event_type)
            DO UPDATE SET delivery_count=external_event_ledger.delivery_count+1, last_seen_at=EXCLUDED.last_seen_at
            RETURNING *, (delivery_count = 1) AS inserted`,
            [event.id, this.organizationId, event.provider, event.externalEventId, event.type, event.leadId, event.status, event.createdAt]);
          const row = r.rows[0];
          return { event: mapEvent(row), duplicate: !row.inserted };
        },
        recordAudit: async (action, entityType, entityId, details = {}) => {
          await client.query(`INSERT INTO audit_log (id, organization_id, actor_user_id, action, entity_type, entity_id, details)
            VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`, [randomUUID(), this.organizationId, this.actorUserId, action, entityType, entityId, JSON.stringify(details)]);
        }
      };
      const result = await work(tx);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch {}
      throw error;
    } finally { client.release(); }
  }
}
