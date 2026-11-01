import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
const connectionString = process.env.KEY_OS_TEST_DATABASE_URL;
const explicitConsent = process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS === '1';

if (!connectionString || !explicitConsent) {
  console.error(
    'REFUSED: set KEY_OS_TEST_DATABASE_URL to a disposable PostgreSQL database and ' +
    'KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1. No database was contacted.'
  );
  process.exit(2);
}

const { Client, Pool } = await import('pg');
const { createLeadRepository } = await import('../src/repository.mjs');
const { createCrmRepository } = await import('../src/crm-repository.mjs');
const { createTaskScopeRepository } = await import('../src/task-scope-repository.mjs');
const { createContactScopeRepository } = await import('../src/contact-scope-repository.mjs');
const { createLeadScopeRepository } = await import('../src/lead-scope-repository.mjs');
const client = new Client({
  connectionString,
  ssl: process.env.PGSSL === 'disable' ? false : undefined,
  application_name: 'key-os-postgres-acceptance-tests'
});
const root = `keyos_it_${randomUUID().replaceAll('-', '').slice(0, 16)}`;
const freshSchema = `${root}_fresh`;
const legacySchema = `${root}_legacy`;
const duplicateSchema = `${root}_dupes`;
const phoneCollisionSchema = `${root}_phone_collisions`;
const relationalMismatchSchema = `${root}_relational_mismatch`;
const createdSchemas = [];
const concurrentPool = new Pool({
  connectionString,
  max: 4,
  ssl: process.env.PGSSL === 'disable' ? false : undefined,
  application_name: 'key-os-postgres-concurrency-tests'
});

function scopedPool(schema) {
  return {
    async connect() {
      const connection = await concurrentPool.connect();
      try {
        await connection.query(`SET search_path TO "${schema}", public`);
        return connection;
      } catch (error) {
        connection.release();
        throw error;
      }
    },
    async query(text, values) {
      const connection = await this.connect();
      try { return await connection.query(text, values); }
      finally { connection.release(); }
    }
  };
}

function leadFixture(overrides = {}) {
  const utm = {
    source: '', medium: '', campaign: '', content: '', term: '',
    yclid: '', landingPage: ''
  };
  return {
    leadId: randomUUID(),
    provider: 'provider-concurrency',
    submissionId: `submission-${randomUUID()}`,
    externalLeadId: '',
    receivedAt: new Date().toISOString(),
    contact: {
      name: 'Concurrency Test',
      phone: '+7 (999) 777-66-55',
      email: 'concurrency@example.test'
    },
    source: '',
    channel: 'test',
    utm,
    hasPaidAttribution: false,
    property: 'K15',
    interestType: '',
    interest: '',
    status: 'new',
    ...overrides
  };
}

const sql = async (relativePath) =>
  readFile(new URL(relativePath, import.meta.url), 'utf8');

async function createSchema(name) {
  await client.query(`CREATE SCHEMA "${name}"`);
  createdSchemas.push(name);
  await client.query(`SET search_path TO "${name}", public`);
}

async function assertResponsibleUserMigration() {
  const actorId = randomUUID();
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email) VALUES ('Scope Migration', '+7 999 888-77-66', 'scope-migration@example.test') RETURNING id`
  );
  await client.query(
    `INSERT INTO key_users (id, email, display_name, role) VALUES ($1, 'scope-agent@example.test', 'Scope Agent', 'agent')`,
    [actorId]
  );
  await client.query(
    `INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at, responsible_id)
     VALUES ($1,$2,'scope-test','scope-uuid',now(),$3), ($4,$2,'scope-test','scope-legacy',now(),'old-agent-name')`,
    [randomUUID(), contact.rows[0].id, actorId, randomUUID()]
  );
  const preflight = await client.query(await sql('../sql/004_responsible_user_preflight.sql').then((s) => s.split('-- Details for manual reconciliation.')[0]));
  assert.equal(preflight.rows[0].uuid_matching_existing_user, '1');
  assert.equal(preflight.rows[0].non_uuid_legacy_values, '1');
  await client.query(await sql('../sql/004_responsible_user_fk.sql'));
  const rows = await client.query(
    `SELECT submission_id, responsible_user_id FROM key_leads WHERE provider='scope-test' ORDER BY submission_id`
  );
  const mapped = rows.rows.find((row) => row.submission_id === 'scope-uuid');
  const unresolved = rows.rows.find((row) => row.submission_id === 'scope-legacy');
  assert.equal(mapped.responsible_user_id, actorId);
  assert.equal(unresolved.responsible_user_id, null, 'legacy text values must not be guessed or overwritten');
}

async function assertPhoneUniqueness() {
  await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Test A', '+7 (999) 000-00-00', 'a@example.test')`
  );
  const row = await client.query(
    `SELECT phone_key FROM key_contacts WHERE email='a@example.test'`
  );
  assert.equal(row.rows[0].phone_key, '9990000000');

  await assert.rejects(
    client.query(
      `INSERT INTO key_contacts (name, phone, email)
       VALUES ('Test B', '7 999 000 00 00', 'b@example.test')`
    ),
    (error) => error?.code === '23505'
  );
}


async function assertRussianPhoneNormalization() {
  const forms = [
    { phone: '+7 (900) 123-45-67', email: 'ru-phone-7@example.test', submissionId: 'ru-phone-7' },
    { phone: '8 900 123-45-67', email: 'ru-phone-8@example.test', submissionId: 'ru-phone-8' },
    { phone: '9001234567', email: 'ru-phone-10@example.test', submissionId: 'ru-phone-10' }
  ];
  for (const [index, form] of forms.entries()) {
    await createLeadRepository(scopedPool(freshSchema)).acceptLead(leadFixture({
      provider: 'provider-ru-phone-normalization',
      submissionId: form.submissionId,
      contact: { name: `Russian Phone ${index}`, phone: form.phone, email: form.email }
    }));
  }
  const contacts = await client.query(
    `SELECT count(*)::int AS n FROM key_contacts WHERE phone_key='9001234567'`
  );
  assert.equal(contacts.rows[0].n, 1, 'three Russian phone formats must resolve to one contact');
  const leads = await client.query(
    `SELECT count(*)::int AS n, count(DISTINCT contact_id)::int AS contacts
     FROM key_leads WHERE provider='provider-ru-phone-normalization'`
  );
  assert.equal(leads.rows[0].n, 3, 'all distinct submissions must be retained');
  assert.equal(leads.rows[0].contacts, 1, 'all three submissions must reference the same contact');
}

async function assertRussianPhoneMigrationCollisionRollback() {
  await client.query(await sql('../sql/001_init.sql'));
  await client.query(
    `INSERT INTO key_contacts (name, phone, email) VALUES
      ('Collision A', '+7 (900) 123-45-67', 'collision-a@example.test'),
      ('Collision B', '8 900 123-45-67', 'collision-b@example.test')`
  );
  let failed = false;
  try {
    await client.query(await sql('../sql/007_phone_key_ru_normalization.sql'));
  } catch (error) {
    failed = error?.code === '23505';
    await client.query('ROLLBACK');
  }
  assert.equal(failed, true, 'migration must stop when Russian normalization creates collisions');
  const rows = await client.query(`SELECT count(*)::int AS n FROM key_contacts`);
  assert.equal(rows.rows[0].n, 2, 'failed migration must preserve all source contacts');
  const oldKeys = await client.query(`SELECT count(DISTINCT phone_key)::int AS n FROM key_contacts`);
  assert.equal(oldKeys.rows[0].n, 2, 'failed migration must preserve prior distinct keys');
}

async function assertLeadIdempotency() {
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Lead Contact', '+7 999 111-22-33', 'lead@example.test')
     RETURNING id`
  );
  const leadId = randomUUID();
  const values = [
    leadId, contact.rows[0].id, 'provider-a', 'submission-1',
    new Date().toISOString()
  ];
  const first = await client.query(
    `INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (provider, submission_id) DO NOTHING
     RETURNING lead_id`,
    values
  );
  const second = await client.query(
    `INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (provider, submission_id) DO NOTHING
     RETURNING lead_id`,
    [randomUUID(), ...values.slice(1)]
  );
  assert.equal(first.rowCount, 1);
  assert.equal(second.rowCount, 0);
  const count = await client.query(
    `SELECT count(*)::int AS n FROM key_leads WHERE provider=$1 AND submission_id=$2`,
    ['provider-a', 'submission-1']
  );
  assert.equal(count.rows[0].n, 1);
}

async function assertMigrationRollbackOnDuplicates() {
  await client.query(
    `CREATE TABLE key_contacts (
       id uuid PRIMARY KEY,
       phone text NOT NULL,
       phone_key text GENERATED ALWAYS AS (regexp_replace(phone, '[^0-9]', '', 'g')) STORED
     )`
  );
  await client.query(
    `INSERT INTO key_contacts (id, phone) VALUES
     ($1, '+7 (999) 000-00-00'),
     ($2, '7 999 000 00 00')`,
    [randomUUID(), randomUUID()]
  );

  let failed = false;
  try {
    await client.query(await sql('../sql/002_phone_key_normalization.sql'));
  } catch (error) {
    failed = error?.code === '23505';
    await client.query('ROLLBACK');
  }
  assert.equal(failed, true, 'migration must fail on duplicate normalized phone keys');

  const after = await client.query(
    `SELECT count(*)::int AS n, count(phone_key)::int AS keyed
     FROM key_contacts`
  );
  assert.equal(after.rows[0].n, 2, 'migration failure must preserve both rows');
  assert.equal(after.rows[0].keyed, 2, 'rollback must preserve the previous column');
}

async function assertForwardMigration() {
  await client.query(
    `CREATE TABLE key_contacts (
       id uuid PRIMARY KEY,
       phone text NOT NULL,
       phone_key text GENERATED ALWAYS AS (regexp_replace(phone, '[^0-9]', '', 'g')) STORED
     )`
  );
  await client.query(
    `INSERT INTO key_contacts (id, phone) VALUES ($1, '+7 (999) 123-45-67')`,
    [randomUUID()]
  );
  await client.query(await sql('../sql/002_phone_key_normalization.sql'));
  const result = await client.query(`SELECT phone_key FROM key_contacts`);
  assert.equal(result.rows[0].phone_key, '79991234567');
  const index = await client.query(
    `SELECT 1 FROM pg_indexes
     WHERE schemaname=current_schema() AND indexname='key_contacts_phone_key_uq'`
  );
  assert.equal(index.rowCount, 1, 'migration must create unique phone-key index');
}

async function assertConcurrentContactCreation() {
  const repository = createLeadRepository(scopedPool(freshSchema));
  const firstLead = leadFixture({
    submissionId: 'concurrent-submission-a',
    contact: { name: 'Concurrent A', phone: '+7 (999) 777-66-55', email: 'same-concurrent@example.test' }
  });
  const secondLead = leadFixture({
    submissionId: 'concurrent-submission-b',
    contact: { name: 'Concurrent B', phone: '8 999 777 66 55', email: 'same-concurrent@example.test' }
  });

  const results = await Promise.all([
    repository.acceptLead(firstLead),
    repository.acceptLead(secondLead)
  ]);
  assert.equal(results.length, 2);
  assert.equal(results.filter((result) => !result.duplicate).length, 2);
  const contactCount = await client.query(
    `SELECT count(*)::int AS n FROM key_contacts WHERE phone_key='9997776655'`
  );
  assert.equal(contactCount.rows[0].n, 1, 'parallel submissions for one identity must create one contact');
  const leadRows = await client.query(
    `SELECT count(*)::int AS n, count(DISTINCT contact_id)::int AS contacts
     FROM key_leads WHERE provider='provider-concurrency'
       AND submission_id IN ('concurrent-submission-a','concurrent-submission-b')`
  );
  assert.equal(leadRows.rows[0].n, 2, 'both distinct submissions must be retained');
  assert.equal(leadRows.rows[0].contacts, 1, 'both submissions must link to the same contact');
}

async function assertConcurrentIdempotency() {
  const repository = createLeadRepository(scopedPool(freshSchema));
  const lead = leadFixture({
    provider: 'provider-idempotency-race',
    submissionId: 'same-concurrent-submission',
    contact: { name: 'Idempotent Contact', phone: '+7 999 555-44-33', email: 'idempotent-race@example.test' }
  });
  const secondDelivery = { ...lead, leadId: randomUUID() };
  const results = await Promise.all([
    repository.acceptLead(lead),
    repository.acceptLead(secondDelivery)
  ]);
  assert.equal(results.filter((result) => result.duplicate).length, 1);
  const rows = await client.query(
    `SELECT count(*)::int AS n FROM key_leads
     WHERE provider=$1 AND submission_id=$2`,
    [lead.provider, lead.submissionId]
  );
  assert.equal(rows.rows[0].n, 1, 'parallel duplicate deliveries must persist one lead');
}

async function assertIdentityConflictDoesNotMerge() {
  const repository = createLeadRepository(scopedPool(freshSchema));
  await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Identity A', '+7 999 111-00-01', 'identity-a@example.test'),
            ('Identity B', '+7 999 111-00-02', 'identity-b@example.test')`
  );
  const conflictLead = leadFixture({
    provider: 'provider-identity-conflict',
    submissionId: 'identity-conflict-submission',
    contact: { name: 'Do Not Merge', phone: '+7 999 111-00-01', email: 'identity-b@example.test' }
  });
  await assert.rejects(
    repository.acceptLead(conflictLead),
    (error) => error?.code === 'KEY_CONTACT_IDENTITY_CONFLICT'
  );
  const count = await client.query(
    `SELECT count(*)::int AS n FROM key_leads
     WHERE provider=$1 AND submission_id=$2`,
    [conflictLead.provider, conflictLead.submissionId]
  );
  assert.equal(count.rows[0].n, 0, 'conflicting identity must not create a lead');
  const contacts = await client.query(
    `SELECT name, phone, email FROM key_contacts
     WHERE email IN ('identity-a@example.test','identity-b@example.test')
     ORDER BY email`
  );
  assert.equal(contacts.rowCount, 2, 'both source contacts must remain intact');
  assert.deepEqual(
    contacts.rows.map((row) => row.name).sort(),
    ['Identity A', 'Identity B'],
    'conflicting contacts must not be merged or overwritten'
  );
}


