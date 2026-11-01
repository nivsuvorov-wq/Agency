import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createContactIdentityReviewRepository } from '../src/repository.mjs';

const leadId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const contactId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const caseId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const policies = {
  normalizePhone: (value) => String(value || '').replace(/\D/g, '').replace(/^([78])(?=\d{10}$)/, ''),
  normalizeEmail: (value) => String(value || '').trim().toLowerCase()
};
function fakePool(handler) {
  const calls = [];
  return {
    calls,
    async connect() {
      return {
        async query(sql, values) {
          calls.push({ sql, values });
          return handler(sql, values, calls);
        },
        release() { calls.push({ sql: 'RELEASE', values: [] }); }
      };
    }
  };
}

test('repository requires transaction support and explicit normalizers', () => {
  assert.throws(() => createContactIdentityReviewRepository({ query: async () => ({ rows: [] }) }), /transaction_capable_pool_required/);
  const pool = { connect: async () => ({ query: async () => ({ rows: [] }), release() {} }) };
  assert.throws(() => createContactIdentityReviewRepository(pool), /explicit_contact_identity_normalizers_required/);
});

test('invalid commands fail before acquiring a database connection', async () => {
  let connects = 0;
  const repo = createContactIdentityReviewRepository({
    async connect() { connects++; throw new Error('unexpected connection'); }
  }, policies);
  await assert.rejects(repo.acceptLead({ leadId: 'bad' }), /invalid_lead_id/);
  await assert.rejects(repo.acceptLead({
    leadId, provider: 'provider', submissionId: 'sub', receivedAt: 'not-a-date',
    contact: { name: 'Name' }
  }), /invalid_received_at/);
  await assert.rejects(repo.acceptLead({
    leadId, provider: 'provider', submissionId: 'sub', receivedAt: new Date().toISOString(), contact: {}
  }), /invalid_contact_identity/);
  await assert.rejects(repo.acceptLead({
    leadId, provider: 'provider', submissionId: 'sub', receivedAt: new Date().toISOString(), contact: null
  }), /invalid_contact/);
  assert.equal(connects, 0);
});

test('normalizers are injected and reject a non-empty value that cannot be normalized', async () => {
  let connects = 0;
  const repo = createContactIdentityReviewRepository({
    async connect() { connects++; throw new Error('unexpected connection'); }
  }, {
    normalizePhone: () => '',
    normalizeEmail: policies.normalizeEmail
  });
  await assert.rejects(repo.acceptLead({
    leadId, provider: 'provider', submissionId: 'sub', receivedAt: new Date().toISOString(),
    contact: { phone: '+7 999 123-45-67' }
  }), /invalid_phone_normalization/);
  assert.equal(connects, 0);
});

test('absent identifiers are not passed through injected normalizers', async () => {
  let phoneCalls = 0;
  let emailCalls = 0;
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql, values) {
          calls.push({ sql, values });
          const statement = String(sql);
          if (statement.toUpperCase().includes('SELECT')) return { rows: [], rowCount: 0 };
          if (statement.includes('INSERT INTO key_contacts')) return { rows: [{ id: contactId }], rowCount: 1 };
          if (statement.includes('INSERT INTO key_leads')) return { rows: [{ lead_id: leadId }], rowCount: 1 };
          return { rows: [], rowCount: 0 };
        },
        release() {}
      };
    }
  };
  const repo = createContactIdentityReviewRepository(pool, {
    normalizePhone(value) { phoneCalls++; return value ? policies.normalizePhone(value) : 'should-not-be-used'; },
    normalizeEmail(value) { emailCalls++; return value ? policies.normalizeEmail(value) : 'should-not-be-used'; }
  });
  await repo.acceptLead({
    leadId, provider: 'provider', submissionId: 'name-only', receivedAt: new Date().toISOString(),
    contact: { name: 'Name Only' }
  });
  assert.equal(phoneCalls, 0);
  assert.equal(emailCalls, 0);
  assert.ok(!calls.some((call) => /INSERT INTO key_contact_points/.test(call.sql)));
});

