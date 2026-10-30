/**
 * SQL-scoped task repository for the first CRM authorization slice.
 *
 * A visibility policy MUST be selected explicitly by the caller. Supported candidates:
 * - lead_owner: task is visible when its linked lead belongs to the current agent (legacy behavior)
 * - task_assignee: task is visible when assigned_to is the current agent; a linked lead is still required
 * - lead_owner_and_assignee: both ownership and assignment must match the current agent
 *
 * Tasks without a linked lead remain excluded under every candidate until their ownership
 * and reassignment policy is approved. No policy is silently selected by this module.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VISIBILITY_POLICIES = new Set(['lead_owner', 'task_assignee', 'lead_owner_and_assignee']);
const denied = () => Object.assign(new Error('forbidden'), { code: 'forbidden', status: 403 });

function validCursor(cursor) {
  if (!cursor || typeof cursor !== 'object' || Array.isArray(cursor)) return false;
  if (!UUID.test(cursor.id || '')) return false;
  return typeof cursor.createdAt === 'string' && Number.isFinite(Date.parse(cursor.createdAt));
}

function validatePrincipal(principal) {
  if (!principal || principal.active !== true || principal.role !== 'agent' || !UUID.test(principal.userId || '')) {
    throw denied();
  }
}

function validateTaskId(taskId) {
  if (!UUID.test(taskId || '')) throw denied();
}

function scopePredicate(policy, actorPlaceholder = '$1', alias = 't', leadAlias = 'l') {
  switch (policy) {
    case 'lead_owner': return `${leadAlias}.responsible_user_id = ${actorPlaceholder}::uuid`;
    case 'task_assignee': return `${alias}.assigned_to = ${actorPlaceholder}::uuid`;
    case 'lead_owner_and_assignee': return `${leadAlias}.responsible_user_id = ${actorPlaceholder}::uuid AND ${alias}.assigned_to = ${actorPlaceholder}::uuid`;
    default: throw new TypeError('explicit_task_visibility_policy_required');
  }
}

export function createTaskScopeRepository(pool, { visibilityPolicy } = {}) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');
  if (!VISIBILITY_POLICIES.has(visibilityPolicy)) throw new TypeError('explicit_task_visibility_policy_required');
  const listPredicate = scopePredicate(visibilityPolicy, '$1');
  const actorScopedPredicate = scopePredicate(visibilityPolicy, '$2');
  return Object.freeze({
    visibilityPolicy,

    async listAssignedTasks(principal, { limit = 50, before = null } = {}) {
      validatePrincipal(principal);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw denied();
      if (before !== null && !validCursor(before)) throw denied();
      const values = [principal.userId, limit];
      let cursorClause = '';
      if (before !== null) {
        values.push(new Date(before.createdAt).toISOString(), before.id);
        cursorClause = 'AND (t.created_at, t.id) < ($3::timestamptz, $4::uuid)';
      }
      const result = await pool.query(
        `SELECT t.id, t.contact_id, t.lead_id, t.interaction_id, t.title, t.description,
                t.assigned_to, t.created_by, t.due_at, t.priority, t.status,
                t.created_at, t.updated_at
         FROM key_tasks AS t
         JOIN key_leads AS l ON l.lead_id = t.lead_id
         WHERE ${listPredicate} ${cursorClause}
         ORDER BY t.created_at DESC, t.id DESC
         LIMIT $2`, values);
      return result.rows;
    },

    async getAssignedTask(principal, taskId) {
      validatePrincipal(principal);
      validateTaskId(taskId);
      const result = await pool.query(
        `SELECT t.id, t.contact_id, t.lead_id, t.interaction_id, t.title, t.description,
                t.assigned_to, t.created_by, t.due_at, t.priority, t.status,
                t.created_at, t.updated_at
         FROM key_tasks AS t
         JOIN key_leads AS l ON l.lead_id = t.lead_id
         WHERE t.id = $1::uuid AND ${actorScopedPredicate}
         LIMIT 1`, [taskId, principal.userId]);
      return result.rows[0] ?? null;
    },

    async updateAssignedTaskStatus(principal, taskId, status, { requestId = '' } = {}) {
      validatePrincipal(principal);
      validateTaskId(taskId);
      if (!['open', 'completed', 'cancelled'].includes(status)) throw denied();
      // Status mutations require a transaction-capable pool: an audit event must commit
      // atomically with the state change. Fail closed rather than silently mutate without audit.
      if (typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const current = await client.query(
          `SELECT t.id, t.contact_id, t.lead_id, t.title, t.status, t.updated_at
           FROM key_tasks AS t
           JOIN key_leads AS l ON l.lead_id = t.lead_id
           WHERE t.id = $1::uuid AND ${actorScopedPredicate}
           FOR UPDATE OF t`,
          [taskId, principal.userId]);
        const prior = current.rows[0];
        if (!prior) {
          await client.query('COMMIT');
          return null;
        }
        if (prior.status === status) {
          await client.query('COMMIT');
          return prior;
        }
        const updatedResult = await client.query(
          `UPDATE key_tasks AS t
           SET status = $3, updated_at = now()
           FROM key_leads AS l
           WHERE t.id = $1::uuid
             AND l.lead_id = t.lead_id
             AND ${actorScopedPredicate}
           RETURNING t.id, t.contact_id, t.lead_id, t.title, t.status, t.updated_at`,
          [taskId, principal.userId, status]);
        const updated = updatedResult.rows[0];
        if (!updated) {
          await client.query('ROLLBACK');
          return null;
        }
        await client.query(
          `INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id)
           VALUES ($1::uuid, 'task.status_changed', 'task', $2::uuid, $3::jsonb, $4::jsonb, $5)`,
          [principal.userId, taskId, JSON.stringify({ status: prior.status }), JSON.stringify({ status: updated.status }),
            typeof requestId === 'string' ? requestId.slice(0, 200) : '']);
        await client.query('COMMIT');
        return updated;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  });
}

export const TASK_VISIBILITY_POLICIES = Object.freeze([...VISIBILITY_POLICIES]);