async function assertContactScope() {
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Contact Scope Test', '+7 999 555-66-77', 'contact-scope@example.test') RETURNING id`
  );
  await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('contact-scope-agent-a@example.test', 'Scope Agent A', 'agent'),
            ('contact-scope-agent-b@example.test', 'Scope Agent B', 'agent'),
            ('contact-scope-agent-c@example.test', 'Scope Agent C', 'agent')`
  );
  const contactId = contact.rows[0].id;
  const actors = await client.query(
    `SELECT id, email FROM key_users
     WHERE email IN ('contact-scope-agent-a@example.test','contact-scope-agent-b@example.test','contact-scope-agent-c@example.test')`
  );
  const actorA = actors.rows.find((row) => row.email === 'contact-scope-agent-a@example.test').id;
  const actorB = actors.rows.find((row) => row.email === 'contact-scope-agent-b@example.test').id;
  const actorC = actors.rows.find((row) => row.email === 'contact-scope-agent-c@example.test').id;
  const leadAId = randomUUID();
  const leadBId = randomUUID();
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES ($1,$2,'contact-scope-test','contact-scope-a',now(),$3::text,$3::uuid),
            ($4,$2,'contact-scope-test','contact-scope-b',now(),$5::text,$5::uuid)`,
    [leadAId, contactId, actorA, leadBId, actorB]
  );

  const contactRepository = createContactScopeRepository(scopedPool(freshSchema));
  const visibleToA = await contactRepository.getContactForAssignedLead({ userId: actorA, role: 'agent', active: true }, contactId);
  const visibleToB = await contactRepository.getContactForAssignedLead({ userId: actorB, role: 'agent', active: true }, contactId);
  const hiddenFromC = await contactRepository.getContactForAssignedLead({ userId: actorC, role: 'agent', active: true }, contactId);
  assert.equal(visibleToA.id, contactId, 'agent A can read the shared contact through lead A');
  assert.equal(visibleToB.id, contactId, 'agent B can read the same contact through lead B');
  assert.equal(hiddenFromC, null, 'an agent with no assigned lead cannot read the shared contact');
  assert.equal(Object.hasOwn(visibleToA, 'first_touch'), false, 'contact response must omit attribution metadata');

  const leadRepository = createLeadScopeRepository(scopedPool(freshSchema));
  assert.equal((await leadRepository.getAssignedLead({ userId: actorA, role: 'agent', active: true }, leadAId)).lead_id, leadAId);
  assert.equal(await leadRepository.getAssignedLead({ userId: actorA, role: 'agent', active: true }, leadBId), null,
    'contact sharing must not expose agent B lead to agent A');
  assert.equal((await leadRepository.getAssignedLead({ userId: actorB, role: 'agent', active: true }, leadBId)).lead_id, leadBId);
  const manager = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('task-scope-manager@example.test', 'Task Scope Manager', 'manager') RETURNING id`
  );
  const managerPrincipal = { userId: manager.rows[0].id, role: 'manager', active: true };
  assert.equal((await leadRepository.getLeadForManager(managerPrincipal, leadBId)).lead_id, leadBId,
    'manager can read any agency lead');
  const managerLeads = await leadRepository.listAllLeadsForManager(managerPrincipal);
  assert.ok(managerLeads.some(row => row.lead_id === leadAId));
  assert.ok(managerLeads.some(row => row.lead_id === leadBId));

  const interaction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,$2,$3,'task-scope-owner','phone','outbound',now()) RETURNING id`,
    [contactId, leadBId, actorB]
  );
  const taskA = await client.query(
    `INSERT INTO key_tasks
       (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
     VALUES ($1,$2,$3,'Task executor A / lead owner B',$4,$5,now() + interval '1 hour') RETURNING id`,
    [contactId, leadBId, interaction.rows[0].id, actorA, actorB]
  );

  const interactionForC = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,$2,$3,'task-scope-executor-c','phone','outbound',now()) RETURNING id`,
    [contactId, leadBId, actorB]
  );
  const taskC = await client.query(
    `INSERT INTO key_tasks
       (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
     VALUES ($1,$2,$3,'Task executor C / lead owner B',$4,$5,now() + interval '1 hour') RETURNING id`,
    [contactId, leadBId, interactionForC.rows[0].id, actorC, actorB]
  );

  const standaloneInteraction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,NULL,$2,'task-scope-standalone','phone','outbound',now()) RETURNING id`,
    [contactId, actorC]
  );
  const standaloneTask = await client.query(
    `INSERT INTO key_tasks
       (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
     VALUES ($1,NULL,$2,'Standalone task remains excluded',$3,$3,now() + interval '1 hour') RETURNING id`,
    [contactId, standaloneInteraction.rows[0].id, actorC]
  );

  const taskRepository = createTaskScopeRepository(scopedPool(freshSchema));
  const principalA = { userId: actorA, role: 'agent', active: true };
  const principalB = { userId: actorB, role: 'agent', active: true };
  const principalC = { userId: actorC, role: 'agent', active: true };
  assert.equal((await taskRepository.getAssignedTask(principalA, taskA.rows[0].id)).id, taskA.rows[0].id,
    'task executor A can read task under lead owned by B');
  assert.equal((await taskRepository.getAssignedTask(principalB, taskA.rows[0].id)).id, taskA.rows[0].id,
    'current lead owner B can read task assigned to A');
  assert.equal(await taskRepository.getAssignedTask(principalC, taskA.rows[0].id), null,
    'unrelated agent cannot read task');
  assert.equal((await taskRepository.getAssignedTask(principalC, taskC.rows[0].id)).id, taskC.rows[0].id,
    'task executor C can read task even though C does not own its lead');
  assert.equal((await taskRepository.getAssignedTask(principalB, taskC.rows[0].id)).id, taskC.rows[0].id,
    'lead owner B can read task assigned to C');
  assert.equal(await taskRepository.getAssignedTask(principalA, taskC.rows[0].id), null,
    'agent A cannot read task assigned to C under B lead');
  assert.equal(await taskRepository.getAssignedTask(principalC, standaloneTask.rows[0].id), null,
    'standalone task remains excluded even when assigned to the requesting agent');

  assert.equal((await taskRepository.listAssignedTasks(principalA)).length, 1);
  assert.equal((await taskRepository.listAssignedTasks(principalB)).length, 2);
  assert.equal((await taskRepository.listAssignedTasks(principalC)).length, 1,
    'standalone task is excluded from list scope');
  await assert.rejects(taskRepository.listAssignedTasks(managerPrincipal),
    error => error?.status === 403);

  assert.equal(await leadRepository.getAssignedLead(principalA, leadBId), null,
    'task visibility alone does not grant the linked lead');
  assert.equal(await contactRepository.getContactForAssignedLead(principalC, contactId), null,
    'task visibility alone does not grant contact details');
}

async function assertLeadScopeIsolation() {
  const agents = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ($1, 'Lead Scope Agent A', 'agent'),
            ($2, 'Lead Scope Agent B', 'agent')
     RETURNING id, email`,
    [`lead-scope-a-${randomUUID()}@example.test`, `lead-scope-b-${randomUUID()}@example.test`]
  );
  const actorA = agents.rows[0].id;
  const actorB = agents.rows[1].id;
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Lead Scope Shared Contact', '+7 999 111-22-88', 'lead-scope-shared@example.test')
     RETURNING id`
  );
  const contactId = contact.rows[0].id;
  const leadA = randomUUID();
  const leadB = randomUUID();
  const unassignedLead = randomUUID();
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES
       ($1,$4,'lead-scope-test','assigned-a',now(),$5::text,$5::uuid),
       ($2,$4,'lead-scope-test','assigned-b',now(),$6::text,$6::uuid),
       ($3,$4,'lead-scope-test','unassigned',now(),'',NULL)`,
    [leadA, leadB, unassignedLead, contactId, actorA, actorB]
  );

  const repository = createLeadScopeRepository(scopedPool(freshSchema));
  const principalA = { userId: actorA, role: 'agent', active: true };
  const principalB = { userId: actorB, role: 'agent', active: true };
  const [visibleA, visibleB] = await Promise.all([
    repository.listAssignedLeads(principalA),
    repository.listAssignedLeads(principalB)
  ]);

  assert.deepEqual(visibleA.map((row) => row.lead_id), [leadA],
    'agent A must see only the lead assigned to A, not B or unassigned leads');
  assert.deepEqual(visibleB.map((row) => row.lead_id), [leadB],
    'agent B must see only the lead assigned to B, not A or unassigned leads');
  assert.equal(await repository.getAssignedLead(principalA, leadB), null,
    'agent A must not read agent B lead by guessed UUID');
  assert.equal(await repository.getAssignedLead(principalB, leadA), null,
    'agent B must not read agent A lead by guessed UUID');
  assert.equal(await repository.getAssignedLead(principalA, unassignedLead), null,
    'unassigned lead must not be visible in agent detail reads');
  assert.equal((await repository.getAssignedLead(principalA, leadA)).lead_id, leadA);
  assert.equal((await repository.getAssignedLead(principalB, leadB)).lead_id, leadB);

  const manager = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ($1, 'Lead Scope Manager', 'manager')
     RETURNING id`,
    [`lead-scope-manager-${randomUUID()}@example.test`]
  );
  const managerPrincipal = { userId: manager.rows[0].id, role: 'manager', active: true };
  const managerVisible = await repository.listAllLeadsForManager(managerPrincipal);
  const allAgencyLeads = await client.query('SELECT lead_id FROM key_leads');
  assert.deepEqual(
    managerVisible.map((row) => row.lead_id).sort(),
    allAgencyLeads.rows.map((row) => row.lead_id).sort(),
    'manager must see every agency lead, not only the three fixtures created in this scenario'
  );
  assert.ok(managerVisible.some((row) => row.lead_id === leadA));
  assert.ok(managerVisible.some((row) => row.lead_id === leadB));
  assert.ok(managerVisible.some((row) => row.lead_id === unassignedLead && row.responsible_user_id === null),
    'manager must see the unassigned queue');
  assert.equal((await repository.getLeadForManager(managerPrincipal, unassignedLead)).lead_id, unassignedLead,
    'manager must be able to open an unassigned lead by ID');
}

async function assertTaskStatusAuditAtomicity() {
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Audit Test Contact', '+7 999 444-55-66', 'audit-contact@example.test') RETURNING id`
  );
  const actor = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('audit-agent@example.test', 'Audit Agent', 'agent') RETURNING id`
  );
  const contactId = contact.rows[0].id;
  const actorId = actor.rows[0].id;
  const leadId = randomUUID();
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES ($1,$2,'audit-test','audit-status-lead',now(),$3::text,$4::uuid)`,
    [leadId, contactId, actorId, actorId]
  );
  const interaction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,$2,$3,$4,'phone','outbound',now()) RETURNING id`,
    [contactId, leadId, actorId, `audit-status-${randomUUID()}`]
  );
  const task = await client.query(
    `INSERT INTO key_tasks
       (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
     VALUES ($1,$2,$3,'Audit status task',$4,$4,now() + interval '1 hour') RETURNING id`,
    [contactId, leadId, interaction.rows[0].id, actorId]
  );
  const taskId = task.rows[0].id;
  const repository = createTaskScopeRepository(scopedPool(freshSchema), {
    statusMutationPolicy: 'task_assignee',
    statusTransitionPolicy: async transition => transition.fromStatus === 'open' && transition.toStatus === 'completed'
  });
  const principal = { userId: actorId, role: 'agent', active: true };
  const updated = await repository.updateAssignedTaskStatus(principal, taskId, 'completed', { requestId: 'acceptance-audit-1' });
  assert.equal(updated.status, 'completed');
  assert.equal(Number(updated.assignment_version), 2, 'status mutation increments the shared task version');
  const audit = await client.query(
    `SELECT actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id
     FROM key_audit_events WHERE entity_id=$1 ORDER BY id`, [taskId]
  );
  assert.equal(audit.rowCount, 1, 'successful status update must have one audit event');
  assert.equal(audit.rows[0].actor_id, actorId);
  assert.equal(audit.rows[0].event_type, 'task.status_changed');
  assert.equal(audit.rows[0].entity_type, 'task');
  assert.deepEqual(audit.rows[0].before_state, { status: 'open', assignmentVersion: 1 });
  assert.deepEqual(audit.rows[0].after_state, { status: 'completed', assignmentVersion: 2 });
  assert.equal(audit.rows[0].request_id, 'acceptance-audit-1');
  const staleHandoff = await client.query(
    `SELECT id FROM key_tasks WHERE id=$1 AND status='open' AND assignment_version=1`,
    [taskId]
  );
  assert.equal(staleHandoff.rowCount, 0, 'a handoff preview based on the pre-status version must be stale');
  const sameState = await repository.updateAssignedTaskStatus(principal, taskId, 'completed');
  assert.equal(Number(sameState.assignment_version), 2, 'same-state retry is a no-op and must not increment the shared version');
  const auditAfterNoOp = await client.query('SELECT count(*)::int AS n FROM key_audit_events WHERE entity_id=$1', [taskId]);
  assert.equal(auditAfterNoOp.rows[0].n, 1, 'same-state retry must not create a duplicate audit event');

  const rollbackInteraction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,$2,$3,$4,'phone','outbound',now()) RETURNING id`,
    [contactId, leadId, actorId, `audit-status-rollback-${randomUUID()}`]
  );
  const rollbackTask = await client.query(
    `INSERT INTO key_tasks
       (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
     VALUES ($1,$2,$3,'Audit rollback task',$4,$4,now() + interval '1 hour') RETURNING id`,
    [contactId, leadId, rollbackInteraction.rows[0].id, actorId]
  );
  await client.query(`
    CREATE FUNCTION key_test_fail_audit_insert() RETURNS trigger LANGUAGE plpgsql AS $function$
    BEGIN RAISE EXCEPTION 'forced audit insert failure'; END; $function$;
    CREATE TRIGGER key_test_fail_audit_insert BEFORE INSERT ON key_audit_events
    FOR EACH ROW EXECUTE FUNCTION key_test_fail_audit_insert();
  `);
  await assert.rejects(repository.updateAssignedTaskStatus(principal, rollbackTask.rows[0].id, 'completed'), /forced audit insert failure/);
  const afterFailure = await client.query(`SELECT status, assignment_version FROM key_tasks WHERE id=$1`, [rollbackTask.rows[0].id]);
  assert.equal(afterFailure.rows[0].status, 'open', 'audit failure must roll back the task mutation');
  assert.equal(Number(afterFailure.rows[0].assignment_version), 1, 'audit failure must roll back the task version too');
  await client.query('DROP TRIGGER key_test_fail_audit_insert ON key_audit_events');
  await client.query('DROP FUNCTION key_test_fail_audit_insert()');
}