test('a phone and email collision creates one provisional lead and one case with all candidates', async () => {
  const contactA = 'd8b0d1e2-1234-4234-9234-123456789abc';
  const contactB = 'e8b0d1e2-1234-4234-9234-123456789abc';
  const pool = fakePool((sql) => {
    if (/FROM key_leads l/.test(sql)) return { rows: [], rowCount: 0 };
    if (/SELECT contact_id,/.test(sql)) return { rows: [
      { contact_id: contactA, matched_kinds: ['phone'] },
      { contact_id: contactB, matched_kinds: ['email'] }
    ], rowCount: 2 };
    if (/INSERT INTO key_contacts/.test(sql)) return { rows: [{ id: contactId }], rowCount: 1 };
    if (/INSERT INTO key_leads/.test(sql)) return { rows: [{ lead_id: leadId }], rowCount: 1 };
    if (/INSERT INTO key_contact_identity_review_cases/.test(sql)) return { rows: [{ id: caseId }], rowCount: 1 };
    return { rows: [], rowCount: 1 };
  });
  const repo = createContactIdentityReviewRepository(pool, policies);
  const result = await repo.acceptLead({
    leadId, provider: 'provider', submissionId: 'submission', receivedAt: new Date().toISOString(),
    contact: { name: 'Synthetic Buyer', phone: '+7 (999) 123-45-67', email: 'buyer@example.test' }
  });
  assert.equal(result.reviewRequired, true);
  assert.equal(result.candidateCount, 2);
  assert.equal(result.reviewCaseId, caseId);
  const candidateWrites = pool.calls.filter((call) => /INSERT INTO key_contact_identity_review_candidates/.test(call.sql));
  assert.equal(candidateWrites.length, 2);
  assert.ok(pool.calls.some((call) => /INSERT INTO key_leads/.test(call.sql) && call.values[1] === contactId));
  const metadataWrite = pool.calls.find((call) => /INSERT INTO key_leads/.test(call.sql));
  assert.match(metadataWrite.sql, /'\{\}'::jsonb/);
  const summaryWrite = pool.calls.find((call) => /INSERT INTO key_contact_identity_review_cases/.test(call.sql));
  assert.deepEqual(JSON.parse(summaryWrite.values[2]), { phoneMatches: 1, emailMatches: 1, candidateCount: 2 });
  assert.ok(!pool.calls.some((call) => /UPDATE key_contacts|MERGE INTO|DELETE FROM key_contacts/.test(call.sql)));
});

test('review summary and advisory lock arguments do not contain raw phone or email', async () => {
  const rawPhone = '+7 (999) 123-45-67';
  const rawEmail = 'buyer@example.test';
  const pool = fakePool((sql) => {
    if (/FROM key_leads l/.test(sql)) return { rows: [], rowCount: 0 };
    if (/SELECT contact_id,/.test(sql)) return { rows: [], rowCount: 0 };
    if (/INSERT INTO key_contacts/.test(sql)) return { rows: [{ id: contactId }], rowCount: 1 };
    if (/INSERT INTO key_leads/.test(sql)) return { rows: [{ lead_id: leadId }], rowCount: 1 };
    return { rows: [], rowCount: 1 };
  });
  const repo = createContactIdentityReviewRepository(pool, policies);
  await repo.acceptLead({
    leadId, provider: 'provider', submissionId: 'submission', receivedAt: new Date().toISOString(),
    contact: { phone: rawPhone, email: rawEmail }
  });
  const advisoryArgs = pool.calls.filter((call) => /pg_advisory_xact_lock/.test(call.sql)).map((call) => call.values[0]).join(' ');
  assert.ok(!advisoryArgs.includes(rawPhone));
  assert.ok(!advisoryArgs.includes(rawEmail));
  const leadWrite = pool.calls.find((call) => /INSERT INTO key_leads/.test(call.sql));
  assert.match(leadWrite.sql, /'\{\}'::jsonb/);
  assert.ok(!leadWrite.values.some((value) => String(value).includes(rawPhone) || String(value).includes(rawEmail)));
});

test('schema supports shared identifiers across contacts and forbids automatic merge constructs', async () => {
  const schema = await readFile(new URL('../sql/001_contact_identity_review.sql', import.meta.url), 'utf8');
  assert.match(schema, /UNIQUE \(contact_id, kind, normalized_value\)/);
  assert.doesNotMatch(schema, /UNIQUE\s*\(\s*kind\s*,\s*normalized_value\s*\)/i);
  assert.match(schema, /CREATE TABLE IF NOT EXISTS key_contact_identity_review_cases/);
  assert.match(schema, /CREATE TABLE IF NOT EXISTS key_contact_identity_review_candidates/);
  assert.doesNotMatch(schema, /UPDATE key_contacts|DELETE FROM key_contacts|MERGE INTO/i);
});
