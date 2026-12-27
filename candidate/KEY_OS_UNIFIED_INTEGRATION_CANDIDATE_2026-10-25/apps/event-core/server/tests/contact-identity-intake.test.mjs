import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  prepareContactIdentityIntake,
  createContactIdentityReviewCase,
  findContactIdentityReviewForLead,
  normalizeContactPhone,
  normalizeContactEmail
} from '../src/contact-identity-intake.mjs';

const contactId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const reviewCaseId = 'c8b0d1e2-1234-4234-9234-123456789abc';

function clientHarness(matches = []) {
  const calls = [];
  return {
    calls,
    async query(sql, values = []) {
      calls.push({ sql: String(sql), values });
      if (String(sql).includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
      if (String(sql).includes('SELECT roots.root_id AS contact_id')) return { rows: matches, rowCount: matches.length };
      if (String(sql).includes('INSERT INTO key_contacts')) return { rows: [{ id: contactId }], rowCount: 1 };
      if (String(sql).includes('INSERT INTO key_contact_points')) return { rows: [], rowCount: 1 };
      if (String(sql).includes('INSERT INTO key_contact_identity_review_cases')) return { rows: [{ id: reviewCaseId }], rowCount: 1 };
      if (String(sql).includes('INSERT INTO key_contact_identity_review_candidates')) return { rows: [], rowCount: 1 };
      if (String(sql).includes('SELECT id,status FROM key_contact_identity_review_cases')) return { rows: [{ id: reviewCaseId, status: 'open' }], rowCount: 1 };
      throw new Error('unexpected_sql:' + sql);
    }
  };
}

test('normalization preserves the existing canonical phone rule and versioned email rule', () => {
  assert.equal(normalizeContactPhone('+7 (999) 123-45-67'), '9991234567');
  assert.equal(normalizeContactPhone('8 999 123-45-67'), '9991234567');
  assert.equal(normalizeContactPhone('+44 20 7946 0958'), '442079460958');
  assert.equal(normalizeContactPhone(''), '');
  assert.equal(normalizeContactEmail('  Buyer@Example.TEST  '), 'buyer@example.test');
  assert.equal(normalizeContactEmail(''), '');
});

test('prepares a new provisional contact and preserves every phone/email collision candidate', async () => {
  const matches = [
    { contact_id: 'b8b0d1e2-1234-4234-9234-123456789abc', matched_kinds: ['phone'] },
    { contact_id: 'c8b0d1e2-1234-4234-9234-123456789abc', matched_kinds: ['email'] }
  ];
  const client = clientHarness(matches);
  const result = await prepareContactIdentityIntake(client, {
    name: 'New enquiry',
    phone: '+7 (999) 123-45-67',
    email: 'Buyer@Example.test'
  });

  assert.deepEqual(result, { contactId, matches, reviewRequired: true });
  const locks = client.calls.filter(call => call.sql.includes('pg_advisory_xact_lock'));
  const expectedLocks = [
    'contact-identity:' + createHash('sha256').update('phone:9991234567').digest('hex'),
    'contact-identity:' + createHash('sha256').update('email:buyer@example.test').digest('hex')
  ].sort();
  assert.deepEqual(locks.map(call => call.values[0]), expectedLocks);
  assert.ok(locks.every(call => !call.values[0].includes('9991234567') && !call.values[0].includes('buyer@example.test')));

  const lookup = client.calls.find(call => call.sql.includes('SELECT roots.root_id AS contact_id'));
  assert.deepEqual(lookup.values, ['9991234567', 'buyer@example.test']);
  assert.match(lookup.sql, /normalization_version='ru-v1'/);
  assert.match(lookup.sql, /normalization_version='email-v1'/);
  const contactInsert = client.calls.find(call => call.sql.includes('INSERT INTO key_contacts'));
  assert.match(contactInsert.sql, /VALUES \(\$1,'','',/);
  assert.deepEqual(contactInsert.values.slice(0, 1), ['New enquiry']);
  assert.ok(!contactInsert.values.includes('+7 (999) 123-45-67'));
  assert.ok(!contactInsert.values.includes('Buyer@Example.test'));
  const points = client.calls.filter(call => call.sql.includes('INSERT INTO key_contact_points'));
  assert.equal(points.length, 2);
  assert.deepEqual(points.map(call => call.values.slice(1, 3)), [
    ['+7 (999) 123-45-67', '9991234567'],
    ['Buyer@Example.test', 'buyer@example.test']
  ]);
  assert.ok(points.some(call => call.values.includes('ru-v1')));
  assert.ok(points.some(call => call.values.includes('email-v1')));
});

test('creates a separate provisional contact even when no existing identity matches', async () => {
  const client = clientHarness([]);
  const result = await prepareContactIdentityIntake(client, {
    name: 'New person',
    phone: '8 900 000-00-01'
  });
  assert.deepEqual(result, { contactId, matches: [], reviewRequired: false });
  assert.equal(client.calls.filter(call => call.sql.includes('INSERT INTO key_contacts')).length, 1);
});

test('invalid or unnormalizable identifiers fail before database access', async () => {
  const client = clientHarness([{ contact_id: 'other', matched_kinds: ['phone'] }]);
  await assert.rejects(prepareContactIdentityIntake(client, { name: 'No key' }), /contact_identity_key_required/);
  await assert.rejects(prepareContactIdentityIntake(client, { name: 'Bad phone', phone: '+++' }), /contact_phone_normalization_failed/);
  assert.equal(client.calls.length, 0);
});

test('review case stores aggregate counts and candidate IDs, never contact PII', async () => {
  const client = clientHarness();
  const matches = [
    { contact_id: 'b8b0d1e2-1234-4234-9234-123456789abc', matched_kinds: ['phone'] },
    { contact_id: 'c8b0d1e2-1234-4234-9234-123456789abc', matched_kinds: ['email'] }
  ];
  const result = await createContactIdentityReviewCase(client, { leadId, provisionalContactId: contactId, matches });
  assert.deepEqual(result, {
    id: reviewCaseId,
    candidateCount: 2,
    summary: { phoneMatches: 1, emailMatches: 1, candidateCount: 2 }
  });
  const caseInsert = client.calls.find(call => call.sql.includes('INSERT INTO key_contact_identity_review_cases'));
  assert.deepEqual(JSON.parse(caseInsert.values[2]), { phoneMatches: 1, emailMatches: 1, candidateCount: 2 });
  assert.equal(client.calls.filter(call => call.sql.includes('INSERT INTO key_contact_identity_review_candidates')).length, 2);
  assert.ok(!JSON.stringify(client.calls).includes('9991234567'));
  assert.ok(!JSON.stringify(client.calls).includes('buyer@example.test'));
  assert.deepEqual(await findContactIdentityReviewForLead(client, leadId), { id: reviewCaseId, status: 'open' });
});


test('email-v1 is a normalization transform, not an email syntax validator', () => {
  assert.equal(normalizeContactEmail('  NOT-AN-EMAIL  '), 'not-an-email');
  assert.equal(normalizeContactEmail('buyer@example.test'), 'buyer@example.test');
});


test('provider identity intake characterization: nonempty short phone and malformed email normalize without format validation', async () => {
  const client = clientHarness([]);
  const result = await prepareContactIdentityIntake(client, {
    name: 'Unassessed format fixture',
    phone: '1234',
    email: 'not-an-email'
  });
  assert.deepEqual(result, { contactId, matches: [], reviewRequired: false });
  const points = client.calls.filter(call => call.sql.includes('INSERT INTO key_contact_points'));
  assert.deepEqual(points.map(call => call.values.slice(1, 3)), [
    ['1234', '1234'],
    ['not-an-email', 'not-an-email']
  ]);
  // Characterizes current transforms only; it does not mark either identifier valid.
});