async function assertAuditLedgerAppendOnly() {
  const existing = await client.query(
    `SELECT id FROM key_audit_events ORDER BY id DESC LIMIT 1`
  );
  assert.equal(existing.rowCount, 1, 'audit fixture must exist before append-only assertions');
  const auditId = existing.rows[0].id;

  await assert.rejects(
    client.query(`UPDATE key_audit_events SET request_id='tampered' WHERE id=$1`, [auditId]),
    (error) => error?.code === '55000' && /append-only/.test(error.message)
  );
  await assert.rejects(
    client.query(`DELETE FROM key_audit_events WHERE id=$1`, [auditId]),
    (error) => error?.code === '55000' && /append-only/.test(error.message)
  );
  await assert.rejects(
    client.query('TRUNCATE key_audit_events'),
    (error) => error?.code === '55000' && /append-only/.test(error.message)
  );

  const preserved = await client.query(
    `SELECT id, request_id FROM key_audit_events WHERE id=$1`, [auditId]
  );
  assert.equal(preserved.rowCount, 1, 'blocked mutations must preserve audit row');
  assert.equal(preserved.rows[0].request_id, 'acceptance-audit-1');
}

async function assertCrmRelationalIntegrity() {
  const contactA = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Relation A', '+7 999 101-10-01', 'relation-a@example.test') RETURNING id`
  );
  const contactB = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Relation B', '+7 999 101-10-02', 'relation-b@example.test') RETURNING id`
  );
  const actor = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('relation-agent@example.test', 'Relation Agent', 'agent') RETURNING id`
  );
  const contactAId = contactA.rows[0].id;
  const contactBId = contactB.rows[0].id;
  const actorId = actor.rows[0].id;
  const leadAId = randomUUID();
  const leadBId = randomUUID();

  await client.query(
    `INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at)
     VALUES ($1,$2,'relation-test','relation-lead-a',now()), ($3,$4,'relation-test','relation-lead-b',now())`,
    [leadAId, contactAId, leadBId, contactBId]
  );

  await assert.rejects(
    client.query(
      `INSERT INTO key_interactions
         (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
       VALUES ($1,$2,$3,$4,'phone','outbound',now())`,
      [contactAId, leadBId, actorId, `invalid-interaction-${randomUUID()}`]
    ),
    error => error?.code === '23503' && error?.constraint === 'key_interactions_lead_contact_fk'
  );

  const interaction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,$2,$3,$4,'phone','outbound',now()) RETURNING id`,
    [contactAId, leadAId, actorId, `valid-interaction-${randomUUID()}`]
  );
  const interactionId = interaction.rows[0].id;
  const taskValues = [contactAId, leadAId, interactionId, actorId];

  await assert.rejects(
    client.query(
      `INSERT INTO key_tasks (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
       VALUES ($1,$2,$3,'Wrong task contact',$4,$4,now() + interval '1 hour')`,
      [contactBId, leadBId, interactionId, actorId]
    ),
    error => error?.code === '23503' && error?.constraint === 'key_tasks_interaction_contact_fk'
  );

  await assert.rejects(
    client.query(
      `INSERT INTO key_tasks (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
       VALUES ($1,$2,$3,'Wrong task lead contact',$4,$4,now() + interval '1 hour')`,
      [contactAId, leadBId, interactionId, actorId]
    ),
    error => error?.code === '23503' && error?.constraint === 'key_tasks_lead_contact_fk'
  );

  const task = await client.query(
    `INSERT INTO key_tasks (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
     VALUES ($1,$2,$3,'Valid relation task',$4,$4,now() + interval '1 hour') RETURNING id`,
    taskValues
  );
  const taskId = task.rows[0].id;

  await assert.rejects(
    client.query(
      `INSERT INTO key_tasks (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
       VALUES ($1,$2,$3,'Second task for one interaction',$4,$4,now() + interval '1 hour')`,
      taskValues
    ),
    error => error?.code === '23505'
  );

  await assert.rejects(
    client.query('DELETE FROM key_interactions WHERE id=$1', [interactionId]),
    error => error?.code === '23503'
  );

  await client.query('DELETE FROM key_leads WHERE lead_id=$1', [leadAId]);
  const preserved = await client.query(
    `SELECT i.contact_id AS interaction_contact, i.lead_id AS interaction_lead,
            t.contact_id AS task_contact, t.lead_id AS task_lead
     FROM key_interactions i JOIN key_tasks t ON t.interaction_id=i.id
     WHERE i.id=$1 AND t.id=$2`,
    [interactionId, taskId]
  );
  assert.equal(preserved.rowCount, 1);
  assert.equal(preserved.rows[0].interaction_contact, contactAId, 'lead deletion must preserve interaction contact');
  assert.equal(preserved.rows[0].task_contact, contactAId, 'lead deletion must preserve task contact');
  assert.equal(preserved.rows[0].interaction_lead, null, 'lead deletion must clear only optional interaction lead');
  assert.equal(preserved.rows[0].task_lead, null, 'lead deletion must clear only optional task lead');
}

async function assertRelationalIntegrityPreflightRollback() {
  const contactA = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Preflight A', '+7 999 102-10-01', 'preflight-a@example.test') RETURNING id`
  );
  const contactB = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Preflight B', '+7 999 102-10-02', 'preflight-b@example.test') RETURNING id`
  );
  const actor = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('preflight-agent@example.test', 'Preflight Agent', 'agent') RETURNING id`
  );
  const contactAId = contactA.rows[0].id;
  const contactBId = contactB.rows[0].id;
  const actorId = actor.rows[0].id;
  const leadBId = randomUUID();
  await client.query(
    `INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at)
     VALUES ($1,$2,'preflight-test','preflight-lead-b',now())`,
    [leadBId, contactBId]
  );
  const interaction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,$2,$3,$4,'phone','outbound',now()) RETURNING id`,
    [contactAId, leadBId, actorId, `preflight-invalid-${randomUUID()}`]
  );
  const interactionId = interaction.rows[0].id;

  const preflightRows = await client.query(await sql('../sql/009_relational_integrity_preflight.sql'));
  assert.ok(preflightRows.rows.some(row =>
    row.issue_code === 'interaction_lead_contact_mismatch' &&
    row.record_id === interactionId &&
    row.related_id === leadBId
  ), 'identifier-only preflight must report the mismatched interaction/lead pair');

  await assert.rejects(
    client.query(await sql('../sql/009_relational_integrity_constraints.sql')),
    error => /relational integrity preflight failed/.test(error?.message || '')
  );
  await client.query('ROLLBACK');

  const preserved = await client.query(
    'SELECT id, contact_id, lead_id FROM key_interactions WHERE id=$1',
    [interactionId]
  );
  assert.equal(preserved.rowCount, 1, 'failed migration must preserve the source interaction');
  assert.equal(preserved.rows[0].contact_id, contactAId);
  assert.equal(preserved.rows[0].lead_id, leadBId);
  const constraint = await client.query(
    `SELECT 1 FROM pg_constraint
     WHERE conname='key_interactions_lead_contact_fk'
       AND connamespace=current_schema()::regnamespace`
  );
  assert.equal(constraint.rowCount, 0, 'failed migration must not leave partial constraints');
}


