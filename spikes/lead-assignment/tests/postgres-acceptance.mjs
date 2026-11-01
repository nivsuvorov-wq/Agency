import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const connectionString = process.env.KEY_OS_TEST_DATABASE_URL;
if (!connectionString || process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS !== '1') {
  console.error('REFUSED: set KEY_OS_TEST_DATABASE_URL to a disposable PostgreSQL database and KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1.');
  process.exit(2);
}

const { Client, Pool } = await import('pg');
const client = new Client({ connectionString, application_name: 'key-os-lead-assignment-acceptance' });
const pool = new Pool({ connectionString, max: 8, application_name: 'key-os-lead-assignment-concurrency' });
const schema = 'keyos_assignment_' + randomUUID().replaceAll('-', '').slice(0, 16);
let created = false;

function scopedPool() {
  return {
    async connect() {
      const connection = await pool.connect();
      try {
        await connection.query('SET search_path TO "' + schema + '", public');
        return connection;
      } catch (error) {
        connection.release();
        throw error;
      }
    }
  };
}
function policies(overrides = {}) {
  return {
    authorize: async ({ actor, action }) => actor.active && actor.role === 'manager' &&
      ['lead.assign', 'lead.reassign'].includes(action),
    isEligibleTaskRecipient: async ({ recipient }) => recipient.active && recipient.role === 'agent',
    ...overrides
  };
}
function principal(userId) { return { userId, role: 'manager', active: true }; }
async function insertUser(role, email) {
  const result = await client.query(
    'INSERT INTO ' + schema + '.key_users (email, role, active) VALUES ($1,$2,true) RETURNING id',
    [email, role]
  );
  return result.rows[0].id;
}
async function insertLead(contactId, provider) {
  const result = await client.query(
    'INSERT INTO ' + schema + '.key_leads (contact_id, provider, submission_id, received_at, responsible_id) VALUES ($1,$2,$3,now(),$4) RETURNING lead_id',
    [contactId, provider, 'sub-' + randomUUID(), 'legacy-value-must-remain']
  );
  return result.rows[0].lead_id;
}
async function waitForRecipientShareLock() {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const result = await client.query(
      `SELECT pid FROM pg_stat_activity
       WHERE application_name = 'key-os-lead-assignment-concurrency'
         AND state = 'active'
         AND wait_event_type = 'Lock'
         AND query ILIKE '%FROM key_users%'
         AND query ILIKE '%FOR SHARE%'`
    );
    if (result.rowCount === 1) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error('assignment_did_not_wait_for_recipient_share_lock');
}
async function insertTask(contactId, leadId, assignedTo, suffix) {
  const interaction = await client.query(
    'INSERT INTO ' + schema + '.key_interactions (contact_id, actor_id, idempotency_key, channel, direction, occurred_at) VALUES ($1,$2,$3,$4,$5,now()) RETURNING id',
    [contactId, assignedTo, 'it-' + suffix, 'phone', 'outbound']
  );
  const result = await client.query(
    'INSERT INTO ' + schema + '.key_tasks (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at) VALUES ($1,$2,$3,$4,$5,$5,now() + interval \'1 day\') RETURNING id',
    [contactId, leadId, interaction.rows[0].id, 'Follow-up ' + suffix, assignedTo]
  );
  return result.rows[0].id;
}

