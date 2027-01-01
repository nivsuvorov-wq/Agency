import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { assertCanonicalDealEntity } from './deal-postgres-assertions.mjs';
import { assertFinanceCore } from './finance-postgres-assertions.mjs';
import { assertAuthSessionStore } from './auth-session-postgres-assertions.mjs';
import { assertEmployeeCredentialLifecycle } from './employee-credential-postgres-assertions.mjs';
import { assertEmployeeFirstLoginLifecycle } from './employee-first-login-postgres-assertions.mjs';
import { assertEmployeeFirstLoginChromiumAcceptance } from './employee-first-login-chromium-acceptance.mjs';
import { assertPostgresLoginRateLimiter } from './login-rate-limiter-postgres-assertions.mjs';
import { assertEmployeeMfaState } from './mfa-postgres-assertions.mjs';
import { assertEventCoreHttpPostgresAcceptance } from './event-core-http-postgres-acceptance.mjs';
import { assertBuyerMatchingSchema, assertBuyerMatchingV2Migration } from './buyer-matching-v2-postgres-assertions.mjs';
import { assertLivePostgresTestTarget, validatePostgresTestTarget } from '../src/postgres-test-safety.mjs';
import { assertFirstAdminBootstrap } from './first-admin-bootstrap-postgres-assertions.mjs';
const connectionString = process.env.KEY_OS_TEST_DATABASE_URL;
const bootstrapConnectionString = process.env.KEY_OS_BOOTSTRAP_DATABASE_URL;
const explicitConsent = process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS === '1';
let acceptanceStage = 'startup';

if (!connectionString || !bootstrapConnectionString || !explicitConsent) {
  console.error(
    'REFUSED: set KEY_OS_TEST_DATABASE_URL and KEY_OS_BOOTSTRAP_DATABASE_URL to isolated disposable PostgreSQL logins and ' +
    'KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1. No database was contacted.'
  );
  process.exit(2);
}

try {
  // Validate the supplied URL before importing the driver or opening any socket.
  validatePostgresTestTarget({
    connectionString,
    allowDestructiveTests: process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS
  });
  const testTarget = new URL(connectionString);
  const bootstrapTarget = new URL(bootstrapConnectionString);
  if (bootstrapTarget.username !== 'keyos_bootstrap_owner' ||
      bootstrapTarget.protocol !== testTarget.protocol ||
      bootstrapTarget.hostname !== testTarget.hostname ||
      (bootstrapTarget.port || '5432') !== (testTarget.port || '5432') ||
      bootstrapTarget.pathname !== testTarget.pathname) {
    throw new Error('KEY_OS_BOOTSTRAP_DATABASE_URL must use keyos_bootstrap_owner on the exact same disposable database target');
  }
} catch (error) {
  console.error(error.message);
  process.exit(2);
}

const { Client, Pool } = await import('pg');
const { createLeadRepository } = await import('../src/repository.mjs');
const { createCrmRepository } = await import('../src/crm-repository.mjs');
const { createTaskScopeRepository } = await import('../src/task-scope-repository.mjs');
const { createContactScopeRepository } = await import('../src/contact-scope-repository.mjs');
const { createLeadAssignmentRepository } = await import('../src/lead-assignment-repository.mjs');
const { createLeadScopeRepository } = await import('../src/lead-scope-repository.mjs');
const { createManualLeadRepository } = await import('../src/manual-lead-repository.mjs');
const { createEmployeeDirectoryRepository } = await import('../src/employee-directory-repository.mjs');
const { createContactIdentityReviewRepository } = await import('../src/contact-identity-review-repository.mjs');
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
const historyMismatchSchema = `${root}_history_mismatch`;
const bootstrapSchema = `${root}_bootstrap`;
const createdSchemas = [];
const concurrentPool = new Pool({
  connectionString,
  max: 4,
  ssl: process.env.PGSSL === 'disable' ? false : undefined,
  application_name: 'key-os-postgres-concurrency-tests'
});
const bootstrapPool = new Pool({
  connectionString: bootstrapConnectionString,
  max: 2,
  ssl: process.env.PGSSL === 'disable' ? false : undefined,
  application_name: 'key-os-owner-bootstrap-tests'
});