async function assertCrmInteractionTaskAtomicity() {
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('CRM Slice Contact', '+7 999 222-33-44', 'crm-slice@example.test')
     RETURNING id`
  );
  const actor = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('crm-agent@example.test', 'CRM Agent', 'agent')
     RETURNING id`
  );
  const contactId = contact.rows[0].id;
  const actorId = actor.rows[0].id;
  const leadId = randomUUID();
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES ($1, $2, 'crm-slice', 'crm-slice-lead', now(), $3::text, $3::uuid)`,
    [leadId, contactId, actorId]
  );
  const repository = createCrmRepository(scopedPool(freshSchema));
  const otherActor = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('crm-other-agent@example.test', 'CRM Other Agent', 'agent')
     RETURNING id`
  );
  const otherActorId = otherActor.rows[0].id;
  const otherLeadId = randomUUID();
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES ($1, $2, 'crm-slice', 'crm-slice-other-owner', now(), $3::text, $3::uuid)`,
    [otherLeadId, contactId, otherActorId]
  );
  const command = {
    contactId,
    leadId,
    actorId,
    idempotencyKey: 'interaction-task-command-1',
    channel: 'phone',
    direction: 'outbound',
    outcome: 'connected',
    notes: 'Acceptance test note',
    occurredAt: new Date().toISOString(),
    nextTask: {
      title: 'Follow up',
      description: 'Send supporting materials',
      dueAt: new Date(Date.now() + 3600000).toISOString(),
      assignedTo: actorId,
      priority: 'normal'
    }
  };
  const [first, replay] = await Promise.all([
    repository.recordInteractionAndCreateTask(command),
    repository.recordInteractionAndCreateTask(command)
  ]);
  assert.equal([first, replay].filter((result) => result.duplicate).length, 1);
  assert.equal(first.interactionId, replay.interactionId);
  assert.equal(first.taskId, replay.taskId);
  const rows = await client.query(
    `SELECT
       (SELECT count(*)::int FROM key_interactions WHERE contact_id=$1) AS interactions,
       (SELECT count(*)::int FROM key_tasks WHERE contact_id=$1) AS tasks`,
    [contactId]
  );
  assert.equal(rows.rows[0].interactions, 1, 'one command must create one interaction');
  assert.equal(rows.rows[0].tasks, 1, 'one command must create one next task');

  const auditRows = await client.query(
    `SELECT event_type, entity_type, entity_id, after_state, request_id
     FROM key_audit_events
     WHERE actor_id=$1 AND request_id=$2
     ORDER BY event_type`,
    [actorId, command.idempotencyKey]
  );
  assert.deepEqual(auditRows.rows.map((row) => row.event_type), ['interaction.recorded', 'task.created']);
  assert.deepEqual(auditRows.rows.map((row) => row.entity_type), ['interaction', 'task']);
  assert.deepEqual(auditRows.rows.map((row) => row.request_id), [command.idempotencyKey, command.idempotencyKey]);
  const auditPayload = JSON.stringify(auditRows.rows.map((row) => row.after_state));
  assert.equal(auditPayload.includes(command.notes), false, 'audit payload must not copy interaction notes');
  assert.equal(auditPayload.includes(command.nextTask.title), false, 'audit payload must not copy task title');
  assert.equal(auditPayload.includes(command.outcome), false, 'audit payload must not copy free-text outcome');
  assert.equal(auditPayload.includes(command.nextTask.description), false, 'audit payload must not copy task description');

  await client.query(
    `INSERT INTO key_audit_events
       (actor_id, event_type, entity_type, entity_id, after_state, request_id)
     VALUES ($1, 'interaction.recorded', 'interaction', $2, '{}'::jsonb, $3)`,
    [actorId, randomUUID(), command.idempotencyKey]
  );
  const scopedReplay = await repository.recordInteractionAndCreateTask(command);
  assert.equal(scopedReplay.duplicate, true,
    'unrelated audit event sharing request_id must not affect this interaction/task audit pair');

  await assert.rejects(
    repository.recordInteractionAndCreateTask({ ...command, outcome: 'different outcome' }),
    error => error?.code === 'KEY_CRM_IDEMPOTENCY_CONFLICT' && error.status === 409
  );
  const unchanged = await client.query(
    `SELECT i.outcome, count(t.id)::int AS task_count
     FROM key_interactions i LEFT JOIN key_tasks t ON t.interaction_id=i.id
     WHERE i.actor_id=$1 AND i.idempotency_key=$2
     GROUP BY i.id`,
    [actorId, command.idempotencyKey]
  );
  assert.equal(unchanged.rows.length, 1);
  assert.equal(unchanged.rows[0].outcome, command.outcome);
  assert.equal(unchanged.rows[0].task_count, 1,
    'same idempotency key with changed payload must not mutate or duplicate prior work');

  // A pre-existing command with only one audit event is corruption, not a valid replay.
  // Seed a partial historical state directly; the append-only ledger permits inserts only.
  const partialKey = 'interaction-task-partial-audit';
  const partialInteraction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, outcome, notes, occurred_at)
     VALUES ($1, NULL, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [contactId, actorId, partialKey, command.channel, command.direction,
      command.outcome, command.notes, command.occurredAt]
  );
  const partialTask = await client.query(
    `INSERT INTO key_tasks
       (contact_id, lead_id, interaction_id, title, description, assigned_to, created_by, due_at, priority)
     VALUES ($1, NULL, $2, $3, $4, $5, $5, $6, $7)
     RETURNING id`,
    [contactId, partialInteraction.rows[0].id, command.nextTask.title,
      command.nextTask.description, actorId, command.nextTask.dueAt, command.nextTask.priority]
  );
  await client.query(
    `INSERT INTO key_audit_events
       (actor_id, event_type, entity_type, entity_id, after_state, request_id)
     VALUES
       ($1, 'interaction.recorded', 'interaction', $2, $3::jsonb, $4),
       ($1, 'interaction.recorded', 'interaction', $2, $3::jsonb, $4)`,
    [actorId, partialInteraction.rows[0].id,
      JSON.stringify({ taskId: partialTask.rows[0].id }), partialKey]
  );
  await assert.rejects(
    repository.recordInteractionAndCreateTask({ ...command, idempotencyKey: partialKey }),
    /idempotent_command_audit_incomplete/
  );
  const partialCounts = await client.query(
    `SELECT
       (SELECT count(*)::int FROM key_interactions WHERE actor_id=$1 AND idempotency_key=$2) AS interactions,
       (SELECT count(*)::int FROM key_tasks WHERE interaction_id=$3) AS tasks,
       (SELECT count(*)::int FROM key_audit_events WHERE actor_id=$1 AND request_id=$2) AS audits`,
    [actorId, partialKey, partialInteraction.rows[0].id]
  );
  assert.deepEqual(
    partialCounts.rows[0],
    { interactions: 1, tasks: 1, audits: 2 },
    'two events of one type must not be mistaken for a complete audit pair'
  );

  // A failure on the second audit append must roll back both domain rows and the first audit row.
  await client.query(`
    CREATE FUNCTION test_reject_task_created_audit() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.event_type = 'task.created' THEN
        RAISE EXCEPTION 'simulated_audit_insert_failure';
      END IF;
      RETURN NEW;
    END;
    $$`);
  await client.query(`
    CREATE TRIGGER test_reject_task_created_audit
    BEFORE INSERT ON key_audit_events
    FOR EACH ROW EXECUTE FUNCTION test_reject_task_created_audit()`);
  const failedAuditCommand = { ...command, idempotencyKey: 'interaction-task-audit-failure' };
  try {
    await assert.rejects(
      repository.recordInteractionAndCreateTask(failedAuditCommand),
      /simulated_audit_insert_failure/
    );
  } finally {
    await client.query('DROP TRIGGER test_reject_task_created_audit ON key_audit_events');
    await client.query('DROP FUNCTION test_reject_task_created_audit()');
  }
  const rolledBack = await client.query(
    `SELECT
       (SELECT count(*)::int FROM key_interactions WHERE actor_id=$1 AND idempotency_key=$2) AS interactions,
       (SELECT count(*)::int FROM key_audit_events WHERE actor_id=$1 AND request_id=$2) AS audits`,
    [actorId, failedAuditCommand.idempotencyKey]
  );
  assert.equal(rolledBack.rows[0].interactions, 0, 'audit failure must roll back interaction');
  assert.equal(rolledBack.rows[0].audits, 0, 'audit failure must roll back earlier audit append');

  const before = await client.query('SELECT count(*)::int AS n FROM key_interactions WHERE contact_id=$1', [contactId]);
  await assert.rejects(
    repository.recordInteractionAndCreateTask({
      ...command,
      idempotencyKey: 'interaction-task-cross-user-assignment',
      nextTask: { ...command.nextTask, assignedTo: randomUUID() }
    }),
    (error) => error?.code === 'KEY_CRM_VALIDATION_ERROR' && /cross_user_task_assignment_not_approved/.test(error.message)
  );
  const after = await client.query('SELECT count(*)::int AS n FROM key_interactions WHERE contact_id=$1', [contactId]);
  assert.equal(after.rows[0].n, before.rows[0].n, 'unapproved cross-user assignment must not create an interaction');

  await assert.rejects(
    repository.recordInteractionAndCreateTask({ ...command, leadId: undefined, idempotencyKey: 'interaction-task-no-lead' }),
    error => error?.code === 'KEY_CRM_VALIDATION_ERROR' && /invalid_lead_id/.test(error.message)
  );
  const afterNoLead = await client.query('SELECT count(*)::int AS n FROM key_interactions WHERE contact_id=$1', [contactId]);
  assert.equal(afterNoLead.rows[0].n, before.rows[0].n, 'standalone task attempt must not create an interaction');

  const beforeFormerOwner = await client.query(
    'SELECT count(*)::int AS n FROM key_interactions WHERE actor_id=$1 AND idempotency_key=$2',
    [actorId, 'former-owner-must-not-write']
  );
  await assert.rejects(
    repository.recordInteractionAndCreateTask({
      ...command,
      leadId: otherLeadId,
      idempotencyKey: 'former-owner-must-not-write'
    }),
    error => error?.code === 'KEY_CRM_PERMISSION_DENIED' && error.status === 403
  );
  const afterFormerOwner = await client.query(
    'SELECT count(*)::int AS n FROM key_interactions WHERE actor_id=$1 AND idempotency_key=$2',
    [actorId, 'former-owner-must-not-write']
  );
  assert.equal(afterFormerOwner.rows[0].n, beforeFormerOwner.rows[0].n,
    'a non-owner must be rejected before an interaction is persisted');
  const formerOwnerTask = await client.query(
    `SELECT count(*)::int AS n FROM key_tasks t
     JOIN key_interactions i ON i.id=t.interaction_id
     WHERE i.actor_id=$1 AND i.idempotency_key=$2`,
    [actorId, 'former-owner-must-not-write']
  );
  assert.equal(formerOwnerTask.rows[0].n, 0, 'a non-owner must not create a follow-up task');
}


async function assertCanonicalDealEntity() {
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Deal Acceptance Contact', '+7 999 222-33-44', 'deal-contact@example.test')
     RETURNING id`
  );
  const secondContact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Mismatched Deal Contact', '+7 999 222-33-45', 'deal-contact-mismatch@example.test')
     RETURNING id`
  );
  const bookingAgentId = randomUUID();
  const actorId = randomUUID();
  await client.query(
    `INSERT INTO key_users (id, email, display_name, role)
     VALUES ($1, 'deal-booking-agent@example.test', 'Booking Agent', 'agent'),
            ($2, 'deal-recording-manager@example.test', 'Recording Manager', 'manager')`,
    [bookingAgentId, actorId]
  );
  const leadId = randomUUID();
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES ($1, $2, 'deal-acceptance', 'deal-acceptance-lead', now(), $3::text, $3::uuid)`,
    [leadId, contact.rows[0].id, bookingAgentId]
  );

  const firstKey = 'deal-create-acceptance-1';
  const first = await client.query(
    `INSERT INTO key_deals
       (lead_id, contact_id, booking_agent_id, booked_at, project_ref, property_ref, created_by, idempotency_key)
     VALUES ($1, $2, $3, now(), 'project-ref-1', 'unit-ref-1', $4, $5)
     RETURNING id`,
    [leadId, contact.rows[0].id, bookingAgentId, actorId, firstKey]
  );
  const dealId = first.rows[0].id;

  const audit = await client.query(
    `SELECT actor_id, event_type, entity_type, entity_id, after_state, request_id
     FROM key_audit_events
     WHERE entity_type='deal' AND entity_id=$1`,
    [dealId]
  );
  assert.equal(audit.rowCount, 1, 'deal insert must append exactly one audit event');
  assert.equal(audit.rows[0].actor_id, actorId, 'audit actor is the trusted recorder, not the booking beneficiary');
  assert.equal(audit.rows[0].event_type, 'deal.booked');
  assert.equal(audit.rows[0].entity_type, 'deal');
  assert.equal(audit.rows[0].request_id, firstKey);
  assert.equal(audit.rows[0].after_state.bookingAgentId, bookingAgentId);
  assert.equal(audit.rows[0].after_state.contactId, contact.rows[0].id);
  assert.equal(JSON.stringify(audit.rows[0].after_state).includes('Deal Acceptance Contact'), false,
    'deal audit must not copy client PII');

  await assert.rejects(
    client.query(
      `INSERT INTO key_deals
         (lead_id, contact_id, booking_agent_id, booked_at, created_by, idempotency_key)
       VALUES ($1, $2, $3, now(), $4, $5)`,
      [leadId, contact.rows[0].id, bookingAgentId, actorId, firstKey]
    ),
    error => error?.code === '23505'
  );

  const second = await client.query(
    `INSERT INTO key_deals
       (lead_id, contact_id, booking_agent_id, booked_at, created_by, idempotency_key)
     VALUES ($1, $2, $3, now() + interval '1 day', $4, $5)
     RETURNING id`,
    [leadId, contact.rows[0].id, bookingAgentId, actorId, 'deal-create-acceptance-2']
  );
  assert.notEqual(second.rows[0].id, dealId);
  const sameLead = await client.query(
    'SELECT count(*)::int AS n FROM key_deals WHERE lead_id=$1',
    [leadId]
  );
  assert.equal(sameLead.rows[0].n, 2, 'one CRM lead may produce multiple distinct bookings');

  await assert.rejects(
    client.query(
      `INSERT INTO key_deals
         (lead_id, contact_id, booking_agent_id, booked_at, created_by, idempotency_key)
       VALUES ($1, $2, $3, now(), $4, 'deal-contact-mismatch')`,
      [leadId, secondContact.rows[0].id, bookingAgentId, actorId]
    ),
    error => error?.code === '23503'
  );

  await assert.rejects(
    client.query('UPDATE key_deals SET booked_at=now() WHERE id=$1', [dealId]),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query('DELETE FROM key_deals WHERE id=$1', [dealId]),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query('TRUNCATE TABLE key_deals'),
    error => error?.code === '55000'
  );

  await client.query(`
    CREATE FUNCTION test_reject_deal_booked_audit() RETURNS trigger
    LANGUAGE plpgsql AS $deal_test$
    BEGIN
      IF NEW.event_type = 'deal.booked' THEN
        RAISE EXCEPTION 'simulated_deal_audit_insert_failure';
      END IF;
      RETURN NEW;
    END;
    $deal_testimport assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
const connectionString = process.env.KEY_OS_TEST_DATABASE_URL;
const explicitConsent = process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS === '1';

if (!connectionString || !explicitConsent) {
  console.error(
    'REFUSED: set KEY_OS_TEST_DATABASE_URL to a disposable PostgreSQL database and ' +
    'KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1. No database was contacted.'
  );
  process.exit(2);
}

const { Client, Pool } = await import('pg');
const { createLeadRepository } = await import('../src/repository.mjs');
const { createCrmRepository } = await import('../src/crm-repository.mjs');
const { createTaskScopeRepository } = await import('../src/task-scope-repository.mjs');
const { createContactScopeRepository } = await import('../src/contact-scope-repository.mjs');
const { createLeadScopeRepository } = await import('../src/lead-scope-repository.mjs');
const client = new Client({
  connectionString,
  ssl: process.env.PGSSL === 'disable' ? false : undefined,
  application_name: 'key-os-postgres-acceptance-tests'
});
const root = `keyos_it_${randomUUID().replaceAll('-', '').slice(0, 16)}`;
const freshSchema = `${root}_fresh`;
const legacySchema = `${root}_legacy`;
const duplicateSchema = `${root}_dupes`;
const phoneCollisionSchema = `${root}_phone_collisions`;
const relationalMismatchSchema = `${root}_relational_mismatch`;
const createdSchemas = [];
const concurrentPool = new Pool({
  connectionString,
  max: 4,
  ssl: process.env.PGSSL === 'disable' ? false : undefined,
  application_name: 'key-os-postgres-concurrency-tests'
});

function scopedPool(schema) {
  return {
    async connect() {
      const connection = await concurrentPool.connect();
      try {
        await connection.query(`SET search_path TO "${schema}", public`);
        return connection;
      } catch (error) {
        connection.release();
        throw error;
      }
    },
    async query(text, values) {
      const connection = await this.connect();
      try { return await connection.query(text, values); }
      finally { connection.release(); }
    }
  };
}

function leadFixture(overrides = {}) {
  const utm = {
    source: '', medium: '', campaign: '', content: '', term: '',
    yclid: '', landingPage: ''
  };
  return {
    leadId: randomUUID(),
    provider: 'provider-concurrency',
    submissionId: `submission-${randomUUID()}`,
    externalLeadId: '',
    receivedAt: new Date().toISOString(),
    contact: {
      name: 'Concurrency Test',
      phone: '+7 (999) 777-66-55',
      email: 'concurrency@example.test'
    },
    source: '',
    channel: 'test',
    utm,
    hasPaidAttribution: false,
    property: 'K15',
    interestType: '',
    interest: '',
    status: 'new',
    ...overrides
  };
}

const sql = async (relativePath) =>
  readFile(new URL(relativePath, import.meta.url), 'utf8');

async function createSchema(name) {
  await client.query(`CREATE SCHEMA "${name}"`);
  createdSchemas.push(name);
  await client.query(`SET search_path TO "${name}", public`);
}

async function assertResponsibleUserMigration() {
  const actorId = randomUUID();
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email) VALUES ('Scope Migration', '+7 999 888-77-66', 'scope-migration@example.test') RETURNING id`
  );
  await client.query(
    `INSERT INTO key_users (id, email, display_name, role) VALUES ($1, 'scope-agent@example.test', 'Scope Agent', 'agent')`,
    [actorId]
  );
  await client.query(
    `INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at, responsible_id)
     VALUES ($1,$2,'scope-test','scope-uuid',now(),$3), ($4,$2,'scope-test','scope-legacy',now(),'old-agent-name')`,
    [randomUUID(), contact.rows[0].id, actorId, randomUUID()]
  );
  const preflight = await client.query(await sql('../sql/004_responsible_user_preflight.sql').then((s) => s.split('-- Details for manual reconciliation.')[0]));
  assert.equal(preflight.rows[0].uuid_matching_existing_user, '1');
  assert.equal(preflight.rows[0].non_uuid_legacy_values, '1');
  await client.query(await sql('../sql/004_responsible_user_fk.sql'));
  const rows = await client.query(
    `SELECT submission_id, responsible_user_id FROM key_leads WHERE provider='scope-test' ORDER BY submission_id`
  );
  const mapped = rows.rows.find((row) => row.submission_id === 'scope-uuid');
  const unresolved = rows.rows.find((row) => row.submission_id === 'scope-legacy');
  assert.equal(mapped.responsible_user_id, actorId);
  assert.equal(unresolved.responsible_user_id, null, 'legacy text values must not be guessed or overwritten');
}

