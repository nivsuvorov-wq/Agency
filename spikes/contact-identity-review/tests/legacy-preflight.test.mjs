import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeLegacyContactIdentity } from '../src/legacy-preflight.mjs';

const normalizers = {
  normalizePhone: (value) => String(value || '').replace(/\D/g, '').replace(/^([78])(?=\d{10}$)/, ''),
  normalizeEmail: (value) => String(value || '').trim().toLowerCase()
};

test('preflight groups application-normalized phone and email collisions without exposing keys', () => {
  const rows = [
    { id: 'contact-c', phone: '+7 (999) 123-45-67', email: ' Buyer@example.test ' },
    { id: 'contact-a', phone: '8 999 123-45-67', email: 'other@example.test' },
    { id: 'contact-b', phone: '+7 900 111-22-33', email: 'buyer@example.test' }
  ];
  const report = summarizeLegacyContactIdentity(rows, normalizers);
  assert.equal(report.totalContacts, 3);
  assert.equal(report.phone.collisionGroupCount, 1);
  assert.equal(report.email.collisionGroupCount, 1);
  assert.equal(report.collisionGroupCount, 2);
  assert.equal(report.collisionContactCount, 3);
  assert.deepEqual(report.collisionGroups.map((group) => group.kind), ['email', 'phone']);
  assert.deepEqual(report.collisionGroups.find((group) => group.kind === 'phone').candidateContactIds,
    ['contact-a', 'contact-c']);
  assert.deepEqual(report.collisionGroups.find((group) => group.kind === 'email').candidateContactIds,
    ['contact-b', 'contact-c']);
  const serialized = JSON.stringify(report);
  assert.ok(!serialized.includes('+7 (999) 123-45-67'));
  assert.ok(!serialized.includes('buyer@example.test'));
  assert.ok(!serialized.includes('9991234567'));
});

test('preflight is deterministic and does not report single-contact values as collisions', () => {
  const rows = [
    { id: 'b', phone: '8 900 000-00-01', email: 'b@example.test' },
    { id: 'a', phone: '+7 900 000-00-02', email: 'a@example.test' }
  ];
  const first = summarizeLegacyContactIdentity(rows, normalizers);
  const second = summarizeLegacyContactIdentity([...rows].reverse(), normalizers);
  assert.deepEqual(first, second);
  assert.equal(first.collisionGroupCount, 0);
  assert.deepEqual(first.collisionContactIds, []);
});

test('invalid non-empty identifiers are counted instead of silently ignored', () => {
  const report = summarizeLegacyContactIdentity([
    { id: 'a', phone: 'not-a-phone', email: 'not-an-email' }
  ], {
    normalizePhone: () => '',
    normalizeEmail: () => null
  });
  assert.equal(report.phone.contactsWithValue, 1);
  assert.equal(report.email.contactsWithValue, 1);
  assert.equal(report.phone.invalidValues, 1);
  assert.equal(report.email.invalidValues, 1);
  assert.equal(report.collisionGroupCount, 0);
});

test('preflight rejects missing normalizers, malformed rows and duplicate contact IDs', () => {
  assert.throws(() => summarizeLegacyContactIdentity([], {}), /explicit_contact_identity_normalizers_required/);
  assert.throws(() => summarizeLegacyContactIdentity([{ id: '' }], normalizers), /legacy_contact_id_required/);
  assert.throws(() => summarizeLegacyContactIdentity([{ id: 'a' }, { id: 'a' }], normalizers), /duplicate_legacy_contact_id/);
});

test('empty identifiers are omitted without creating false collision or invalid counts', () => {
  const report = summarizeLegacyContactIdentity([
    { id: 'empty-a', phone: '', email: '   ' },
    { id: 'empty-b', phone: null, email: null }
  ], normalizers);
  assert.equal(report.phone.contactsWithValue, 0);
  assert.equal(report.email.contactsWithValue, 0);
  assert.equal(report.phone.invalidValues, 0);
  assert.equal(report.email.invalidValues, 0);
  assert.equal(report.collisionGroupCount, 0);
  assert.deepEqual(report.collisionContactIds, []);
});
