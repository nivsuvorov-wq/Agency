/**
 * SQL-scoped task repository for the owner-approved first CRM authorization slice.
 *
 * Agent task READ scope is fixed: task assignee OR current responsible agent of
 * the linked lead. The linked-lead join is mandatory, so standalone tasks remain
 * excluded. Read visibility is deliberately separate from mutation permission.
 *
 * Task status mutation requires the explicit task_assignee SQL scope plus the
 * hard-coded owner-approved transition graph and an injected additional policy.
 * Status changes increment the shared assignment_version used by lead-handoff
 * previews, invalidating stale previews even if a later operation changes status.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TASK_STATUS_MUTATION_POLICIES = new Set(['task_assignee']);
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

function readPredicate(actorPlaceholder, alias = 't', leadAlias = 'l') {
  return `(${alias}.assigned_to = ${actorPlaceholder}::uuid OR ${leadAlias}.responsible_user_id = ${actorPlaceholder}::uuid)`;
}

function statusMutationPredicate(policy, actorPlaceholder = '$2', alias = 't') {
  if (policy === undefined || policy === null) return null;
  if (!TASK_STATUS_MUTATION_POLICIES.has(policy)) throw new TypeError('explicit_task_status_mutation_policy_required');
  return `${alias}.assigned_to = ${actorPlaceholder}::uuid`;
}

export function createTaskScopeRepository(pool, { statusMutationPolicy, statusTransitionPolicy } = {}) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');
  if (statusMutationPolicy !== undefined && !TASK_STATUS_MUTATION_POLICIES.has(statusMutationPolicy)) {
    throw new TypeError('explicit_task_status_mutation_policy_required');
  }
  if (statusTransitionPolicy !== undefined && typeof statusTransitionPolicy !== 'function') {
    throw new TypeError('explicit_task_status_transition_policy_required');
  }
  const listReadPredicate = readPredicate('$1');
  const actorReadPredicate = readPredicate('$2');
  const statusPredicate = statusMutationPredicate(statusMutationPolicy);

  return Object.freeze({
    statusMutationPolicy: statusMutationPolicy ?? null,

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
        `SELECT t.id, t.contact_id, t.lead_id, t.interaction_id, 'follow_up'::text AS task_type,
                t.assigned_to, t.created_by, t.due_at, t.priority, t.status,
                t.created_at, t.updated_at
         FROM key_tasks AS t
         JOIN key_leads AS l ON l.lead_id = t.lead_id
         WHERE ${listReadPredicate} ${cursorClause}
         ORDER BY t.created_at DESC, t.id DESC
         LIMIT $2`, values);
      return result.rows;
    },

    async getAssignedTask(principal, taskId) {
      validatePrincipal(principal);
      validateTaskId(taskId);
      const result = await pool.query(
        `SELECT t.id, t.contact_id, t.lead_id, t.interaction_id, 'follow_up'::text AS task_type,
                t.assigned_to, t.created_by, t.due_at, t.priority, t.status,
                t.created_at, t.updated_at
         FROM key_tasks AS t
         JOIN key_leads AS l ON l.lead_id = t.lead_id
         WHERE t.id = $1::uuid AND ${actorReadPredicate}
         LIMIT 1`, [taskId, principal.userId]);
      return result.rows[0] ?? null;
    },

    async updateAssignedTaskStatus(principal, taskId, status, { requestId = '' } = {}) {
      validatePrincipal(principal);
      validateTaskId(taskId);
      if (!['open', 'completed', 'cancelled'].includes(status)) throw denied();
      if (!statusPredicate) throw new TypeError('explicit_task_status_mutation_policy_required');
      if (typeof statusTransitionPolicy !== 'function') throw new TypeError('explicit_task_status_transition_policy_required');
      // Status mutations require a transaction-capable pool: audit must commit atomically.
      if (typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        // Serialize with employee deactivation and reject stale principals before
        // locking or mutating a task. Keep this actor-row lock through audit commit.
        const actor = await client.query(
          'SELECT id, role, active FROM key_users WHERE id=$1::uuid FOR SHARE',
          [principal.userId]
        );
        if (!actor.rowCount || actor.rows[0].active !== true || actor.rows[0].role !== principal.role) {
          throw denied();
        }
        const current = await client.query(
          `SELECT t.id, t.contact_id, t.lead_id, 'follow_up'::text AS task_type, t.status, t.assignment_version, t.updated_at
           FROM key_tasks AS t
           JOIN key_leads AS l ON l.lead_id = t.lead_id
           WHERE t.id = $1::uuid AND ${statusPredicate}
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
        let transitionAllowed = isFirstSliceTaskStatusTransitionAllowed({
          actorId: principal.userId,
          role: principal.role,
          taskId,
          fromStatus: prior.status,
          toStatus: status
        });
        try {
          transitionAllowed = transitionAllowed && (await statusTransitionPolicy(Object.freeze({
            actorId: principal.userId,
            role: principal.role,
            taskId,
            fromStatus: prior.status,
            toStatus: status
          }))) === true;
        } catch { transitionAllowed = false; }
        if (!transitionAllowed) throw denied();
        const updatedResult = await client.query(
          `UPDATE key_tasks AS t
           SET status = $3,
               assignment_version = t.assignment_version + 1,
               updated_at = now()
           FROM key_leads AS l
           WHERE t.id = $1::uuid
             AND l.lead_id = t.lead_id
             AND ${statusPredicate}
             AND t.assignment_version = $4
           RETURNING t.id, t.contact_id, t.lead_id, 'follow_up'::text AS task_type, t.status, t.assignment_version, t.updated_at`,
          [taskId, principal.userId, status, prior.assignment_version]);
        const updated = updatedResult.rows[0];
        if (!updated) {
          await client.query('ROLLBACK');
          return null;
        }
        await client.query(
          `INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id)
           VALUES ($1::uuid, 'task.status_changed', 'task', $2::uuid, $3::jsonb, $4::jsonb, $5)`,
          [principal.userId, taskId, JSON.stringify({ status: prior.status, assignmentVersion: Number(prior.assignment_version) }),
            JSON.stringify({ status: updated.status, assignmentVersion: Number(updated.assignment_version) }),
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

export const TASK_VISIBILITY_POLICY = 'task_assignee_or_lead_owner';


/**
 * Owner-approved first-slice transition graph.
 * The repository separately enforces current task assignee in SQL under row lock.
 * Same-state requests are handled as no-ops before this policy is consulted.
 */
export function isFirstSliceTaskStatusTransitionAllowed(transition) {
  return Boolean(
    transition &&
    transition.role === 'agent' &&
    transition.fromStatus === 'open' &&
    (transition.toStatus === 'completed' || transition.toStatus === 'cancelled')
  );
}