async function assertPhoneUniqueness() {
  await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Test A', '+7 (999) 000-00-00', 'a@example.test')`
  );
  const row = await client.query(
    `SELECT phone_key FROM key_contacts WHERE email='a@example.test'`
  );
  assert.equal(row.rows[0].phone_key, '9990000000');

  await assert.rejects(
    client.query(
      `INSERT INTO key_contacts (name, phone, email)
       VALUES ('Test B', '7 999 000 00 00', 'b@example.test')`
    ),
    (error) => error?.code === '23505'
  );
}


async function assertRussianPhoneNormalization() {
  const forms = [
    { phone: '+7 (900) 123-45-67', email: 'ru-phone-7@example.test', submissionId: 'ru-phone-7' },
    { phone: '8 900 123-45-67', email: 'ru-phone-8@example.test', submissionId: 'ru-phone-8' },
    { phone: '9001234567', email: 'ru-phone-10@example.test', submissionId: 'ru-phone-10' }
  ];
  for (const [index, form] of forms.entries()) {
    await createLeadRepository(scopedPool(freshSchema)).acceptLead(leadFixture({
      provider: 'provider-ru-phone-normalization',
      submissionId: form.submissionId,
      contact: { name: `Russian Phone ${index}`, phone: form.phone, email: form.email }
    }));
  }
  const contacts = await client.query(
    `SELECT count(*)::int AS n FROM key_contacts WHERE phone_key='9001234567'`
  );
  assert.equal(contacts.rows[0].n, 1, 'three Russian phone formats must resolve to one contact');
  const leads = await client.query(
    `SELECT count(*)::int AS n, count(DISTINCT contact_id)::int AS contacts
     FROM key_leads WHERE provider='provider-ru-phone-normalization'`
  );
  assert.equal(leads.rows[0].n, 3, 'all distinct submissions must be retained');
  assert.equal(leads.rows[0].contacts, 1, 'all three submissions must reference the same contact');
}

async function assertRussianPhoneMigrationCollisionRollback() {
  await client.query(await sql('../sql/001_init.sql'));
  await client.query(
    `INSERT INTO key_contacts (name, phone, email) VALUES
      ('Collision A', '+7 (900) 123-45-67', 'collision-a@example.test'),
      ('Collision B', '8 900 123-45-67', 'collision-b@example.test')`
  );
  let failed = false;
  try {
    await client.query(await sql('../sql/007_phone_key_ru_normalization.sql'));
  } catch (error) {
    failed = error?.code === '23505';
    await client.query('ROLLBACK');
  }
  assert.equal(failed, true, 'migration must stop when Russian normalization creates collisions');
  const rows = await client.query(`SELECT count(*)::int AS n FROM key_contacts`);
  assert.equal(rows.rows[0].n, 2, 'failed migration must preserve all source contacts');
  const oldKeys = await client.query(`SELECT count(DISTINCT phone_key)::int AS n FROM key_contacts`);
  assert.equal(oldKeys.rows[0].n, 2, 'failed migration must preserve prior distinct keys');
}

async function assertLeadIdempotency() {
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Lead Contact', '+7 999 111-22-33', 'lead@example.test')
     RETURNING id`
  );
  const leadId = randomUUID();
  const values = [
    leadId, contact.rows[0].id, 'provider-a', 'submission-1',
    new Date().toISOString()
  ];
  const first = await client.query(
    `INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (provider, submission_id) DO NOTHING
     RETURNING lead_id`,
    values
  );
  const second = await client.query(
    `INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (provider, submission_id) DO NOTHING
     RETURNING lead_id`,
    [randomUUID(), ...values.slice(1)]
  );
  assert.equal(first.rowCount, 1);
  assert.equal(second.rowCount, 0);
  const count = await client.query(
    `SELECT count(*)::int AS n FROM key_leads WHERE provider=$1 AND submission_id=$2`,
    ['provider-a', 'submission-1']
  );
  assert.equal(count.rows[0].n, 1);
}

async function assertMigrationRollbackOnDuplicates() {
  await client.query(
    `CREATE TABLE key_contacts (
       id uuid PRIMARY KEY,
       phone text NOT NULL,
       phone_key text GENERATED ALWAYS AS (regexp_replace(phone, '[^0-9]', '', 'g')) STORED
     )`
  );
  await client.query(
    `INSERT INTO key_contacts (id, phone) VALUES
     ($1, '+7 (999) 000-00-00'),
     ($2, '7 999 000 00 00')`,
    [randomUUID(), randomUUID()]
  );

  let failed = false;
  try {
    await client.query(await sql('../sql/002_phone_key_normalization.sql'));
  } catch (error) {
    failed = error?.code === '23505';
    await client.query('ROLLBACK');
  }
  assert.equal(failed, true, 'migration must fail on duplicate normalized phone keys');

  const after = await client.query(
    `SELECT count(*)::int AS n, count(phone_key)::int AS keyed
     FROM key_contacts`
  );
  assert.equal(after.rows[0].n, 2, 'migration failure must preserve both rows');
  assert.equal(after.rows[0].keyed, 2, 'rollback must preserve the previous column');
}

async function assertForwardMigration() {
  await client.query(
    `CREATE TABLE key_contacts (
       id uuid PRIMARY KEY,
       phone text NOT NULL,
       phone_key text GENERATED ALWAYS AS (regexp_replace(phone, '[^0-9]', '', 'g')) STORED
     )`
  );
  await client.query(
    `INSERT INTO key_contacts (id, phone) VALUES ($1, '+7 (999) 123-45-67')`,
    [randomUUID()]
  );
  await client.query(await sql('../sql/002_phone_key_normalization.sql'));
  const result = await client.query(`SELECT phone_key FROM key_contacts`);
  assert.equal(result.rows[0].phone_key, '79991234567');
  const index = await client.query(
    `SELECT 1 FROM pg_indexes
     WHERE schemaname=current_schema() AND indexname='key_contacts_phone_key_uq'`
  );
  assert.equal(index.rowCount, 1, 'migration must create unique phone-key index');
}

async function assertConcurrentContactCreation() {
  const repository = createLeadRepository(scopedPool(freshSchema));
  const firstLead = leadFixture({
    submissionId: 'concurrent-submission-a',
    contact: { name: 'Concurrent A', phone: '+7 (999) 777-66-55', email: 'same-concurrent@example.test' }
  });
  const secondLead = leadFixture({
    submissionId: 'concurrent-submission-b',
    contact: { name: 'Concurrent B', phone: '8 999 777 66 55', email: 'same-concurrent@example.test' }
  });

  const results = await Promise.all([
    repository.acceptLead(firstLead),
    repository.acceptLead(secondLead)
  ]);
  assert.equal(results.length, 2);
  assert.equal(results.filter((result) => !result.duplicate).length, 2);
  const contactCount = await client.query(
    `SELECT count(*)::int AS n FROM key_contacts WHERE phone_key='9997776655'`
  );
  assert.equal(contactCount.rows[0].n, 1, 'parallel submissions for one identity must create one contact');
  const leadRows = await client.query(
    `SELECT count(*)::int AS n, count(DISTINCT contact_id)::int AS contacts
     FROM key_leads WHERE provider='provider-concurrency'
       AND submission_id IN ('concurrent-submission-a','concurrent-submission-b')`
  );
  assert.equal(leadRows.rows[0].n, 2, 'both distinct submissions must be retained');
  assert.equal(leadRows.rows[0].contacts, 1, 'both submissions must link to the same contact');
}

async function assertConcurrentIdempotency() {
  const repository = createLeadRepository(scopedPool(freshSchema));
  const lead = leadFixture({
    provider: 'provider-idempotency-race',
    submissionId: 'same-concurrent-submission',
    contact: { name: 'Idempotent Contact', phone: '+7 999 555-44-33', email: 'idempotent-race@example.test' }
  });
  const secondDelivery = { ...lead, leadId: randomUUID() };
  const results = await Promise.all([
    repository.acceptLead(lead),
    repository.acceptLead(secondDelivery)
  ]);
  assert.equal(results.filter((result) => result.duplicate).length, 1);
  const rows = await client.query(
    `SELECT count(*)::int AS n FROM key_leads
     WHERE provider=$1 AND submission_id=$2`,
    [lead.provider, lead.submissionId]
  );
  assert.equal(rows.rows[0].n, 1, 'parallel duplicate deliveries must persist one lead');
}

async function assertIdentityConflictDoesNotMerge() {
  const repository = createLeadRepository(scopedPool(freshSchema));
  await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Identity A', '+7 999 111-00-01', 'identity-a@example.test'),
            ('Identity B', '+7 999 111-00-02', 'identity-b@example.test')`
  );
  const conflictLead = leadFixture({
    provider: 'provider-identity-conflict',
    submissionId: 'identity-conflict-submission',
    contact: { name: 'Do Not Merge', phone: '+7 999 111-00-01', email: 'identity-b@example.test' }
  });
  await assert.rejects(
    repository.acceptLead(conflictLead),
    (error) => error?.code === 'KEY_CONTACT_IDENTITY_CONFLICT'
  );
  const count = await client.query(
    `SELECT count(*)::int AS n FROM key_leads
     WHERE provider=$1 AND submission_id=$2`,
    [conflictLead.provider, conflictLead.submissionId]
  );
  assert.equal(count.rows[0].n, 0, 'conflicting identity must not create a lead');
  const contacts = await client.query(
    `SELECT name, phone, email FROM key_contacts
     WHERE email IN ('identity-a@example.test','identity-b@example.test')
     ORDER BY email`
  );
  assert.equal(contacts.rowCount, 2, 'both source contacts must remain intact');
  assert.deepEqual(
    contacts.rows.map((row) => row.name).sort(),
    ['Identity A', 'Identity B'],
    'conflicting contacts must not be merged or overwritten'
  );
}


