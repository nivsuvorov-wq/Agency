import test from 'node:test';
import assert from 'node:assert/strict';
import { createLeadRepository } from '../src/repository.mjs';

const lead = (overrides = {}) => ({
  leadId: 'd8b0d1e2-1234-4234-9234-123456789abc',
  provider: 'test-provider',
  submissionId: 'submission-1',
  externalLeadId: '',
  receivedAt: '2026-10-22T12:00:00.000Z',
  contact: { name: 'Incoming Name', phone: '+7 (900) 123-45-67', email: 'incoming@example.test' },
  source: '', channel: 'test',
  utm: { source: '', medium: '', campaign: '', content: '', term: '', yclid: '', landingPage: '' },
  hasPaidAttribution: false, property: 'K15', interestType: '', interest: '', status: 'new',
  ...overrides
});

function poolWithExistingContact(existing, { phoneMatch = true, emailMatch = false, emailExisting = existing } = {}) {
  const calls = [];
  const client = {
    async query(sql, values = []) {
      const text = String(sql);
      calls.push({ sql: text, values });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(text)) return { rowCount: null, rows: [] };
      if (text.includes('pg_advisory_xact_lock')) return { rowCount: 1, rows: [] };
      if (text.includes('SELECT lead_id FROM key_leads WHERE provider=$1 AND submission_id=$2')) return { rowCount: 0, rows: [] };
      if (text.includes('FROM key_contacts WHERE phone_key=$1')) return phoneMatch ? { rowCount: 1, rows: [existing] } : { rowCount: 0, rows: [] };
      if (text.includes('WHERE lower(email)=lower($1)')) return emailMatch ? { rowCount: 1, rows: [emailExisting] } : { rowCount: 0, rows: [] };
      if (text.includes('UPDATE key_contacts')) return { rowCount: 1, rows: [] };
      if (text.includes('INSERT INTO key_leads')) return { rowCount: 1, rows: [{ lead_id: 'd8b0d1e2-1234-4234-9234-123456789abc' }] };
      throw new Error(`Unexpected SQL: ${text}`);
    },
    release() {}
  };
  return { calls, pool: { async connect() { return client; } } };
}

test('provider ingress silently reuses a contact found by email alone', async () => {
  const existing = {
    id: 'a8b0d1e2-1234-4234-9234-123456789abc',
    name: 'Existing Name', phone: '+7 (900) 123-45-67', email: 'existing@example.test',
    first_touch: {}, last_paid_touch: {}
  };
  const { calls, pool } = poolWithExistingContact(existing, { phoneMatch: false, emailMatch: true });
  await createLeadRepository(pool).acceptLead(lead({
    contact: { name: 'Different Name', phone: '+7 999 111-22-33', email: 'existing@example.test' }
  }));
  const update = calls.find(call => call.sql.includes('UPDATE key_contacts'));
  assert.ok(update, 'email-only match must reuse the existing contact in current provider behavior');
  const insert = calls.find(call => call.sql.includes('INSERT INTO key_leads'));
  assert.equal(insert.values[1], existing.id);
  const metadata = JSON.parse(insert.values.at(-1));
  assert.deepEqual(Object.keys(metadata.contactConflicts).sort(), ['name', 'phone']);
});

test('provider ingress rejects phone-to-A/email-to-B matches without creating a durable review candidate', async () => {
  const phoneContact = {
    id: 'a8b0d1e2-1234-4234-9234-123456789abc',
    name: 'Phone Contact', phone: '+7 (900) 123-45-67', email: 'phone@example.test',
    first_touch: {}, last_paid_touch: {}
  };
  const emailContact = {
    id: 'b8b0d1e2-1234-4234-9234-123456789abc',
    name: 'Email Contact', phone: '+7 (900) 765-43-21', email: 'incoming@example.test',
    first_touch: {}, last_paid_touch: {}
  };
  const { calls, pool } = poolWithExistingContact(phoneContact, {
    phoneMatch: true, emailMatch: true, emailExisting: emailContact
  });
  await assert.rejects(
    createLeadRepository(pool).acceptLead(lead()),
    error => error.code === 'KEY_CONTACT_IDENTITY_CONFLICT'
  );
  assert.equal(calls.some(call => call.sql.includes('UPDATE key_contacts')), false);
  assert.equal(calls.some(call => call.sql.includes('INSERT INTO key_leads')), false);
  assert.equal(calls.at(-1).sql, 'ROLLBACK');
});

test('public lead ingress does not overwrite populated contact fields and records conflicts for review', async () => {
  const existing = {
    id: 'a8b0d1e2-1234-4234-9234-123456789abc',
    name: 'Existing Name', phone: '+7 (900) 123-45-67', email: 'existing@example.test',
    first_touch: {}, last_paid_touch: {}
  };
  const { calls, pool } = poolWithExistingContact(existing);
  await createLeadRepository(pool).acceptLead(lead({
    contact: { name: 'Different Name', phone: '8 900 123-45-67', email: 'attacker@example.test' }
  }));
  const update = calls.find((call) => call.sql.includes('UPDATE key_contacts'));
  assert.match(update.sql, /name=COALESCE\(NULLIF\(name,''\), NULLIF\(\$2,''\), name\)/);
  assert.match(update.sql, /phone=COALESCE\(NULLIF\(phone,''\), NULLIF\(\$3,''\), phone\)/);
  assert.match(update.sql, /email=COALESCE\(NULLIF\(email,''\), NULLIF\(\$4,''\), email\)/);
  const insert = calls.find((call) => call.sql.includes('INSERT INTO key_leads'));
  const metadata = JSON.parse(insert.values.at(-1));
  assert.deepEqual(Object.keys(metadata.contactConflicts).sort(), ['email', 'name']);
  assert.equal(metadata.contactConflicts.email.existing, 'existing@example.test');
  assert.equal(metadata.contactConflicts.email.submitted, 'attacker@example.test');
  assert.equal(metadata.contactConflicts.name.existing, 'Existing Name');
});
