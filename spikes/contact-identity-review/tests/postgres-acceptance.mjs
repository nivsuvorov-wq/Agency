import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { summarizeLegacyContactIdentity } from '../src/legacy-preflight.mjs';

const connectionString = process.env.KEY_OS_TEST_DATABASE_URL;
if (!connectionString || process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS !== '1') {
  console.error('REFUSED: set KEY_OS_TEST_DATABASE_URL to a disposable PostgreSQL database and KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1.');
  process.exit(2);
}

const { Client, Pool } = await import('pg');
const client = new Client({ connectionString, application_name: 'key-os-contact-identity-acceptance' });
const pool = new Pool({ connectionString, max: 8, application_name: 'key-os-contact-identity-concurrency' });
const schema = 'keyos_contact_review_' + randomUUID().replaceAll('-', '').slice(0, 16);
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
const normalizers = {
  normalizePhone: (value) => String(value || '').replace(/\D/g, '').replace(/^([78])(?=\d{10}$)/, ''),
  normalizeEmail: (value) => String(value || '').trim().toLowerCase()
};
function makeInput(submissionId, contact, provider = 'synthetic-provider') {
  return {
    leadId: randomUUID(),
    provider,
    submissionId,
    receivedAt: new Date().toISOString(),
    contact
  };
}
async function submit(repository, submissionId, contact, provider) {
  return repository.acceptLead(makeInput(submissionId, contact, provider));
}
async function getCandidates(reviewCaseId) {
  return client.query(
    'SELECT candidate_contact_id, matched_kinds FROM ' + schema + '.key_contact_identity_review_candidates WHERE review_case_id=$1 ORDER BY candidate_contact_id',
    [reviewCaseId]
  );
}