async function assertContactScope() {
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Contact Scope Test', '+7 999 555-66-77', 'contact-scope@example.test') RETURNING id`
  );
  await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('contact-scope-agent-a@example.test', 'Scope Agent A', 'agent'),
            ('contact-scope-agent-b@example.test', 'Scope Agent B', 'agent'),
            ('contact-scope-agent-c@example.test', 'Scope Agent C', 'agent')`
  );
  const contactId = contact.rows[0].id;
  const actors = await client.query(
    `SELECT id, email FROM key_users
     WHERE email IN ('contact-scope-agent-a@example.test','contact-scope-agent-b@example.test','contact-scope-agent-c@example.test')`
  );
  const actorA = actors.rows.find((row) => row.email === 'contact-scope-agent-a@example.test').id;
  const actorB = actors.rows.find((row) => row.email === 'contact-scope-agent-b@example.test').id;
  const actorC = actors.rows.find((row) => row.email === 'contact-scope-agent-c@example.test').id;
  const leadAId = randomUUID();
  const leadBId = randomUUID();
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES ($1,$2,'contact-scope-test','contact-scope-a',now(),$3::text,$3::uuid),
            ($4,$2,'contact-scope-test','contact-scope-b',now(),$5::text,$5::uuid)`,
    [leadAId, contactId, actorA, leadBId, actorB]
  );

  const contactRepository = createContactScopeRepository(scopedPool(freshSchema));
  const visibleToA = await contactRepository.getContactForAssignedLead({ userId: actorA, role: 'agent', active: true }, contactId);
  const visibleToB = await contactRepository.getContactForAssignedLead({ userId: actorB, role: 'agent', active: true }, contactId);
  const hiddenFromC = await contactRepository.getContactForAssignedLead({ userId: actorC, role: 'agent', active: true }, contactId);
  assert.equal(visibleToA.id, contactId, 'agent A can read the shared contact through lead A');
  assert.equal(visibleToB.id, contactId, 'agent B can read the same contact through lead B');
  assert.equal(hiddenFromC, null, 'an agent with no assigned lead cannot read the shared contact');
  assert.equal(Object.hasOwn(visibleToA, 'first_touch'), false, 'contact response must omit attribution metadata');

  const leadRepository = createLeadScopeRepository(scopedPool(freshSchema));
  assert.equal((await leadRepository.getAssignedLead({ userId: actorA, role: 'agent', active: true }, leadAId)).lead_id, leadAId);
  assert.equal(await leadRepository.getAssignedLead({ userId: actorA, role: 'agent', active: true }, leadBId), null,
    'contact sharing must not expose agent B lead to agent A');
  assert.equal((await leadRepository.getAssignedLead({ userId: actorB, role: 'agent', active: true }, leadBId)).lead_id, leadBId);
  const manager = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('task-scope-manager@example.test', 'Task Scope Manager', 'manager') RETURNING id`
  );
  const managerPrincipal = { userId: manager.rows[0].id, role: 'manager', active: true };
  assert.equal((await leadRepository.getLeadForManager(managerPrincipal, leadBId)).lead_id, leadBId,
    'manager can read any agency lead');
  const managerLeads = await leadRepository.listAllLeadsForManager(managerPrincipal);
  assert.ok(managerLeads.some(row => row.lead_id === leadAId));
  assert.ok(managerLeads.some(row => row.lead_id === leadBId));

  const interaction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,$2,$3,'task-scope-owner','phone','outbound',now()) RETURNING id`,
    [contactId, leadBId, actorB]
  );
  const taskA = await client.query(
    `INSERT INTO key_tasks
       (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
     VALUES ($1,$2,$3,'Task executor A / lead owner B',$4,$5,now() + interval '1 hour') RETURNING id`,
    [contactId, leadBId, interaction.rows[0].id, actorA, actorB]
  );

  const interactionForC = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,$2,$3,'task-scope-executor-c','phone','outbound',now()) RETURNING id`,
    [contactId, leadBId, actorB]
  );
  const taskC = await client.query(
    `INSERT INTO key_tasks
       (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
     VALUES ($1,$2,$3,'Task executor C / lead owner B',$4,$5,now() + interval '1 hour') RETURNING id`,
    [contactId, leadBId, interactionForC.rows[0].id, actorC, actorB]
  );

  const standaloneInteraction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,NULL,$2,'task-scope-standalone','phone','outbound',now()) RETURNING id`,
    [contactId, actorC]
  );
  const standaloneTask = await client.query(
    `INSERT INTO key_tasks
       (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
     VALUES ($1,NULL,$2,'Standalone task remains excluded',$3,$3,now() + interval '1 hour') RETURNING id`,
    [contactId, standaloneInteraction.rows[0].id, actorC]
  );

  const taskRepository = createTaskScopeRepository(scopedPool(freshSchema));
  const principalA = { userId: actorA, role: 'agent', active: true };
  const principalB = { userId: actorB, role: 'agent', active: true };
  const principalC = { userId: actorC, role: 'agent', active: true };
  assert.equal((await taskRepository.getAssignedTask(principalA, taskA.rows[0].id)).id, taskA.rows[0].id,
    'task executor A can read task under lead owned by B');
  assert.equal((await taskRepository.getAssignedTask(principalB, taskA.rows[0].id)).id, taskA.rows[0].id,
    'current lead owner B can read task assigned to A');
  assert.equal(await taskRepository.getAssignedTask(principalC, taskA.rows[0].id), null,
    'unrelated agent cannot read task');
  assert.equal((await taskRepository.getAssignedTask(principalC, taskC.rows[0].id)).id, taskC.rows[0].id,
    'task executor C can read task even though C does not own its lead');
  assert.equal((await taskRepository.getAssignedTask(principalB, taskC.rows[0].id)).id, taskC.rows[0].id,
    'lead owner B can read task assigned to C');
  assert.equal(await taskRepository.getAssignedTask(principalA, taskC.rows[0].id), null,
    'agent A cannot read task assigned to C under B lead');
  assert.equal(await taskRepository.getAssignedTask(principalC, standaloneTask.rows[0].id), null,
    'standalone task remains excluded even when assigned to the requesting agent');

  assert.equal((await taskRepository.listAssignedTasks(principalA)).length, 1);
  assert.equal((await taskRepository.listAssignedTasks(principalB)).length, 2);
  assert.equal((await taskRepository.listAssignedTasks(principalC)).length, 1,
    'standalone task is excluded from list scope');
  await assert.rejects(taskRepository.listAssignedTasks(managerPrincipal),
    error => error?.status === 403);

  assert.equal(await leadRepository.getAssignedLead(principalA, leadBId), null,
    'task visibility alone does not grant the linked lead');
  assert.equal(await contactRepository.getContactForAssignedLead(principalC, contactId), null,
    'task visibility alone does not grant contact details');
}

async function assertLeadScopeIsolation() {
  const agents = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ($1, 'Lead Scope Agent A', 'agent'),
            ($2, 'Lead Scope Agent B', 'agent')
     RETURNING id, email`,
    [`lead-scope-a-${randomUUID()}@example.test`, `lead-scope-b-${randomUUID()}@example.test`]
  );
  const actorA = agents.rows[0].id;
  const actorB = agents.rows[1].id;
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Lead Scope Shared Contact', '+7 999 111-22-88', 'lead-scope-shared@example.test')
     RETURNING id`
  );
  const contactId = contact.rows[0].id;
  const leadA = randomUUID();
  const leadB = randomUUID();
  const unassignedLead = randomUUID();
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES
       ($1,$4,'lead-scope-test','assigned-a',now(),$5::text,$5::uuid),
       ($2,$4,'lead-scope-test','assigned-b',now(),$6::text,$6::uuid),
       ($3,$4,'lead-scope-test','unassigned',now(),'',NULL)`,
    [leadA, leadB, unassignedLead, contactId, actorA, actorB]
  );

  const repository = createLeadScopeRepository(scopedPool(freshSchema));
  const principalA = { userId: actorA, role: 'agent', active: true };
  const principalB = { userId: actorB, role: 'agent', active: true };
  const [visibleA, visibleB] = await Promise.all([
    repository.listAssignedLeads(principalA),
    repository.listAssignedLeads(principalB)
  ]);

  assert.deepEqual(visibleA.map((row) => row.lead_id), [leadA],
    'agent A must see only the lead assigned to A, not B or unassigned leads');
  assert.deepEqual(visibleB.map((row) => row.lead_id), [leadB],
    'agent B must see only the lead assigned to B, not A or unassigned leads');
  assert.equal(await repository.getAssignedLead(principalA, leadB), null,
    'agent A must not read agent B lead by guessed UUID');
  assert.equal(await repository.getAssignedLead(principalB, leadA), null,
    'agent B must not read agent A lead by guessed UUID');
  assert.equal(await repository.getAssignedLead(principalA, unassignedLead), null,
    'unassigned lead must not be visible in agent detail reads');
  assert.equal((await repository.getAssignedLead(principalA, leadA)).lead_id, leadA);
  assert.equal((await repository.getAssignedLead(principalB, leadB)).lead_id, leadB);

  const manager = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ($1, 'Lead Scope Manager', 'manager')
     RETURNING id`,
    [`lead-scope-manager-${randomUUID()}@example.test`]
  );
  const managerPrincipal = { userId: manager.rows[0].id, role: 'manager', active: true };
  const managerVisible = await repository.listAllLeadsForManager(managerPrincipal);
  const allAgencyLeads = await client.query('SELECT lead_id FROM key_leads');
  assert.deepEqual(
    managerVisible.map((row) => row.lead_id).sort(),
    allAgencyLeads.rows.map((row) => row.lead_id).sort(),
    'manager must see every agency lead, not only the three fixtures created in this scenario'
  );
  assert.ok(managerVisible.some((row) => row.lead_id === leadA));
  assert.ok(managerVisible.some((row) => row.lead_id === leadB));
  assert.ok(managerVisible.some((row) => row.lead_id === unassignedLead && row.responsible_user_id === null),
    'manager must see the unassigned queue');
  assert.equal((await repository.getLeadForManager(managerPrincipal, unassignedLead)).lead_id, unassignedLead,
    'manager must be able to open an unassigned lead by ID');
}

async function assertTaskStatusAuditAtomicity() {
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Audit Test Contact', '+7 999 444-55-66', 'audit-contact@example.test') RETURNING id`
  );
  const actor = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('audit-agent@example.test', 'Audit Agent', 'agent') RETURNING id`
  );
  const contactId = contact.rows[0].id;
  const actorId = actor.rows[0].id;
  const leadId = randomUUID();
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES ($1,$2,'audit-test','audit-status-lead',now(),$3::text,$4::uuid)`,
    [leadId, contactId, actorId, actorId]
  );
  const interaction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,$2,$3,$4,'phone','outbound',now()) RETURNING id`,
    [contactId, leadId, actorId, `audit-status-${randomUUID()}`]
  );
  const task = await client.query(
    `INSERT INTO key_tasks
       (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
     VALUES ($1,$2,$3,'Audit status task',$4,$4,now() + interval '1 hour') RETURNING id`,
    [contactId, leadId, interaction.rows[0].id, actorId]
  );
  const taskId = task.rows[0].id;
  const repository = createTaskScopeRepository(scopedPool(freshSchema), {
    statusMutationPolicy: 'task_assignee',
    statusTransitionPolicy: async transition => transition.fromStatus === 'open' && transition.toStatus === 'completed'
  });
  const principal = { userId: actorId, role: 'agent', active: true };
  const updated = await repository.updateAssignedTaskStatus(principal, taskId, 'completed', { requestId: 'acceptance-audit-1' });
  assert.equal(updated.status, 'completed');
  assert.equal(Number(updated.assignment_version), 2, 'status mutation increments the shared task version');
  const audit = await client.query(
    `SELECT actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id
     FROM key_audit_events WHERE entity_id=$1 ORDER BY id`, [taskId]
  );
  assert.equal(audit.rowCount, 1, 'successful status update must have one audit event');
  assert.equal(audit.rows[0].actor_id, actorId);
  assert.equal(audit.rows[0].event_type, 'task.status_changed');
  assert.equal(audit.rows[0].entity_type, 'task');
  assert.deepEqual(audit.rows[0].before_state, { status: 'open', assignmentVersion: 1 });
  assert.deepEqual(audit.rows[0].after_state, { status: 'completed', assignmentVersion: 2 });
  assert.equal(audit.rows[0].request_id, 'acceptance-audit-1');
  const staleHandoff = await client.query(
    `SELECT id FROM key_tasks WHERE id=$1 AND status='open' AND assignment_version=1`,
    [taskId]
  );
  assert.equal(staleHandoff.rowCount, 0, 'a handoff preview based on the pre-status version must be stale');
  const sameState = await repository.updateAssignedTaskStatus(principal, taskId, 'completed');
  assert.equal(Number(sameState.assignment_version), 2, 'same-state retry is a no-op and must not increment the shared version');
  const auditAfterNoOp = await client.query('SELECT count(*)::int AS n FROM key_audit_events WHERE entity_id=$1', [taskId]);
  assert.equal(auditAfterNoOp.rows[0].n, 1, 'same-state retry must not create a duplicate audit event');

  const rollbackInteraction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,$2,$3,$4,'phone','outbound',now()) RETURNING id`,
    [contactId, leadId, actorId, `audit-status-rollback-${randomUUID()}`]
  );
  const rollbackTask = await client.query(
    `INSERT INTO key_tasks
       (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
     VALUES ($1,$2,$3,'Audit rollback task',$4,$4,now() + interval '1 hour') RETURNING id`,
    [contactId, leadId, rollbackInteraction.rows[0].id, actorId]
  );
  await client.query(`
    CREATE FUNCTION key_test_fail_audit_insert() RETURNS trigger LANGUAGE plpgsql AS $function$
    BEGIN RAISE EXCEPTION 'forced audit insert failure'; END; $function$;
    CREATE TRIGGER key_test_fail_audit_insert BEFORE INSERT ON key_audit_events
    FOR EACH ROW EXECUTE FUNCTION key_test_fail_audit_insert();
  `);
  await assert.rejects(repository.updateAssignedTaskStatus(principal, rollbackTask.rows[0].id, 'completed'), /forced audit insert failure/);
  const afterFailure = await client.query(`SELECT status, assignment_version FROM key_tasks WHERE id=$1`, [rollbackTask.rows[0].id]);
  assert.equal(afterFailure.rows[0].status, 'open', 'audit failure must roll back the task mutation');
  assert.equal(Number(afterFailure.rows[0].assignment_version), 1, 'audit failure must roll back the task version too');
  await client.query('DROP TRIGGER key_test_fail_audit_insert ON key_audit_events');
  await client.query('DROP FUNCTION key_test_fail_audit_insert()');
}