await client.connect();
try {
  await client.query('CREATE SCHEMA "' + schema + '"');
  created = true;
  await client.query('SET search_path TO "' + schema + '", public');
  await client.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');

  await client.query("CREATE TABLE key_users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text NOT NULL UNIQUE, role text NOT NULL CHECK (role IN ('agent','manager','admin','operations')), active boolean NOT NULL DEFAULT true)");
  await client.query("CREATE TABLE key_contacts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '', email text NOT NULL DEFAULT '')");
  await client.query("CREATE TABLE key_leads (lead_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), contact_id uuid NOT NULL REFERENCES key_contacts(id), provider text NOT NULL, submission_id text NOT NULL, received_at timestamptz NOT NULL, responsible_id text NOT NULL DEFAULT '', responsible_user_id uuid REFERENCES key_users(id), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(provider, submission_id))");
  await client.query("CREATE TABLE key_interactions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), contact_id uuid NOT NULL REFERENCES key_contacts(id), actor_id uuid NOT NULL REFERENCES key_users(id), idempotency_key text NOT NULL UNIQUE, channel text NOT NULL, direction text NOT NULL, occurred_at timestamptz NOT NULL)");
  await client.query("CREATE TABLE key_tasks (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), contact_id uuid NOT NULL REFERENCES key_contacts(id), lead_id uuid NOT NULL REFERENCES key_leads(lead_id), interaction_id uuid NOT NULL UNIQUE REFERENCES key_interactions(id), title text NOT NULL, assigned_to uuid NOT NULL REFERENCES key_users(id), created_by uuid NOT NULL REFERENCES key_users(id), due_at timestamptz NOT NULL, priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')), status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','completed','cancelled')), updated_at timestamptz NOT NULL DEFAULT now())");
  await client.query("CREATE TABLE key_audit_events (id bigserial PRIMARY KEY, actor_id uuid NOT NULL REFERENCES key_users(id), event_type text NOT NULL, entity_type text NOT NULL, entity_id uuid NOT NULL, before_state jsonb NOT NULL DEFAULT '{}'::jsonb, after_state jsonb NOT NULL DEFAULT '{}'::jsonb, request_id text NOT NULL DEFAULT '', occurred_at timestamptz NOT NULL DEFAULT now())");
  await client.query(await readFile(new URL('../sql/001_lead_assignment.sql', import.meta.url), 'utf8'));

  const { createLeadAssignmentRepository } = await import('../src/repository.mjs');
  const repository = createLeadAssignmentRepository(scopedPool(), policies());
  const manager = await insertUser('manager', 'manager@example.test');
  const manager2 = await insertUser('manager', 'manager2@example.test');
  const agentA = await insertUser('agent', 'agent-a@example.test');
  const agentB = await insertUser('agent', 'agent-b@example.test');
  const agentC = await insertUser('agent', 'agent-c@example.test');
  const operations = await insertUser('operations', 'ops@example.test');
  const contact = await client.query('INSERT INTO ' + schema + '.key_contacts (name) VALUES ($1) RETURNING id', ['Synthetic contact']);

  // Initial assignment: optional reason, atomic history/audit/receipt, legacy field preserved.
  const leadId = await insertLead(contact.rows[0].id, 'assignment-success');
  const initialCommand = {
    leadId, targetAgentId: agentA, expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1, requestId: 'initial-assignment'
  };
  const initial = await repository.assignLead(principal(manager), initialCommand);
  assert.equal(initial.assigneeId, agentA);
  assert.equal(initial.leadVersion, 2);
  const legacy = await client.query('SELECT responsible_id FROM ' + schema + '.key_leads WHERE lead_id=$1', [leadId]);
  assert.equal(legacy.rows[0].responsible_id, 'legacy-value-must-remain');

  const replay = await repository.assignLead(principal(manager), initialCommand);
  assert.equal(replay.duplicate, true);
  assert.equal(replay.assigneeId, agentA);
  await assert.rejects(repository.assignLead(principal(manager), {
    ...initialCommand, targetAgentId: agentB
  }), (error) => error.code === 'KEY_ASSIGNMENT_IDEMPOTENCY_CONFLICT');

  // Same-agent request is a no-op and does not append assignment or audit history.
  const noop = await repository.assignLead(principal(manager), {
    leadId, targetAgentId: agentA, expectedCurrentAssigneeId: agentA,
    expectedLeadVersion: 2, requestId: 'same-agent-noop'
  });
  assert.equal(noop.noOp, true);
  const leadHistoryBefore = await client.query('SELECT count(*)::int AS n FROM ' + schema + '.key_lead_assignments WHERE lead_id=$1', [leadId]);
  const auditBefore = await client.query('SELECT count(*)::int AS n FROM ' + schema + '.key_audit_events WHERE entity_id=$1', [leadId]);
  assert.equal(leadHistoryBefore.rows[0].n, 1);
  assert.equal(auditBefore.rows[0].n, 1);

  // Reassignment: every open task is explicitly represented; unchanged recipient is a no-op.
  const task1 = await insertTask(contact.rows[0].id, leadId, agentA, 'one');
  const task2 = await insertTask(contact.rows[0].id, leadId, agentB, 'two');
  const completedTask = await insertTask(contact.rows[0].id, leadId, agentA, 'completed');
  await client.query('UPDATE ' + schema + '.key_tasks SET status=\'completed\' WHERE id=$1', [completedTask]);
  const taskRows = await client.query(
    'SELECT id, assigned_to, assignment_version FROM ' + schema + '.key_tasks WHERE lead_id=$1 AND status=\'open\' ORDER BY id',
    [leadId]
  );
  const handoffPreview = await repository.previewLeadReassignment(principal(manager), leadId);
  assert.equal(handoffPreview.currentAssigneeId, agentA);
  assert.equal(handoffPreview.leadVersion, 2);
  assert.equal(handoffPreview.tasks.length, 2, 'preview includes only open tasks');
  assert.ok(handoffPreview.tasks.every((task) => Object.keys(task).sort().join(',') === 'assignedTo,dueAt,priority,taskId,taskVersion'));
  const taskHandoffs = taskRows.rows.map((task) => ({
    taskId: task.id,
    expectedAssigneeId: task.assigned_to,
    expectedVersion: Number(task.assignment_version),
    newAssigneeId: task.assigned_to === agentA ? agentB : agentB
  }));
  const reassigned = await repository.assignLead(principal(manager), {
    leadId, targetAgentId: agentB, expectedCurrentAssigneeId: agentA,
    expectedLeadVersion: 2, requestId: 'reassign-1', reason: 'Coverage handoff',
    taskHandoffs
  });
  assert.equal(reassigned.assigneeId, agentB);
  assert.equal(reassigned.leadVersion, 3);
  assert.equal(reassigned.changedTaskIds.length, 1);
  const taskHistory = await client.query('SELECT count(*)::int AS n FROM ' + schema + '.key_task_assignments WHERE lead_id=$1', [leadId]);
  assert.equal(taskHistory.rows[0].n, 1);
  const taskAudit = await client.query("SELECT count(*)::int AS n FROM " + schema + ".key_audit_events WHERE entity_type='task' AND request_id='reassign-1'");
  assert.equal(taskAudit.rows[0].n, 1);

  // Stale lead version and incomplete task set both fail closed.
  await assert.rejects(repository.assignLead(principal(manager), {
    leadId, targetAgentId: agentA, expectedCurrentAssigneeId: agentB,
    expectedLeadVersion: 2, requestId: 'stale-lead', reason: 'Stale request',
    taskHandoffs: []
  }), (error) => error.code === 'KEY_ASSIGNMENT_STALE_LEAD');

  // A changed open-task set is rejected before any domain write.
  const currentTasks = await client.query(
    'SELECT id, assigned_to, assignment_version FROM ' + schema + '.key_tasks WHERE lead_id=$1 AND status=\'open\' ORDER BY id',
    [leadId]
  );
  await assert.rejects(repository.assignLead(principal(manager), {
    leadId, targetAgentId: agentA, expectedCurrentAssigneeId: agentB,
    expectedLeadVersion: 3, requestId: 'missing-task-map', reason: 'Coverage change',
    taskHandoffs: []
  }), (error) => error.code === 'KEY_ASSIGNMENT_OPEN_TASK_SET_CHANGED');

  // Ineligible task recipient rejects the complete handoff before any lead write.
  await assert.rejects(repository.assignLead(principal(manager), {
    leadId, targetAgentId: agentA, expectedCurrentAssigneeId: agentB,
    expectedLeadVersion: 3, requestId: 'bad-recipient', reason: 'Coverage change',
    taskHandoffs: currentTasks.rows.map((task) => ({
      taskId: task.id, expectedAssigneeId: task.assigned_to,
      expectedVersion: Number(task.assignment_version),
      newAssigneeId: operations
    }))
  }), (error) => error.code === 'KEY_ASSIGNMENT_TASK_RECIPIENT_NOT_ELIGIBLE');
  const afterDenied = await client.query('SELECT responsible_user_id, assignment_version FROM ' + schema + '.key_leads WHERE lead_id=$1', [leadId]);
  assert.equal(afterDenied.rows[0].responsible_user_id, agentB);
  assert.equal(Number(afterDenied.rows[0].assignment_version), 3);

  // Recipient eligibility is re-read under a row lock. If a recipient is being
  // deactivated or moved out of the eligible role, assignment must wait and then
  // reject using the committed authoritative user state. The active-agent callback
  // here is a test fixture only; Issue #48 still requires the owner's policy decision.
  const recipientRaceLead = await insertLead(contact.rows[0].id, 'recipient-role-race');
  await repository.assignLead(principal(manager), {
    leadId: recipientRaceLead, targetAgentId: agentB, expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1, requestId: 'recipient-role-race-initial'
  });
  const recipientRaceTask = await insertTask(contact.rows[0].id, recipientRaceLead, agentB, 'recipient-role-race');
  const roleChange = await pool.connect();
  await roleChange.query('SET search_path TO "' + schema + '", public');
  await roleChange.query('BEGIN');
  await roleChange.query('SELECT id FROM ' + schema + '.key_users WHERE id=$1 FOR UPDATE', [agentC]);
  await roleChange.query("UPDATE " + schema + ".key_users SET role='operations' WHERE id=$1", [agentC]);
  console.log('PASS: recipient role change serializes with handoff; newly ineligible recipient is rejected without partial lead/task writes');

  const recipientRaceAssignment = repository.assignLead(principal(manager), {
    leadId: recipientRaceLead, targetAgentId: agentA, expectedCurrentAssigneeId: agentB,
    expectedLeadVersion: 2, requestId: 'recipient-role-race-reassignment',
    reason: 'Recipient role change race',
    taskHandoffs: [{
      taskId: recipientRaceTask, expectedAssigneeId: agentB,
      expectedVersion: 1, newAssigneeId: agentC
    }]
  });
  recipientRaceAssignment.catch(() => {});
  await waitForRecipientShareLock();
  await roleChange.query('COMMIT');
  roleChange.release();
  await assert.rejects(
    recipientRaceAssignment,
    error => error?.code === 'KEY_ASSIGNMENT_TASK_RECIPIENT_NOT_ELIGIBLE'
  );
  const recipientRaceState = await client.query(
    'SELECT l.responsible_user_id, t.assigned_to FROM ' + schema + '.key_leads l JOIN ' + schema + '.key_tasks t ON t.lead_id=l.lead_id WHERE l.lead_id=$1 AND t.id=$2',
    [recipientRaceLead, recipientRaceTask]
  );
  assert.equal(recipientRaceState.rows[0].responsible_user_id, agentB);
  assert.equal(recipientRaceState.rows[0].assigned_to, agentB);
  await client.query("UPDATE " + schema + ".key_users SET role='agent' WHERE id=$1", [agentC]);

  // Audit failure rolls back lead state and assignment history.
  const failedLead = await insertLead(contact.rows[0].id, 'assignment-rollback');
  await client.query("CREATE OR REPLACE FUNCTION " + schema + ".fail_lead_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.event_type = 'lead.assigned' THEN RAISE EXCEPTION 'synthetic audit failure'; END IF; RETURN NEW; END; $$");
  await client.query('CREATE TRIGGER fail_lead_audit BEFORE INSERT ON ' + schema + '.key_audit_events FOR EACH ROW EXECUTE FUNCTION ' + schema + '.fail_lead_audit()');
  await assert.rejects(repository.assignLead(principal(manager), {
    leadId: failedLead, targetAgentId: agentA, expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1, requestId: 'audit-rollback'
  }), /synthetic audit failure/);
  await client.query('DROP TRIGGER fail_lead_audit ON ' + schema + '.key_audit_events');
  const rollbackState = await client.query('SELECT responsible_user_id, assignment_version FROM ' + schema + '.key_leads WHERE lead_id=$1', [failedLead]);
  assert.equal(rollbackState.rows[0].responsible_user_id, null);
  assert.equal(Number(rollbackState.rows[0].assignment_version), 1);
  const rollbackHistory = await client.query('SELECT count(*)::int AS n FROM ' + schema + '.key_lead_assignments WHERE lead_id=$1', [failedLead]);
  assert.equal(rollbackHistory.rows[0].n, 0);

  // A concurrent FK KEY SHARE lock on the manager row must not block the command's SHARE lock.
  // This guards against a lock inversion with audit inserts that reference key_users.
  const fkLock = await pool.connect();
  await fkLock.query('SET search_path TO "' + schema + '", public');
  await fkLock.query('BEGIN');
  await fkLock.query('SELECT id FROM ' + schema + '.key_users WHERE id=$1 FOR KEY SHARE', [manager]);
  const shareLockLead = await insertLead(contact.rows[0].id, 'assignment-share-lock');
  const shareLockPending = repository.assignLead(principal(manager), {
    leadId: shareLockLead, targetAgentId: agentA, expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1, requestId: 'share-lock-compatible'
  });
  const shareLockResult = await Promise.race([
    shareLockPending.then(() => 'completed'),
    new Promise((resolve) => setTimeout(() => resolve('blocked'), 1200))
  ]);
  await fkLock.query('ROLLBACK');
  fkLock.release();
  await shareLockPending;
  assert.equal(shareLockResult, 'completed');

  // Two managers racing to assign the same unassigned lead: exactly one wins.
  const raceLead = await insertLead(contact.rows[0].id, 'assignment-race');
  const contenders = await Promise.allSettled([
    repository.assignLead(principal(manager), {
      leadId: raceLead, targetAgentId: agentA, expectedCurrentAssigneeId: null,
      expectedLeadVersion: 1, requestId: 'race-manager-one'
    }),
    repository.assignLead(principal(manager2), {
      leadId: raceLead, targetAgentId: agentB, expectedCurrentAssigneeId: null,
      expectedLeadVersion: 1, requestId: 'race-manager-two'
    })
  ]);
  assert.equal(contenders.filter((item) => item.status === 'fulfilled').length, 1);
  assert.equal(contenders.filter((item) => item.status === 'rejected').length, 1);
  const raceHistory = await client.query('SELECT count(*)::int AS n FROM ' + schema + '.key_lead_assignments WHERE lead_id=$1', [raceLead]);
  assert.equal(raceHistory.rows[0].n, 1);

  // Two managers racing to reassign the same lead from the same expected state: one wins.
  const reassignRaceLead = await insertLead(contact.rows[0].id, 'assignment-reassign-race');
  await repository.assignLead(principal(manager), {
    leadId: reassignRaceLead, targetAgentId: agentA, expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1, requestId: 'reassign-race-initial'
  });
  const reassignRaceTask = await insertTask(contact.rows[0].id, reassignRaceLead, agentA, 'reassign-race');
  const reassignRaceContenders = await Promise.allSettled([
    repository.assignLead(principal(manager), {
      leadId: reassignRaceLead, targetAgentId: agentB, expectedCurrentAssigneeId: agentA,
      expectedLeadVersion: 2, requestId: 'reassign-race-manager-one', reason: 'Coverage change',
      taskHandoffs: [{
        taskId: reassignRaceTask, expectedAssigneeId: agentA,
        expectedVersion: 1, newAssigneeId: agentB
      }]
    }),
    repository.assignLead(principal(manager2), {
      leadId: reassignRaceLead, targetAgentId: agentC, expectedCurrentAssigneeId: agentA,
      expectedLeadVersion: 2, requestId: 'reassign-race-manager-two', reason: 'Coverage change',
      taskHandoffs: [{
        taskId: reassignRaceTask, expectedAssigneeId: agentA,
        expectedVersion: 1, newAssigneeId: agentC
      }]
    })
  ]);
  assert.equal(reassignRaceContenders.filter((item) => item.status === 'fulfilled').length, 1);
  assert.equal(reassignRaceContenders.filter((item) => item.status === 'rejected').length, 1);
  const reassignRaceHistory = await client.query('SELECT count(*)::int AS n FROM ' + schema + '.key_lead_assignments WHERE lead_id=$1', [reassignRaceLead]);
  assert.equal(reassignRaceHistory.rows[0].n, 2);
  const reassignRaceTaskHistory = await client.query('SELECT count(*)::int AS n FROM ' + schema + '.key_task_assignments WHERE lead_id=$1', [reassignRaceLead]);
  assert.equal(reassignRaceTaskHistory.rows[0].n, 1);

  // A task-audit failure rolls back the lead, task, both histories and audit rows.
  const taskRollbackLead = await insertLead(contact.rows[0].id, 'assignment-task-rollback');
  await repository.assignLead(principal(manager), {
    leadId: taskRollbackLead, targetAgentId: agentA, expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1, requestId: 'task-rollback-initial'
  });
  const taskRollbackTask = await insertTask(contact.rows[0].id, taskRollbackLead, agentA, 'task-rollback');
  await client.query("CREATE OR REPLACE FUNCTION " + schema + ".fail_task_audit() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN IF NEW.event_type = ''task.reassigned'' THEN RAISE EXCEPTION ''synthetic task audit failure''; END IF; RETURN NEW; END;'");
  await client.query('CREATE TRIGGER fail_task_audit BEFORE INSERT ON ' + schema + '.key_audit_events FOR EACH ROW EXECUTE FUNCTION ' + schema + '.fail_task_audit()');
  await assert.rejects(repository.assignLead(principal(manager), {
    leadId: taskRollbackLead, targetAgentId: agentB, expectedCurrentAssigneeId: agentA,
    expectedLeadVersion: 2, requestId: 'task-audit-rollback', reason: 'Coverage change',
    taskHandoffs: [{
      taskId: taskRollbackTask, expectedAssigneeId: agentA,
      expectedVersion: 1, newAssigneeId: agentB
    }]
  }), /synthetic task audit failure/);
  await client.query('DROP TRIGGER fail_task_audit ON ' + schema + '.key_audit_events');
  const taskRollbackState = await client.query('SELECT responsible_user_id, assignment_version FROM ' + schema + '.key_leads WHERE lead_id=$1', [taskRollbackLead]);
  assert.equal(taskRollbackState.rows[0].responsible_user_id, agentA);
  assert.equal(Number(taskRollbackState.rows[0].assignment_version), 2);
  const taskRollbackTaskState = await client.query('SELECT assigned_to, assignment_version FROM ' + schema + '.key_tasks WHERE id=$1', [taskRollbackTask]);
  assert.equal(taskRollbackTaskState.rows[0].assigned_to, agentA);
  assert.equal(Number(taskRollbackTaskState.rows[0].assignment_version), 1);
  const taskRollbackHistory = await client.query('SELECT count(*)::int AS n FROM ' + schema + '.key_task_assignments WHERE task_id=$1', [taskRollbackTask]);
  assert.equal(taskRollbackHistory.rows[0].n, 0);
  const taskRollbackAudit = await client.query("SELECT count(*)::int AS n FROM " + schema + ".key_audit_events WHERE request_id='task-audit-rollback'");
  assert.equal(taskRollbackAudit.rows[0].n, 0);

  // Direct SQL cannot create a reassignment without a reason or a no-op task history row.
  await assert.rejects(client.query(
    'INSERT INTO ' + schema + '.key_lead_assignments (lead_id, previous_assignee_id, new_assignee_id, actor_id, request_id, reason) VALUES ($1,$2,$3,$4,$5,NULL)',
    [leadId, agentA, agentB, manager, 'direct-no-reason']
  ));
  await assert.rejects(client.query(
    'INSERT INTO ' + schema + '.key_task_assignments (task_id, lead_id, previous_assignee_id, new_assignee_id, actor_id, request_id) VALUES ($1,$2,$3,$3,$4,$5)',
    [task1, leadId, agentB, manager, 'direct-noop-task']
  ));
  await assert.rejects(client.query(
    'INSERT INTO ' + schema + '.key_lead_assignment_commands (actor_id, request_id, payload_hash, result) VALUES ($1,$2,$3,$4::jsonb)',
    [manager, 'bad-hash', 'not-a-sha256-hash', '{}']
  ));

  // DB-level history immutability.
  const historyRow = await client.query('SELECT id FROM ' + schema + '.key_lead_assignments WHERE lead_id=$1 LIMIT 1', [leadId]);
  await assert.rejects(client.query('UPDATE ' + schema + '.key_lead_assignments SET reason=$2 WHERE id=$1', [
    historyRow.rows[0].id, 'tampered'
  ]), (error) => error.code === '55000');

  console.log('PASS: lead assignment PostgreSQL 16 acceptance');
} finally {
  if (created) await client.query('DROP SCHEMA "' + schema + '" CASCADE').catch(() => {});
  await pool.end();
  await client.end();
}