await client.connect();
try {
  await client.query('CREATE SCHEMA "' + schema + '"');
  created = true;
  await client.query('SET search_path TO "' + schema + '", public');
  await client.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');

  // Read-only preflight against a synthetic copy of the legacy key_contacts shape.
  // The old SQL unique indexes do not catch application-normalized 7/8 phone
  // variants or whitespace-normalized email collisions.
  await client.query(`
    CREATE TABLE legacy_key_contacts (
      id uuid PRIMARY KEY,
      phone text NOT NULL DEFAULT '',
      email text NOT NULL DEFAULT '',
      phone_key text GENERATED ALWAYS AS (
        NULLIF(regexp_replace(phone, '[^0-9]', '', 'g'), '')
      ) STORED
    );
    CREATE UNIQUE INDEX legacy_phone_key_uq ON legacy_key_contacts(phone_key)
      WHERE phone_key IS NOT NULL;
    CREATE UNIQUE INDEX legacy_email_uq ON legacy_key_contacts(lower(email))
      WHERE email <> '';
  `);
  const legacyIds = [
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '33333333-3333-4333-8333-333333333333'
  ];
  await client.query(
    `INSERT INTO legacy_key_contacts (id, phone, email) VALUES
      ($1, '+7 (999) 123-45-67', 'buyer@example.test'),
      ($2, '8 999 123-45-67', 'buyer-two@example.test'),
      ($3, '+7 900 111-22-33', ' buyer@example.test ')`,
    legacyIds
  );
  const legacyRows = await client.query(
    'SELECT id::text AS id, phone, email FROM legacy_key_contacts ORDER BY id'
  );
  const preflight = summarizeLegacyContactIdentity(legacyRows.rows, normalizers);
  assert.equal(preflight.totalContacts, 3);
  assert.equal(preflight.phone.collisionGroupCount, 1);
  assert.equal(preflight.email.collisionGroupCount, 1);
  assert.equal(preflight.collisionContactCount, 3);
  assert.deepEqual(preflight.collisionContactIds, legacyIds);
  const preflightOutput = JSON.stringify(preflight);
  assert.ok(!preflightOutput.includes('+7 (999) 123-45-67'));
  assert.ok(!preflightOutput.includes('buyer@example.test'));
  assert.ok(!preflightOutput.includes('9991234567'));
  const legacyCount = await client.query('SELECT count(*)::int AS n FROM legacy_key_contacts');
  assert.equal(legacyCount.rows[0].n, 3, 'preflight does not mutate legacy contacts');

  await client.query(await readFile(new URL('../sql/001_contact_identity_review.sql', import.meta.url), 'utf8'));

  const { createContactIdentityReviewRepository } = await import('../src/repository.mjs');
  const repository = createContactIdentityReviewRepository(scopedPool(), normalizers);

  // First contact: no prior match, so no review case.
  const first = await submit(repository, 'submission-first', {
    name: 'Synthetic Buyer One',
    phone: '+7 (999) 123-45-67',
    email: 'buyer.one@example.test'
  });
  assert.equal(first.reviewRequired, false);
  assert.equal(first.reviewCaseId, null);
  const firstLead = await client.query('SELECT contact_id, raw_metadata FROM ' + schema + '.key_leads WHERE lead_id=$1', [first.leadId]);
  const firstContactId = firstLead.rows[0].contact_id;
  assert.deepEqual(firstLead.rows[0].raw_metadata, {});

  // Phone collision only: create a new provisional contact, never attach to first contact.
  const phoneCollision = await submit(repository, 'submission-phone-collision', {
    name: 'Synthetic Buyer Two',
    phone: '8 999 123-45-67',
    email: 'buyer.two@example.test'
  });
  assert.equal(phoneCollision.reviewRequired, true);
  assert.equal(phoneCollision.candidateCount, 1);
  const phoneCollisionLead = await client.query('SELECT contact_id FROM ' + schema + '.key_leads WHERE lead_id=$1', [phoneCollision.leadId]);
  assert.notEqual(phoneCollisionLead.rows[0].contact_id, firstContactId);
  const phoneCandidates = await getCandidates(phoneCollision.reviewCaseId);
  assert.equal(phoneCandidates.rows.length, 1);
  assert.equal(phoneCandidates.rows[0].candidate_contact_id, firstContactId);
  assert.deepEqual(phoneCandidates.rows[0].matched_kinds, ['phone']);

  // Email collision only.
  const emailCollision = await submit(repository, 'submission-email-collision', {
    name: 'Synthetic Buyer Three',
    phone: '+7 900 111-22-33',
    email: 'BUYER.ONE@example.test'
  });
  assert.equal(emailCollision.reviewRequired, true);
  assert.equal(emailCollision.candidateCount, 1);
  const emailCandidates = await getCandidates(emailCollision.reviewCaseId);
  assert.equal(emailCandidates.rows.length, 1);
  assert.deepEqual(emailCandidates.rows[0].matched_kinds, ['email']);

  // Both identifiers match the same existing contact: one candidate with both key kinds.
  const bothCollision = await submit(repository, 'submission-both-collision', {
    name: 'Synthetic Buyer Four',
    phone: '+7 999 123 45 67',
    email: 'buyer.one@example.test'
  });
  assert.equal(bothCollision.candidateCount, 3);
  const bothCandidates = await getCandidates(bothCollision.reviewCaseId);
  assert.ok(bothCandidates.rows.some((row) => row.matched_kinds.length === 2 &&
    row.matched_kinds.includes('phone') && row.matched_kinds.includes('email')));
  assert.equal(bothCandidates.rows.length, 3, 'all prior phone and email matches are retained');

  // Phone matches contact A and email matches contact B: both candidates are preserved.
  const phoneOwner = await submit(repository, 'submission-cross-phone-owner', {
    name: 'Phone Owner',
    phone: '+7 900 222-33-44',
    email: 'phone-owner@example.test'
  });
  const emailOwner = await submit(repository, 'submission-cross-email-owner', {
    name: 'Email Owner',
    phone: '+7 900 333-44-55',
    email: 'email-owner@example.test'
  });
  const phoneOwnerContact = (await client.query('SELECT contact_id FROM ' + schema + '.key_leads WHERE lead_id=$1', [phoneOwner.leadId])).rows[0].contact_id;
  const emailOwnerContact = (await client.query('SELECT contact_id FROM ' + schema + '.key_leads WHERE lead_id=$1', [emailOwner.leadId])).rows[0].contact_id;
  const crossCollision = await submit(repository, 'submission-cross-collision', {
    name: 'Cross Match',
    phone: '+7 900 222 33 44',
    email: 'email-owner@example.test'
  });
  assert.equal(crossCollision.candidateCount, 2);
  const crossCandidates = await getCandidates(crossCollision.reviewCaseId);
  assert.deepEqual(crossCandidates.rows.map((row) => row.candidate_contact_id).sort(), [phoneOwnerContact, emailOwnerContact].sort());
  const crossKinds = new Map(crossCandidates.rows.map((row) => [row.candidate_contact_id, row.matched_kinds]));
  assert.deepEqual(crossKinds.get(phoneOwnerContact), ['phone']);
  assert.deepEqual(crossKinds.get(emailOwnerContact), ['email']);

  // Shared family phone numbers are representable across contacts and create multiple candidates.
  await submit(repository, 'family-one', { name: 'Family Member One', phone: '+7 900 777-66-55', email: 'family.one@example.test' });
  await submit(repository, 'family-two', { name: 'Family Member Two', phone: '8 900 777-66-55', email: 'family.two@example.test' });
  const familyThree = await submit(repository, 'family-three', { name: 'Family Member Three', phone: '+7 900 777-66-55', email: 'family.three@example.test' });
  assert.equal(familyThree.candidateCount, 2);
  const familyPointCount = await client.query(
    "SELECT count(DISTINCT contact_id)::int AS n FROM " + schema + ".key_contact_points WHERE kind='phone' AND normalized_value=$1",
    ['9007776655']
  );
  assert.equal(familyPointCount.rows[0].n, 3);

  // Concurrent submissions with the same normalized phone serialize; both leads survive.
  const concurrentPhone = '+7 900 555-44-33';
  const concurrent = await Promise.all([
    submit(repository, 'concurrent-one', { name: 'Concurrent One', phone: concurrentPhone, email: 'concurrent.one@example.test' }),
    submit(repository, 'concurrent-two', { name: 'Concurrent Two', phone: '8 900 555-44-33', email: 'concurrent.two@example.test' })
  ]);
  assert.equal(concurrent.filter((item) => item.reviewRequired).length, 1);
  assert.equal(concurrent.filter((item) => !item.reviewRequired).length, 1);
  const concurrentLeads = await client.query(
    "SELECT count(*)::int AS n, count(DISTINCT contact_id)::int AS contacts FROM " + schema + ".key_leads WHERE submission_id IN ('concurrent-one','concurrent-two')"
  );
  assert.equal(concurrentLeads.rows[0].n, 2);
  assert.equal(concurrentLeads.rows[0].contacts, 2);

  // Concurrent exact retries for one provider submission return one canonical lead.
  const concurrentReplayInput = makeInput('concurrent-provider-replay', {
    name: 'Concurrent Provider Replay',
    phone: '+7 901 444-55-66',
    email: 'concurrent-provider-replay@example.test'
  });
  const concurrentReplay = await Promise.all([
    repository.acceptLead(concurrentReplayInput),
    repository.acceptLead({ ...concurrentReplayInput, leadId: randomUUID() })
  ]);
  assert.equal(concurrentReplay[0].leadId, concurrentReplay[1].leadId);
  assert.equal(concurrentReplay.filter((item) => item.duplicate).length, 1);
  const replayCount = await client.query(
    "SELECT count(*)::int AS n FROM " + schema + ".key_leads WHERE provider='synthetic-provider' AND submission_id='concurrent-provider-replay'"
  );
  assert.equal(replayCount.rows[0].n, 1);

  // A review-case write failure rolls back the provisional contact, its points and the lead.
  await client.query(
    "CREATE FUNCTION " + schema + ".reject_review_case_insert() RETURNS trigger " +
    "LANGUAGE plpgsql AS 'BEGIN RAISE EXCEPTION ''synthetic_review_case_failure''; END;'"
  );
  await client.query(`
    CREATE TRIGGER reject_review_case_insert
    BEFORE INSERT ON ${schema}.key_contact_identity_review_cases
    FOR EACH ROW EXECUTE FUNCTION ${schema}.reject_review_case_insert()`);
  const beforeRollback = await client.query(
    'SELECT (SELECT count(*) FROM ' + schema + '.key_contacts)::int AS contacts, ' +
    '(SELECT count(*) FROM ' + schema + '.key_leads)::int AS leads'
  );
  await assert.rejects(
    submit(repository, 'submission-forced-rollback', {
      name: 'Rollback Buyer',
      phone: '+7 999 123-45-67',
      email: 'rollback-buyer@example.test'
    }),
    /synthetic_review_case_failure/
  );
  const afterRollback = await client.query(
    'SELECT (SELECT count(*) FROM ' + schema + '.key_contacts)::int AS contacts, ' +
    '(SELECT count(*) FROM ' + schema + '.key_leads)::int AS leads'
  );
  assert.deepEqual(afterRollback.rows[0], beforeRollback.rows[0]);
  await client.query('DROP TRIGGER reject_review_case_insert ON ' + schema + '.key_contact_identity_review_cases');
  await client.query('DROP FUNCTION ' + schema + '.reject_review_case_insert()');

  // Exact provider/submission replay returns the original lead and case, with no duplicate contact.
  const replay = await repository.acceptLead({
    leadId: randomUUID(), provider: 'synthetic-provider',
    submissionId: 'submission-phone-collision',
    receivedAt: new Date().toISOString(),
    contact: { name: 'Synthetic Buyer Two', phone: '+7 (999) 123-45-67', email: 'BUYER.TWO@example.test' }
  });
  assert.equal(replay.duplicate, true);
  assert.equal(replay.leadId, phoneCollision.leadId);
  assert.equal(replay.reviewCaseId, phoneCollision.reviewCaseId);
  await assert.rejects(repository.acceptLead({
    leadId: randomUUID(), provider: 'synthetic-provider',
    submissionId: 'submission-phone-collision',
    receivedAt: new Date().toISOString(),
    contact: { name: 'Changed Payload', phone: '+7 000 000-00-00', email: 'changed@example.test' }
  }), (error) => error.code === 'KEY_CONTACT_INTAKE_IDEMPOTENCY_CONFLICT');

  // Review summaries contain counts only; raw metadata is empty and no lead is auto-attached.
  const summary = await client.query(
    'SELECT match_summary FROM ' + schema + '.key_contact_identity_review_cases WHERE id=$1',
    [crossCollision.reviewCaseId]
  );
  assert.deepEqual(summary.rows[0].match_summary, { phoneMatches: 1, emailMatches: 1, candidateCount: 2 });
  const piiCheck = await client.query(
    'SELECT raw_metadata FROM ' + schema + '.key_leads WHERE lead_id=$1',
    [crossCollision.leadId]
  );
  assert.deepEqual(piiCheck.rows[0].raw_metadata, {});
  const totalContacts = await client.query('SELECT count(*)::int AS n FROM ' + schema + '.key_contacts');
  const totalLeads = await client.query('SELECT count(*)::int AS n FROM ' + schema + '.key_leads');
  assert.equal(totalContacts.rows[0].n, totalLeads.rows[0].n, 'each accepted submission keeps its own contact');
  assert.ok(totalContacts.rows[0].n > 0);

  console.log('PASS: contact identity review PostgreSQL 16 acceptance (collision, shared identifiers, concurrency, idempotency, rollback, privacy)');
} finally {
  if (created) await client.query('DROP SCHEMA "' + schema + '" CASCADE').catch(() => {});
  await pool.end();
  await client.end();
}