async function assertAuditLedgerAppendOnly() {
  const existing = await client.query(
    `SELECT id FROM key_audit_events ORDER BY id DESC LIMIT 1`
  );
  assert.equal(existing.rowCount, 1, 'audit fixture must exist before append-only assertions');
  const auditId = existing.rows[0].id;

  await assert.rejects(
    client.query(`UPDATE key_audit_events SET request_id='tampered' WHERE id=$1`, [auditId]),
    (error) => error?.code === '55000' && /append-only/.test(error.message)
  );
  await assert.rejects(
    client.query(`DELETE FROM key_audit_events WHERE id=$1`, [auditId]),
    (error) => error?.code === '55000' && /append-only/.test(error.message)
  );
  await assert.rejects(
    client.query('TRUNCATE key_audit_events'),
    (error) => error?.code === '55000' && /append-only/.test(error.message)
  );

  const preserved = await client.query(
    `SELECT id, request_id FROM key_audit_events WHERE id=$1`, [auditId]
  );
  assert.equal(preserved.rowCount, 1, 'blocked mutations must preserve audit row');
  assert.equal(preserved.rows[0].request_id, 'acceptance-audit-1');
}

async function assertCrmRelationalIntegrity() {
  const contactA = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Relation A', '+7 999 101-10-01', 'relation-a@example.test') RETURNING id`
  );
  const contactB = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Relation B', '+7 999 101-10-02', 'relation-b@example.test') RETURNING id`
  );
  const actor = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('relation-agent@example.test', 'Relation Agent', 'agent') RETURNING id`
  );
  const contactAId = contactA.rows[0].id;
  const contactBId = contactB.rows[0].id;
  const actorId = actor.rows[0].id;
  const leadAId = randomUUID();
  const leadBId = randomUUID();

  await client.query(
    `INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at)
     VALUES ($1,$2,'relation-test','relation-lead-a',now()), ($3,$4,'relation-test','relation-lead-b',now())`,
    [leadAId, contactAId, leadBId, contactBId]
  );

  await assert.rejects(
    client.query(
      `INSERT INTO key_interactions
         (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
       VALUES ($1,$2,$3,$4,'phone','outbound',now())`,
      [contactAId, leadBId, actorId, `invalid-interaction-${randomUUID()}`]
    ),
    error => error?.code === '23503' && error?.constraint === 'key_interactions_lead_contact_fk'
  );

  const interaction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,$2,$3,$4,'phone','outbound',now()) RETURNING id`,
    [contactAId, leadAId, actorId, `valid-interaction-${randomUUID()}`]
  );
  const interactionId = interaction.rows[0].id;
  const taskValues = [contactAId, leadAId, interactionId, actorId];

  await assert.rejects(
    client.query(
      `INSERT INTO key_tasks (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
       VALUES ($1,$2,$3,'Wrong task contact',$4,$4,now() + interval '1 hour')`,
      [contactBId, leadBId, interactionId, actorId]
    ),
    error => error?.code === '23503' && error?.constraint === 'key_tasks_interaction_contact_fk'
  );

  await assert.rejects(
    client.query(
      `INSERT INTO key_tasks (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
       VALUES ($1,$2,$3,'Wrong task lead contact',$4,$4,now() + interval '1 hour')`,
      [contactAId, leadBId, interactionId, actorId]
    ),
    error => error?.code === '23503' && error?.constraint === 'key_tasks_lead_contact_fk'
  );

  const task = await client.query(
    `INSERT INTO key_tasks (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
     VALUES ($1,$2,$3,'Valid relation task',$4,$4,now() + interval '1 hour') RETURNING id`,
    taskValues
  );
  const taskId = task.rows[0].id;

  await assert.rejects(
    client.query(
      `INSERT INTO key_tasks (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
       VALUES ($1,$2,$3,'Second task for one interaction',$4,$4,now() + interval '1 hour')`,
      taskValues
    ),
    error => error?.code === '23505'
  );

  await assert.rejects(
    client.query('DELETE FROM key_interactions WHERE id=$1', [interactionId]),
    error => error?.code === '23503'
  );

  await client.query('DELETE FROM key_leads WHERE lead_id=$1', [leadAId]);
  const preserved = await client.query(
    `SELECT i.contact_id AS interaction_contact, i.lead_id AS interaction_lead,
            t.contact_id AS task_contact, t.lead_id AS task_lead
     FROM key_interactions i JOIN key_tasks t ON t.interaction_id=i.id
     WHERE i.id=$1 AND t.id=$2`,
    [interactionId, taskId]
  );
  assert.equal(preserved.rowCount, 1);
  assert.equal(preserved.rows[0].interaction_contact, contactAId, 'lead deletion must preserve interaction contact');
  assert.equal(preserved.rows[0].task_contact, contactAId, 'lead deletion must preserve task contact');
  assert.equal(preserved.rows[0].interaction_lead, null, 'lead deletion must clear only optional interaction lead');
  assert.equal(preserved.rows[0].task_lead, null, 'lead deletion must clear only optional task lead');
}

async function assertRelationalIntegrityPreflightRollback() {
  const contactA = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Preflight A', '+7 999 102-10-01', 'preflight-a@example.test') RETURNING id`
  );
  const contactB = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Preflight B', '+7 999 102-10-02', 'preflight-b@example.test') RETURNING id`
  );
  const actor = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('preflight-agent@example.test', 'Preflight Agent', 'agent') RETURNING id`
  );
  const contactAId = contactA.rows[0].id;
  const contactBId = contactB.rows[0].id;
  const actorId = actor.rows[0].id;
  const leadBId = randomUUID();
  await client.query(
    `INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at)
     VALUES ($1,$2,'preflight-test','preflight-lead-b',now())`,
    [leadBId, contactBId]
  );
  const interaction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,$2,$3,$4,'phone','outbound',now()) RETURNING id`,
    [contactAId, leadBId, actorId, `preflight-invalid-${randomUUID()}`]
  );
  const interactionId = interaction.rows[0].id;

  const preflightRows = await client.query(await sql('../sql/009_relational_integrity_preflight.sql'));
  assert.ok(preflightRows.rows.some(row =>
    row.issue_code === 'interaction_lead_contact_mismatch' &&
    row.record_id === interactionId &&
    row.related_id === leadBId
  ), 'identifier-only preflight must report the mismatched interaction/lead pair');

  await assert.rejects(
    client.query(await sql('../sql/009_relational_integrity_constraints.sql')),
    error => /relational integrity preflight failed/.test(error?.message || '')
  );
  await client.query('ROLLBACK');

  const preserved = await client.query(
    'SELECT id, contact_id, lead_id FROM key_interactions WHERE id=$1',
    [interactionId]
  );
  assert.equal(preserved.rowCount, 1, 'failed migration must preserve the source interaction');
  assert.equal(preserved.rows[0].contact_id, contactAId);
  assert.equal(preserved.rows[0].lead_id, leadBId);
  const constraint = await client.query(
    `SELECT 1 FROM pg_constraint
     WHERE conname='key_interactions_lead_contact_fk'
       AND connamespace=current_schema()::regnamespace`
  );
  assert.equal(constraint.rowCount, 0, 'failed migration must not leave partial constraints');
}


