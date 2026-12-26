import test from 'node:test';
import assert from 'node:assert/strict';
import {
  summarizeLegacyContactIdentity,
  runLegacyContactIdentityPreflight
} from '../src/contact-identity-legacy-preflight.mjs';

test('legacy preflight groups exact application-normalized collisions without returning PII', () => {
  const report = summarizeLegacyContactIdentity([
    { id: 'contact-c', phone: '+7 (999) 123-45-67', email: ' Buyer@example.test ' },
    { id: 'contact-a', phone: '8 999 123-45-67', email: 'other@example.test' },
    { id: 'contact-b', phone: '+7 900 111-22-33', email: 'buyer@example.test' },
    { id: 'contact-d', phone: null, email: null }
  ]);

  assert.equal(report.totalContacts, 4);
  assert.equal(report.phone.collisionGroupCount, 1);
  assert.equal(report.email.collisionGroupCount, 1);
  assert.equal(report.collisionGroupCount, 2);
  assert.equal(report.collisionContactCount, 3);
  assert.deepEqual(report.reconciliation.phone, {
    totalContacts: 4,
    missingContacts: 1,
    unusableValues: 0,
    unassessedNonCollisionContacts: 1,
    collisionCandidateContacts: 2,
    reconciledContacts: 4,
    balanced: true
  });
  assert.deepEqual(report.reconciliation.email, {
    totalContacts: 4,
    missingContacts: 1,
    unusableValues: 0,
    unassessedNonCollisionContacts: 1,
    collisionCandidateContacts: 2,
    reconciledContacts: 4,
    balanced: true
  });
  assert.deepEqual(report.collisionGroups.map(group => group.kind), ['email', 'phone']);
  assert.deepEqual(report.collisionGroups.find(group => group.kind === 'phone').candidateContactIds,
    ['contact-a', 'contact-c']);
  assert.deepEqual(report.collisionGroups.find(group => group.kind === 'email').candidateContactIds,
    ['contact-b', 'contact-c']);

  const serialized = JSON.stringify(report);
  for (const value of [
    '+7 (999) 123-45-67',
    'Buyer@example.test',
    'buyer@example.test',
    '9991234567'
  ]) assert.ok(!serialized.includes(value));
});

test('legacy preflight is deterministic regardless of input row order', () => {
  const rows = [
    { id: 'b', phone: '8 900 000-00-01', email: 'b@example.test' },
    { id: 'a', phone: '+7 900 000-00-02', email: 'a@example.test' },
    { id: 'c', phone: '+7 900 000-00-02', email: 'c@example.test' }
  ];
  assert.deepEqual(
    summarizeLegacyContactIdentity(rows),
    summarizeLegacyContactIdentity([...rows].reverse())
  );
});

test('legacy preflight distinguishes absent identifiers from values rejected by current normalizers', () => {
  const report = summarizeLegacyContactIdentity([
    { id: 'empty', phone: '   ', email: '' },
    { id: 'invalid-phone', phone: 'letters-only', email: null }
  ]);
  assert.equal(report.phone.contactsWithValue, 1);
  assert.equal(report.phone.unusableValues, 1);
  assert.equal(report.email.contactsWithValue, 0);
  assert.equal(report.email.unusableValues, 0);
});

test('legacy preflight rejects malformed and duplicate contact identifiers', () => {
  assert.throws(() => summarizeLegacyContactIdentity(null), /legacy_contact_rows_required/);
  assert.throws(() => summarizeLegacyContactIdentity([{ id: '' }]), /legacy_contact_id_required/);
  assert.throws(() => summarizeLegacyContactIdentity([{ id: 'same' }, { id: 'same' }]), /duplicate_legacy_contact_id/);
});

test('database preflight uses one repeatable-read read-only transaction and releases the client', async () => {
  const calls = [];
  let released = false;
  const pool = {
    async connect() {
      return {
        async query(sql) {
          calls.push(String(sql));
          if (String(sql).startsWith('SELECT id::text')) {
            return { rows: [{ id: 'contact-a', phone: '+7 900 000-00-01', email: 'a@example.test' }] };
          }
          return { rows: [] };
        },
        release() { released = true; }
      };
    }
  };

  const report = await runLegacyContactIdentityPreflight(pool);
  assert.equal(report.totalContacts, 1);
  assert.match(calls[0], /^BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY$/);
  assert.match(calls[1], /^SELECT id::text AS id, phone, email FROM key_contacts ORDER BY id$/);
  assert.equal(calls[2], 'COMMIT');
  assert.equal(released, true);
  assert.equal(calls.filter(sql => /^(INSERT|UPDATE|DELETE|ALTER|CREATE|DROP|TRUNCATE)\b/i.test(sql)).length, 0);
});

test('database preflight rolls back on query failure and always releases the client', async () => {
  const calls = [];
  let released = false;
  const pool = {
    async connect() {
      return {
        async query(sql) {
          calls.push(String(sql));
          if (String(sql).startsWith('SELECT id::text')) throw new Error('synthetic_read_failure');
          return { rows: [] };
        },
        release() { released = true; }
      };
    }
  };

  await assert.rejects(runLegacyContactIdentityPreflight(pool), /synthetic_read_failure/);
  assert.deepEqual(calls, [
    'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY',
    'SELECT id::text AS id, phone, email FROM key_contacts ORDER BY id',
    'ROLLBACK'
  ]);
  assert.equal(released, true);
});


test('legacy preflight identifies partial phone/email overlap as a cross-contact conflict', () => {
  const report = summarizeLegacyContactIdentity([
    { id: 'contact-a', phone: '+7 900 111-22-33', email: 'a@example.test' },
    { id: 'contact-b', phone: '+7 901 222-33-44', email: 'b@example.test' },
    { id: 'contact-c', phone: '8 900 111-22-33', email: 'B@EXAMPLE.TEST' }
  ]);

  assert.equal(report.crossContactConflictGroupCount, 1);
  assert.deepEqual(report.crossContactConflictGroups, [{
    phoneCandidateContactIds: ['contact-a', 'contact-c'],
    emailCandidateContactIds: ['contact-b', 'contact-c'],
    affectedContactIds: ['contact-a', 'contact-b', 'contact-c']
  }]);
  assert.equal(report.crossContactConflictContactCount, 3);
});

test('legacy preflight distinguishes unnormalizable values from unvalidated format', () => {
  const report = summarizeLegacyContactIdentity([
    { id: 'contact-a', phone: 'letters-only', email: 'not-an-email' },
    { id: 'contact-b', phone: '', email: '' }
  ]);

  assert.equal(report.phone.unusableValues, 1);
  assert.equal(report.email.unusableValues, 0,
    'email-v1 lowercases and trims; it does not validate email syntax');
  assert.deepEqual(report.formatValidation, {
    phone: 'not_performed',
    email: 'not_performed'
  });
  assert.equal(report.phone.contactsWithoutValue, 1);
  assert.equal(report.email.contactsWithoutValue, 1);
});