function scopedPool(schema, pool = concurrentPool) {
  return {
    async connect() {
      const connection = await pool.connect();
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
  const points = await client.query(
    `SELECT count(*)::int AS n, count(DISTINCT contact_id)::int AS contacts
     FROM key_contact_points WHERE kind='phone' AND normalized_value='9001234567'`
  );
  assert.equal(points.rows[0].n, 3, 'all distinct enquiries preserve their own phone point');
  assert.equal(points.rows[0].contacts, 3, 'shared phone identifiers remain representable across provisional contacts');
  const leads = await client.query(
    `SELECT count(*)::int AS n, count(DISTINCT contact_id)::int AS contacts
     FROM key_leads WHERE provider='provider-ru-phone-normalization'`
  );
  assert.equal(leads.rows[0].n, 3, 'all distinct submissions must be retained');
  assert.equal(leads.rows[0].contacts, 3, 'distinct submissions must never be silently attached');
  const reviews = await client.query(
    `SELECT count(*)::int AS cases,
            (SELECT count(*)::int FROM key_contact_identity_review_candidates c
              JOIN key_contact_identity_review_cases r ON r.id=c.review_case_id
             WHERE r.lead_id IN (SELECT lead_id FROM key_leads WHERE provider='provider-ru-phone-normalization')) AS candidates
     FROM key_contact_identity_review_cases
     WHERE lead_id IN (SELECT lead_id FROM key_leads WHERE provider='provider-ru-phone-normalization')`
  );
  assert.equal(reviews.rows[0].cases, 2, 'the second and third enquiries require human review');
  assert.equal(reviews.rows[0].candidates, 3, 'all matched candidates are retained across both review cases');

  const emailRepository = createLeadRepository(scopedPool(freshSchema));
  const sharedEmail = 'email-only-' + randomUUID() + '@example.test';
  const emailFirst = leadFixture({
    provider: 'provider-email-only-normalization', submissionId: 'email-only-first',
    contact: { name: 'Email First', phone: '+7 900 ' + String(Math.floor(10000000 + Math.random() * 90000000)), email: sharedEmail }
  });
  const emailSecond = leadFixture({
    provider: 'provider-email-only-normalization', submissionId: 'email-only-second',
    contact: { name: 'Email Second', phone: '+7 901 ' + String(Math.floor(10000000 + Math.random() * 90000000)), email: sharedEmail }
  });
  const firstEmailResult = await emailRepository.acceptLead(emailFirst);
  const secondEmailResult = await emailRepository.acceptLead(emailSecond);
  assert.notEqual(firstEmailResult.leadId, secondEmailResult.leadId);
  const emailPoints = await client.query(
    `SELECT count(DISTINCT contact_id)::int AS n FROM key_contact_points
     WHERE kind='email' AND normalized_value=$1`,
    [sharedEmail]
  );
  assert.equal(emailPoints.rows[0].n, 2, 'shared email identifiers are represented across separate provisional contacts');
  const emailReview = await client.query(
    `SELECT c.matched_kinds FROM key_contact_identity_review_cases r
     JOIN key_contact_identity_review_candidates c ON c.review_case_id=r.id
     WHERE r.lead_id=$1`,
    [secondEmailResult.leadId]
  );
  assert.deepEqual(emailReview.rows[0].matched_kinds, ['email'], 'email-only matches are preserved for review');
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
  const phoneSuffix = randomUUID().replace(/[^0-9]/g, '').slice(0, 7).padEnd(7, '0');
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Lead Contact', $1, 'lead@example.test')
     RETURNING id`,
    [`+7 999 ${phoneSuffix}`]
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
    `SELECT count(DISTINCT contact_id)::int AS n FROM key_contact_points
     WHERE kind='phone' AND normalized_value='9997776655'`
  );
  assert.equal(contactCount.rows[0].n, 2, 'parallel distinct submissions each retain a provisional contact');
  const leadRows = await client.query(
    `SELECT count(*)::int AS n, count(DISTINCT contact_id)::int AS contacts
     FROM key_leads WHERE provider='provider-concurrency'
       AND submission_id IN ('concurrent-submission-a','concurrent-submission-b')`
  );
  assert.equal(leadRows.rows[0].n, 2, 'both distinct submissions must be retained');
  assert.equal(leadRows.rows[0].contacts, 2, 'distinct submissions must not silently share a contact');
  const review = await client.query(
    `SELECT count(*)::int AS cases, sum(candidate_count)::int AS candidates
     FROM (
       SELECT r.id, count(c.candidate_contact_id)::int AS candidate_count
       FROM key_contact_identity_review_cases r
       JOIN key_leads l ON l.lead_id=r.lead_id
       LEFT JOIN key_contact_identity_review_candidates c ON c.review_case_id=r.id
       WHERE l.provider='provider-concurrency'
       GROUP BY r.id
     ) scoped`
  );
  assert.equal(review.rows[0].cases, 1, 'the later concurrent submission receives a review case');
  assert.equal(review.rows[0].candidates, 1, 'the matching first contact is retained as a review candidate');
  const dualMatch = await client.query(
    `SELECT matched_kinds FROM key_contact_identity_review_candidates c
     JOIN key_contact_identity_review_cases r ON r.id=c.review_case_id
     JOIN key_leads l ON l.lead_id=r.lead_id
     WHERE l.provider='provider-concurrency'`
  );
  assert.deepEqual(dualMatch.rows[0].matched_kinds, ['email', 'phone'],
    'a single existing contact matched by both keys remains one candidate with both match reasons');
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
  await assert.rejects(repository.acceptLead({
    ...lead,
    contact: { ...lead.contact, name: 'Changed payload under same provider key' }
  }), error => error.code === 'KEY_PROVIDER_SUBMISSION_IDEMPOTENCY_CONFLICT');
  const unchanged = await client.query(
    `SELECT count(*)::int AS n FROM key_leads WHERE provider=$1 AND submission_id=$2`,
    [lead.provider, lead.submissionId]
  );
  assert.equal(unchanged.rows[0].n, 1, 'changed provider payload cannot create a second result');
}

async function assertIdentityConflictDoesNotMerge() {
  const repository = createLeadRepository(scopedPool(freshSchema));
  const existing = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Identity A', '+7 999 111-00-01', 'identity-a@example.test'),
            ('Identity B', '+7 999 111-00-02', 'identity-b@example.test')
     RETURNING id, email`
  );
  await client.query(
    `INSERT INTO key_contact_points
       (contact_id,kind,display_value,normalized_value,normalization_version,is_primary)
     SELECT id,'phone',phone,
            CASE WHEN length(digits.value)=11 AND left(digits.value,1) IN ('7','8')
                 THEN substring(digits.value FROM 2) ELSE digits.value END,
            'ru-v1',true
       FROM key_contacts
       CROSS JOIN LATERAL (SELECT regexp_replace(phone,'[^0-9]','','g') AS value) digits
      WHERE id=ANY($1::uuid[]) AND digits.value <> ''
     ON CONFLICT (contact_id,kind,normalized_value) DO NOTHING`,
    [existing.rows.map(row => row.id)]
  );
  await client.query(
    `INSERT INTO key_contact_points
       (contact_id,kind,display_value,normalized_value,normalization_version,is_primary)
     SELECT id,'email',email,lower(trim(email)),'email-v1',true FROM key_contacts
      WHERE id=ANY($1::uuid[])
     ON CONFLICT (contact_id,kind,normalized_value) DO NOTHING`,
    [existing.rows.map(row => row.id)]
  );
  const conflictLead = leadFixture({
    provider: 'provider-identity-conflict',
    submissionId: 'identity-conflict-submission',
    contact: { name: 'Do Not Merge', phone: '+7 999 111-00-01', email: 'identity-b@example.test' }
  });
  const accepted = await repository.acceptLead(conflictLead);
  assert.equal(accepted.duplicate, false, 'a conflicting identity submission remains a durable lead');
  const count = await client.query(
    `SELECT count(*)::int AS n, count(DISTINCT contact_id)::int AS contacts
     FROM key_leads WHERE provider=$1 AND submission_id=$2`,
    [conflictLead.provider, conflictLead.submissionId]
  );
  assert.equal(count.rows[0].n, 1, 'the new submission is retained');
  assert.equal(count.rows[0].contacts, 1, 'the lead belongs to its own provisional contact');
  const candidates = await client.query(
    `SELECT candidate_contact_id, matched_kinds
     FROM key_contact_identity_review_candidates c
     JOIN key_contact_identity_review_cases r ON r.id=c.review_case_id
     WHERE r.lead_id=$1 ORDER BY candidate_contact_id`,
    [accepted.leadId]
  );
  assert.equal(candidates.rowCount, 2, 'phone-to-A and email-to-B matches are both preserved');
  assert.deepEqual(candidates.rows.map(row => row.candidate_contact_id).sort(), existing.rows.map(row => row.id).sort());
  assert.deepEqual(candidates.rows.map(row => row.matched_kinds).sort((a,b) => a[0].localeCompare(b[0])), [['email'], ['phone']]);
  const contacts = await client.query(
    `SELECT name, phone, email FROM key_contacts WHERE id=ANY($1::uuid[]) ORDER BY email`,
    [existing.rows.map(row => row.id)]
  );
  assert.equal(contacts.rowCount, 2, 'both source contacts must remain intact');
  assert.deepEqual(contacts.rows.map(row => row.name).sort(), ['Identity A', 'Identity B']);
}


async function assertContactIdentityMergeUnmerge() {
  const managerId = randomUUID();
  await client.query(
    "INSERT INTO key_users (id,email,display_name,role) VALUES ($1,$2,'Identity Review Manager','manager')",
    [managerId, 'identity-review-manager-' + randomUUID() + '@example.test']
  );
  const principal = {
    userId: managerId, role: 'manager', active: true,
    authMethod: 'server-session', sessionIdHash: 'b'.repeat(64)
  };
  const provider = createLeadRepository(scopedPool(freshSchema));
  const phoneA = '+7 (900) 444-10-01';
  const emailA = 'identity-survivor-a@example.test';
  const phoneB = '+7 (900) 444-10-02';
  const emailB = 'identity-source-b@example.test';
  const leadA = await provider.acceptLead(leadFixture({
    provider: 'identity-merge-fixture', submissionId: 'identity-a-' + randomUUID(),
    contact: { name: 'Identity Survivor A', phone: phoneA, email: emailA }
  }));
  const leadB = await provider.acceptLead(leadFixture({
    provider: 'identity-merge-fixture', submissionId: 'identity-b-' + randomUUID(),
    contact: { name: 'Identity Source B', phone: phoneB, email: emailB }
  }));
  const incoming = await provider.acceptLead(leadFixture({
    provider: 'identity-merge-fixture', submissionId: 'identity-incoming-' + randomUUID(),
    contact: { name: 'Incoming Collision', phone: phoneA, email: emailB }
  }));
  const contacts = await client.query(
    'SELECT lead_id,contact_id FROM key_leads WHERE lead_id=ANY($1::uuid[])',
    [[leadA.leadId, leadB.leadId, incoming.leadId]]
  );
  const contactByLead = new Map(contacts.rows.map(row => [row.lead_id, row.contact_id]));
  const survivorId = contactByLead.get(leadA.leadId);
  const sourceBId = contactByLead.get(leadB.leadId);
  const provisionalId = contactByLead.get(incoming.leadId);
  const review = await client.query(
    'SELECT id FROM key_contact_identity_review_cases WHERE lead_id=$1::uuid',
    [incoming.leadId]
  );
  assert.equal(review.rowCount, 1, 'phone-to-A plus email-to-B creates one protected review case');
  const reviewCaseId = review.rows[0].id;
  const candidates = await client.query(
    'SELECT candidate_contact_id,matched_kinds FROM key_contact_identity_review_candidates WHERE review_case_id=$1::uuid ORDER BY candidate_contact_id',
    [reviewCaseId]
  );
  assert.equal(candidates.rowCount, 2, 'both conflicting existing contacts remain candidates');
  assert.deepEqual(candidates.rows.map(row => row.matched_kinds).sort((a,b) => a[0].localeCompare(b[0])), [['email'], ['phone']]);

  const repository = createContactIdentityReviewRepository(scopedPool(freshSchema));
  const queue = await repository.listOpenCases(principal, { limit: 50 });
  const queued = queue.find(item => item.caseId === reviewCaseId);
  assert.ok(queued, 'manager can enumerate the open case');
  assert.equal(queued.participants.length, 3, 'review shows provisional contact and both matched candidates');
  assert.ok(queued.participants.some(item => item.email === emailB), 'manager sees the candidate email inside this protected case');
  const agentPrincipal = { userId: randomUUID(), role: 'agent', active: true, authMethod: 'server-session', sessionIdHash: 'c'.repeat(64) };
  await assert.rejects(repository.listOpenCases(agentPrincipal), error => error.status === 403);
  await assert.rejects(repository.listActiveMerges(agentPrincipal), error => error.status === 403);

  const mergeRequestId = randomUUID();
  const merged = await repository.mergeReviewCase(principal, {
    reviewCaseId, survivorContactId: survivorId, requestId: mergeRequestId
  });
  assert.equal(merged.duplicate, false);
  assert.equal(merged.mergeEventIds.length, 2, 'both non-survivor contacts become aliases of the selected survivor');
  const activeMerges = (await repository.listActiveMerges(principal)).filter(item => item.reviewCaseId === reviewCaseId);
  assert.equal(activeMerges.length, 2);
  assert.ok(activeMerges.every(item => item.targetContact.id === survivorId));

  const aliases = await client.query(
    'SELECT id,merged_into_contact_id,active_merge_event_id FROM key_contacts WHERE id=ANY($1::uuid[]) ORDER BY id',
    [[sourceBId, provisionalId]]
  );
  assert.equal(aliases.rowCount, 2);
  assert.ok(aliases.rows.every(row => row.merged_into_contact_id === survivorId && row.active_merge_event_id));
  const leadLinksBeforeUnmerge = await client.query(
    'SELECT lead_id,contact_id FROM key_leads WHERE lead_id=ANY($1::uuid[]) ORDER BY lead_id',
    [[leadA.leadId, leadB.leadId, incoming.leadId]]
  );
  assert.deepEqual(leadLinksBeforeUnmerge.rows.map(row => row.contact_id).sort(), [survivorId, sourceBId, provisionalId].sort(),
    'merge does not rewrite any original lead foreign key');
  const rootPoints = await client.query(
    "SELECT display_values FROM key_contact_identity_point_values WHERE contact_id=$1::uuid AND kind='email'",
    [survivorId]
  );
  assert.ok(rootPoints.rows[0].display_values.includes(emailB), 'canonical identity projection includes alias contact points');
  assert.equal(rootPoints.rows[0].display_values[0], emailA, 'the selected survivor contact keeps priority in canonical display projection');

  const newLeadId = randomUUID();
  await client.query(
    `INSERT INTO key_leads (lead_id,contact_id,provider,submission_id,received_at)
     VALUES ($1::uuid,$2::uuid,'identity-merge-fixture',$3,now())`,
    [newLeadId, survivorId, 'new-on-survivor-' + randomUUID()]
  );

  const eventRows = await client.query(
    'SELECT id,source_contact_id,target_contact_id FROM key_contact_merge_events WHERE id=ANY($1::uuid[]) ORDER BY id',
    [merged.mergeEventIds]
  );
  const unmergeRequestIds = new Map();
  const firstEvent = eventRows.rows[0];
  const firstUnmergeRequestId = randomUUID();
  unmergeRequestIds.set(firstEvent.id, firstUnmergeRequestId);
  const secondEvent = eventRows.rows[1];
  const secondUnmergeRequestId = randomUUID();
  unmergeRequestIds.set(secondEvent.id, secondUnmergeRequestId);
  const [firstUndo, secondUndo] = await Promise.all([
    repository.unmergeContact(principal, { mergeEventId: firstEvent.id, requestId: firstUnmergeRequestId }),
    repository.unmergeContact(principal, { mergeEventId: secondEvent.id, requestId: secondUnmergeRequestId })
  ]);
  assert.deepEqual([firstUndo.reviewCaseReopened, secondUndo.reviewCaseReopened].sort(), [false, true],
    'concurrent unmerges serialize and exactly the final reversal reopens the case');

  const restored = await client.query(
    'SELECT id,merged_into_contact_id,active_merge_event_id FROM key_contacts WHERE id=ANY($1::uuid[])',
    [[sourceBId, provisionalId]]
  );
  assert.ok(restored.rows.every(row => row.merged_into_contact_id === null && row.active_merge_event_id === null));
  const caseState = await client.query('SELECT status,survivor_contact_id,merge_event_id FROM key_contact_identity_review_cases WHERE id=$1::uuid', [reviewCaseId]);
  assert.deepEqual(caseState.rows[0], { status: 'open', survivor_contact_id: null, merge_event_id: null });
  const leadLinksAfterUnmerge = await client.query(
    'SELECT lead_id,contact_id FROM key_leads WHERE lead_id=ANY($1::uuid[]) ORDER BY lead_id',
    [[leadA.leadId, leadB.leadId, incoming.leadId]]
  );
  assert.deepEqual(leadLinksAfterUnmerge.rows.map(row => row.contact_id).sort(), [survivorId, sourceBId, provisionalId].sort(),
    'unmerge preserves every original lead foreign key');
  const newLeadLink = await client.query('SELECT contact_id FROM key_leads WHERE lead_id=$1::uuid', [newLeadId]);
  assert.equal(newLeadLink.rows[0].contact_id, survivorId, 'new records written to the survivor remain there after unmerge');
  const survivorEmails = await client.query(
    "SELECT display_values FROM key_contact_identity_point_values WHERE contact_id=$1::uuid AND kind='email'",
    [survivorId]
  );
  const sourceEmails = await client.query(
    "SELECT display_values FROM key_contact_identity_point_values WHERE contact_id=$1::uuid AND kind='email'",
    [sourceBId]
  );
  assert.ok(survivorEmails.rows[0].display_values.includes(emailA));
  assert.ok(!survivorEmails.rows[0].display_values.includes(emailB), 'unmerge removes only the reversed alias identity points');
  assert.ok(sourceEmails.rows[0].display_values.includes(emailB));
  const preservedNames = await client.query(
    'SELECT id,name FROM key_contacts WHERE id=ANY($1::uuid[])',
    [[survivorId, sourceBId, provisionalId]]
  );
  const namesById = new Map(preservedNames.rows.map(row => [row.id, row.name]));
  assert.equal(namesById.get(survivorId), 'Identity Survivor A');
  assert.equal(namesById.get(sourceBId), 'Identity Source B');
  assert.equal(namesById.get(provisionalId), 'Incoming Collision');
  assert.equal((await repository.listActiveMerges(principal, { limit: 50 })).filter(item => item.reviewCaseId === reviewCaseId).length, 0);

  const audit = await client.query(
    "SELECT event_type,before_state::text AS before_state,after_state::text AS after_state FROM key_audit_events WHERE event_type IN ('contact.merged','contact.unmerged') AND entity_id=ANY($1::uuid[]) ORDER BY occurred_at,id",
    [[sourceBId, provisionalId]]
  );
  assert.equal(audit.rowCount, 4, 'each merge and compensating unmerge appends an immutable audit event');
  assert.ok(audit.rows.every(row => {
    const metadata = row.before_state + row.after_state;
    return !metadata.includes(phoneA) && !metadata.includes(phoneB) &&
      !metadata.includes(emailA) && !metadata.includes(emailB);
  }), 'merge and unmerge before/after audit metadata contains no raw contact PII');

  const mergeRetry = await repository.mergeReviewCase(principal, { reviewCaseId, survivorContactId: survivorId, requestId: mergeRequestId });
  assert.equal(mergeRetry.duplicate, true, 'merge retries replay the original immutable events');
  const secondMerge = await repository.mergeReviewCase(principal, {
    reviewCaseId, survivorContactId: survivorId, requestId: randomUUID()
  });
  assert.equal(secondMerge.duplicate, false, 'a new merge command can follow a fully compensated merge');
  assert.equal(secondMerge.mergeEventIds.length, 2);
  const [secondCycleUndoA, secondCycleUndoB] = await Promise.all(secondMerge.mergeEventIds.map(mergeEventId =>
    repository.unmergeContact(principal, { mergeEventId, requestId: randomUUID() })
  ));
  assert.deepEqual([secondCycleUndoA.reviewCaseReopened, secondCycleUndoB.reviewCaseReopened].sort(), [false, true],
    'the second concurrent compensation also reopens exactly once');
  const finalCase = await client.query('SELECT status FROM key_contact_identity_review_cases WHERE id=$1::uuid', [reviewCaseId]);
  assert.equal(finalCase.rows[0].status, 'open', 'the review case remains reusable after repeated merge/unmerge cycles');
  const finalAudit = await client.query(
    "SELECT count(*)::int AS n FROM key_audit_events WHERE event_type IN ('contact.merged','contact.unmerged') AND entity_id=ANY($1::uuid[])",
    [[sourceBId, provisionalId]]
  );
  assert.equal(finalAudit.rows[0].n, 8, 'all merge and unmerge cycles append immutable audit events');
  for (const [eventId, requestId] of unmergeRequestIds) {
    const retry = await repository.unmergeContact(principal, { mergeEventId: eventId, requestId });
    assert.equal(retry.duplicate, true, 'unmerge retries replay the original compensating event');
  }
  await assert.rejects(repository.unmergeContact(principal, { mergeEventId: firstEvent.id, requestId: randomUUID() }),
    error => error.code === 'contact_identity_merge_not_active');
  await assert.rejects(client.query('UPDATE key_contact_merge_events SET action=action WHERE id=$1::uuid', [firstEvent.id]),
    /contact merge history is append-only/);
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

  // End-to-end proof: both active writers persist contact points, and the active
  // first-slice lead/contact readers project those values without legacy dual-write.
  const projectionAgent = { userId: actorA, role: 'agent', active: true };
  const providerPhone = '+7 (900) 555-12-34';
  const providerEmail = 'provider-projection@example.test';
  const providerProjection = await createLeadRepository(scopedPool(freshSchema)).acceptLead(leadFixture({
    provider: 'contact-point-projection-provider',
    submissionId: 'contact-point-projection-provider-' + randomUUID(),
    contact: { name: 'Provider Point Projection', phone: providerPhone, email: providerEmail }
  }));
  await client.query(
    'UPDATE key_leads SET responsible_user_id=$2::uuid,responsible_id=$2::text WHERE lead_id=$1::uuid',
    [providerProjection.leadId, actorA]
  );
  const providerContactRow = await client.query(
    'SELECT contact_id FROM key_leads WHERE lead_id=$1::uuid', [providerProjection.leadId]
  );
  const providerLeadView = await leadRepository.getAssignedLead(projectionAgent, providerProjection.leadId);
  const providerListView = (await leadRepository.listAssignedLeads(projectionAgent))
    .find(row => row.lead_id === providerProjection.leadId);
  const providerContactView = await contactRepository.getContactForAssignedLead(
    projectionAgent, providerContactRow.rows[0].contact_id
  );
  assert.equal(providerLeadView.contact_phone, providerPhone);
  assert.equal(providerLeadView.contact_email, providerEmail);
  assert.equal(providerListView?.contact_phone, providerPhone,
    'active agent lead-list projection must read provider contact phone from identity points');
  assert.equal(providerListView?.contact_email, providerEmail,
    'active agent lead-list projection must read provider contact email from identity points');
  assert.equal(providerContactView.phone, providerPhone);
  assert.equal(providerContactView.email, providerEmail);
  const providerLegacyColumns = await client.query(
    'SELECT phone,email FROM key_contacts WHERE id=$1::uuid', [providerContactRow.rows[0].contact_id]
  );
  assert.deepEqual(providerLegacyColumns.rows[0], { phone: '', email: '' },
    'provider writer must not rely on legacy contact identity columns');

  const projectionManager = await client.query(
    "INSERT INTO key_users (email,display_name,role,active) VALUES ('contact-point-projection-manager@example.test','Projection Manager','manager',true) RETURNING id"
  );
  const manualPhone = '+7 (900) 555-56-78';
  const manualEmail = 'manual-projection@example.test';
  const manualProjection = await createManualLeadRepository(scopedPool(freshSchema)).createLead({
    principal: {
      userId: projectionManager.rows[0].id, role: 'manager', active: true,
      authMethod: 'server-session', sessionIdHash: 'a'.repeat(64)
    },
    requestId: 'contact-point-projection-manual-' + randomUUID(),
    requestType: 'purchase',
    contact: { name: 'Manual Point Projection', phone: manualPhone, email: manualEmail },
    source: 'Manual projection acceptance', channel: 'phone', interest: 'Projection read proof'
  });
  await client.query(
    'UPDATE key_leads SET responsible_user_id=$2::uuid,responsible_id=$2::text WHERE lead_id=$1::uuid',
    [manualProjection.leadId, actorA]
  );
  const manualLeadView = await leadRepository.getAssignedLead(projectionAgent, manualProjection.leadId);
  const manualListView = (await leadRepository.listAssignedLeads(projectionAgent))
    .find(row => row.lead_id === manualProjection.leadId);
  const manualContactView = await contactRepository.getContactForAssignedLead(projectionAgent, manualProjection.contactId);
  assert.equal(manualLeadView.contact_phone, manualPhone);
  assert.equal(manualLeadView.contact_email, manualEmail);
  assert.equal(manualListView?.contact_phone, manualPhone,
    'active agent lead-list projection must read manual contact phone from identity points');
  assert.equal(manualListView?.contact_email, manualEmail,
    'active agent lead-list projection must read manual contact email from identity points');
  assert.equal(manualContactView.phone, manualPhone);
  assert.equal(manualContactView.email, manualEmail);
  const manualLegacyColumns = await client.query(
    'SELECT phone,email FROM key_contacts WHERE id=$1::uuid', [manualProjection.contactId]
  );
  assert.deepEqual(manualLegacyColumns.rows[0], { phone: '', email: '' },
    'manual writer must not rely on legacy contact identity columns');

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

  const addWorkloadTask = async ({ linkedLeadId, assignedTo, status = 'open', dueSql }) => {
    const interaction = await client.query(
      `INSERT INTO key_interactions
         (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
       VALUES ($1,$2,$3,$4,'phone','outbound',now()) RETURNING id`,
      [contactId, linkedLeadId, managerPrincipal.userId, 'workload-' + randomUUID()]
    );
    await client.query(
      `INSERT INTO key_tasks
         (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at, status)
       VALUES ($1,$2,$3,'Workload fixture',$4,$5,${dueSql},$6)`,
      [contactId, linkedLeadId, interaction.rows[0].id, assignedTo, managerPrincipal.userId, status]
    );
  };
  await addWorkloadTask({ linkedLeadId: leadA, assignedTo: actorA, dueSql: "now() - interval '1 hour'" });
  await addWorkloadTask({
    linkedLeadId: leadA, assignedTo: actorA,
    dueSql: "date_trunc('day', transaction_timestamp()) + interval '1 day' - interval '1 microsecond'"
  });
  await addWorkloadTask({ linkedLeadId: leadA, assignedTo: actorA, status: 'completed', dueSql: "now() - interval '2 days'" });
  await addWorkloadTask({ linkedLeadId: leadB, assignedTo: actorB, dueSql: "now() + interval '1 day'" });
  await addWorkloadTask({ linkedLeadId: leadB, assignedTo: managerPrincipal.userId, dueSql: "now() + interval '1 day'" });
  await addWorkloadTask({ linkedLeadId: null, assignedTo: managerPrincipal.userId, dueSql: "now() + interval '1 day'" });

  const workload = await repository.getManagerWorkloadSummary(managerPrincipal);
  const agentAWorkload = workload.agents.find(agent => agent.id === actorA);
  const agentBWorkload = workload.agents.find(agent => agent.id === actorB);
  assert.equal(agentAWorkload.openTasks, 2, 'only linked open tasks assigned to agent A are counted');
  assert.ok(agentAWorkload.dueTodayTasks >= 1, 'the end-of-day fixture is counted in the database session timezone; overdue tasks due today may overlap this count');
  assert.equal(agentBWorkload.openTasks, 1, 'task counts follow the explicit assignee, not lead ownership');
  const independent = await client.query(
    `SELECT assigned_to AS agent_id,
            COUNT(*) FILTER (WHERE t.status='open')::int AS open_tasks,
            COUNT(*) FILTER (WHERE t.status='open' AND t.due_at < transaction_timestamp())::int AS overdue_tasks,
            COUNT(*) FILTER (
              WHERE t.status='open'
                AND t.due_at >= date_trunc('day', transaction_timestamp())
                AND t.due_at < date_trunc('day', transaction_timestamp()) + interval '1 day'
            )::int AS due_today_tasks
       FROM key_tasks AS t
       JOIN key_leads AS linked_lead ON linked_lead.lead_id=t.lead_id
      WHERE t.assigned_to = ANY($1::uuid[])
      GROUP BY assigned_to`,
    [[actorA, actorB]]
  );
  for (const agent of [agentAWorkload, agentBWorkload]) {
    const direct = independent.rows.find(row => row.agent_id === agent.id);
    assert.ok(direct, 'independent aggregate must include the fixture agent');
    assert.equal(agent.openTasks, direct.open_tasks);
    assert.equal(agent.overdueTasks, direct.overdue_tasks);
    assert.equal(agent.dueTodayTasks, direct.due_today_tasks);
  }
  assert.equal(workload.openTasksForInactiveOwners, 1,
    'linked open tasks assigned to a non-agent owner are aggregated separately; unlinked tasks are excluded');
  assert.deepEqual(Object.keys(workload).sort(),
    ['agents', 'inactiveOwnerLeads', 'openTasksForInactiveOwners', 'totalLeads', 'unassignedLeads']);
  assert.ok(workload.agents.every(agent =>
    !Object.hasOwn(agent, 'taskId') && !Object.hasOwn(agent, 'title') && !Object.hasOwn(agent, 'description')),
  'manager workload must not expose task-level fields');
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
  const actors = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('relation-agent-a@example.test', 'Relation Agent A', 'agent'),
            ('relation-agent-b@example.test', 'Relation Agent B', 'agent')
     RETURNING id`
  );
  const contactAId = contactA.rows[0].id;
  const contactBId = contactB.rows[0].id;
  const actorId = actors.rows[0].id;
  const secondActorId = actors.rows[1].id;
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

  // Assignment history must point to the exact lead currently linked to its task.
  await assert.rejects(
    client.query(
      `INSERT INTO key_task_assignments
         (task_id, lead_id, previous_assignee_id, new_assignee_id, actor_id, request_id)
       VALUES ($1,$2,$3,$4,$3,$5)`,
      [taskId, leadBId, actorId, secondActorId, `wrong-task-lead-${randomUUID()}`]
    ),
    error => error?.code === '23503' && error?.constraint === 'key_task_assignments_task_lead_fk'
  );

  await assert.rejects(
    client.query('DELETE FROM key_interactions WHERE id=$1', [interactionId]),
    error => error?.code === '23503'
  );

  // Hard deletion must not detach business history or turn an active task into
  // a standalone row that disappears from lead-scoped task views.
  await assert.rejects(
    client.query('DELETE FROM key_leads WHERE lead_id=$1', [leadAId]),
    error => error?.code === '23503' &&
      ['key_interactions_lead_contact_fk', 'key_tasks_lead_contact_fk'].includes(error?.constraint)
  );
  const preserved = await client.query(
    `SELECT l.lead_id, i.contact_id AS interaction_contact, i.lead_id AS interaction_lead,
            t.contact_id AS task_contact, t.lead_id AS task_lead, t.status, t.assigned_to
     FROM key_leads l
     JOIN key_interactions i ON i.lead_id=l.lead_id
     JOIN key_tasks t ON t.interaction_id=i.id
     WHERE l.lead_id=$1 AND i.id=$2 AND t.id=$3`,
    [leadAId, interactionId, taskId]
  );
  assert.equal(preserved.rowCount, 1);
  assert.equal(preserved.rows[0].lead_id, leadAId);
  assert.equal(preserved.rows[0].interaction_contact, contactAId);
  assert.equal(preserved.rows[0].interaction_lead, leadAId);
  assert.equal(preserved.rows[0].task_contact, contactAId);
  assert.equal(preserved.rows[0].task_lead, leadAId);
  assert.equal(preserved.rows[0].status, 'open');
  assert.equal(preserved.rows[0].assigned_to, actorId);

  await assert.rejects(
    client.query('DELETE FROM key_contacts WHERE id=$1', [contactAId]),
    error => error?.code === '23503'
  );
  const contactStillExists = await client.query(
    'SELECT id FROM key_contacts WHERE id=$1', [contactAId]
  );
  assert.equal(contactStillExists.rowCount, 1,
    'contact deletion must be restricted while lead, interaction and task history reference it');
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
  // Force a real overlap: the first transaction holds the idempotency advisory
  // lock and lead row while paused at INSERT; the second identical command must wait
  // on the same key and then return the first transaction's persisted result.
  const duplicateBarrier = await concurrentPool.connect();
  let duplicateBarrierHeld = false;
  let duplicateTriggerInstalled = false;
  let firstPromise;
  let concurrentReplayPromise;
  let first;
  let replay;
  try {
    await duplicateBarrier.query(`SET search_path TO "${freshSchema}", public`);
    await duplicateBarrier.query('SELECT pg_advisory_lock(842182::bigint)');
    duplicateBarrierHeld = true;
    await client.query(`
      CREATE FUNCTION key_test_pause_duplicate_interaction() RETURNS trigger LANGUAGE plpgsql AS $body$
      BEGIN
        IF NEW.lead_id = '${leadId}'::uuid THEN
          PERFORM pg_advisory_xact_lock(842182::bigint);
        END IF;
        RETURN NEW;
      END; $body$;
      CREATE TRIGGER key_test_pause_duplicate_interaction BEFORE INSERT ON key_interactions
      FOR EACH ROW EXECUTE FUNCTION key_test_pause_duplicate_interaction()
    `);
    duplicateTriggerInstalled = true;
    firstPromise = repository.recordInteractionAndCreateTask(command);
    let firstPaused = false;
    for (let i = 0; i < 200; i++) {
      const state = await client.query(`SELECT 1 FROM pg_stat_activity
        WHERE application_name='key-os-postgres-concurrency-tests'
          AND wait_event_type='Lock'
          AND query ILIKE '%INSERT INTO key_interactions%'
        LIMIT 1`);
      if (state.rowCount) { firstPaused = true; break; }
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(firstPaused, true, 'first command must hold its idempotency key and lead lock before insert');
    concurrentReplayPromise = repository.recordInteractionAndCreateTask(command);
    let replayWaiting = false;
    for (let i = 0; i < 200; i++) {
      const state = await client.query(`SELECT 1 FROM pg_stat_activity
        WHERE application_name='key-os-postgres-concurrency-tests'
          AND wait_event_type='Lock'
          AND query ILIKE '%pg_advisory_xact_lock(hashtextextended%'
        LIMIT 1`);
      if (state.rowCount) { replayWaiting = true; break; }
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(replayWaiting, true, 'concurrent duplicate must wait on the command idempotency lock');
    await duplicateBarrier.query('SELECT pg_advisory_unlock(842182::bigint)');
    duplicateBarrierHeld = false;
    [first, replay] = await Promise.all([firstPromise, concurrentReplayPromise]);
  } finally {
    if (duplicateBarrierHeld) await duplicateBarrier.query('SELECT pg_advisory_unlock(842182::bigint)').catch(() => {});
    if (firstPromise) await Promise.allSettled([firstPromise]);
    if (concurrentReplayPromise) await Promise.allSettled([concurrentReplayPromise]);
    if (duplicateTriggerInstalled) {
      await client.query('DROP TRIGGER key_test_pause_duplicate_interaction ON key_interactions').catch(() => {});
      await client.query('DROP FUNCTION key_test_pause_duplicate_interaction()').catch(() => {});
    }
    duplicateBarrier.release();
  }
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

  const manager = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ($1, 'CRM Manager', 'manager') RETURNING id`,
    ['crm-manager-' + randomUUID() + '@example.test']
  );
  const managerPrincipal = { userId: manager.rows[0].id, role: 'manager', active: true };
  const timeline = await repository.listLeadInteractionsForManager(managerPrincipal, leadId, { limit: 10 });
  assert.equal(timeline.length, 2, 'manager activity projection returns the interaction and task audit events for the scoped lead');
  assert.deepEqual(timeline.map(item => item.event_type).sort(), ['interaction.recorded', 'task.created']);
  for (const item of timeline) {
    assert.equal(item.actor_name, 'CRM Agent');
    assert.deepEqual(Object.keys(item).sort(), ['actor_name', 'channel', 'direction', 'event_id', 'event_type', 'occurred_at', 'outcome', 'task_status', 'title']);
    assert.equal(Object.hasOwn(item, 'notes'), false, 'activity projection must not expose free-text notes');
    assert.equal(Object.hasOwn(item, 'contact_phone'), false, 'activity projection must not expose contact PII');
    assert.equal(Object.hasOwn(item, 'description'), false, 'activity projection must not expose task descriptions');
  }
  assert.equal(timeline.find(item => item.event_type === 'task.created').task_status, 'open');
  const unrelatedLeadActivity = await repository.listLeadInteractionsForManager(managerPrincipal, randomUUID(), { limit: 10 });
  assert.deepEqual(unrelatedLeadActivity, [], 'repository must independently scope activity to an existing lead');
  const managerRelations = await repository.listLeadRelations(managerPrincipal, leadId);
  assert.equal(managerRelations.contact_id, null, 'manager relation projection must not expose the linked contact identifier');
  assert.equal(managerRelations.contact_name, null, 'manager relation view must not expose contact PII');
  assert.deepEqual(managerRelations.tasks, [], 'manager lead visibility must not grant task visibility under D-05');
  const agentRelations = await repository.listLeadRelations({ userId: actorId, role: 'agent', active: true }, leadId);
  assert.equal(agentRelations.contact_id, contactId, 'agent relation projection retains the linked contact identifier');
  assert.equal(agentRelations.contact_name, 'CRM Slice Contact');
  assert.equal(agentRelations.tasks.length, 1, 'agent sees tasks assigned to that agent');
  const unrelatedAgentRelations = await repository.listLeadRelations({ userId: otherActorId, role: 'agent', active: true }, leadId);
  assert.equal(unrelatedAgentRelations, null, 'another agent cannot read lead relations');

  // Simulate a lost HTTP response: the first command has committed, but the
  // caller retries with the same stable key and unchanged payload.
  const afterLostResponseRetry = await repository.recordInteractionAndCreateTask(command);
  assert.equal(afterLostResponseRetry.duplicate, true,
    'retry after a committed command with a lost response must return the original result');
  assert.equal(afterLostResponseRetry.interactionId, first.interactionId);
  assert.equal(afterLostResponseRetry.taskId, first.taskId);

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
  assert.equal(auditRows.rowCount, 2,
    'concurrent duplicate and lost-response retry must not append duplicate audit events');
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
  const conflictCounts = await client.query(
    `SELECT
       (SELECT count(*)::int FROM key_interactions WHERE actor_id=$1 AND idempotency_key=$2) AS interactions,
       (SELECT count(*)::int FROM key_tasks t JOIN key_interactions i ON i.id=t.interaction_id
         WHERE i.actor_id=$1 AND i.idempotency_key=$2) AS tasks,
       (SELECT count(*)::int FROM key_audit_events WHERE actor_id=$1 AND request_id=$2 AND entity_id IN ($3::uuid,$4::uuid) AND event_type IN ('interaction.recorded','task.created')) AS audits`,
    [actorId, command.idempotencyKey, first.interactionId, first.taskId]
  );
  assert.deepEqual(conflictCounts.rows[0], { interactions: 1, tasks: 1, audits: 2 },
    'changed-payload conflict must leave the original interaction/task audit pair untouched');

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


async function assertCrmInteractionReassignmentRace() {
  const actors = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ($1,'CRM Race Owner','agent'),
            ($2,'CRM Race New Owner','agent'),
            ($3,'CRM Race Manager','manager')
     RETURNING id, email`,
    [
      `crm-race-owner-${randomUUID()}@example.test`,
      `crm-race-new-owner-${randomUUID()}@example.test`,
      `crm-race-manager-${randomUUID()}@example.test`
    ]
  );
  const oldOwner = actors.rows.find(row => row.email.includes('crm-race-owner-')).id;
  const newOwner = actors.rows.find(row => row.email.includes('crm-race-new-owner-')).id;
  const managerId = actors.rows.find(row => row.email.includes('crm-race-manager-')).id;
  const managerPrincipal = {
    userId: managerId, role: 'manager', active: true,
    authMethod: 'server-session', sessionIdHash: 'c'.repeat(64)
  };
  const assignmentPolicy = {
    authorize: async ({ actor, action }) =>
      actor.active === true && actor.role === 'manager' &&
      ['lead.assign', 'lead.reassign'].includes(action),
    isEligibleTaskRecipient: async ({ recipient }) =>
      recipient.active === true && recipient.role === 'agent'
  };
  const assignmentRepository = createLeadAssignmentRepository(scopedPool(freshSchema), assignmentPolicy);
  const interactionRepository = createCrmRepository(scopedPool(freshSchema));
  const createAssignedLead = async (label) => {
    const contact = await client.query(
      `INSERT INTO key_contacts (name, phone, email)
       VALUES ($1,$2,$3) RETURNING id`,
      [label, label.includes('Assignment') ? '+7 999 222-44-57' : '+7 999 222-44-58', `${randomUUID()}@example.test`]
    );
    const leadId = randomUUID();
    await client.query(
      `INSERT INTO key_leads
         (lead_id, contact_id, provider, submission_id, received_at, responsible_id, responsible_user_id)
       VALUES ($1,$2,'crm-race',$3,now(),$4::text,$4::uuid)`,
      [leadId, contact.rows[0].id, `crm-race-${randomUUID()}`, oldOwner]
    );
    return { leadId, contactId: contact.rows[0].id };
  };
  const waitForLock = async (predicate, message) => {
    let waiting = false;
    for (let i = 0; i < 200; i++) {
      const state = await client.query(
        `SELECT 1 FROM pg_stat_activity
         WHERE application_name='key-os-postgres-concurrency-tests'
           AND wait_event_type='Lock' AND ${predicate}
         LIMIT 1`
      );
      if (state.rowCount) { waiting = true; break; }
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(waiting, true, message);
  };

  // Order A: manager assignment obtains the lead lock first. The current
  // assignee's interaction waits, then must fail before any domain/audit write.
  const assignmentWins = await createAssignedLead('CRM Assignment Wins');
  const assignmentBarrier = await concurrentPool.connect();
  let assignmentBarrierHeld = false;
  let assignmentTriggerInstalled = false;
  let assignmentPromise;
  let interactionPromise;
  try {
    await assignmentBarrier.query(`SET search_path TO "${freshSchema}", public`);
    await assignmentBarrier.query('SELECT pg_advisory_lock(842180::bigint)');
    assignmentBarrierHeld = true;
    await client.query(`
      CREATE FUNCTION key_test_pause_crm_assignment() RETURNS trigger LANGUAGE plpgsql AS $body$
      BEGIN
        IF NEW.lead_id = '${assignmentWins.leadId}'::uuid THEN
          PERFORM pg_advisory_xact_lock(842180::bigint);
        END IF;
        RETURN NEW;
      END; $body$;
      CREATE TRIGGER key_test_pause_crm_assignment BEFORE UPDATE ON key_leads
      FOR EACH ROW EXECUTE FUNCTION key_test_pause_crm_assignment()
    `);
    assignmentTriggerInstalled = true;
    assignmentPromise = assignmentRepository.assignLead(managerPrincipal, {
      leadId: assignmentWins.leadId, targetAgentId: newOwner,
      expectedCurrentAssigneeId: oldOwner, expectedLeadVersion: 1,
      requestId: 'crm-assignment-wins-reassignment', reason: 'Coverage change',
      taskHandoffs: []
    });
    const observedAssignment = assignmentPromise.then(
      value => ({ ok: true, value }), error => ({ ok: false, error })
    );
    await waitForLock(`query ILIKE '%UPDATE key_leads%'`,
      'manager assignment must hold lead row while paused at its update');
    const command = {
      contactId: assignmentWins.contactId, leadId: assignmentWins.leadId, actorId: oldOwner,
      idempotencyKey: 'crm-assignment-wins-interaction',
      channel: 'phone', direction: 'outbound', outcome: 'connected', notes: '',
      occurredAt: new Date().toISOString(),
      nextTask: {
        title: 'Assignment race follow-up', description: '',
        dueAt: new Date(Date.now() + 3600000).toISOString(),
        assignedTo: oldOwner, priority: 'normal'
      }
    };
    const attempt = interactionRepository.recordInteractionAndCreateTask(command);
    interactionPromise = attempt.then(
      value => ({ ok: true, value }), error => ({ ok: false, error })
    );
    await waitForLock(`query ILIKE '%FROM key_leads%' AND query ILIKE '%FOR UPDATE%'`,
      'interaction must wait on manager-held lead row lock');
    await assignmentBarrier.query('SELECT pg_advisory_unlock(842180::bigint)');
    assignmentBarrierHeld = false;

    const assignmentResult = await observedAssignment;
    assert.equal(assignmentResult.ok, true);
    assert.equal(assignmentResult.value.assigneeId, newOwner);
    const interactionResult = await interactionPromise;
    assert.equal(interactionResult.ok, false);
    assert.equal(interactionResult.error?.code, 'KEY_CRM_PERMISSION_DENIED');
    assert.equal(interactionResult.error?.status, 403);
    const persisted = await client.query(
      `SELECT
         (SELECT responsible_user_id FROM key_leads WHERE lead_id=$1) AS owner,
         (SELECT count(*)::int FROM key_interactions WHERE lead_id=$1 AND actor_id=$2) AS interactions,
         (SELECT count(*)::int FROM key_tasks WHERE lead_id=$1 AND created_by=$2) AS tasks,
         (SELECT count(*)::int FROM key_audit_events WHERE actor_id=$2 AND request_id=$3) AS audits`,
      [assignmentWins.leadId, oldOwner, command.idempotencyKey]
    );
    assert.deepEqual(persisted.rows[0], {
      owner: newOwner, interactions: 0, tasks: 0, audits: 0
    }, 'assignment that wins the lead lock prevents former-owner interaction/task/audit writes');
  } finally {
    if (assignmentBarrierHeld) await assignmentBarrier.query('SELECT pg_advisory_unlock(842180::bigint)').catch(() => {});
    if (assignmentPromise) await Promise.allSettled([assignmentPromise]);
    if (interactionPromise) await Promise.allSettled([interactionPromise]);
    if (assignmentTriggerInstalled) {
      await client.query('DROP TRIGGER key_test_pause_crm_assignment ON key_leads').catch(() => {});
      await client.query('DROP FUNCTION key_test_pause_crm_assignment()').catch(() => {});
    }
    assignmentBarrier.release();
  }

  // Order B: current-owner interaction obtains the lead lock first. The manager
  // waits; after interaction + follow-up commit, its stale empty-task preview
  // must conflict rather than silently omit the newly created open task.
  const interactionWins = await createAssignedLead('CRM Interaction Wins');
  const interactionBarrier = await concurrentPool.connect();
  let interactionBarrierHeld = false;
  let interactionTriggerInstalled = false;
  let interactionWinsPromise;
  let reassignmentPromise;
  try {
    await interactionBarrier.query(`SET search_path TO "${freshSchema}", public`);
    await interactionBarrier.query('SELECT pg_advisory_lock(842181::bigint)');
    interactionBarrierHeld = true;
    await client.query(`
      CREATE FUNCTION key_test_pause_crm_interaction() RETURNS trigger LANGUAGE plpgsql AS $body$
      BEGIN
        IF NEW.lead_id = '${interactionWins.leadId}'::uuid THEN
          PERFORM pg_advisory_xact_lock(842181::bigint);
        END IF;
        RETURN NEW;
      END; $body$;
      CREATE TRIGGER key_test_pause_crm_interaction BEFORE INSERT ON key_interactions
      FOR EACH ROW EXECUTE FUNCTION key_test_pause_crm_interaction()
    `);
    interactionTriggerInstalled = true;
    const command = {
      contactId: interactionWins.contactId, leadId: interactionWins.leadId, actorId: oldOwner,
      idempotencyKey: 'crm-interaction-wins-assignment-race',
      channel: 'phone', direction: 'outbound', outcome: 'connected', notes: 'Interaction won lead lock',
      occurredAt: new Date().toISOString(),
      nextTask: {
        title: 'Follow up after interaction', description: 'Created before reassignment',
        dueAt: new Date(Date.now() + 3600000).toISOString(),
        assignedTo: oldOwner, priority: 'normal'
      }
    };
    const attempt = interactionRepository.recordInteractionAndCreateTask(command);
    interactionWinsPromise = attempt.then(
      value => ({ ok: true, value }), error => ({ ok: false, error })
    );
    await waitForLock(`query ILIKE '%INSERT INTO key_interactions%'`,
      'interaction must hold lead row while paused at its first domain write');
    reassignmentPromise = assignmentRepository.assignLead(managerPrincipal, {
      leadId: interactionWins.leadId, targetAgentId: newOwner,
      expectedCurrentAssigneeId: oldOwner, expectedLeadVersion: 1,
      requestId: 'crm-interaction-wins-reassignment', reason: 'Coverage change',
      taskHandoffs: []
    });
    const observedReassignment = reassignmentPromise.then(
      value => ({ ok: true, value }), error => ({ ok: false, error })
    );
    await waitForLock(`query ILIKE '%FROM key_leads%' AND query ILIKE '%FOR UPDATE%'`,
      'manager reassignment must wait for interaction transaction lead lock');
    await interactionBarrier.query('SELECT pg_advisory_unlock(842181::bigint)');
    interactionBarrierHeld = false;

    const interactionResult = await interactionWinsPromise;
    assert.equal(interactionResult.ok, true, 'current-owner interaction must commit first');
    assert.equal(interactionResult.value.duplicate, false);
    const reassignmentResult = await observedReassignment;
    assert.equal(reassignmentResult.ok, false,
      'reassignment based on an empty open-task preview must not omit the newly created follow-up');
    assert.equal(reassignmentResult.error?.code, 'KEY_ASSIGNMENT_OPEN_TASK_SET_CHANGED');
    const persisted = await client.query(`
      SELECT l.responsible_user_id, l.assignment_version,
        (SELECT count(*)::int FROM key_interactions i
          WHERE i.lead_id=l.lead_id AND i.actor_id=$2 AND i.idempotency_key=$3) AS interactions,
        (SELECT count(*)::int FROM key_tasks t
          WHERE t.lead_id=l.lead_id AND t.created_by=$2 AND t.assigned_to=$2) AS tasks,
        (SELECT count(*)::int FROM key_audit_events a
          WHERE a.actor_id=$2 AND a.request_id=$3) AS audits,
        (SELECT count(*)::int FROM key_lead_assignments h
          WHERE h.lead_id=l.lead_id) AS assignment_history
      FROM key_leads l WHERE l.lead_id=$1
    `, [interactionWins.leadId, oldOwner, command.idempotencyKey]);
    assert.deepEqual(persisted.rows[0], {
      responsible_user_id: oldOwner, assignment_version: '1',
      interactions: 1, tasks: 1, audits: 2, assignment_history: 0
    }, 'interaction, follow-up and both audit events commit atomically; stale reassignment writes nothing');
  } finally {
    if (interactionBarrierHeld) await interactionBarrier.query('SELECT pg_advisory_unlock(842181::bigint)').catch(() => {});
    if (interactionWinsPromise) await Promise.allSettled([interactionWinsPromise]);
    if (reassignmentPromise) await Promise.allSettled([reassignmentPromise]);
    if (interactionTriggerInstalled) {
      await client.query('DROP TRIGGER key_test_pause_crm_interaction ON key_interactions').catch(() => {});
      await client.query('DROP FUNCTION key_test_pause_crm_interaction()').catch(() => {});
    }
    interactionBarrier.release();
  }
}


async function assertManualLeadCreation() {
  const managerId = randomUUID();
  await client.query(
    "INSERT INTO key_users (id, email, display_name, role) VALUES ($1,$2,$3,'manager')",
    [managerId, 'manual-lead-manager-' + randomUUID() + '@example.test', 'Manual Lead Manager']
  );
  const principal = {
    userId: managerId, role: 'manager', active: true,
    authMethod: 'server-session', sessionIdHash: 'a'.repeat(64)
  };
  const scoped = scopedPool(freshSchema);
  const directory = createEmployeeDirectoryRepository(scoped);
  const agentId = randomUUID();
  const secondAgentId = randomUUID();
  const inactiveAgentId = randomUUID();
  await client.query(
    "INSERT INTO key_users (id, email, display_name, role, active) VALUES ($1,$2,'Active Directory Agent','agent',true), ($3,$4,'Second Active Directory Agent','agent',true), ($5,$6,'Inactive Directory Agent','agent',false)",
    [agentId, 'active-directory-' + randomUUID() + '@example.test', secondAgentId, 'second-active-directory-' + randomUUID() + '@example.test', inactiveAgentId, 'inactive-directory-' + randomUUID() + '@example.test']
  );
  const agents = await directory.listAssignableAgents(principal);
  assert.ok(agents.some(agent => agent.id === agentId), 'directory includes the active agent');
  assert.equal(agents.some(agent => agent.id === inactiveAgentId), false, 'directory excludes inactive agents');
  const repository = createManualLeadRepository(scoped);
  const requestId = 'manual-lead-' + randomUUID();
  const phoneDigits = '9' + String(Math.floor(100000000 + Math.random() * 900000000));
  const command = {
    principal, requestId, requestType: 'purchase',
    contact: { name: 'Manual Intake Contact', phone: '+7 ' + phoneDigits, email: 'manual-intake-' + randomUUID() + '@example.test' },
    source: 'Avito', channel: 'phone', interest: 'Two bedroom apartment'
  };
  const created = await repository.createLead(command);
  assert.equal(created.duplicate, false);
  const retry = await repository.createLead(command);
  assert.equal(retry.duplicate, true);
  assert.equal(retry.leadId, created.leadId);
  const createdAssignment = await client.query(
    `SELECT l.responsible_user_id,l.assignment_version,a.actor_type
     FROM key_leads l JOIN key_lead_assignments a ON a.lead_id=l.lead_id
     WHERE l.lead_id=$1`, [created.leadId]
  );
  assert.ok(agents.some(agent => agent.id === createdAssignment.rows[0].responsible_user_id),
    'manual lead is assigned by the shared allocator to an active agent');
  assert.equal(Number(createdAssignment.rows[0].assignment_version), 2);
  assert.equal(createdAssignment.rows[0].actor_type, 'system.automation');
  await assert.rejects(repository.createLead({ ...command, source: 'Different source' }),
    error => error.code === 'KEY_MANUAL_LEAD_IDEMPOTENCY_CONFLICT');

  const collisionCommand = {
    ...command,
    requestId: 'manual-collision-' + randomUUID(),
    contact: { name: 'Shared Identifier Enquiry', phone: '8 ' + phoneDigits, email: 'different-' + randomUUID() + '@example.test' }
  };
  const collision = await repository.createLead(collisionCommand);
  assert.equal(collision.duplicate, false, 'a shared identifier creates a distinct manual enquiry');
  assert.notEqual(collision.contactId, created.contactId, 'manual intake never silently attaches to the prior contact');
  const review = await client.query(
    `SELECT r.id, c.candidate_contact_id, c.matched_kinds
     FROM key_contact_identity_review_cases r
     JOIN key_contact_identity_review_candidates c ON c.review_case_id=r.id
     WHERE r.lead_id=$1`,
    [collision.leadId]
  );
  assert.equal(review.rowCount, 1, 'manual shared-identifier intake creates a review case');
  assert.equal(review.rows[0].candidate_contact_id, created.contactId, 'the existing contact is retained as a candidate');
  assert.deepEqual(review.rows[0].matched_kinds, ['phone']);

  const cursorBeforeExplicit = await client.query(
    'SELECT last_assignee_id FROM key_lead_assignment_rotation_state WHERE singleton IS TRUE'
  );
  const explicitLead = await repository.createLead({
    ...command,
    requestId: 'manual-explicit-' + randomUUID(),
    assignedAgentId: agentId,
    contact: { name: 'Explicitly Assigned Contact', phone: '+7 9' + String(Math.floor(100000000 + Math.random() * 900000000)), email: 'explicit-' + randomUUID() + '@example.test' }
  });
  const explicitAssignment = await client.query(
    `SELECT l.responsible_user_id,l.assignment_version,a.actor_id,a.actor_type
     FROM key_leads l JOIN key_lead_assignments a ON a.lead_id=l.lead_id
     WHERE l.lead_id=$1`, [explicitLead.leadId]
  );
  assert.equal(explicitAssignment.rows[0].responsible_user_id, agentId,
    'an explicit manager-selected agent takes priority over round-robin');
  assert.equal(Number(explicitAssignment.rows[0].assignment_version), 2);
  assert.equal(explicitAssignment.rows[0].actor_id, managerId);
  assert.equal(explicitAssignment.rows[0].actor_type, 'employee');
  const cursorAfterExplicit = await client.query(
    'SELECT last_assignee_id FROM key_lead_assignment_rotation_state WHERE singleton IS TRUE'
  );
  assert.equal(cursorAfterExplicit.rows[0].last_assignee_id, cursorBeforeExplicit.rows[0].last_assignee_id,
    'explicit manager selection does not advance the shared allocator cursor');
  const provisional = await client.query(
    'SELECT phone,email FROM key_contacts WHERE id=$1',
    [collision.contactId]
  );
  assert.deepEqual(provisional.rows[0], { phone: '', email: '' },
    'new manual contacts leave legacy globally-unique identity columns empty');
  const audit = await client.query(
    "SELECT count(*)::int AS n, string_agg(after_state::text, '') AS states FROM key_audit_events WHERE event_type='lead.created.manual' AND entity_type='lead' AND entity_id=ANY($1::uuid[])",
    [[created.leadId, collision.leadId]]
  );
  assert.equal(audit.rows[0].n, 2, 'each manual lead creation appends one audit event');
  assert.ok(!audit.rows[0].states.includes(command.contact.phone), 'audit state must not contain raw phone PII');
  assert.ok(!audit.rows[0].states.includes(command.contact.email), 'audit state must not contain raw email PII');

  await client.query("CREATE FUNCTION key_test_fail_contact_review_candidate() RETURNS trigger LANGUAGE plpgsql AS $function$ BEGIN RAISE EXCEPTION 'synthetic_contact_review_failure'; END $function$");
  await client.query('CREATE TRIGGER key_test_fail_contact_review_candidate BEFORE INSERT ON key_contact_identity_review_candidates FOR EACH ROW EXECUTE FUNCTION key_test_fail_contact_review_candidate()');
  const failedReviewRequest = 'manual-review-rollback-' + randomUUID();
  const failedReviewPhone = '7' + phoneDigits;
  const failedReviewEmail = 'failed-review-' + randomUUID() + '@example.test';
  await assert.rejects(repository.createLead({
    ...command,
    requestId: failedReviewRequest,
    contact: { name: 'Failed Review Contact', phone: failedReviewPhone, email: failedReviewEmail }
  }), /synthetic_contact_review_failure/);
  await client.query('DROP TRIGGER key_test_fail_contact_review_candidate ON key_contact_identity_review_candidates');
  await client.query('DROP FUNCTION key_test_fail_contact_review_candidate()');
  const failedReviewContact = await client.query("SELECT count(*)::int AS n FROM key_contacts WHERE name='Failed Review Contact'");
  const failedReviewPoints = await client.query('SELECT count(*)::int AS n FROM key_contact_points WHERE display_value=ANY($1::text[])', [[failedReviewPhone, failedReviewEmail]]);
  const failedReviewLead = await client.query("SELECT count(*)::int AS n FROM key_leads WHERE provider='manual' AND submission_id=$1", [failedReviewRequest]);
  assert.equal(failedReviewContact.rows[0].n, 0, 'review failure rolls back the provisional contact');
  assert.equal(failedReviewPoints.rows[0].n, 0, 'review failure rolls back contact points');
  assert.equal(failedReviewLead.rows[0].n, 0, 'review failure rolls back the lead');
  
  await client.query("CREATE FUNCTION key_test_fail_manual_lead_audit() RETURNS trigger LANGUAGE plpgsql AS $function$ BEGIN IF NEW.event_type = 'lead.created.manual' THEN RAISE EXCEPTION 'synthetic_manual_lead_audit_failure'; END IF; RETURN NEW; END $function$");
  await client.query('CREATE TRIGGER key_test_fail_manual_lead_audit BEFORE INSERT ON key_audit_events FOR EACH ROW EXECUTE FUNCTION key_test_fail_manual_lead_audit()');
  const rollbackRequest = 'manual-rollback-' + randomUUID();
  const rollbackEmail = 'manual-rollback-' + randomUUID() + '@example.test';
  const rollbackPhone = '+7 ' + ('9' + String(Math.floor(100000000 + Math.random() * 900000000)));
  await assert.rejects(repository.createLead({
    principal, requestId: rollbackRequest,
    requestType: 'purchase',
    contact: { name: 'Rollback Contact', phone: rollbackPhone, email: rollbackEmail },
    source: 'Manual'
  }), /synthetic_manual_lead_audit_failure/);
  await client.query('DROP TRIGGER key_test_fail_manual_lead_audit ON key_audit_events');
  await client.query('DROP FUNCTION key_test_fail_manual_lead_audit()');
  const rollbackContact = await client.query('SELECT count(*)::int AS n FROM key_contacts WHERE name=$1', ['Rollback Contact']);
  const rollbackPoints = await client.query('SELECT count(*)::int AS n FROM key_contact_points WHERE display_value=ANY($1::text[])', [[rollbackPhone, rollbackEmail]]);
  const rollbackLead = await client.query("SELECT count(*)::int AS n FROM key_leads WHERE provider='manual' AND submission_id=$1", [rollbackRequest]);
  assert.equal(rollbackContact.rows[0].n, 0, 'provisional contact insert must roll back with failed audit');
  assert.equal(rollbackPoints.rows[0].n, 0, 'contact points must roll back with failed audit');
  assert.equal(rollbackLead.rows[0].n, 0, 'lead insert must roll back with failed audit');
}

async function assertLeadAssignmentAtomicity() {
  const contact = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('Assignment Acceptance Contact', '+7 999 333-44-55', 'assignment-acceptance@example.test')
     RETURNING id`
  );
  const users = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ($1,'Assignment Manager A','manager'),
            ($2,'Assignment Manager B','manager'),
            ($3,'Assignment Agent A','agent'),
            ($4,'Assignment Agent B','agent'),
            ($5,'Assignment Agent C','agent'),
            ($6,'Assignment Operations','operations')
     RETURNING id, email`,
    [
      `assignment-manager-a-${randomUUID()}@example.test`,
      `assignment-manager-b-${randomUUID()}@example.test`,
      `assignment-agent-a-${randomUUID()}@example.test`,
      `assignment-agent-b-${randomUUID()}@example.test`,
      `assignment-agent-c-${randomUUID()}@example.test`,
      `assignment-ops-${randomUUID()}@example.test`
    ]
  );
  const user = suffix => users.rows.find(row => row.email.startsWith('assignment-' + suffix)).id;
  const managerA = user('manager-a-');
  const managerB = user('manager-b-');
  const agentA = user('agent-a-');
  const agentB = user('agent-b-');
  const agentC = user('agent-c-');
  const operations = user('ops-');
  const contactId = contact.rows[0].id;
  const makeLead = async provider => {
    const result = await client.query(
      `INSERT INTO key_leads
         (lead_id, contact_id, provider, submission_id, received_at, responsible_id)
       VALUES ($1,$2,$3,$4,now(),'legacy-value-must-remain')
       RETURNING lead_id`,
      [randomUUID(), contactId, provider, randomUUID()]
    );
    return result.rows[0].lead_id;
  };
  const makeTask = async (leadId, assignedTo, suffix) => {
    const interaction = await client.query(
      `INSERT INTO key_interactions
         (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
       VALUES ($1,$2,$3,$4,'phone','outbound',now()) RETURNING id`,
      [contactId, leadId, assignedTo, 'assignment-fixture-' + suffix + '-' + randomUUID()]
    );
    const task = await client.query(
      `INSERT INTO key_tasks
         (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
       VALUES ($1,$2,$3,$4,$5,$5,now() + interval '1 day') RETURNING id`,
      [contactId, leadId, interaction.rows[0].id, 'Assignment task ' + suffix, assignedTo]
    );
    return task.rows[0].id;
  };
  const policy = {
    // Explicit test fixture mirrors the owner-approved Issue #48 Option A:
    // recipients must be active agents in authoritative key_users rows.
    authorize: async ({ actor, action }) =>
      actor.active === true && actor.role === 'manager' &&
      ['lead.assign', 'lead.reassign'].includes(action),
    isEligibleTaskRecipient: async ({ recipient }) =>
      recipient.active === true && recipient.role === 'agent'
  };
  const repository = createLeadAssignmentRepository(scopedPool(freshSchema), policy);
  const managerPrincipal = userId => ({ userId, role: 'manager', active: true, authMethod: 'server-session', sessionIdHash: 'b'.repeat(64) });

  // Initial assignment, exact replay, changed-payload conflict and same-agent no-op.
  const leadId = await makeLead('assignment-initial');
  const initialPreview = await repository.previewLeadReassignment(managerPrincipal(managerA), leadId);
  assert.equal(initialPreview.currentAssigneeId, null, 'unassigned lead preview must use the initial-assignment path');
  assert.equal(initialPreview.leadVersion, 1);
  assert.deepEqual(initialPreview.tasks, []);
  const initialCommand = {
    leadId, targetAgentId: agentA, expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1, requestId: 'assignment-initial-command'
  };
  const initial = await repository.assignLead(managerPrincipal(managerA), initialCommand);
  assert.equal(initial.assigneeId, agentA);
  assert.equal(initial.leadVersion, 2);
  const legacy = await client.query('SELECT responsible_id FROM key_leads WHERE lead_id=$1', [leadId]);
  assert.equal(legacy.rows[0].responsible_id, 'legacy-value-must-remain');
  const replay = await repository.assignLead(managerPrincipal(managerA), initialCommand);
  assert.equal(replay.duplicate, true);
  assert.equal(replay.assigneeId, agentA);
  await assert.rejects(
    repository.assignLead(managerPrincipal(managerA), { ...initialCommand, targetAgentId: agentB }),
    error => error?.code === 'KEY_ASSIGNMENT_IDEMPOTENCY_CONFLICT'
  );
  const auditBeforeNoop = await client.query('SELECT count(*)::int AS n FROM key_audit_events WHERE entity_id=$1', [leadId]);
  const noop = await repository.assignLead(managerPrincipal(managerA), {
    leadId, targetAgentId: agentA, expectedCurrentAssigneeId: agentA,
    expectedLeadVersion: 2, requestId: 'assignment-same-agent-noop'
  });
  assert.equal(noop.noOp, true);
  const auditAfterNoop = await client.query('SELECT count(*)::int AS n FROM key_audit_events WHERE entity_id=$1', [leadId]);
  const historyAfterNoop = await client.query('SELECT count(*)::int AS n FROM key_lead_assignments WHERE lead_id=$1', [leadId]);
  assert.equal(auditAfterNoop.rows[0].n, auditBeforeNoop.rows[0].n, 'same-agent no-op must not add audit');
  assert.equal(historyAfterNoop.rows[0].n, 1, 'same-agent no-op must not add business history');

  // Exact open-task set, scoped preview, explicit per-task choices and unchanged-task no-op.
  const taskA = await makeTask(leadId, agentA, 'open-a');
  const taskB = await makeTask(leadId, agentB, 'open-b');
  const completedTask = await makeTask(leadId, agentA, 'completed');
  await client.query(`UPDATE key_tasks SET status='completed' WHERE id=$1`, [completedTask]);
  const preview = await repository.previewLeadReassignment(managerPrincipal(managerA), leadId);
  assert.equal(preview.currentAssigneeId, agentA);
  assert.equal(preview.leadVersion, 2);
  assert.equal(preview.tasks.length, 2, 'preview contains open tasks only');
  assert.ok(preview.tasks.every(task =>
    Object.keys(task).sort().join(',') === 'assignedTo,dueAt,priority,taskId,taskVersion'
  ), 'preview must omit title, description, notes and contact data');
  const rows = await client.query(
    `SELECT id, assigned_to, assignment_version FROM key_tasks
     WHERE lead_id=$1 AND status='open' ORDER BY id`,
    [leadId]
  );
  const handoffs = rows.rows.map(task => ({
    taskId: task.id,
    expectedAssigneeId: task.assigned_to,
    expectedVersion: Number(task.assignment_version),
    newAssigneeId: task.id === taskA ? agentB : task.assigned_to
  }));
  const reassigned = await repository.assignLead(managerPrincipal(managerA), {
    leadId, targetAgentId: agentB, expectedCurrentAssigneeId: agentA,
    expectedLeadVersion: 2, requestId: 'assignment-reassign-command',
    reason: 'Coverage handoff', taskHandoffs: handoffs
  });
  assert.equal(reassigned.assigneeId, agentB);
  assert.equal(reassigned.leadVersion, 3);
  assert.deepEqual(reassigned.changedTaskIds, [taskA]);
  const taskAState = await client.query('SELECT assigned_to, assignment_version FROM key_tasks WHERE id=$1', [taskA]);
  const taskBState = await client.query('SELECT assigned_to, assignment_version FROM key_tasks WHERE id=$1', [taskB]);
  assert.equal(taskAState.rows[0].assigned_to, agentB);
  assert.equal(Number(taskAState.rows[0].assignment_version), 2);
  assert.equal(taskBState.rows[0].assigned_to, agentB);
  assert.equal(Number(taskBState.rows[0].assignment_version), 1, 'unchanged task must not increment version');
  const taskHistory = await client.query('SELECT count(*)::int AS n FROM key_task_assignments WHERE lead_id=$1', [leadId]);
  assert.equal(taskHistory.rows[0].n, 1);
  const assignmentAudit = await client.query(
    `SELECT event_type FROM key_audit_events
     WHERE request_id='assignment-reassign-command' ORDER BY event_type`
  );
  assert.deepEqual(assignmentAudit.rows.map(row => row.event_type), ['lead.reassigned', 'task.reassigned']);

  // Stale/incomplete open-task map and ineligible recipients reject without partial changes.
  await assert.rejects(repository.assignLead(managerPrincipal(managerA), {
    leadId, targetAgentId: agentA, expectedCurrentAssigneeId: agentB,
    expectedLeadVersion: 3, requestId: 'assignment-missing-task-map',
    reason: 'Coverage change', taskHandoffs: []
  }), error => error?.code === 'KEY_ASSIGNMENT_OPEN_TASK_SET_CHANGED');
  const currentOpen = await client.query(
    `SELECT id, assigned_to, assignment_version FROM key_tasks
     WHERE lead_id=$1 AND status='open' ORDER BY id`,
    [leadId]
  );
  await assert.rejects(repository.assignLead(managerPrincipal(managerA), {
    leadId, targetAgentId: agentA, expectedCurrentAssigneeId: agentB,
    expectedLeadVersion: 3, requestId: 'assignment-ineligible-recipient',
    reason: 'Coverage change',
    taskHandoffs: currentOpen.rows.map(task => ({
      taskId: task.id, expectedAssigneeId: task.assigned_to,
      expectedVersion: Number(task.assignment_version), newAssigneeId: operations
    }))
  }), error => error?.code === 'KEY_ASSIGNMENT_TASK_RECIPIENT_NOT_ELIGIBLE');
  const afterDenied = await client.query(
    'SELECT responsible_user_id, assignment_version FROM key_leads WHERE lead_id=$1',
    [leadId]
  );
  assert.equal(afterDenied.rows[0].responsible_user_id, agentB);
  assert.equal(Number(afterDenied.rows[0].assignment_version), 3);

  // Recipient role is locked/re-read: if a role change wins first, the handoff rejects.
  const roleRaceLead = await makeLead('assignment-role-race');
  await repository.assignLead(managerPrincipal(managerA), {
    leadId: roleRaceLead, targetAgentId: agentB, expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1, requestId: 'assignment-role-race-initial'
  });
  const roleRaceTask = await makeTask(roleRaceLead, agentB, 'role-race');
  const roleChange = await concurrentPool.connect();
  let roleChangeOpen = false;
  try {
    await roleChange.query(`SET search_path TO "${freshSchema}", public`);
    await roleChange.query('BEGIN');
    roleChangeOpen = true;
    await roleChange.query('SELECT id FROM key_users WHERE id=$1 FOR UPDATE', [agentC]);
    await roleChange.query(`UPDATE key_users SET role='operations' WHERE id=$1`, [agentC]);
    const attempt = repository.assignLead(managerPrincipal(managerA), {
      leadId: roleRaceLead, targetAgentId: agentA, expectedCurrentAssigneeId: agentB,
      expectedLeadVersion: 2, requestId: 'assignment-role-race-reassign',
      reason: 'Coverage change',
      taskHandoffs: [{
        taskId: roleRaceTask, expectedAssigneeId: agentB,
        expectedVersion: 1, newAssigneeId: agentC
      }]
    });
    let waiting = false;
    for (let i = 0; i < 200; i++) {
      const state = await client.query(
        `SELECT 1 FROM pg_stat_activity
         WHERE application_name='key-os-postgres-concurrency-tests'
           AND wait_event_type='Lock'
           AND query ILIKE '%FROM key_users%'
           AND query ILIKE '%FOR SHARE%'
         LIMIT 1`
      );
      if (state.rowCount) { waiting = true; break; }
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(waiting, true, 'assignment must wait on recipient user row');
    await roleChange.query('COMMIT');
    roleChangeOpen = false;
    await assert.rejects(attempt,
      error => error?.code === 'KEY_ASSIGNMENT_TASK_RECIPIENT_NOT_ELIGIBLE');
  } finally {
    if (roleChangeOpen) await roleChange.query('ROLLBACK').catch(() => {});
    roleChange.release();
  }
  await client.query(`UPDATE key_users SET role='agent' WHERE id=$1`, [agentC]);
  const roleRaceState = await client.query(
    `SELECT l.responsible_user_id, t.assigned_to
     FROM key_leads l JOIN key_tasks t ON t.lead_id=l.lead_id
     WHERE l.lead_id=$1 AND t.id=$2`,
    [roleRaceLead, roleRaceTask]
  );
  assert.equal(roleRaceState.rows[0].responsible_user_id, agentB);
  assert.equal(roleRaceState.rows[0].assigned_to, agentB);

  // A task-audit failure rolls back lead, task, histories and audit as one unit.
  const rollbackLead = await makeLead('assignment-rollback');
  await repository.assignLead(managerPrincipal(managerA), {
    leadId: rollbackLead, targetAgentId: agentA, expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1, requestId: 'assignment-rollback-initial'
  });
  const rollbackTask = await makeTask(rollbackLead, agentA, 'rollback');
  await client.query(`
    CREATE FUNCTION key_test_fail_task_assignment_audit() RETURNS trigger LANGUAGE plpgsql AS $body$
    BEGIN
      IF NEW.event_type='task.reassigned' THEN RAISE EXCEPTION 'synthetic_task_assignment_audit_failure'; END IF;
      RETURN NEW;
    END; $body$;
    CREATE TRIGGER key_test_fail_task_assignment_audit BEFORE INSERT ON key_audit_events
    FOR EACH ROW EXECUTE FUNCTION key_test_fail_task_assignment_audit()
  `);
  await assert.rejects(repository.assignLead(managerPrincipal(managerA), {
    leadId: rollbackLead, targetAgentId: agentB, expectedCurrentAssigneeId: agentA,
    expectedLeadVersion: 2, requestId: 'assignment-audit-rollback',
    reason: 'Coverage change',
    taskHandoffs: [{
      taskId: rollbackTask, expectedAssigneeId: agentA,
      expectedVersion: 1, newAssigneeId: agentB
    }]
  }), /synthetic_task_assignment_audit_failure/);
  await client.query('DROP TRIGGER key_test_fail_task_assignment_audit ON key_audit_events');
  await client.query('DROP FUNCTION key_test_fail_task_assignment_audit()');
  const rollbackState = await client.query(
    'SELECT responsible_user_id, assignment_version FROM key_leads WHERE lead_id=$1',
    [rollbackLead]
  );
  assert.equal(rollbackState.rows[0].responsible_user_id, agentA);
  assert.equal(Number(rollbackState.rows[0].assignment_version), 2);
  const rollbackTaskState = await client.query(
    'SELECT assigned_to, assignment_version FROM key_tasks WHERE id=$1', [rollbackTask]
  );
  assert.equal(rollbackTaskState.rows[0].assigned_to, agentA);
  assert.equal(Number(rollbackTaskState.rows[0].assignment_version), 1);
  const rollbackHistory = await client.query(
    'SELECT count(*)::int AS n FROM key_task_assignments WHERE task_id=$1', [rollbackTask]
  );
  assert.equal(rollbackHistory.rows[0].n, 0);
  const rollbackAudit = await client.query(
    `SELECT count(*)::int AS n FROM key_audit_events WHERE request_id='assignment-audit-rollback'`
  );
  assert.equal(rollbackAudit.rows[0].n, 0);

  // Concurrent managers cannot both win the same expected lead version.
  const raceLead = await makeLead('assignment-manager-race');
  const contenders = await Promise.allSettled([
    repository.assignLead(managerPrincipal(managerA), {
      leadId: raceLead, targetAgentId: agentA, expectedCurrentAssigneeId: null,
      expectedLeadVersion: 1, requestId: 'assignment-manager-race-a'
    }),
    repository.assignLead(managerPrincipal(managerB), {
      leadId: raceLead, targetAgentId: agentB, expectedCurrentAssigneeId: null,
      expectedLeadVersion: 1, requestId: 'assignment-manager-race-b'
    })
  ]);
  assert.equal(contenders.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(contenders.filter(result => result.status === 'rejected').length, 1);
  const raceHistory = await client.query(
    'SELECT count(*)::int AS n FROM key_lead_assignments WHERE lead_id=$1', [raceLead]
  );
  assert.equal(raceHistory.rows[0].n, 1);


  // Cross-command race A: task status wins its row lock before handoff.
  const statusWinsLead = await makeLead('assignment-status-wins');
  await repository.assignLead(managerPrincipal(managerA), {
    leadId: statusWinsLead, targetAgentId: agentA, expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1, requestId: 'assignment-status-wins-initial'
  });
  const statusWinsTask = await makeTask(statusWinsLead, agentA, 'status-wins');
  const taskStatusRepository = createTaskScopeRepository(scopedPool(freshSchema), {
    statusMutationPolicy: 'task_assignee',
    statusTransitionPolicy: async () => true
  });
  const statusBarrier = await concurrentPool.connect();
  let statusBarrierHeld = false;
  let statusTriggerInstalled = false;
  let statusPromise;
  let handoffAfterStatusPromise;
  try {
    await statusBarrier.query(`SET search_path TO "${freshSchema}", public`);
    await statusBarrier.query('SELECT pg_advisory_lock(842177::bigint)');
    statusBarrierHeld = true;
    await client.query(`
      CREATE FUNCTION key_test_pause_task_status() RETURNS trigger LANGUAGE plpgsql AS $body$
      BEGIN
        IF OLD.status IS DISTINCT FROM NEW.status THEN
          PERFORM pg_advisory_xact_lock(842177::bigint);
        END IF;
        RETURN NEW;
      END; $body$;
      CREATE TRIGGER key_test_pause_task_status BEFORE UPDATE ON key_tasks
      FOR EACH ROW EXECUTE FUNCTION key_test_pause_task_status()
    `);
    statusTriggerInstalled = true;
    statusPromise = taskStatusRepository.updateAssignedTaskStatus(
      { userId: agentA, role: 'agent', active: true },
      statusWinsTask, 'completed', { requestId: 'assignment-status-wins-status' }
    );
    let statusWaiting = false;
    for (let i = 0; i < 200; i++) {
      const state = await client.query(`SELECT 1 FROM pg_stat_activity
        WHERE application_name='key-os-postgres-concurrency-tests'
          AND wait_event_type='Lock' AND query ILIKE '%UPDATE key_tasks%'
        LIMIT 1`);
      if (state.rowCount) { statusWaiting = true; break; }
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(statusWaiting, true, 'status transaction must hold task row and wait at test barrier');
    handoffAfterStatusPromise = repository.assignLead(managerPrincipal(managerA), {
      leadId: statusWinsLead, targetAgentId: agentB, expectedCurrentAssigneeId: agentA,
      expectedLeadVersion: 2, requestId: 'assignment-status-wins-handoff',
      reason: 'Coverage change',
      taskHandoffs: [{
        taskId: statusWinsTask, expectedAssigneeId: agentA,
        expectedVersion: 1, newAssigneeId: agentB
      }]
    });
    let handoffWaiting = false;
    for (let i = 0; i < 200; i++) {
      const state = await client.query(`SELECT 1 FROM pg_stat_activity
        WHERE application_name='key-os-postgres-concurrency-tests'
          AND wait_event_type='Lock'
          AND query ILIKE '%SELECT id, assigned_to, assignment_version%'
        LIMIT 1`);
      if (state.rowCount) { handoffWaiting = true; break; }
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(handoffWaiting, true, 'handoff must wait for the status transaction task lock');
    await statusBarrier.query('SELECT pg_advisory_unlock(842177::bigint)');
    statusBarrierHeld = false;
    const statusResult = await statusPromise;
    assert.equal(statusResult.status, 'completed');
    await assert.rejects(handoffAfterStatusPromise,
      error => error?.code === 'KEY_ASSIGNMENT_OPEN_TASK_SET_CHANGED');
    const statusWinsState = await client.query(`
      SELECT l.responsible_user_id, t.assigned_to, t.status, t.assignment_version
      FROM key_leads l JOIN key_tasks t ON t.lead_id=l.lead_id
      WHERE l.lead_id=$1 AND t.id=$2
    `, [statusWinsLead, statusWinsTask]);
    assert.equal(statusWinsState.rows[0].responsible_user_id, agentA);
    assert.equal(statusWinsState.rows[0].assigned_to, agentA);
    assert.equal(statusWinsState.rows[0].status, 'completed');
    assert.equal(Number(statusWinsState.rows[0].assignment_version), 2);
  } finally {
    if (statusBarrierHeld) await statusBarrier.query('SELECT pg_advisory_unlock(842177::bigint)').catch(() => {});
    if (statusPromise) await Promise.allSettled([statusPromise]);
    if (handoffAfterStatusPromise) await Promise.allSettled([handoffAfterStatusPromise]);
    if (statusTriggerInstalled) {
      await client.query('DROP TRIGGER key_test_pause_task_status ON key_tasks').catch(() => {});
      await client.query('DROP FUNCTION key_test_pause_task_status()').catch(() => {});
    }
    statusBarrier.release();
  }

  // Cross-command race B: lead/task handoff wins the task row lock first.
  const handoffWinsLead = await makeLead('assignment-handoff-wins');
  await repository.assignLead(managerPrincipal(managerA), {
    leadId: handoffWinsLead, targetAgentId: agentA, expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1, requestId: 'assignment-handoff-wins-initial'
  });
  const handoffWinsTask = await makeTask(handoffWinsLead, agentA, 'handoff-wins');
  const handoffBarrier = await concurrentPool.connect();
  let handoffBarrierHeld = false;
  let handoffTriggerInstalled = false;
  let handoffPromise;
  let formerOwnerStatusPromise;
  try {
    await handoffBarrier.query(`SET search_path TO "${freshSchema}", public`);
    await handoffBarrier.query('SELECT pg_advisory_lock(842178::bigint)');
    handoffBarrierHeld = true;
    await client.query(`
      CREATE FUNCTION key_test_pause_task_handoff() RETURNS trigger LANGUAGE plpgsql AS $body$
      BEGIN
        PERFORM pg_advisory_xact_lock(842178::bigint);
        RETURN NEW;
      END; $body$;
      CREATE TRIGGER key_test_pause_task_handoff BEFORE INSERT ON key_task_assignments
      FOR EACH ROW EXECUTE FUNCTION key_test_pause_task_handoff()
    `);
    handoffTriggerInstalled = true;
    handoffPromise = repository.assignLead(managerPrincipal(managerA), {
      leadId: handoffWinsLead, targetAgentId: agentB, expectedCurrentAssigneeId: agentA,
      expectedLeadVersion: 2, requestId: 'assignment-handoff-wins-reassign',
      reason: 'Coverage change',
      taskHandoffs: [{
        taskId: handoffWinsTask, expectedAssigneeId: agentA,
        expectedVersion: 1, newAssigneeId: agentB
      }]
    });
    let handoffPaused = false;
    for (let i = 0; i < 200; i++) {
      const state = await client.query(`SELECT 1 FROM pg_stat_activity
        WHERE application_name='key-os-postgres-concurrency-tests'
          AND wait_event_type='Lock' AND query ILIKE '%INSERT INTO key_task_assignments%'
        LIMIT 1`);
      if (state.rowCount) { handoffPaused = true; break; }
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(handoffPaused, true, 'handoff must hold lead/task locks before its history insert barrier');
    formerOwnerStatusPromise = taskStatusRepository.updateAssignedTaskStatus(
      { userId: agentA, role: 'agent', active: true },
      handoffWinsTask, 'completed', { requestId: 'assignment-handoff-wins-old-owner-status' }
    );
    let formerOwnerWaiting = false;
    for (let i = 0; i < 200; i++) {
      const state = await client.query(`SELECT 1 FROM pg_stat_activity
        WHERE application_name='key-os-postgres-concurrency-tests'
          AND wait_event_type='Lock'
          AND query ILIKE '%SELECT t.id, t.contact_id, t.lead_id%'
          AND query ILIKE '%FOR UPDATE OF t%'
        LIMIT 1`);
      if (state.rowCount) { formerOwnerWaiting = true; break; }
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(formerOwnerWaiting, true, 'former owner status request must wait on handoff task lock');
    await handoffBarrier.query('SELECT pg_advisory_unlock(842178::bigint)');
    handoffBarrierHeld = false;
    const handoffResult = await handoffPromise;
    assert.equal(handoffResult.assigneeId, agentB);
    assert.deepEqual(handoffResult.changedTaskIds, [handoffWinsTask]);
    assert.equal(await formerOwnerStatusPromise, null,
      'former assignee must lose status mutation after handoff commits');
    const handoffWinsState = await client.query(`
      SELECT l.responsible_user_id, t.assigned_to, t.status, t.assignment_version
      FROM key_leads l JOIN key_tasks t ON t.lead_id=l.lead_id
      WHERE l.lead_id=$1 AND t.id=$2
    `, [handoffWinsLead, handoffWinsTask]);
    assert.equal(handoffWinsState.rows[0].responsible_user_id, agentB);
    assert.equal(handoffWinsState.rows[0].assigned_to, agentB);
    assert.equal(handoffWinsState.rows[0].status, 'open');
    assert.equal(Number(handoffWinsState.rows[0].assignment_version), 2);
  } finally {
    if (handoffBarrierHeld) await handoffBarrier.query('SELECT pg_advisory_unlock(842178::bigint)').catch(() => {});
    if (handoffPromise) await Promise.allSettled([handoffPromise]);
    if (formerOwnerStatusPromise) await Promise.allSettled([formerOwnerStatusPromise]);
    if (handoffTriggerInstalled) {
      await client.query('DROP TRIGGER key_test_pause_task_handoff ON key_task_assignments').catch(() => {});
      await client.query('DROP FUNCTION key_test_pause_task_handoff()').catch(() => {});
    }
    handoffBarrier.release();
  }

  // History tables enforce append-only semantics independently of repository code.
  const history = await client.query(
    'SELECT id FROM key_lead_assignments WHERE lead_id=$1 LIMIT 1', [leadId]
  );
  await assert.rejects(
    client.query('UPDATE key_lead_assignments SET reason=$2 WHERE id=$1', [history.rows[0].id, 'tampered']),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query('DELETE FROM key_lead_assignments WHERE id=$1', [history.rows[0].id]),
    error => error?.code === '55000'
  );
  console.log('PASS: transactional lead assignment, explicit task handoff, recipient policy, idempotency, concurrency, audit rollback and append-only history');
}


async function assertCrmHistoryIntegrityPreflightRollback() {
  await client.query(await sql('../sql/001_init.sql'));
  await client.query(await sql('../sql/003_crm_interactions_tasks.sql'));
  await client.query(await sql('../sql/009_relational_integrity_constraints.sql'));
  await client.query(await sql('../sql/017_lead_assignment.sql'));

  const contacts = await client.query(
    `INSERT INTO key_contacts (name, phone, email)
     VALUES ('History Preflight A', '+7 999 103-10-01', 'history-preflight-a@example.test'),
            ('History Preflight B', '+7 999 103-10-02', 'history-preflight-b@example.test')
     RETURNING id`
  );
  const users = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ('history-preflight-a@example.test','History A','agent'),
            ('history-preflight-b@example.test','History B','agent')
     RETURNING id`
  );
  const leadA = randomUUID();
  const leadB = randomUUID();
  await client.query(
    `INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at)
     VALUES ($1,$2,'history-preflight','lead-a',now()),($3,$4,'history-preflight','lead-b',now())`,
    [leadA, contacts.rows[0].id, leadB, contacts.rows[1].id]
  );
  const interaction = await client.query(
    `INSERT INTO key_interactions
       (contact_id, lead_id, actor_id, idempotency_key, channel, direction, occurred_at)
     VALUES ($1,$2,$3,'history-preflight-interaction','phone','outbound',now()) RETURNING id`,
    [contacts.rows[0].id, leadA, users.rows[0].id]
  );
  const task = await client.query(
    `INSERT INTO key_tasks
       (contact_id, lead_id, interaction_id, title, assigned_to, created_by, due_at)
     VALUES ($1,$2,$3,'History preflight task',$4,$4,now()+interval '1 hour') RETURNING id`,
    [contacts.rows[0].id, leadA, interaction.rows[0].id, users.rows[0].id]
  );
  await client.query(
    `INSERT INTO key_task_assignments
       (task_id, lead_id, previous_assignee_id, new_assignee_id, actor_id, request_id)
     VALUES ($1,$2,$3,$4,$3,'history-preflight-invalid')`,
    [task.rows[0].id, leadB, users.rows[0].id, users.rows[1].id]
  );

  const preflight = await client.query(await sql('../sql/020_crm_history_integrity_preflight.sql'));
  assert.equal(preflight.rowCount, 1);
  assert.equal(preflight.rows[0].issue_code, 'task_assignment_lead_mismatch');
  assert.equal(preflight.rows[0].record_id != null, true);
  assert.equal(preflight.rows[0].related_id, task.rows[0].id);

  await assert.rejects(
    client.query(await sql('../sql/020_crm_history_integrity.sql')),
    error => /task assignment history preflight failed/.test(error?.message || '')
  );
  await client.query('ROLLBACK');
  const preserved = await client.query(
    `SELECT a.id, a.task_id, a.lead_id, t.lead_id AS actual_task_lead
     FROM key_task_assignments a JOIN key_tasks t ON t.id=a.task_id
     WHERE a.task_id=$1`,
    [task.rows[0].id]
  );
  assert.equal(preserved.rowCount, 1, 'failed migration must preserve the mismatched source history row');
  assert.equal(preserved.rows[0].lead_id, leadB);
  assert.equal(preserved.rows[0].actual_task_lead, leadA);
  const constraint = await client.query(
    `SELECT 1 FROM pg_constraint
     WHERE conname='key_task_assignments_task_lead_fk'
       AND connamespace=current_schema()::regnamespace`
  );
  assert.equal(constraint.rowCount, 0,
    'failed migration must not leave a partially installed history constraint');
}


async function assertInboundRoundRobinAssignment() {
  const priorAgents = await client.query(
    `UPDATE key_users SET active=false WHERE role='agent' AND active IS TRUE RETURNING id`
  );
  const userValues = [
    ...Array.from({ length: 10 }, (_, i) => `round-robin-agent-${i + 1}-${randomUUID()}@example.test`),
    `round-robin-manager-${randomUUID()}@example.test`,
    `round-robin-admin-${randomUUID()}@example.test`,
    `round-robin-ops-${randomUUID()}@example.test`
  ];
  const userValueSql = Array.from({ length: 10 }, (_, i) =>
    `($${i + 1},'Round Robin Agent ${i + 1}','agent')`
  ).concat([
    "($11,'Round Robin Manager','manager')",
    "($12,'Round Robin Admin','admin')",
    "($13,'Round Robin Operations','operations')"
  ]).join(',');
  const createdUsers = await client.query(
    `INSERT INTO key_users (email, display_name, role)
     VALUES ${userValueSql}
     RETURNING id, role, email`,
    userValues
  );
  const agents = createdUsers.rows.filter(row => row.role === 'agent').map(row => row.id).sort();
  const managerId = createdUsers.rows.find(row => row.role === 'manager').id;
  const managerPrincipal = { userId: managerId, role: 'manager', active: true, authMethod: 'server-session', sessionIdHash: 'c'.repeat(64) };
  const allocator = await client.query(
    `UPDATE key_lead_assignment_rotation_state
     SET last_assignee_id=NULL, updated_at=now()
     WHERE singleton IS TRUE`
  );
  assert.equal(allocator.rowCount, 1, 'migration 034 installs one allocator state row');

  const repository = createLeadRepository(scopedPool(freshSchema));
  const manualRepository = createManualLeadRepository(scopedPool(freshSchema));
  const makeInbound = (provider, suffix, overrides = {}) => ({
    leadId: randomUUID(),
    provider,
    submissionId: suffix,
    externalLeadId: '',
    receivedAt: new Date().toISOString(),
    contact: {
      name: 'Round Robin ' + suffix,
      phone: '+7 999 ' + randomUUID().replaceAll('-', '').slice(0, 7),
      email: 'round-robin-' + randomUUID() + '@example.test'
    },
    source: 'synthetic',
    channel: 'test',
    utm: { source: '', medium: '', campaign: '', content: '', term: '', yclid: '', landingPage: '' },
    hasPaidAttribution: false,
    property: '',
    interestType: '',
    interest: '',
    status: 'new',
    ...overrides
  });

  // Ten sequential new submissions consume one turn each in stable UUID order.
  const sequential = [];
  for (let i = 0; i < agents.length; i++) {
    const input = makeInbound('round-robin-sequential', 'seq-' + i);
    await repository.acceptLead(input);
    const row = await client.query(
      `SELECT responsible_user_id, assignment_version
       FROM key_leads WHERE lead_id=$1`,
      [input.leadId]
    );
    assert.equal(row.rows[0].responsible_user_id, agents[i], 'each sequential lead goes to the next active agent');
    assert.equal(Number(row.rows[0].assignment_version), 2);
    sequential.push(input.leadId);
  }
  const systemHistory = await client.query(
    `SELECT count(*)::int AS n
     FROM key_lead_assignments
     WHERE lead_id=ANY($1::uuid[]) AND actor_type='system.automation'
       AND actor_id IS NULL AND previous_assignee_id IS NULL`,
    [sequential]
  );
  assert.equal(systemHistory.rows[0].n, 10, 'every automatic assignment has a minimized system history row');

  // A manual manager-created lead consumes the next turn in the same allocator as provider ingress.
  const manualLead = await manualRepository.createLead({
    principal: managerPrincipal, requestId: 'round-robin-manual-' + randomUUID(), requestType: 'purchase',
    contact: { name: 'Round Robin Manual', phone: '+7 9' + String(Math.floor(100000000 + Math.random() * 900000000)), email: 'round-robin-manual-' + randomUUID() + '@example.test' },
    source: 'Manual', channel: 'phone', interest: 'Synthetic manual inquiry'
  });
  const manualAssignment = await client.query(
    'SELECT responsible_user_id,assignment_version FROM key_leads WHERE lead_id=$1', [manualLead.leadId]
  );
  assert.equal(manualAssignment.rows[0].responsible_user_id, agents[0],
    'manual intake shares the same cursor after ten provider leads and wraps to the first agent');
  assert.equal(Number(manualAssignment.rows[0].assignment_version), 2);

  // Ten concurrent submissions serialize through the same allocator and yield one turn per agent.
  const concurrentInputs = Array.from({ length: 10 }, (_, i) =>
    makeInbound('round-robin-concurrent', 'concurrent-' + i)
  );
  await Promise.all(concurrentInputs.map(input => repository.acceptLead(input)));
  const concurrentRows = await client.query(
    `SELECT responsible_user_id, count(*)::int AS n
     FROM key_leads
     WHERE lead_id=ANY($1::uuid[])
     GROUP BY responsible_user_id
     ORDER BY responsible_user_id`,
    [concurrentInputs.map(input => input.leadId)]
  );
  assert.deepEqual(
    concurrentRows.rows.map(row => [row.responsible_user_id, row.n]),
    agents.map(id => [id, 1]),
    'concurrent submissions must preserve fair round-robin turn counts'
  );

  // A manager reassignment changes lead ownership but never rewinds/advances the allocator.
  const managerRepository = createLeadAssignmentRepository(scopedPool(freshSchema), {
    authorize: async ({ actor, action }) => actor.active === true &&
      actor.role === 'manager' && ['lead.assign', 'lead.reassign'].includes(action),
    isEligibleTaskRecipient: async ({ recipient }) => recipient.active === true && recipient.role === 'agent'
  });
  const cursorBeforeReassignment = await client.query(
    `SELECT last_assignee_id FROM key_lead_assignment_rotation_state WHERE singleton IS TRUE`
  );
  await managerRepository.assignLead(managerPrincipal, {
    leadId: sequential[0],
    targetAgentId: agents[1],
    expectedCurrentAssigneeId: agents[0],
    expectedLeadVersion: 2,
    requestId: 'round-robin-manager-reassignment',
    reason: 'Manager coverage change',
    taskHandoffs: []
  });
  const cursorAfterReassignment = await client.query(
    `SELECT last_assignee_id FROM key_lead_assignment_rotation_state WHERE singleton IS TRUE`
  );
  assert.equal(cursorAfterReassignment.rows[0].last_assignee_id,
    cursorBeforeReassignment.rows[0].last_assignee_id,
    'manager reassignment must not change the rotation cursor');

  // With no active agents, accept the lead but do not change the cursor or fabricate a recipient.
  await client.query(`UPDATE key_users SET active=false WHERE id=ANY($1::uuid[])`, [agents]);
  const noAgentInput = makeInbound('round-robin-no-agent', 'none');
  await repository.acceptLead(noAgentInput);
  const noAgentManual = await manualRepository.createLead({
    principal: managerPrincipal, requestId: 'round-robin-manual-no-agent-' + randomUUID(), requestType: 'purchase',
    contact: { name: 'Round Robin Manual No Agent', phone: '+7 9' + String(Math.floor(100000000 + Math.random() * 900000000)), email: 'round-robin-manual-no-agent-' + randomUUID() + '@example.test' },
    source: 'Manual', channel: 'phone', interest: 'Synthetic manual inquiry'
  });
  const noAgentState = await client.query(
    `SELECT responsible_user_id FROM key_leads WHERE lead_id=$1`, [noAgentInput.leadId]
  );
  const cursorAfterNoAgent = await client.query(
    `SELECT last_assignee_id FROM key_lead_assignment_rotation_state WHERE singleton IS TRUE`
  );
  assert.equal(noAgentState.rows[0].responsible_user_id, null);
  const noAgentManualState = await client.query(
    'SELECT responsible_user_id FROM key_leads WHERE lead_id=$1', [noAgentManual.leadId]
  );
  assert.equal(noAgentManualState.rows[0].responsible_user_id, null,
    'manual lead remains unassigned in manager queue when no active agent exists');
  assert.equal(cursorAfterNoAgent.rows[0].last_assignee_id,
    cursorBeforeReassignment.rows[0].last_assignee_id);

  await client.query(`UPDATE key_users SET active=true WHERE id=ANY($1::uuid[])`, [agents]);

  // Exact provider replay neither creates another lead nor consumes another turn.
  const replayInput = makeInbound('round-robin-replay', 'replay');
  await repository.acceptLead(replayInput);
  const afterFirstReplayDelivery = await client.query(
    `SELECT last_assignee_id FROM key_lead_assignment_rotation_state WHERE singleton IS TRUE`
  );
  await repository.acceptLead(replayInput);
  const afterSecondReplayDelivery = await client.query(
    `SELECT last_assignee_id FROM key_lead_assignment_rotation_state WHERE singleton IS TRUE`
  );
  assert.equal(afterSecondReplayDelivery.rows[0].last_assignee_id,
    afterFirstReplayDelivery.rows[0].last_assignee_id);
  const replayCounts = await client.query(
    `SELECT count(*)::int AS leads,
            (SELECT count(*)::int FROM key_lead_assignments WHERE lead_id=$1) AS assignments
     FROM key_leads WHERE provider=$2 AND submission_id=$3`,
    [replayInput.leadId, replayInput.provider, replayInput.submissionId]
  );
  assert.deepEqual(replayCounts.rows[0], { leads: 1, assignments: 1 });

  const changedReplay = {
    ...replayInput,
    contact: { ...replayInput.contact, name: 'Changed replay payload' }
  };
  await assert.rejects(repository.acceptLead(changedReplay),
    error => error?.code === 'KEY_PROVIDER_SUBMISSION_IDEMPOTENCY_CONFLICT');
  const afterChangedReplay = await client.query(
    `SELECT last_assignee_id FROM key_lead_assignment_rotation_state WHERE singleton IS TRUE`
  );
  assert.equal(afterChangedReplay.rows[0].last_assignee_id,
    afterSecondReplayDelivery.rows[0].last_assignee_id,
    'changed-payload conflict must not consume a turn');

  const assignedLeadIds = [
    ...sequential,
    ...concurrentInputs.map(input => input.leadId),
    replayInput.leadId,
    manualLead.leadId
  ];
  const forbiddenRecipients = await client.query(
    `SELECT count(*)::int AS n FROM key_leads
     WHERE lead_id=ANY($1::uuid[]) AND responsible_user_id=ANY($2::uuid[])`,
    [assignedLeadIds, [managerId,
      createdUsers.rows.find(row => row.role === 'admin').id,
      createdUsers.rows.find(row => row.role === 'operations').id]]
  );
  assert.equal(forbiddenRecipients.rows[0].n, 0,
    'manager, admin and operations users must never be round-robin recipients');
  const automationAudit = await client.query(
    `SELECT count(*)::int AS n
     FROM key_audit_events
     WHERE entity_id=ANY($1::uuid[]) AND actor_type='system.automation'
       AND actor_id IS NULL AND event_type='lead.assigned'
       AND entity_type='lead' AND request_id LIKE 'inbound:%'`,
    [assignedLeadIds]
  );
  assert.equal(automationAudit.rows[0].n, 22,
    'only successful automatic assignments append system.automation lead audit rows');

  await client.query(`UPDATE key_users SET active=true WHERE id=ANY($1::uuid[])`, [priorAgents.rows.map(row => row.id)]);
  console.log('PASS: shared provider/manual round-robin, ten-agent distribution, concurrency, explicit manager selection, manager override, no-agent fallback and idempotent replay');
}


try {
  acceptanceStage = 'initial_schema_and_migration_setup';
  await client.connect();
  const liveTarget = await assertLivePostgresTestTarget(client, {
    connectionString,
    allowDestructiveTests: process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS
  });
  console.log(`LIVE TARGET PASS: PostgreSQL 16; database=${liveTarget.database}; user=keyos_test; server address=${liveTarget.serverAddress}; client address=${liveTarget.clientAddress}; public schema has no objects.`);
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
  await client.query(await sql('../sql/012_finance_core.sql'));
  await client.query(await sql('../sql/012_finance_core.sql'));
  await client.query(await sql('../sql/013_employee_sessions.sql'));
  await client.query(await sql('../sql/013_employee_sessions.sql'));
  await client.query(await sql('../sql/014_employee_credentials.sql'));
  await client.query(await sql('../sql/014_employee_credentials.sql'));
  await client.query(await sql('../sql/015_argon2_phc_parameter_order.sql'));
  await client.query(await sql('../sql/015_argon2_phc_parameter_order.sql'));
  await client.query(await sql('../sql/016_login_rate_limit_buckets.sql'));
  await client.query(await sql('../sql/016_login_rate_limit_buckets.sql'));
  await client.query(await sql('../sql/017_lead_assignment.sql'));
  await client.query(await sql('../sql/017_lead_assignment.sql'));
  await client.query(await sql('../sql/018_employee_mfa_state.sql'));
  await client.query(await sql('../sql/018_employee_mfa_state.sql'));
  await client.query(await sql('../sql/019_employee_auth_challenges.sql'));
  await client.query(await sql('../sql/019_employee_auth_challenges.sql'));
  await client.query(await sql('../sql/020_crm_history_integrity.sql'));
  await client.query(await sql('../sql/020_crm_history_integrity.sql'));
  await client.query(await sql('../sql/021_background_job_queue.sql'));
  await client.query(await sql('../sql/022_lead_request_type_purchase.sql'));
  await client.query(await sql('../sql/023_real_estate_catalog.sql'));
  await client.query(await sql('../sql/024_buyer_matching.sql'));
  await client.query(await sql('../sql/025_buyer_matching_v2_requirement_metadata.sql'));
  acceptanceStage = 'buyer_matching_schema_and_idempotency';
  const buyerMatching = await assertBuyerMatchingV2Migration(client);
  const buyerMatchingSchema = await assertBuyerMatchingSchema(client);
  console.log('PASS: Buyer Matching schema and SQL/JS parity, source observations and shortlist availability guards', buyerMatchingSchema, buyerMatching);
  acceptanceStage = 'post_buyer_matching_migrations_and_acceptance';
  await client.query(await sql('../sql/026_lead_lifecycle_version.sql'));
  await client.query(await sql('../sql/027_employee_temporary_password_first_login.sql'));
  const legacyIdentityFixture = await client.query(
    `INSERT INTO key_contacts (name,phone,email)
     VALUES ('Identity Backfill Fixture','+7 (900) 444-55-66',' Identity.Backfill@Example.test ')
     RETURNING id`
  );
  await client.query(await sql('../sql/028_contact_identity_review.sql'));
  await client.query(await sql('../sql/029_system_bootstrap_audit_actor.sql'));
  await client.query(`SET search_path TO "${freshSchema}", public`);
  // Re-apply the idempotent catalogue prerequisite after helper assertions that
  // may switch the connection search_path; Stage 4 must target this isolated schema.
  await client.query(await sql('../sql/023_real_estate_catalog.sql'));
  const stage4Prerequisites = await client.query(
    "SELECT to_regclass('key_catalog_commands') AS commands,to_regclass('key_property_history') AS history"
  );
  assert.ok(stage4Prerequisites.rows[0].commands && stage4Prerequisites.rows[0].history,
    'Stage 4 catalogue and property-history tables must exist in the isolated schema');
  await client.query(await sql('../sql/030_stage4_audit_history_replay_retention.sql'));
  console.log('PASS: Stage 4 audit/history minimization and replay retention migration');
  await client.query(await sql('../sql/031_crm_audit_scoped_read_functions.sql'));
  console.log('PASS: scoped CRM audit readers and runtime view access revocation');
  await client.query(await sql('../sql/033_minimized_security_audit_events.sql'));
  console.log('PASS: minimized security audit append function');
  await client.query(await sql('../sql/034_inbound_lead_round_robin.sql'));
  await client.query(await sql('../sql/035_manual_lead_round_robin.sql'));
  acceptanceStage = 'calendar_migrations';
  await client.query(await sql('../sql/036_crm_calendar_events.sql'));
  await client.query(await sql('../sql/037_crm_showing_integrity.sql'));
  await client.query(await sql('../sql/038_calendar_event_properties.sql'));
  await client.query(await sql('../sql/039_calendar_event_command_idempotency.sql'));
  await client.query(await sql('../sql/040_canonical_booking_property_link.sql'));
  await client.query(await sql('../sql/041_deal_lifecycle_runtime.sql'));
  acceptanceStage = 'commission_basis_audit_allowlist_migration';
  await client.query(await sql('../sql/042_finance_commission_basis_audit_allowlist.sql'));
  console.log('PASS: commission basis confirmation audit allowlist migration');
  const calendarTables = await client.query("SELECT to_regclass('key_calendar_events') AS events,to_regclass('key_calendar_event_properties') AS properties,to_regclass('key_calendar_event_command_idempotency') AS commands");
  assert.ok(calendarTables.rows[0].events && calendarTables.rows[0].properties && calendarTables.rows[0].commands,
    'calendar event, property-link and idempotency tables must exist before browser acceptance');
  console.log('PASS: calendar/showing migrations and canonical booking property-link integrity');
  console.log('PASS: shared provider/manual round-robin allocator and system audit actor');
  const backfilledIdentity = await client.query(
    `SELECT kind,normalized_value,normalization_version
       FROM key_contact_points WHERE contact_id=$1 ORDER BY kind`,
    [legacyIdentityFixture.rows[0].id]
  );
  assert.deepEqual(backfilledIdentity.rows, [
    { kind: 'email', normalized_value: 'identity.backfill@example.test', normalization_version: 'email-v1' },
    { kind: 'phone', normalized_value: '9004445566', normalization_version: 'ru-v1' }
  ], 'migration backfills versioned points without changing source contact identity');
  const retainedIndexes = await client.query(
    `SELECT indexname FROM pg_indexes WHERE schemaname=current_schema()
      AND indexname IN ('key_contacts_phone_key_uq','key_contacts_email_uq') ORDER BY indexname`
  );
  assert.deepEqual(retainedIndexes.rows.map(row => row.indexname), ['key_contacts_email_uq','key_contacts_phone_key_uq'],
    'legacy unique indexes remain during staged cutover');
  console.log('PASS: contact identity migration backfills versioned points and retains legacy indexes');
  await assertPhoneUniqueness();
  await assertRussianPhoneNormalization();
  await assertManualLeadCreation();
  await assertLeadIdempotency();
  await assertConcurrentContactCreation();
  await assertConcurrentIdempotency();
  await assertIdentityConflictDoesNotMerge();
  await assertContactIdentityMergeUnmerge();
  await assertCrmInteractionTaskAtomicity();
  await assertCrmInteractionReassignmentRace();
  await assertCrmRelationalIntegrity();
  await assertContactScope();
  await assertLeadScopeIsolation();
  await assertTaskStatusAuditAtomicity();
  await assertAuditLedgerAppendOnly();
  const dealFixture = await assertCanonicalDealEntity(client, scopedPool(freshSchema));
  await assertFinanceCore(client, dealFixture);
  await assertAuthSessionStore(client, scopedPool(freshSchema));
  await assertEmployeeCredentialLifecycle(client, scopedPool(freshSchema));
  await assertEmployeeFirstLoginLifecycle(client, scopedPool(freshSchema));
  if (process.env.RUN_CHROMIUM_ACCEPTANCE === '1') {
    // Chromium acceptance covers manager assignment, agent interaction/follow-up, task completion, lead status close guard and manager reopen, workload aggregates and access denial.
    await assertEmployeeFirstLoginChromiumAcceptance(client, scopedPool(freshSchema), freshSchema);
  }
  await assertPostgresLoginRateLimiter(client, scopedPool(freshSchema));
  await assertEmployeeMfaState(client, scopedPool(freshSchema));
  await assertLeadAssignmentAtomicity();
  await assertInboundRoundRobinAssignment();
  await assertEventCoreHttpPostgresAcceptance({ pool: scopedPool(freshSchema) });
  console.log('PASS: fresh schema, phone uniqueness, idempotency, concurrent identity locks, conflict-safe matching, atomic manual lead/contact/audit creation, atomic CRM interaction/task, contact and lead scope isolation, audited task status, append-only audit ledger, canonical deal entity, transactional deal audit, and Finance invariants employee session lifecycle, employee credential lifecycle, employee first-login provisioning lifecycle and shared login rate limiting');

  await createSchema(bootstrapSchema);
  await client.query(await sql('../sql/001_init.sql'));
  await client.query(await sql('../sql/003_crm_interactions_tasks.sql'));
  await client.query(await sql('../sql/005_crm_audit_events.sql'));
  await client.query(await sql('../sql/006_audit_append_only.sql'));
  await client.query(await sql('../sql/013_employee_sessions.sql'));
  await client.query(await sql('../sql/014_employee_credentials.sql'));
  await client.query(await sql('../sql/018_employee_mfa_state.sql'));
  await client.query(await sql('../sql/019_employee_auth_challenges.sql'));
  await client.query(await sql('../sql/027_employee_temporary_password_first_login.sql'));
  await client.query(await sql('../sql/029_system_bootstrap_audit_actor.sql'));
  await assertFirstAdminBootstrap(client, scopedPool(bootstrapSchema, bootstrapPool));

  await createSchema(legacySchema);
  await assertForwardMigration();
  console.log('PASS: forward migration on legacy schema');

  await createSchema(duplicateSchema);
  await assertMigrationRollbackOnDuplicates();
  console.log('PASS: legacy duplicate-phone migration fails safely and preserves rows');

  await createSchema(phoneCollisionSchema);
  await assertRussianPhoneMigrationCollisionRollback();
  console.log('PASS: Russian phone normalization migration detects collisions and preserves rows');

  await createSchema(historyMismatchSchema);
  await assertCrmHistoryIntegrityPreflightRollback();
  console.log('PASS: CRM history-integrity preflight reports identifiers only and migration fails closed');

  await createSchema(relationalMismatchSchema);
  await client.query(await sql('../sql/001_init.sql'));
  await client.query(await sql('../sql/003_crm_interactions_tasks.sql'));
  await assertRelationalIntegrityPreflightRollback();
  console.log('PASS: relational-integrity preflight reports IDs only and migration fails closed without changing source rows');

  if (process.env.RUN_BACKUP_RESTORE_ACCEPTANCE === '1') {
    const { assertPostgresBackupRestore } = await import('./postgres-backup-restore-assertions.mjs');
    await assertPostgresBackupRestore({
      connectionString,
      schema: freshSchema,
      containerName: process.env.KEY_OS_POSTGRES_CONTAINER
    });
  }
  console.log('PostgreSQL acceptance: PASS');
} catch (error) {
  console.error('PostgreSQL acceptance: FAIL');
  console.error(error?.stack || error);
  const reportPath=process.env.KEY_OS_ACCEPTANCE_REPORT_PATH;
  if(reportPath){
    try{
      await writeFile(reportPath,JSON.stringify({
        status:'failed',stage:acceptanceStage,
        error:{
          name:error?.name||'Error',code:error?.code||null,message:String(error?.message||error),
          constraint:error?.constraint||null,detail:error?.detail||null,
          schema:error?.schema||null,table:error?.table||null,routine:error?.routine||null
        }
      },null,2));
    }catch(reportError){console.error('Could not write structured acceptance report:',reportError?.message||reportError);}
  }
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
  await bootstrapPool.end().catch(() => {});
}