async function assertCrmInteractionTaskAtomicity() {
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('CRM Slice Contact', '+7 999 222-33-44', 'crm-slice@example.test')
     RETURNING id`
  );
  const actor = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('crm-agent@example.test', 'CRM Agent', 'agent')
     RETURNING id`
  );
  const contactId = contact.rows[0].id;
  const actorId = actor.rows[0].id;
  const leadId = randomUUID();
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES ($1, $2, 'crm-slice', 'crm-slice-lead', now(), $3::text, $3::uuid)`,
    [leadId, contactId, actorId]
  );
  const repository = createCrmRepository(scopedPool(freshSchema));
  const otherActor = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('crm-other-agent@example.test', 'CRM Other Agent', 'agent')
     RETURNING id`
  );
  const otherActorId = otherActor.rows[0].id;
  const otherLeadId = randomUUID();
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES ($1, $2, 'crm-slice', 'crm-slice-other-owner', now(), $3::text, $3::uuid)`,
    [otherLeadId, contactId, otherActorId]
  );
  const command = {
    contactId,
    leadId,
    actorId,
    idempotencyKey: 'interaction-task-command-1',
    channel: 'phone',
    direction: 'outbound',
    outcome: 'connected',
    notes: 'Acceptance test note',
    occurredAt: new Date().toISOString(),
    nextTask: {
      title: 'Follow up',
      description: 'Send supporting materials',
      dueAt: new Date(Date.now() + 3600000).toISOString(),
      assignedTo: actorId,
      priority: 'normal'
    }
  };
  const [first, replay] = await Promise.all([
    repository.recordInteractionAndCreateTask(command),
    repository.recordInteractionAndCreateTask(command)
  ]);
  assert.equal([first, replay].filter((result) => result.duplicate).length, 1);
  assert.equal(first.interactionId, replay.interactionId);
  assert.equal(first.taskId, replay.taskId);
  const rows = await client.query(
    `SELECT
       (SELECT count(*)::int FROM key_interactions WHERE contact_id=$1) AS interactions,
       (SELECT count(*)::int FROM key_tasks WHERE contact_id=$1) AS tasks`,
    [contactId]
  );
  assert.equal(rows.rows[0].interactions, 1, 'one command must create one interaction');
  assert.equal(rows.rows[0].tasks, 1, 'one command must create one next task');

  const auditRows = await client.query(
    `SELECT event_type, entity_type, entity_id, after_state, request_id
     FROM key_audit_events
     WHERE actor_id=$1 AND request_id=$2
     ORDER BY event_type`,
    [actorId, command.idempotencyKey]
  );
  assert.deepEqual(auditRows.rows.map((row) => row.event_type), ['interaction.recorded', 'task.created']);
  assert.deepEqual(auditRows.rows.map((row) => row.entity_type), ['interaction', 'task']);
  assert.deepEqual(auditRows.rows.map((row) => row.request_id), [command.idempotencyKey, command.idempotencyKey]);
  const auditPayload = JSON.stringify(auditRows.rows.map((row) => row.after_state));
  assert.equal(auditPayload.includes(command.notes), false, 'audit payload must not copy interaction notes');
  assert.equal(auditPayload.includes(command.nextTask.title), false, 'audit payload must not copy task title');
  assert.equal(auditPayload.includes(command.outcome), false, 'audit payload must not copy free-text outcome');
  assert.equal(auditPayload.includes(command.nextTask.description), false, 'audit payload must not copy task description');

  await client.query(
    `INSERT INTO key_audit_events
       (actor_id, event_type, entity_type, entity_id, after_state, request_id)
     VALUES ($1, 'interaction.recorded', 'interaction', $2, '{}'::jsonb, $3)`,
    [actorId, randomUUID(), command.idempotencyKey]
  );
  const scopedReplay = await repository.recordInteractionAndCreateTask(command);
  assert.equal(scopedReplay.duplicate, true,
    'unrelated audit event sharing request_id must not affect this interaction/task audit pair');

  await assert.rejects(
    repository.recordInteractionAndCreateTask({ ...command, outcome: 'different outcome' }),
    error => error?.code === 'KEY_CRM_IDEMPOTENCY_CONFLICT' && error.status === 409
  );
  const unchanged = await client.query(
    `SELECT i.outcome, count(t.id)::int AS task_count
     FROM key_interactions i LEFT JOIN key_tasks t ON t.interaction_id=i.id
     WHERE i.actor_id=$1 AND i.idempotency_key=$2
     GROUP BY i.id`,
    [actorId, command.idempotencyKey]
  );
  assert.equal(unchanged.rows.length, 1);
  assert.equal(unchanged.rows[0].outcome, command.outcome);
  assert.equal(unchanged.rows[0].task_count, 1,
    'same idempotency key with changed payload must not mutate or duplicate prior work');

  // A pre-existing command with only one audit event is corruption, not a valid replay.
  // Seed a partial historical state directly; the append-only ledger permits inserts only.
  const partialKey = 'interaction-task-partial-audit';
  const partialInteraction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, outcome, notes, occurred_at)
     VALUES ($1, NULL, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [contactId, actorId, partialKey, command.channel, command.direction,
      command.outcome, command.notes, command.occurredAt]
  );
  const partialTask = await client.query(
    `INSERT INTO key_tasks
       (contact_id, lead_id, interaction_id, title, description, assigned_to, created_by, due_at, priority)
     VALUES ($1, NULL, $2, $3, $4, $5, $5, $6, $7)
     RETURNING id`,
    [contactId, partialInteraction.rows[0].id, command.nextTask.title,
      command.nextTask.description, actorId, command.nextTask.dueAt, command.nextTask.priority]
  );
  await client.query(
    `INSERT INTO key_audit_events
       (actor_id, event_type, entity_type, entity_id, after_state, request_id)
     VALUES
       ($1, 'interaction.recorded', 'interaction', $2, $3::jsonb, $4),
       ($1, 'interaction.recorded', 'interaction', $2, $3::jsonb, $4)`,
    [actorId, partialInteraction.rows[0].id,
      JSON.stringify({ taskId: partialTask.rows[0].id }), partialKey]
  );
  await assert.rejects(
    repository.recordInteractionAndCreateTask({ ...command, idempotencyKey: partialKey }),
    /idempotent_command_audit_incomplete/
  );
  const partialCounts = await client.query(
    `SELECT
       (SELECT count(*)::int FROM key_interactions WHERE actor_id=$1 AND idempotency_key=$2) AS interactions,
       (SELECT count(*)::int FROM key_tasks WHERE interaction_id=$3) AS tasks,
       (SELECT count(*)::int FROM key_audit_events WHERE actor_id=$1 AND request_id=$2) AS audits`,
    [actorId, partialKey, partialInteraction.rows[0].id]
  );
  assert.deepEqual(
    partialCounts.rows[0],
    { interactions: 1, tasks: 1, audits: 2 },
    'two events of one type must not be mistaken for a complete audit pair'
  );

  // A failure on the second audit append must roll back both domain rows and the first audit row.
  await client.query(`
    CREATE FUNCTION test_reject_task_created_audit() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.event_type = 'task.created' THEN
        RAISE EXCEPTION 'simulated_audit_insert_failure';
      END IF;
      RETURN NEW;
    END;
    $$`);
  await client.query(`
    CREATE TRIGGER test_reject_task_created_audit
    BEFORE INSERT ON key_audit_events
    FOR EACH ROW EXECUTE FUNCTION test_reject_task_created_audit()`);
  const failedAuditCommand = { ...command, idempotencyKey: 'interaction-task-audit-failure' };
  try {
    await assert.rejects(
      repository.recordInteractionAndCreateTask(failedAuditCommand),
      /simulated_audit_insert_failure/
    );
  } finally {
    await client.query('DROP TRIGGER test_reject_task_created_audit ON key_audit_events');
    await client.query('DROP FUNCTION test_reject_task_created_audit()');
  }
  const rolledBack = await client.query(
    `SELECT
       (SELECT count(*)::int FROM key_interactions WHERE actor_id=$1 AND idempotency_key=$2) AS interactions,
       (SELECT count(*)::int FROM key_audit_events WHERE actor_id=$1 AND request_id=$2) AS audits`,
    [actorId, failedAuditCommand.idempotencyKey]
  );
  assert.equal(rolledBack.rows[0].interactions, 0, 'audit failure must roll back interaction');
  assert.equal(rolledBack.rows[0].audits, 0, 'audit failure must roll back earlier audit append');

  const before = await client.query('SELECT count(*)::int AS n FROM key_interactions WHERE contact_id=$1', [contactId]);
  await assert.rejects(
    repository.recordInteractionAndCreateTask({
      ...command,
      idempotencyKey: 'interaction-task-cross-user-assignment',
      nextTask: { ...command.nextTask, assignedTo: randomUUID() }
    }),
    (error) => error?.code === 'KEY_CRM_VALIDATION_ERROR' && /cross_user_task_assignment_not_approved/.test(error.message)
  );
  const after = await client.query('SELECT count(*)::int AS n FROM key_interactions WHERE contact_id=$1', [contactId]);
  assert.equal(after.rows[0].n, before.rows[0].n, 'unapproved cross-user assignment must not create an interaction');

  await assert.rejects(
    repository.recordInteractionAndCreateTask({ ...command, leadId: undefined, idempotencyKey: 'interaction-task-no-lead' }),
    error => error?.code === 'KEY_CRM_VALIDATION_ERROR' && /invalid_lead_id/.test(error.message)
  );
  const afterNoLead = await client.query('SELECT count(*)::int AS n FROM key_interactions WHERE contact_id=$1', [contactId]);
  assert.equal(afterNoLead.rows[0].n, before.rows[0].n, 'standalone task attempt must not create an interaction');

  const beforeFormerOwner = await client.query(
    'SELECT count(*)::int AS n FROM key_interactions WHERE actor_id=$1 AND idempotency_key=$2',
    [actorId, 'former-owner-must-not-write']
  );
  await assert.rejects(
    repository.recordInteractionAndCreateTask({
      ...command,
      leadId: otherLeadId,
      idempotencyKey: 'former-owner-must-not-write'
    }),
    error => error?.code === 'KEY_CRM_PERMISSION_DENIED' && error.status === 403
  );
  const afterFormerOwner = await client.query(
    'SELECT count(*)::int AS n FROM key_interactions WHERE actor_id=$1 AND idempotency_key=$2',
    [actorId, 'former-owner-must-not-write']
  );
  assert.equal(afterFormerOwner.rows[0].n, beforeFormerOwner.rows[0].n,
    'a non-owner must be rejected before an interaction is persisted');
  const formerOwnerTask = await client.query(
    `SELECT count(*)::int AS n FROM key_tasks t
     JOIN key_interactions i ON i.id=t.interaction_id
     WHERE i.actor_id=$1 AND i.idempotency_key=$2`,
    [actorId, 'former-owner-must-not-write']
  );
  assert.equal(formerOwnerTask.rows[0].n, 0, 'a non-owner must not create a follow-up task');
}


async function assertCanonicalDealEntity() {
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Deal Acceptance Contact', '+7 999 222-33-44', 'deal-contact@example.test')
     RETURNING id`
  );
  const secondContact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Mismatched Deal Contact', '+7 999 222-33-45', 'deal-contact-mismatch@example.test')
     RETURNING id`
  );
  const bookingAgentId = randomUUID();
  const actorId = randomUUID();
  await client.query(
    `INSERT INTO key_users (id, email, display_name, role)
     VALUES ($1, 'deal-booking-agent@example.test', 'Booking Agent', 'agent'),
            ($2, 'deal-recording-manager@example.test', 'Recording Manager', 'manager')`,
    [bookingAgentId, actorId]
  );
  const leadId = randomUUID();
  await client.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
     VALUES ($1, $2, 'deal-acceptance', 'deal-acceptance-lead', now(), $3::text, $3::uuid)`,
    [leadId, contact.rows[0].id, bookingAgentId]
  );

  const firstKey = 'deal-create-acceptance-1';
  const first = await client.query(
    `INSERT INTO key_deals
       (lead_id, contact_id, booking_agent_id, booked_at, project_ref, property_ref, created_by, idempotency_key)
     VALUES ($1, $2, $3, now(), 'project-ref-1', 'unit-ref-1', $4, $5)
     RETURNING id`,
    [leadId, contact.rows[0].id, bookingAgentId, actorId, firstKey]
  );
  const dealId = first.rows[0].id;

  const audit = await client.query(
    `SELECT actor_id, event_type, entity_type, entity_id, after_state, request_id
     FROM key_audit_events
     WHERE entity_type='deal' AND entity_id=$1`,
    [dealId]
  );
  assert.equal(audit.rowCount, 1, 'deal insert must append exactly one audit event');
  assert.equal(audit.rows[0].actor_id, actorId, 'audit actor is the trusted recorder, not the booking beneficiary');
  assert.equal(audit.rows[0].event_type, 'deal.booked');
  assert.equal(audit.rows[0].entity_type, 'deal');
  assert.equal(audit.rows[0].request_id, firstKey);
  assert.equal(audit.rows[0].after_state.bookingAgentId, bookingAgentId);
  assert.equal(audit.rows[0].after_state.contactId, contact.rows[0].id);
  assert.equal(JSON.stringify(audit.rows[0].after_state).includes('Deal Acceptance Contact'), false,
    'deal audit must not copy client PII');

  await assert.rejects(
    client.query(
      `INSERT INTO key_deals
         (lead_id, contact_id, booking_agent_id, booked_at, created_by, idempotency_key)
       VALUES ($1, $2, $3, now(), $4, $5)`,
      [leadId, contact.rows[0].id, bookingAgentId, actorId, firstKey]
    ),
    error => error?.code === '23505'
  );

  const second = await client.query(
    `INSERT INTO key_deals
       (lead_id, contact_id, booking_agent_id, booked_at, created_by, idempotency_key)
     VALUES ($1, $2, $3, now() + interval '1 day', $4, $5)
     RETURNING id`,
    [leadId, contact.rows[0].id, bookingAgentId, actorId, 'deal-create-acceptance-2']
  );
  assert.notEqual(second.rows[0].id, dealId);
  const sameLead = await client.query(
    'SELECT count(*)::int AS n FROM key_deals WHERE lead_id=$1',
    [leadId]
  );
  assert.equal(sameLead.rows[0].n, 2, 'one CRM lead may produce multiple distinct bookings');

  await assert.rejects(
    client.query(
      `INSERT INTO key_deals
         (lead_id, contact_id, booking_agent_id, booked_at, created_by, idempotency_key)
       VALUES ($1, $2, $3, now(), $4, 'deal-contact-mismatch')`,
      [leadId, secondContact.rows[0].id, bookingAgentId, actorId]
    ),
    error => error?.code === '23503'
  );

  await assert.rejects(
    client.query('UPDATE key_deals SET booked_at=now() WHERE id=$1', [dealId]),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query('DELETE FROM key_deals WHERE id=$1', [dealId]),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query('TRUNCATE TABLE key_deals'),
    error => error?.code === '55000'
  );

  await client.query(`
    CREATE FUNCTION test_reject_deal_booked_audit() RETURNS trigger
    );
  await client.query(`
    CREATE TRIGGER test_reject_deal_booked_audit
    BEFORE INSERT ON key_audit_events
    FOR EACH ROW EXECUTE FUNCTION test_reject_deal_booked_audit()`);
  try {
    await assert.rejects(
      client.query(
        `INSERT INTO key_deals
           (lead_id, contact_id, booking_agent_id, booked_at, created_by, idempotency_key)
         VALUES ($1, $2, $3, now(), $4, 'deal-audit-failure')`,
        [leadId, contact.rows[0].id, bookingAgentId, actorId]
      ),
      /simulated_deal_audit_insert_failure/
    );
  } finally {
    await client.query('DROP TRIGGER test_reject_deal_booked_audit ON key_audit_events');
    await client.query('DROP FUNCTION test_reject_deal_booked_audit()');
  }
  const afterAuditFailure = await client.query(
    'SELECT count(*)::int AS n FROM key_deals WHERE lead_id=$1',
    [leadId]
  );
  assert.equal(afterAuditFailure.rows[0].n, 2,
    'deal insert must roll back when its audit event cannot be committed');
}

try {
  await client.connect();
  await createSchema(freshSchema);
  await client.query(await sql('../sql/001_init.sql'));
  await client.query(await sql('../sql/003_crm_interactions_tasks.sql'));
  await assertResponsibleUserMigration();
  await client.query(await sql('../sql/005_crm_audit_events.sql'));
  await client.query(await sql('../sql/006_audit_append_only.sql'));
  await client.query(await sql('../sql/007_phone_key_ru_normalization.sql'));
  await client.query(await sql('../sql/008_scope_list_order_indexes.sql'));
  await client.query(await sql('../sql/009_relational_integrity_constraints.sql'));
  await client.query(await sql('../sql/010_task_assignment_version.sql'));
  await client.query(await sql('../sql/010_task_assignment_version.sql'));
  await client.query(await sql('../sql/011_crm_deals.sql'));
  await client.query(await sql('../sql/011_crm_deals.sql'));
  await assertPhoneUniqueness();
  await assertRussianPhoneNormalization();
  await assertLeadIdempotency();
  await assertConcurrentContactCreation();
  await assertConcurrentIdempotency();
  await assertIdentityConflictDoesNotMerge();
  await assertCrmInteractionTaskAtomicity();
  await assertCrmRelationalIntegrity();
  await assertContactScope();
  await assertLeadScopeIsolation();
  await assertTaskStatusAuditAtomicity();
  await assertAuditLedgerAppendOnly();
  await assertCanonicalDealEntity();
  console.log('PASS: fresh schema, phone uniqueness, idempotency, concurrent identity locks, conflict-safe matching, atomic CRM interaction/task, contact and lead scope isolation, audited task status, append-only audit ledger, canonical deal entity and transactional deal audit');

  await createSchema(legacySchema);
  await assertForwardMigration();
  console.log('PASS: forward migration on legacy schema');

  await createSchema(duplicateSchema);
  await assertMigrationRollbackOnDuplicates();
  console.log('PASS: legacy duplicate-phone migration fails safely and preserves rows');

  await createSchema(phoneCollisionSchema);
  await assertRussianPhoneMigrationCollisionRollback();
  console.log('PASS: Russian phone normalization migration detects collisions and preserves rows');

  await createSchema(relationalMismatchSchema);
  await client.query(await sql('../sql/001_init.sql'));
  await client.query(await sql('../sql/003_crm_interactions_tasks.sql'));
  await assertRelationalIntegrityPreflightRollback();
  console.log('PASS: relational-integrity preflight reports IDs only and migration fails closed without changing source rows');

  console.log('PostgreSQL acceptance: PASS');
} catch (error) {
  console.error('PostgreSQL acceptance: FAIL');
  console.error(error?.stack || error);
  process.exitCode = 1;
} finally {
  try {
    await client.query('SET search_path TO public');
    for (const schema of createdSchemas.reverse()) {
      await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    }
  } catch (cleanupError) {
    console.error('WARNING: test schema cleanup failed:', cleanupError?.message || cleanupError);
    process.exitCode = 1;
  }
  await client.end().catch(() => {});
  await concurrentPool.end().catch(() => {});
}
