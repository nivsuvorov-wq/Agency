import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const connectionString = process.env.KEY_OS_TEST_DATABASE_URL;
const explicitConsent = process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS === '1';
if (!connectionString || !explicitConsent) {
  console.error('REFUSED: set KEY_OS_TEST_DATABASE_URL to a disposable PostgreSQL database and KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1. No database was contacted.');
  process.exit(2);
}

const { Client, Pool } = await import('pg');
const { createLeadRepository } = await import('../../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/repository.mjs');
const { createCrmRepository } = await import('../../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-repository.mjs');
const { createTaskScopeRepository } = await import('../../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/task-scope-repository.mjs');
const { createLeadAssignmentRepository } = await import('../../lead-assignment/src/repository.mjs');
const { createManualLeadRepository } = await import('../../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/manual-lead-repository.mjs');

const root = 'keyos_cycle_' + randomUUID().replaceAll('-', '').slice(0, 14);
const client = new Client({
  connectionString,
  ssl: process.env.PGSSL === 'disable' ? false : undefined,
  application_name: 'key-os-first-crm-cycle-integration'
});
const pool = new Pool({
  connectionString,
  max: 8,
  ssl: process.env.PGSSL === 'disable' ? false : undefined,
  application_name: 'key-os-first-crm-cycle-pool'
});
let schemaCreated = false;

const candidateRoot = new URL('../../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/', import.meta.url);
async function migration(name) {
  return readFile(new URL('sql/' + name, candidateRoot), 'utf8');
}
function scopedPool(applicationName) {
  async function acquire() {
    const connection = await pool.connect();
    try {
      await connection.query('SET search_path TO "' + root + '", public');
      if (applicationName) {
        await connection.query("SET application_name TO '" + applicationName + "'");
      }
      return connection;
    } catch (error) {
      connection.release();
      throw error;
    }
  }
  return {
    async connect() { return acquire(); },
    async query(sql, values) {
      const connection = await acquire();
      try { return await connection.query(sql, values); }
      finally { connection.release(); }
    }
  };
}
function leadInput(provider, submissionId, phone, email, name = 'Integration Contact') {
  return {
    leadId: randomUUID(),
    provider,
    submissionId,
    externalLeadId: '',
    receivedAt: new Date().toISOString(),
    contact: { name, phone, email },
    source: '',
    channel: 'integration-test',
    utm: { source: '', medium: '', campaign: '', content: '', term: '', yclid: '', landingPage: '' },
    hasPaidAttribution: false,
    property: 'K15',
    interestType: '',
    interest: '',
    status: 'new'
  };
}
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForBlockedInteractionInsert() {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const result = await client.query(
      `SELECT pid FROM pg_stat_activity
       WHERE application_name = 'key-os-interaction-race'
         AND state = 'active'
         AND wait_event_type = 'Lock'
         AND query ILIKE '%INSERT INTO key_interactions%'`
    );
    if (result.rowCount === 1) return;
    await pause(25);
  }
  throw new Error('interaction_insert_did_not_reach_test_barrier');
}


async function waitForBlockedAssignmentLeadLock() {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const result = await client.query(
      `SELECT pid FROM pg_stat_activity
       WHERE application_name = 'key-os-assignment-test'
         AND state = 'active'
         AND wait_event_type = 'Lock'
         AND query ILIKE '%FROM key_leads%'
         AND query ILIKE '%FOR UPDATE%'`
    );
    if (result.rowCount === 1) return;
    await pause(25);
  }
  throw new Error('assignment_did_not_wait_for_shared_lead_lock');
}
async function waitForLockWait(applicationName, queryPattern) {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const result = await client.query(
      `SELECT pid FROM pg_stat_activity
       WHERE application_name = $1
         AND state = 'active'
         AND wait_event_type = 'Lock'
         AND query ILIKE $2`,
      [applicationName, queryPattern]
    );
    if (result.rowCount === 1) return;
    await pause(25);
  }
  throw new Error('expected_lock_wait_not_observed:' + applicationName + ':' + queryPattern);
}

