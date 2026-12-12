import { createWorkflowTriggerOutboxRepository } from './crm-workflow-trigger-outbox-repository.mjs';
import { createHash } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = (code = 'forbidden') => Object.assign(new Error(code), { code, status: 403 });
const invalid = (field) => Object.assign(new Error('invalid_' + field), { code: 'KEY_ASSIGNMENT_VALIDATION_ERROR', status: 400 });
const conflict = (code = 'KEY_ASSIGNMENT_CONFLICT') => Object.assign(new Error(code), { code, status: 409 });

function uuid(value, field) {
  if (typeof value !== 'string' || !UUID.test(value)) throw invalid(field);
  return value.toLowerCase();
}
function text(value, field, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw invalid(field);
  return value.trim();
}
function version(value, field) {
  if (!Number.isSafeInteger(value) || value < 1) throw invalid(field);
  return value;
}
function normalizedCommand(command) {
  if (!command || typeof command !== 'object' || Array.isArray(command)) throw invalid('command');
  if (command.taskHandoffs != null && !Array.isArray(command.taskHandoffs)) throw invalid('task_handoffs');
  const taskHandoffs = (command.taskHandoffs ?? []).map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw invalid('task_handoff');
    return ({
    taskId: uuid(item.taskId, 'task_id'),
    expectedAssigneeId: uuid(item.expectedAssigneeId, 'expected_task_assignee_id'),
    expectedVersion: version(item.expectedVersion, 'expected_task_version'),
    newAssigneeId: uuid(item.newAssigneeId, 'new_task_assignee_id')
  });
  }).sort((a, b) => a.taskId.localeCompare(b.taskId));
  if (new Set(taskHandoffs.map((item) => item.taskId)).size !== taskHandoffs.length) {
    throw invalid('duplicate_task_id');
  }
  return {
    leadId: uuid(command.leadId, 'lead_id'),
    targetAgentId: uuid(command.targetAgentId, 'target_agent_id'),
    expectedCurrentAssigneeId: command.expectedCurrentAssigneeId == null
      ? null : uuid(command.expectedCurrentAssigneeId, 'expected_current_assignee_id'),
    expectedLeadVersion: version(command.expectedLeadVersion, 'expected_lead_version'),
    requestId: text(command.requestId, 'request_id', 200),
    reason: command.reason == null ? '' : text(command.reason, 'reason', 1000),
    taskHandoffs
  };
}
function hashPayload(payload) {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function trustedManagerPrincipal(principal) {
  const actorId = uuid(principal?.userId, 'trusted_actor_id');
  if (principal.active !== true || principal.role !== 'manager' ||
      principal.authMethod !== 'server-session' ||
      typeof principal.sessionIdHash !== 'string' ||
      !/^[0-9a-f]{64}$/.test(principal.sessionIdHash)) {
    throw denied('trusted_manager_session_required');
  }
  return actorId;
}

function assertPolicies(authorize, isEligibleTaskRecipient) {
  if (typeof authorize !== 'function') throw new TypeError('explicit_assignment_authorization_policy_required');
  if (typeof isEligibleTaskRecipient !== 'function') throw new TypeError('explicit_task_recipient_policy_required');
}

/**
 * Canonical, transport-agnostic Event Core manager assignment/handoff command.
 * Both authorization and task-recipient eligibility are mandatory injected
 * policies; no recipient role policy is selected here. HTTP exposure is owned
 * by createCrmHttpHandler through the trusted runtime adapter below.
 */
export function createLeadAssignmentRepository(pool, { authorize, isEligibleTaskRecipient } = {}) {
  const workflowOutbox = createWorkflowTriggerOutboxRepository();
  if (!pool || typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');
  assertPolicies(authorize, isEligibleTaskRecipient);

  return Object.freeze({
    async previewLeadReassignment(principal, leadIdInput) {
      const actorId = trustedManagerPrincipal(principal);
      const leadId = uuid(leadIdInput, 'lead_id');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const actorResult = await client.query(
          `SELECT id, role, active
           FROM key_users
           WHERE id = $1::uuid
           FOR SHARE`,
          [actorId]
        );
        const actor = actorResult.rows[0];
        if (!actor || actor.active !== true || actor.role !== 'manager') throw denied();
        if (await authorize({ client, actor, action: 'lead.reassign' }) !== true) {
          throw denied('lead_assignment_permission_denied');
        }
        const leadResult = await client.query(
          `SELECT lead_id, responsible_user_id, assignment_version
           FROM key_leads
           WHERE lead_id = $1::uuid
           FOR SHARE`,
          [leadId]
        );
        const lead = leadResult.rows[0];
        if (!lead) throw conflict('KEY_ASSIGNMENT_LEAD_NOT_AVAILABLE');
        const taskResult = await client.query(
          `SELECT id, assigned_to, due_at, priority, assignment_version
           FROM key_tasks
           WHERE lead_id = $1::uuid AND status = 'open'
           ORDER BY id`,
          [leadId]
        );
        await client.query('COMMIT');
        return {
          leadId,
          currentAssigneeId: lead.responsible_user_id ?? null,
          leadVersion: Number(lead.assignment_version),
          tasks: taskResult.rows.map((task) => ({
            taskId: task.id,
            assignedTo: task.assigned_to,
            dueAt: task.due_at,
            priority: task.priority,
            taskVersion: Number(task.assignment_version)
          }))
        };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },

    async assignLead(principal, input) {
      const actorId = trustedManagerPrincipal(principal);
      const command = normalizedCommand(input);
      const isReassignment = command.expectedCurrentAssigneeId !== null;
      const action = isReassignment ? 'lead.reassign' : 'lead.assign';

      if (isReassignment && command.targetAgentId !== command.expectedCurrentAssigneeId && !command.reason) {
        throw invalid('reassignment_reason');
      }
      if (!isReassignment && command.taskHandoffs.length) throw invalid('initial_assignment_task_handoffs');
      if (isReassignment && command.targetAgentId === command.expectedCurrentAssigneeId && command.taskHandoffs.length) {
        throw invalid('same_agent_task_handoffs');
      }

      const payloadHash = hashPayload(command);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        // Serialize retries by trusted actor and request ID.
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          ['lead-assignment:' + actorId + ':' + command.requestId]
        );

        // Lock actor and all proposed recipients in one globally sorted order.
        // This prevents actor/recipient lock inversion if future policy permits
        // manager recipients. No recipient-role policy is selected by this spike.
        const userIds = [...new Set([
          actorId,
          command.targetAgentId,
          ...command.taskHandoffs.map((item) => item.newAssigneeId)
        ])].sort();
        const usersResult = await client.query(
          `SELECT id, role, active
           FROM key_users
           WHERE id = ANY($1::uuid[])
           ORDER BY id
           FOR SHARE`,
          [userIds]
        );
        const users = new Map(usersResult.rows.map((row) => [row.id, row]));
        const actor = users.get(actorId);
        if (!actor || actor.active !== true || actor.role !== 'manager') throw denied();
        if (principal.active !== true || principal.role !== 'manager') throw denied();
        if (await authorize({ client, actor, action }) !== true) {
          throw denied('lead_assignment_permission_denied');
        }

        const prior = await client.query(
          `SELECT payload_hash, result
           FROM key_lead_assignment_commands
           WHERE actor_id = $1::uuid AND request_id = $2`,
          [actorId, command.requestId]
        );
        if (prior.rowCount) {
          if (prior.rows[0].payload_hash !== payloadHash) {
            throw conflict('KEY_ASSIGNMENT_IDEMPOTENCY_CONFLICT');
          }
          await client.query('COMMIT');
          return { ...prior.rows[0].result, duplicate: true };
        }

        const leadResult = await client.query(
          `SELECT lead_id, responsible_user_id, assignment_version
           FROM key_leads
           WHERE lead_id = $1::uuid
           FOR UPDATE`,
          [command.leadId]
        );
        const lead = leadResult.rows[0];
        if (!lead) throw conflict('KEY_ASSIGNMENT_LEAD_NOT_AVAILABLE');
        const currentAssigneeId = lead.responsible_user_id ?? null;
        if (currentAssigneeId !== command.expectedCurrentAssigneeId ||
            Number(lead.assignment_version) !== command.expectedLeadVersion) {
          throw conflict('KEY_ASSIGNMENT_STALE_LEAD');
        }

        const targetAgent = users.get(command.targetAgentId);
        if (!targetAgent || targetAgent.active !== true || targetAgent.role !== 'agent') {
          throw conflict('KEY_ASSIGNMENT_TARGET_NOT_ELIGIBLE');
        }

        if (currentAssigneeId === command.targetAgentId) {
          const result = {
            duplicate: false,
            noOp: true,
            leadId: command.leadId,
            assigneeId: currentAssigneeId,
            leadVersion: Number(lead.assignment_version)
          };
          await client.query(
            `INSERT INTO key_lead_assignment_commands (actor_id, request_id, payload_hash, result)
             VALUES ($1::uuid, $2, $3, $4::jsonb)`,
            [actorId, command.requestId, payloadHash, JSON.stringify(result)]
          );
          await client.query('COMMIT');
          return result;
        }

        if (isReassignment && command.targetAgentId === command.expectedCurrentAssigneeId) {
          throw conflict('KEY_ASSIGNMENT_EXPECTED_ASSIGNEE_MISMATCH');
        }

        if (isReassignment) {
          const taskResult = await client.query(
            `SELECT id, assigned_to, assignment_version
             FROM key_tasks
             WHERE lead_id = $1::uuid AND status = 'open'
             ORDER BY id
             FOR UPDATE`,
            [command.leadId]
          );
          const actual = new Map(taskResult.rows.map((task) => [task.id, task]));
          if (actual.size !== command.taskHandoffs.length ||
              command.taskHandoffs.some((item) => !actual.has(item.taskId))) {
            throw conflict('KEY_ASSIGNMENT_OPEN_TASK_SET_CHANGED');
          }
          for (const handoff of command.taskHandoffs) {
            const task = actual.get(handoff.taskId);
            if (task.assigned_to !== handoff.expectedAssigneeId ||
                Number(task.assignment_version) !== handoff.expectedVersion) {
              throw conflict('KEY_ASSIGNMENT_STALE_TASK');
            }
            const recipient = users.get(handoff.newAssigneeId);
            if (!recipient || recipient.active !== true ||
                await isEligibleTaskRecipient({ client, actor, recipient }) !== true) {
              throw conflict('KEY_ASSIGNMENT_TASK_RECIPIENT_NOT_ELIGIBLE');
            }
          }
        }

        const updatedLead = await client.query(
          `UPDATE key_leads
           SET responsible_user_id = $2::uuid,
               assignment_version = assignment_version + 1,
               updated_at = now()
           WHERE lead_id = $1::uuid AND assignment_version = $3
           RETURNING assignment_version`,
          [command.leadId, command.targetAgentId, command.expectedLeadVersion]
        );
        if (!updatedLead.rowCount) throw conflict('KEY_ASSIGNMENT_STALE_LEAD');

        await client.query(
          `INSERT INTO key_lead_assignments
             (lead_id, previous_assignee_id, new_assignee_id, actor_id, request_id, reason)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, $6)`,
          [command.leadId, currentAssigneeId, command.targetAgentId, actorId,
            command.requestId, command.reason || null]
        );

        const changedTaskIds = [];
        for (const handoff of command.taskHandoffs) {
          if (handoff.expectedAssigneeId === handoff.newAssigneeId) continue;
          const updatedTask = await client.query(
            `UPDATE key_tasks
             SET assigned_to = $2::uuid,
                 assignment_version = assignment_version + 1,
                 updated_at = now()
             WHERE id = $1::uuid
               AND lead_id = $3::uuid
               AND status = 'open'
               AND assignment_version = $4
               AND assigned_to = $5::uuid
             RETURNING id`,
            [handoff.taskId, handoff.newAssigneeId, command.leadId,
              handoff.expectedVersion, handoff.expectedAssigneeId]
          );
          if (!updatedTask.rowCount) throw conflict('KEY_ASSIGNMENT_STALE_TASK');
          await client.query(
            `INSERT INTO key_task_assignments
               (task_id, lead_id, previous_assignee_id, new_assignee_id, actor_id, request_id)
             VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6)`,
            [handoff.taskId, command.leadId, handoff.expectedAssigneeId,
              handoff.newAssigneeId, actorId, command.requestId]
          );
          changedTaskIds.push(handoff.taskId);
          await client.query(
            `INSERT INTO key_audit_events
               (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id)
             VALUES ($1::uuid, 'task.reassigned', 'task', $2::uuid, $3::jsonb, $4::jsonb, $5)`,
            [actorId, handoff.taskId,
              JSON.stringify({ assignedTo: handoff.expectedAssigneeId, assignmentVersion: handoff.expectedVersion }),
              JSON.stringify({ assignedTo: handoff.newAssigneeId, assignmentVersion: handoff.expectedVersion + 1 }),
              command.requestId]
          );
        }

        const leadAudit = await client.query(
          `INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id)
           VALUES ($1::uuid, $2, 'lead', $3::uuid, $4::jsonb, $5::jsonb, $6)
           RETURNING id::text AS id, event_type, entity_type, entity_id::text AS entity_id,
                     occurred_at, after_state`,
          [actorId, isReassignment ? 'lead.reassigned' : 'lead.assigned', command.leadId,
            JSON.stringify({ responsibleUserId: currentAssigneeId, assignmentVersion: command.expectedLeadVersion }),
            JSON.stringify({ responsibleUserId: command.targetAgentId,
              assignmentVersion: Number(updatedLead.rows[0].assignment_version),
              changedTaskCount: changedTaskIds.length }),
            command.requestId]
        );
        await workflowOutbox.appendAuditOccurrence({ auditEvent: leadAudit.rows[0], transactionClient: client });

        const result = {
          duplicate: false,
          noOp: false,
          leadId: command.leadId,
          previousAssigneeId: currentAssigneeId,
          assigneeId: command.targetAgentId,
          leadVersion: Number(updatedLead.rows[0].assignment_version),
          changedTaskIds
        };
        await client.query(
          `INSERT INTO key_lead_assignment_commands (actor_id, request_id, payload_hash, result)
           VALUES ($1::uuid, $2, $3, $4::jsonb)`,
          [actorId, command.requestId, payloadHash, JSON.stringify(result)]
        );
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  });
}


/**
 * Compose manager assignment commands with the trusted Event Core principal
 * resolver and named D-05 action policy. Recipient eligibility remains a
 * mandatory injected owner-policy seam. This adapter does not register routes;
 * createCrmHttpHandler explicitly maps its preview and mutation methods.
 */
export function createLeadAssignmentRuntime({ pool, authRuntime, isEligibleTaskRecipient } = {}) {
  if (!authRuntime ||
      typeof authRuntime.resolvePrincipal !== 'function' ||
      typeof authRuntime.authorizeAction !== 'function') {
    throw new TypeError('complete_employee_auth_runtime_required');
  }
  if (typeof isEligibleTaskRecipient !== 'function') {
    throw new TypeError('explicit_task_recipient_policy_required');
  }
  const repository = createLeadAssignmentRepository(pool, {
    authorize: ({ actor, action }) => authRuntime.authorizeAction(
      Object.freeze({ userId: actor.id, role: actor.role, active: actor.active }),
      action
    ),
    isEligibleTaskRecipient
  });
  return Object.freeze({
    async assignLead(request, command) {
      const principal = await authRuntime.resolvePrincipal(request);
      return repository.assignLead(principal, command);
    },
    async previewLeadReassignment(request, leadId) {
      const principal = await authRuntime.resolvePrincipal(request);
      return repository.previewLeadReassignment(principal, leadId);
    }
  });
}
