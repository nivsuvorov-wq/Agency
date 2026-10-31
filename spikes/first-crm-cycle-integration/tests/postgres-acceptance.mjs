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
const { createLeadAssignmentRepository } = await import('../../lead-assignment/src/repository.mjs');
const { createContactIdentityReviewRepository } = await import('../../contact-identity-review/src/repository.mjs');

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
  return {
    async connect() {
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
  console.log('PASS: canonical Event Core migrations 001–009 applied in order');

  // Apply the assignment proof on top of the canonical schema.
  const assignmentSql = await readFile(new URL('../../lead-assignment/sql/001_lead_assignment.sql', import.meta.url), 'utf8');
  await client.query(assignmentSql);
  console.log('PASS: assignment proof schema applies after canonical migrations 001–009');

  // Apply the contact proof DDL over the real canonical tables. CREATE TABLE IF NOT EXISTS
  // does not backfill old identifiers or replace the legacy identity indexes.
  const contactSql = await readFile(new URL('../../contact-identity-review/sql/001_contact_identity_review.sql', import.meta.url), 'utf8');
  await client.query(contactSql);
  const indexes = await client.query(
    `SELECT indexname FROM pg_indexes
     WHERE schemaname = current_schema()
       AND indexname IN ('key_contacts_phone_key_uq','key_contacts_email_uq')
     ORDER BY indexname`
  );
  assert.deepEqual(indexes.rows.map((row) => row.indexname), [
    'key_contacts_email_uq',
    'key_contacts_phone_key_uq'
  ]);
  const points = await client.query('SELECT count(*)::int AS n FROM key_contact_points');
  assert.equal(points.rows[0].n, 0, 'the additive proof DDL must not pretend to backfill legacy contacts');
  console.log('PASS: contact proof DDL is additive; legacy unique indexes remain and no backfill occurs');

  // Seed one legacy contact, then submit the same identity through the new contact-point
  // writer and the canonical legacy ingress writer. The two writers currently do not share
  // an identity index or backfill contract, so they can resolve one identity to two contacts.
  const legacyContact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Legacy Identity', '+7 (900) 111-22-33', 'shared@example.test')
     RETURNING id`
  );
  const normalizePhone = (value) => {
    const digits = String(value).replace(/[^0-9]/g, '');
    return digits.length === 11 && (digits[0] === '7' || digits[0] === '8') ? digits.slice(1) : digits;
  };
  const normalizeEmail = (value) => String(value).trim().toLowerCase();
  const contactReview = createContactIdentityReviewRepository(scopedPool('key-os-contact-review-test'), {
    normalizePhone,
    normalizeEmail
  });
  const newWriterLead = leadInput('contact-review-writer', 'contact-review-1', '+7 900 111-22-33', 'shared@example.test');
  const newWriterResult = await contactReview.acceptLead(newWriterLead);
  assert.equal(newWriterResult.reviewRequired, false,
    'new contact-point writer cannot see a legacy contact whose identifiers were not backfilled');

  const legacyWriter = createLeadRepository(scopedPool('key-os-legacy-ingress-test'));
  const oldWriterLead = leadInput('legacy-ingress-writer', 'legacy-ingress-1', '+7 900 111-22-33', 'shared@example.test');
  await legacyWriter.acceptLead(oldWriterLead);
  const resolved = await client.query(
    `SELECT provider, contact_id FROM key_leads
     WHERE (provider='contact-review-writer' AND submission_id='contact-review-1')
        OR (provider='legacy-ingress-writer' AND submission_id='legacy-ingress-1')
     ORDER BY provider`
  );
  assert.equal(resolved.rowCount, 2);
  assert.notEqual(resolved.rows[0].contact_id, resolved.rows[1].contact_id,
    'known compatibility gap: parallel identity models resolved the same identity to different contacts');
  assert.notEqual(resolved.rows.find((row) => row.provider === 'contact-review-writer').contact_id, legacyContact.rows[0].id);
  console.log('CONFIRMED GAP: same phone/email resolves to different contacts across the contact-point and legacy ingress writers');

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
  console.log('INTEGRATION AUDIT PASSED: canonical migrations, both identity writers, and shared assignment/interaction lock protocol verified with synthetic PostgreSQL 16 data');
} finally {
  await pool.end().catch(() => {});
  if (schemaCreated) {
    await client.query('SET search_path TO public').catch(() => {});
    await client.query('DROP SCHEMA IF EXISTS "' + root + '" CASCADE').catch(() => {});
  }
  await client.end().catch(() => {});
}