try {
  await client.connect();
  await client.query('CREATE SCHEMA "' + root + '"');
  schemaCreated = true;
  await client.query('SET search_path TO "' + root + '", public');

  // Reproduce the canonical migration chain, not a hand-written substitute schema.
  for (const name of [
    '001_init.sql',
    '002_phone_key_normalization.sql',
    '003_crm_interactions_tasks.sql',
    '004_responsible_user_fk.sql',
    '005_crm_audit_events.sql',
    '006_audit_append_only.sql',
    '007_phone_key_ru_normalization.sql',
    '008_scope_list_order_indexes.sql',
    '009_relational_integrity_constraints.sql'
  ]) {
    await client.query(await migration(name));
  }
  // The active manager manual-intake command requires the buyer request discriminator.
  await client.query(await migration('022_lead_request_type_purchase.sql'));
  console.log('PASS: canonical Event Core migrations 001–009 plus the active 022 intake contract applied');

  // Apply the assignment proof on top of the canonical schema.
  const assignmentSql = await readFile(new URL('../../lead-assignment/sql/001_lead_assignment.sql', import.meta.url), 'utf8');
  await client.query(assignmentSql);
  console.log('PASS: assignment proof schema applies after canonical migrations 001–009');

  // Seed a legacy contact before migration 026 so its canonical identity points
  // are backfilled exactly as on an upgraded first-agency database.
  const legacyContact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Legacy Identity', '+7 (900) 111-22-33', 'shared@example.test')
     RETURNING id`
  );
  await client.query(await migration('026_contact_identity_review.sql'));
  const indexes = await client.query(
    `SELECT indexname FROM pg_indexes
     WHERE schemaname = current_schema()
       AND indexname IN ('key_contacts_phone_key_uq','key_contacts_email_uq')
     ORDER BY indexname`
  );
  assert.deepEqual(indexes.rows.map((row) => row.indexname), [
    'key_contacts_email_uq',
    'key_contacts_phone_key_uq'
  ], 'migration 026 retains the legacy global uniqueness boundary during staged cutover');
  const backfilled = await client.query(
    `SELECT kind, normalized_value FROM key_contact_points
     WHERE contact_id=$1 ORDER BY kind`,
    [legacyContact.rows[0].id]
  );
  assert.deepEqual(backfilled.rows, [
    { kind: 'email', normalized_value: 'shared@example.test' },
    { kind: 'phone', normalized_value: '9001112233' }
  ], 'migration 026 backfills legacy contact identifiers into the canonical identity model');
  console.log('PASS: migration 026 preserves legacy indexes and backfills the canonical identity points');

  // Both active writers must now use the same transaction-scoped identity command.
  // Distinct provider/manual submissions with the same phone and email each retain
  // a provisional contact and a review case referencing the original legacy contact.
  const providerWriter = createLeadRepository(scopedPool('key-os-provider-identity-test'));
  const providerLead = leadInput(
    'provider-shared-identity',
    'provider-shared-identity-1',
    '+7 900 111-22-33',
    'shared@example.test',
    'Provider Shared Identity'
  );
  const providerResult = await providerWriter.acceptLead(providerLead);
  assert.equal(providerResult.duplicate, false);

  const identityManagerId = randomUUID();
  await client.query(
    "INSERT INTO key_users (id,email,display_name,role) VALUES ($1,$2,'Identity Review Manager','manager')",
    [identityManagerId, 'identity-review-manager-' + randomUUID() + '@example.test']
  );
  const manualWriter = createManualLeadRepository(scopedPool('key-os-manual-identity-test'));
  const manualResult = await manualWriter.createLead({
    principal: {
      userId: identityManagerId, role: 'manager', active: true,
      authMethod: 'server-session', sessionIdHash: 'b'.repeat(64)
    },
    requestId: 'manual-shared-identity-1',
    requestType: 'purchase',
    contact: {
      name: 'Manual Shared Identity',
      phone: '8 900 111-22-33',
      email: 'shared@example.test'
    },
    source: 'Manual integration test',
    channel: 'phone',
    interest: 'Synthetic shared identifier acceptance'
  });
  assert.equal(manualResult.duplicate, false);

  const writerLeads = await client.query(
    `SELECT provider, contact_id FROM key_leads
     WHERE lead_id=ANY($1::uuid[]) ORDER BY provider`,
    [[providerResult.leadId, manualResult.leadId]]
  );
  assert.equal(writerLeads.rowCount, 2);
  assert.equal(new Set(writerLeads.rows.map(row => row.contact_id)).size, 2,
    'provider and manual submissions remain separate provisional contacts');
  assert.ok(writerLeads.rows.every(row => row.contact_id !== legacyContact.rows[0].id),
    'neither writer silently attaches to the legacy contact');

  const reviewRows = await client.query(
    `SELECT l.provider, r.provisional_contact_id, r.match_summary,
            c.candidate_contact_id, c.matched_kinds
     FROM key_contact_identity_review_cases r
     JOIN key_leads l ON l.lead_id=r.lead_id
     JOIN key_contact_identity_review_candidates c ON c.review_case_id=r.id
     WHERE r.lead_id=ANY($1::uuid[])
     ORDER BY l.provider`,
    [[providerResult.leadId, manualResult.leadId]]
  );
  assert.equal(reviewRows.rowCount, 3, 'provider preserves the legacy match and manual intake preserves both legacy and provider candidates');
  const providerContactId = writerLeads.rows.find(row => row.provider === 'provider-shared-identity').contact_id;
  const providerReview = reviewRows.rows.filter(row => row.provider === 'provider-shared-identity');
  const manualReviews = reviewRows.rows.filter(row => row.provider === 'manual');
  assert.deepEqual(providerReview.map(row => row.candidate_contact_id), [legacyContact.rows[0].id]);
  assert.deepEqual(manualReviews.map(row => row.candidate_contact_id).sort(), [
    legacyContact.rows[0].id, providerContactId
  ].sort());
  assert.ok(reviewRows.rows.every(row => row.matched_kinds.join(',') === 'email,phone'));
  assert.ok(providerReview.every(row =>
    row.match_summary.phoneMatches === 1 &&
    row.match_summary.emailMatches === 1 &&
    row.match_summary.candidateCount === 1
  ));
  assert.ok(manualReviews.every(row =>
    row.match_summary.phoneMatches === 2 &&
    row.match_summary.emailMatches === 2 &&
    row.match_summary.candidateCount === 2
  ), 'review summaries contain aggregate match counts only and preserve all candidates');

  const pointCounts = await client.query(
    `SELECT kind, count(DISTINCT contact_id)::int AS contacts
     FROM key_contact_points
     WHERE normalized_value IN ('9001112233','shared@example.test')
     GROUP BY kind ORDER BY kind`
  );
  assert.deepEqual(pointCounts.rows, [
    { kind: 'email', contacts: 3 },
    { kind: 'phone', contacts: 3 }
  ], 'shared identifiers are representable across the legacy and both provisional contacts');

  const manualAudit = await client.query(
    `SELECT after_state::text AS state FROM key_audit_events
     WHERE entity_id=$1 AND event_type='lead.created.manual'`,
    [manualResult.leadId]
  );
  assert.equal(manualAudit.rowCount, 1);
  assert.ok(!manualAudit.rows[0].state.includes('9001112233'));
  assert.ok(!manualAudit.rows[0].state.includes('shared@example.test'),
    'manual audit metadata contains no raw contact identifiers');
  console.log('PASS: provider and manual intake share the canonical identity transaction; both preserve all matched candidates without auto-attachment or PII in audit metadata');

  // Seed the first CRM cycle's user/lead records for the assignment-vs-interaction race.
  const users = await client.query(
    `INSERT INTO key_users (email, display_name, role) VALUES
      ('cycle-manager@example.test','Cycle Manager','manager'),
      ('cycle-agent-a@example.test','Cycle Agent A','agent'),
      ('cycle-agent-b@example.test','Cycle Agent B','agent')
     RETURNING id, email`
  );
  const managerId = users.rows.find((row) => row.email === 'cycle-manager@example.test').id;
  const agentA = users.rows.find((row) => row.email === 'cycle-agent-a@example.test').id;
  const agentB = users.rows.find((row) => row.email === 'cycle-agent-b@example.test').id;
  const raceContact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Assignment Race Contact', '+7 900 222-33-44', 'assignment-race@example.test')
     RETURNING id`
  );
  const raceLeadId = randomUUID();
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES ($1,$2,'integration-race','integration-race-1',now(),$3::text,$3::uuid)`,
    [raceLeadId, raceContact.rows[0].id, agentA]
  );

  const assignmentRepository = createLeadAssignmentRepository(scopedPool('key-os-assignment-test'), {
    authorize: async () => true,
    isEligibleTaskRecipient: async () => true
  });
  const crmRepository = createCrmRepository(scopedPool('key-os-interaction-race'));
  const principal = { userId: managerId, role: 'manager', active: true };

  // End-to-end first CRM cycle: provider intake -> unassigned queue -> manager
  // initial assignment -> agent interaction + follow-up -> idempotent retry ->
  // assignee-only completion -> manager reassignment with no completed-task handoff.
  const cycleLeadInput = leadInput(
    'first-crm-cycle-provider',
    'first-crm-cycle-submission',
    '+7 900 333-44-55',
    'first-crm-cycle@example.test',
    'First CRM Cycle'
  );
  const cycleIntake = await createLeadRepository(scopedPool('key-os-first-crm-intake-test'))
    .acceptLead(cycleLeadInput);
  assert.equal(cycleIntake.duplicate, false);
  const cycleLeadBeforeAssignment = await client.query(
    'SELECT responsible_user_id, responsible_id, contact_id FROM key_leads WHERE lead_id=$1',
    [cycleIntake.leadId]
  );
  assert.equal(cycleLeadBeforeAssignment.rows[0].responsible_user_id, null,
    'new inbound lead must enter the unassigned queue');
  const cycleInitialAssignment = await assignmentRepository.assignLead(principal, {
    leadId: cycleIntake.leadId,
    targetAgentId: agentA,
    expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1,
    requestId: 'first-crm-cycle-initial-assignment',
    taskHandoffs: []
  });
  assert.equal(cycleInitialAssignment.assigneeId, agentA);
  assert.equal(cycleInitialAssignment.leadVersion, 2);

  const cycleInteractionCommand = {
    contactId: cycleLeadBeforeAssignment.rows[0].contact_id,
    leadId: cycleIntake.leadId,
    actorId: agentA,
    idempotencyKey: 'first-crm-cycle-interaction-1',
    channel: 'phone',
    direction: 'outbound',
    outcome: 'connected',
    notes: 'Synthetic acceptance note',
    occurredAt: new Date().toISOString(),
    nextTask: {
      title: 'Prepare next property selection',
      description: 'Synthetic follow-up task',
      dueAt: new Date(Date.now() + 86400000).toISOString(),
      priority: 'normal'
    }
  };
  const cycleInteraction = await crmRepository.recordInteractionAndCreateTask(cycleInteractionCommand);
  assert.equal(cycleInteraction.duplicate, false);
  const cycleReplay = await crmRepository.recordInteractionAndCreateTask(cycleInteractionCommand);
  assert.equal(cycleReplay.duplicate, true);
  assert.equal(cycleReplay.interactionId, cycleInteraction.interactionId);
  assert.equal(cycleReplay.taskId, cycleInteraction.taskId);
  await assert.rejects(
    crmRepository.recordInteractionAndCreateTask({
      ...cycleInteractionCommand,
      outcome: 'different payload'
    }),
    error => error?.code === 'KEY_CRM_IDEMPOTENCY_CONFLICT' && error.status === 409
  );

  const cycleTaskRepository = createTaskScopeRepository(
    scopedPool('key-os-first-crm-task-status-test'),
    {
      statusMutationPolicy: 'task_assignee',
      // Synthetic acceptance-only graph; this is not an owner-approved D-05 policy.
      statusTransitionPolicy: async transition =>
        transition.fromStatus === 'open' && transition.toStatus === 'completed'
    }
  );
  const cycleTaskCompleted = await cycleTaskRepository.updateAssignedTaskStatus(
    { userId: agentA, role: 'agent', active: true },
    cycleInteraction.taskId,
    'completed',
    { requestId: 'first-crm-cycle-task-completed' }
  );
  assert.equal(cycleTaskCompleted.status, 'completed');

  const cyclePreview = await assignmentRepository.previewLeadReassignment(principal, cycleIntake.leadId);
  assert.equal(cyclePreview.currentAssigneeId, agentA);
  assert.equal(cyclePreview.tasks.length, 0,
    'completed follow-up must not be included in open-task handoff');
  const cycleReassignment = await assignmentRepository.assignLead(principal, {
    leadId: cycleIntake.leadId,
    targetAgentId: agentB,
    expectedCurrentAssigneeId: agentA,
    expectedLeadVersion: cyclePreview.leadVersion,
    requestId: 'first-crm-cycle-reassignment',
    reason: 'Synthetic manager coverage handoff',
    taskHandoffs: []
  });
  assert.equal(cycleReassignment.assigneeId, agentB);
  assert.deepEqual(cycleReassignment.changedTaskIds, []);

  const cycleFinal = await client.query(
    `SELECT l.responsible_user_id, l.responsible_id, t.assigned_to, t.status,
            (SELECT count(*)::int FROM key_interactions i WHERE i.lead_id=l.lead_id) AS interactions,
            (SELECT count(*)::int FROM key_tasks x WHERE x.lead_id=l.lead_id) AS tasks,
            (SELECT count(*)::int FROM key_audit_events a
             WHERE a.entity_id=t.id AND a.event_type='task.status_changed'
               AND a.request_id='first-crm-cycle-task-completed') AS status_audits,
            (SELECT count(*)::int FROM key_lead_assignments h WHERE h.lead_id=l.lead_id) AS lead_assignment_history,
            (SELECT count(*)::int FROM key_task_assignments h WHERE h.lead_id=l.lead_id) AS task_assignment_history,
            (SELECT count(*)::int FROM key_audit_events a
             WHERE a.entity_id=l.lead_id AND a.event_type IN ('lead.assigned','lead.reassigned')) AS lead_audits,
            (SELECT count(*)::int FROM key_audit_events a
             WHERE a.entity_id=t.interaction_id AND a.event_type='interaction.recorded') AS interaction_audits,
            (SELECT count(*)::int FROM key_audit_events a
             WHERE a.entity_id=t.id AND a.event_type='task.created') AS task_created_audits
     FROM key_leads l
     JOIN key_tasks t ON t.id=$2::uuid
     WHERE l.lead_id=$1 AND t.lead_id=l.lead_id`,
    [cycleIntake.leadId, cycleInteraction.taskId]
  );
  assert.equal(cycleFinal.rowCount, 1);
  assert.equal(cycleFinal.rows[0].responsible_user_id, agentB);
  assert.equal(cycleFinal.rows[0].assigned_to, agentA,
    'completed task executor remains independent from the new lead owner');
  assert.equal(cycleFinal.rows[0].status, 'completed');
  assert.equal(cycleFinal.rows[0].interactions, 1,
    'idempotent interaction retry must not duplicate the activity');
  assert.equal(cycleFinal.rows[0].tasks, 1,
    'idempotent interaction retry must not duplicate the follow-up task');
  assert.equal(cycleFinal.rows[0].status_audits, 1);
  assert.equal(cycleFinal.rows[0].lead_assignment_history, 2,
    'initial assignment and reassignment must each have one history record');
  assert.equal(cycleFinal.rows[0].task_assignment_history, 0,
    'completed task must not create a redundant handoff history record');
  assert.equal(cycleFinal.rows[0].lead_audits, 2);
  assert.equal(cycleFinal.rows[0].interaction_audits, 1);
  assert.equal(cycleFinal.rows[0].task_created_audits, 1);
  assert.equal(cycleFinal.rows[0].responsible_id, '',
    'new UUID ownership must not rewrite the legacy responsible_id field');
  console.log('PASS: complete CRM cycle intake → unassigned → manager assignment → agent interaction/task → idempotent retry → task completion → lead reassignment');

  // Failure injection: a task write failure must roll back the already-inserted
  // interaction; a later audit failure must roll back interaction, task and earlier
  // audit writes. Each scenario uses its own synthetic, assigned lead.
  const failureLeadIds = [randomUUID(), randomUUID()];
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES
       ($1,$3,'interaction-rollback-test','task-write-failure',now(),$4::text,$4::uuid),
       ($2,$3,'interaction-rollback-test','audit-write-failure',now(),$4::text,$4::uuid)`,
    [failureLeadIds[0], failureLeadIds[1], raceContact.rows[0].id, agentA]
  );
  const failureCommand = (leadId, idempotencyKey) => ({
    contactId: raceContact.rows[0].id,
    leadId,
    actorId: agentA,
    idempotencyKey,
    channel: 'phone',
    direction: 'outbound',
    occurredAt: new Date().toISOString(),
    nextTask: {
      title: 'Must roll back on injected failure',
      dueAt: new Date(Date.now() + 3600000).toISOString()
    }
  });

  await client.query(
    `CREATE FUNCTION key_os_test_reject_task_insert()
     RETURNS trigger LANGUAGE plpgsql AS $func$
     BEGIN RAISE EXCEPTION 'injected_task_write_failure'; END;
     $func$`
  );
  await client.query(
    'CREATE TRIGGER key_os_test_reject_task_insert BEFORE INSERT ON key_tasks FOR EACH ROW EXECUTE FUNCTION key_os_test_reject_task_insert()'
  );
  await assert.rejects(
    crmRepository.recordInteractionAndCreateTask(failureCommand(failureLeadIds[0], 'rollback-task-write')),
    /injected_task_write_failure/
  );
  await client.query('DROP TRIGGER key_os_test_reject_task_insert ON key_tasks');
  await client.query('DROP FUNCTION key_os_test_reject_task_insert()');

  await client.query(
    `CREATE FUNCTION key_os_test_reject_task_audit()
     RETURNS trigger LANGUAGE plpgsql AS $func$
     BEGIN
       IF NEW.event_type = 'task.created' THEN
         RAISE EXCEPTION 'injected_task_audit_failure';
       END IF;
       RETURN NEW;
     END;
     $func$`
  );
  await client.query(
    'CREATE TRIGGER key_os_test_reject_task_audit BEFORE INSERT ON key_audit_events FOR EACH ROW EXECUTE FUNCTION key_os_test_reject_task_audit()'
  );
  await assert.rejects(
    crmRepository.recordInteractionAndCreateTask(failureCommand(failureLeadIds[1], 'rollback-task-audit')),
    /injected_task_audit_failure/
  );
  await client.query('DROP TRIGGER key_os_test_reject_task_audit ON key_audit_events');
  await client.query('DROP FUNCTION key_os_test_reject_task_audit()');

  const rollbackState = await client.query(
    `SELECT l.lead_id,
            (SELECT count(*)::int FROM key_interactions i WHERE i.lead_id=l.lead_id) AS interactions,
            (SELECT count(*)::int FROM key_tasks t WHERE t.lead_id=l.lead_id) AS tasks,
            (SELECT count(*)::int FROM key_audit_events a WHERE a.request_id IN ('rollback-task-write','rollback-task-audit')) AS audits
     FROM key_leads l
     WHERE l.lead_id=ANY($1::uuid[])
     ORDER BY l.lead_id`,
    [failureLeadIds]
  );
  assert.equal(rollbackState.rowCount, 2);
  assert.ok(rollbackState.rows.every(row =>
    row.interactions === 0 && row.tasks === 0 && row.audits === 0
  ), 'interaction, task and audit writes must roll back together');
  console.log('PASS: injected task-write and audit-write failures roll back the complete interaction/task/audit transaction');

  // The agent interaction command must not treat an arbitrary lead/contact pair as
  // sufficient authority. Verify both an unassigned lead and a lead owned by another
  // active agent are denied before any interaction, task or audit write.
  const unauthorizedLeadIds = [randomUUID(), randomUUID()];
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES
       ($1,$3,'interaction-authz-test','owned-by-other',now(),$4::text,$4::uuid),
       ($2,$3,'interaction-authz-test','unassigned',now(),' ',NULL)`,
    [unauthorizedLeadIds[0], unauthorizedLeadIds[1], raceContact.rows[0].id, agentB]
  );
  for (let index = 0; index < unauthorizedLeadIds.length; index += 1) {
    await assert.rejects(
      crmRepository.recordInteractionAndCreateTask({
        contactId: raceContact.rows[0].id,
        leadId: unauthorizedLeadIds[index],
        actorId: agentA,
        idempotencyKey: 'unauthorized-interaction-' + index,
        channel: 'phone',
        direction: 'outbound',
        occurredAt: new Date().toISOString(),
        nextTask: {
          title: 'Must not be created for an unowned lead',
          dueAt: new Date(Date.now() + 3600000).toISOString()
        }
      }),
      error => error?.code === 'KEY_CRM_PERMISSION_DENIED' && error.status === 403
    );
  }
  const unauthorizedWrites = await client.query(
    `SELECT
       (SELECT count(*)::int FROM key_interactions WHERE lead_id=ANY($1::uuid[])) AS interactions,
       (SELECT count(*)::int FROM key_tasks WHERE lead_id=ANY($1::uuid[])) AS tasks,
       (SELECT count(*)::int FROM key_audit_events
        WHERE request_id = ANY(ARRAY['unauthorized-interaction-0','unauthorized-interaction-1']::text[])) AS audits`,
    [unauthorizedLeadIds]
  );
  assert.deepEqual(unauthorizedWrites.rows[0], { interactions: 0, tasks: 0, audits: 0 });
  console.log('PASS: unassigned and differently assigned leads reject agent interaction before any domain or audit write');

  // The interaction transaction takes the shared lead lock before contact/interaction
  // writes. Hold its INSERT trigger so the manager's reassignment is forced to wait.
  await client.query(
    `CREATE FUNCTION key_os_test_block_interaction_insert()
     RETURNS trigger LANGUAGE plpgsql AS $$
     BEGIN
       PERFORM pg_advisory_xact_lock(19472, 311);
       RETURN NEW;
     END;
     $$`
  );
  await client.query(
    `CREATE TRIGGER key_os_test_interaction_barrier
     BEFORE INSERT ON key_interactions
     FOR EACH ROW EXECUTE FUNCTION key_os_test_block_interaction_insert()`
  );
  const blocker = await pool.connect();
  let interactionPromise;
  let assignmentPromise;
  try {
    await blocker.query('SELECT pg_advisory_lock(19472, 311)');
    interactionPromise = crmRepository.recordInteractionAndCreateTask({
      contactId: raceContact.rows[0].id,
      leadId: raceLeadId,
      actorId: agentA,
      idempotencyKey: 'interaction-first-race',
      channel: 'phone',
      direction: 'outbound',
      occurredAt: new Date().toISOString(),
      nextTask: {
        title: 'Follow up after ownership change',
        dueAt: new Date(Date.now() + 3600000).toISOString()
      }
    });
    interactionPromise.catch(() => {});
    await waitForBlockedInteractionInsert();

    assignmentPromise = assignmentRepository.assignLead(principal, {
      leadId: raceLeadId,
      targetAgentId: agentB,
      expectedCurrentAssigneeId: agentA,
      expectedLeadVersion: 1,
      requestId: 'integration-race-stale-preview',
      reason: 'Deterministic interaction-first serialization test',
      taskHandoffs: []
    });
    assignmentPromise.catch(() => {});
    await waitForBlockedAssignmentLeadLock();

    // The interaction owns the lead lock, so it completes first. Reassignment then
    // re-reads the open-task set and rejects the stale empty preview atomically.
    await blocker.query('SELECT pg_advisory_unlock(19472, 311)');
    const interaction = await interactionPromise;
    assert.equal(interaction.duplicate, false);
    await assert.rejects(
      assignmentPromise,
      error => error?.code === 'KEY_ASSIGNMENT_OPEN_TASK_SET_CHANGED'
    );
  } finally {
    await blocker.query('SELECT pg_advisory_unlock(19472, 311)').catch(() => {});
    blocker.release();
    if (interactionPromise) await interactionPromise.catch(() => {});
    if (assignmentPromise) await assignmentPromise.catch(() => {});
  }

  const interactionFirstState = await client.query(
    `SELECT l.responsible_user_id, t.assigned_to, t.id AS task_id, t.assignment_version
     FROM key_leads l
     JOIN key_tasks t ON t.lead_id = l.lead_id
     WHERE l.lead_id = $1`,
    [raceLeadId]
  );
  assert.equal(interactionFirstState.rowCount, 1);
  assert.equal(interactionFirstState.rows[0].responsible_user_id, agentA,
    'stale reassignment must not change the lead after interaction wins the lock');
  assert.equal(interactionFirstState.rows[0].assigned_to, agentA,
    'interaction-first task remains with the current lead owner');

  // Fresh preview includes the task created by the winning interaction. The manager
  // explicitly hands it off with the lead in one transaction.
  const preview = await assignmentRepository.previewLeadReassignment(principal, raceLeadId);
  assert.equal(preview.currentAssigneeId, agentA);
  assert.equal(preview.tasks.length, 1);
  const handoffs = preview.tasks.map((task) => ({
    taskId: task.taskId,
    expectedAssigneeId: task.assignedTo,
    expectedVersion: task.taskVersion,
    newAssigneeId: agentB
  }));
  const reassignment = await assignmentRepository.assignLead(principal, {
    leadId: raceLeadId,
    targetAgentId: agentB,
    expectedCurrentAssigneeId: preview.currentAssigneeId,
    expectedLeadVersion: preview.leadVersion,
    requestId: 'integration-race-fresh-handoff',
    reason: 'Fresh preview after interaction commit',
    taskHandoffs: handoffs
  });
  assert.equal(reassignment.assigneeId, agentB);
  assert.deepEqual(reassignment.changedTaskIds, [interactionFirstState.rows[0].task_id]);

  // Opposite serial order: after reassignment commits, the former owner cannot add
  // another interaction or create a follow-up task for themselves.
  await assert.rejects(
    crmRepository.recordInteractionAndCreateTask({
      contactId: raceContact.rows[0].id,
      leadId: raceLeadId,
      actorId: agentA,
      idempotencyKey: 'former-owner-after-reassignment',
      channel: 'phone',
      direction: 'outbound',
      occurredAt: new Date().toISOString(),
      nextTask: {
        title: 'Former owner must not create this task',
        dueAt: new Date(Date.now() + 3600000).toISOString()
      }
    }),
    error => error?.code === 'KEY_CRM_PERMISSION_DENIED' && error.status === 403
  );

  const finalState = await client.query(
    `SELECT l.responsible_user_id, t.assigned_to, t.id AS task_id,
            (SELECT count(*)::int FROM key_interactions i WHERE i.lead_id=l.lead_id) AS interactions,
            (SELECT count(*)::int FROM key_tasks x WHERE x.lead_id=l.lead_id) AS tasks
     FROM key_leads l
     JOIN key_tasks t ON t.lead_id = l.lead_id
     WHERE l.lead_id = $1`,
    [raceLeadId]
  );
  assert.equal(finalState.rowCount, 1);
  assert.equal(finalState.rows[0].responsible_user_id, agentB);
  assert.equal(finalState.rows[0].assigned_to, agentB);
  assert.equal(finalState.rows[0].interactions, 1);
  assert.equal(finalState.rows[0].tasks, 1);
  console.log('PASS: interaction-first ordering serializes on the lead; stale reassignment conflicts and a fresh task handoff succeeds');
  console.log('PASS: reassignment-first ordering denies the former owner before any interaction/task write');
  // Verify task-status mutation and handoff in both serial orders. The task-status
  // repository's candidate policy is instantiated only for this isolated concurrency
  // test; this does not approve the business transition graph or mount its route.
  const taskRaceLeadIds = [randomUUID(), randomUUID()];
  for (let i = 0; i < taskRaceLeadIds.length; i += 1) {
    await client.query(
      `INSERT INTO key_leads
         (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
       VALUES ($1,$2,$3,$4,now(),$5::text,$5::uuid)`,
      [taskRaceLeadIds[i], raceContact.rows[0].id, 'task-status-race', 'task-status-race-' + i, agentA]
    );
  }
  for (let i = 0; i < taskRaceLeadIds.length; i += 1) {
    await crmRepository.recordInteractionAndCreateTask({
      contactId: raceContact.rows[0].id,
      leadId: taskRaceLeadIds[i],
      actorId: agentA,
      idempotencyKey: 'task-status-race-interaction-' + i,
      channel: 'phone',
      direction: 'outbound',
      occurredAt: new Date().toISOString(),
      nextTask: {
        title: i === 0 ? 'Status first task' : 'Assignment first task',
        dueAt: new Date(Date.now() + 3600000).toISOString()
      }
    });
  }
  const taskRows = await client.query(
    `SELECT id, lead_id, assignment_version
     FROM key_tasks
     WHERE lead_id = ANY($1::uuid[])
     ORDER BY lead_id`,
    [taskRaceLeadIds]
  );
  const statusFirstTask = taskRows.rows.find((row) => row.lead_id === taskRaceLeadIds[0]);
  const assignmentFirstTask = taskRows.rows.find((row) => row.lead_id === taskRaceLeadIds[1]);
  assert.ok(statusFirstTask && assignmentFirstTask);

  await client.query(
    "CREATE FUNCTION key_os_test_block_task_update() RETURNS trigger LANGUAGE plpgsql AS 'DECLARE app_name text; BEGIN " +
    "app_name := current_setting(''application_name''); " +
    "IF app_name = ''key-os-task-status-first'' THEN PERFORM pg_advisory_xact_lock(19472, 312); " +
    "ELSIF app_name = ''key-os-assignment-first'' THEN PERFORM pg_advisory_xact_lock(19472, 313); " +
    "END IF; RETURN NEW; END;'"
  );
  await client.query(
    `CREATE TRIGGER key_os_test_task_update_barrier
     BEFORE UPDATE ON key_tasks
     FOR EACH ROW EXECUTE FUNCTION key_os_test_block_task_update()`
  );

  // Order A: assignee status update locks the task first. Reassignment waits for that
  // task, then rejects the manager's stale preview because the task is no longer open.
  const statusFirstPreview = await assignmentRepository.previewLeadReassignment(principal, taskRaceLeadIds[0]);
  assert.equal(statusFirstPreview.tasks.length, 1);
  const statusFirstHandoffs = statusFirstPreview.tasks.map((task) => ({
    taskId: task.taskId,
    expectedAssigneeId: task.assignedTo,
    expectedVersion: task.taskVersion,
    newAssigneeId: agentB
  }));
  const statusFirstBlocker = await pool.connect();
  const statusFirstRepository = createTaskScopeRepository(scopedPool('key-os-task-status-first'), {
    statusMutationPolicy: 'task_assignee',
    // Synthetic acceptance-only graph; D-05 remains unapproved.
    statusTransitionPolicy: async transition =>
      transition.fromStatus === 'open' && transition.toStatus === 'completed'
  });
  const assignmentWaitsForStatus = createLeadAssignmentRepository(scopedPool('key-os-assignment-waits-status'), {
    authorize: async () => true,
    isEligibleTaskRecipient: async () => true
  });
  let statusFirstPromise;
  let staleHandoffPromise;
  let statusFirstLockHeld = false;
  try {
    await statusFirstBlocker.query('SELECT pg_advisory_lock(19472, 312)');
    statusFirstLockHeld = true;
    statusFirstPromise = statusFirstRepository.updateAssignedTaskStatus(
      { userId: agentA, role: 'agent', active: true },
      statusFirstTask.id,
      'completed',
      { requestId: 'task-status-first-request' }
    );
    statusFirstPromise.catch(() => {});
    await waitForLockWait('key-os-task-status-first', '%UPDATE key_tasks AS t%');

    staleHandoffPromise = assignmentWaitsForStatus.assignLead(principal, {
      leadId: taskRaceLeadIds[0],
      targetAgentId: agentB,
      expectedCurrentAssigneeId: agentA,
      expectedLeadVersion: 1,
      requestId: 'task-status-first-stale-handoff',
      reason: 'Status update wins the task lock',
      taskHandoffs: statusFirstHandoffs
    });
    staleHandoffPromise.catch(() => {});
    await waitForLockWait('key-os-assignment-waits-status', '%FROM key_tasks%FOR UPDATE%');
    await statusFirstBlocker.query('SELECT pg_advisory_unlock(19472, 312)');
    statusFirstLockHeld = false;
    const statusResult = await statusFirstPromise;
    assert.equal(statusResult.status, 'completed');
    await assert.rejects(
      staleHandoffPromise,
      error => error?.code === 'KEY_ASSIGNMENT_OPEN_TASK_SET_CHANGED'
    );
  } finally {
    if (statusFirstLockHeld) await statusFirstBlocker.query('SELECT pg_advisory_unlock(19472, 312)').catch(() => {});
    statusFirstBlocker.release();
    if (statusFirstPromise) await statusFirstPromise.catch(() => {});
    if (staleHandoffPromise) await staleHandoffPromise.catch(() => {});
  }
  const statusFirstFreshPreview = await assignmentRepository.previewLeadReassignment(principal, taskRaceLeadIds[0]);
  assert.equal(statusFirstFreshPreview.tasks.length, 0);
  const statusFirstAssignment = await assignmentRepository.assignLead(principal, {
    leadId: taskRaceLeadIds[0],
    targetAgentId: agentB,
    expectedCurrentAssigneeId: agentA,
    expectedLeadVersion: statusFirstFreshPreview.leadVersion,
    requestId: 'task-status-first-fresh-handoff',
    reason: 'Fresh preview after task completion',
    taskHandoffs: []
  });
  assert.equal(statusFirstAssignment.assigneeId, agentB);
  const statusFirstState = await client.query(
    `SELECT l.responsible_user_id, t.assigned_to, t.status
     FROM key_leads l JOIN key_tasks t ON t.lead_id=l.lead_id
     WHERE l.lead_id=$1`,
    [taskRaceLeadIds[0]]
  );
  assert.equal(statusFirstState.rows[0].responsible_user_id, agentB);
  assert.equal(statusFirstState.rows[0].assigned_to, agentA,
    'completed tasks are not transferred by the open-task handoff');
  assert.equal(statusFirstState.rows[0].status, 'completed');

  // Order B: manager locks lead/task and commits the handoff first. The old assignee's
  // status command waits, then its assignee predicate is rechecked against the new row.
  const assignmentFirstPreview = await assignmentRepository.previewLeadReassignment(principal, taskRaceLeadIds[1]);
  const assignmentFirstHandoffs = assignmentFirstPreview.tasks.map((task) => ({
    taskId: task.taskId,
    expectedAssigneeId: task.assignedTo,
    expectedVersion: task.taskVersion,
    newAssigneeId: agentB
  }));
  const assignmentFirstBlocker = await pool.connect();
  const assignmentFirstRepository = createLeadAssignmentRepository(scopedPool('key-os-assignment-first'), {
    authorize: async () => true,
    isEligibleTaskRecipient: async () => true
  });
  const statusWaitsForAssignment = createTaskScopeRepository(scopedPool('key-os-task-status-waits-assignment'), {
    statusMutationPolicy: 'task_assignee',
    // Synthetic acceptance-only graph; D-05 remains unapproved.
    statusTransitionPolicy: async transition =>
      transition.fromStatus === 'open' && transition.toStatus === 'completed'
  });
  let assignmentFirstPromise;
  let staleStatusPromise;
  let assignmentFirstLockHeld = false;
  try {
    await assignmentFirstBlocker.query('SELECT pg_advisory_lock(19472, 313)');
    assignmentFirstLockHeld = true;
    assignmentFirstPromise = assignmentFirstRepository.assignLead(principal, {
      leadId: taskRaceLeadIds[1],
      targetAgentId: agentB,
      expectedCurrentAssigneeId: agentA,
      expectedLeadVersion: assignmentFirstPreview.leadVersion,
      requestId: 'assignment-first-task-handoff',
      reason: 'Assignment wins the task lock',
      taskHandoffs: assignmentFirstHandoffs
    });
    assignmentFirstPromise.catch(() => {});
    await waitForLockWait('key-os-assignment-first', '%UPDATE key_tasks%');
    staleStatusPromise = statusWaitsForAssignment.updateAssignedTaskStatus(
      { userId: agentA, role: 'agent', active: true },
      assignmentFirstTask.id,
      'completed',
      { requestId: 'task-status-after-handoff' }
    );
    staleStatusPromise.catch(() => {});
    await waitForLockWait('key-os-task-status-waits-assignment', '%FOR UPDATE OF t%');
    await assignmentFirstBlocker.query('SELECT pg_advisory_unlock(19472, 313)');
    assignmentFirstLockHeld = false;
    const assignmentResult = await assignmentFirstPromise;
    assert.equal(assignmentResult.assigneeId, agentB);
    const staleStatusResult = await staleStatusPromise;
    assert.equal(staleStatusResult, null,
      'former assignee status mutation must return no resource after task handoff');
  } finally {
    if (assignmentFirstLockHeld) await assignmentFirstBlocker.query('SELECT pg_advisory_unlock(19472, 313)').catch(() => {});
    assignmentFirstBlocker.release();
    if (assignmentFirstPromise) await assignmentFirstPromise.catch(() => {});
    if (staleStatusPromise) await staleStatusPromise.catch(() => {});
  }
  const assignmentFirstState = await client.query(
    `SELECT l.responsible_user_id, t.assigned_to, t.status,
            (SELECT count(*)::int FROM key_audit_events a
             WHERE a.actor_id=$2 AND a.request_id='task-status-after-handoff') AS stale_status_audits
     FROM key_leads l JOIN key_tasks t ON t.lead_id=l.lead_id
     WHERE l.lead_id=$1`,
    [taskRaceLeadIds[1], agentA]
  );
  assert.equal(assignmentFirstState.rows[0].responsible_user_id, agentB);
  assert.equal(assignmentFirstState.rows[0].assigned_to, agentB);
  assert.equal(assignmentFirstState.rows[0].status, 'open');
  assert.equal(assignmentFirstState.rows[0].stale_status_audits, 0);
  await client.query('DROP TRIGGER key_os_test_task_update_barrier ON key_tasks');
  await client.query('DROP FUNCTION key_os_test_block_task_update()');
  console.log('PASS: task-status-first ordering commits status, rejects stale handoff preview, then permits fresh lead-only reassignment');
  console.log('PASS: handoff-first ordering transfers task and lead; former assignee status update returns no resource and writes no audit');

  console.log('INTEGRATION AUDIT PASSED: canonical migrations, both identity writers, and shared assignment/interaction lock protocol verified with synthetic PostgreSQL 16 data');
} finally {
  await pool.end().catch(() => {});
  if (schemaCreated) {
    await client.query('SET search_path TO public').catch(() => {});
    await client.query('DROP SCHEMA IF EXISTS "' + root + '" CASCADE').catch(() => {});
  }
  await client.end().catch(() => {});
}
