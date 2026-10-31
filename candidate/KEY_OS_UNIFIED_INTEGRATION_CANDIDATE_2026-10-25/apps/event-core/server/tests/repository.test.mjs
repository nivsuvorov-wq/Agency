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

function poolWithMatches({ phoneMatches = [], emailMatches = [], priorLead = null, failWarning = false } = {}) {
  const calls = [];
  const warnings = [];
  const newContactId = 'e8b0d1e2-1234-4234-9234-123456789abc';
  const client = {
    async query(sql, values = []) {
      const text = String(sql);
      calls.push({ sql: text, values });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(text)) return { rowCount: null, rows: [] };
      if (text.includes('pg_advisory_xact_lock')) return { rowCount: 1, rows: [] };
      if (text.includes('SELECT lead_id FROM key_leads WHERE provider=$1 AND submission_id=$2')) {
        return { rowCount: priorLead ? 1 : 0, rows: priorLead ? [priorLead] : [] };
      }
      if (text.includes('FROM key_contacts WHERE phone_key=$1')) return { rowCount: phoneMatches.length, rows: phoneMatches };
      if (text.includes('FROM key_contacts') && text.includes('lower(email)=lower($1)')) {
        return { rowCount: emailMatches.length, rows: emailMatches };
      }
      if (text.includes('INSERT INTO key_contacts')) return { rowCount: 1, rows: [{ id: newContactId }] };
      if (text.includes('INSERT INTO key_leads')) return { rowCount: 1, rows: [{ lead_id: values[0] }] };
      if (text.includes('INSERT INTO key_contact_identity_warnings')) {
        warnings.push({ sql: text, values });
        if (failWarning) throw new Error('simulated_identity_warning_failure');
        return { rowCount: 1, rows: [] };
      }
      if (text.includes('DELETE FROM key_contacts')) return { rowCount: 1, rows: [] };
      throw new Error(`Unexpected SQL: ${text}`);
    },
    release() {}
  };
  return { calls, warnings, newContactId, pool: { async connect() { return client; } } };
}

test('phone collision creates a separate contact and a warning without updating the existing contact', async () => {
  const existing = { id: 'a8b0d1e2-1234-4234-9234-123456789abc' };
  const { calls, warnings, newContactId, pool } = poolWithMatches({ phoneMatches: [existing] });
  const result = await createLeadRepository(pool).acceptLead(lead());
  assert.equal(result.duplicate, false);
  assert.equal(result.identityWarningCount, 1);
  assert.deepEqual(result.identityMatchTypes, ['phone']);
  const contactInsert = calls.find(call => call.sql.includes('INSERT INTO key_contacts'));
  assert.ok(contactInsert);
  const leadInsert = calls.find(call => call.sql.includes('INSERT INTO key_leads'));
  assert.equal(leadInsert.values[1], newContactId, 'lead must point to a new contact, not the matched contact');
  const metadata = JSON.parse(leadInsert.values.at(-1));
  assert.equal(metadata.identityCollision, true);
  assert.equal(metadata.identityWarningCount, 1);
  assert.deepEqual(metadata.identityMatchTypes, ['phone']);
  assert.equal(warnings.length, 1);
  assert.deepEqual(warnings[0].values, [lead().leadId, newContactId, existing.id, 'phone']);
  assert.equal(calls.some(call => call.sql.includes('UPDATE key_contacts')), false, 'existing contact must never be updated');
  assert.equal(calls.at(-1).sql, 'COMMIT');
});

test('email collision creates a separate contact and warning', async () => {
  const existing = { id: 'b8b0d1e2-1234-4234-9234-123456789abc' };
  const { calls, warnings, newContactId, pool } = poolWithMatches({ emailMatches: [existing] });
  const result = await createLeadRepository(pool).acceptLead(lead());
  assert.equal(result.identityWarningCount, 1);
  assert.deepEqual(result.identityMatchTypes, ['email']);
  assert.equal(warnings[0].values[1], newContactId);
  assert.equal(warnings[0].values[2], existing.id);
  assert.equal(warnings[0].values[3], 'email');
  assert.equal(calls.some(call => call.sql.includes('UPDATE key_contacts')), false);
});

test('phone matching contact A and email matching contact B creates two warnings, not an identity conflict', async () => {
  const contactA = { id: 'a8b0d1e2-1234-4234-9234-123456789abc' };
  const contactB = { id: 'b8b0d1e2-1234-4234-9234-123456789abc' };
  const { warnings, newContactId, pool } = poolWithMatches({ phoneMatches: [contactA], emailMatches: [contactB] });
  const result = await createLeadRepository(pool).acceptLead(lead());
  assert.equal(result.duplicate, false);
  assert.equal(result.identityWarningCount, 2);
  assert.deepEqual(warnings.map(w => w.values[2]), [contactA.id, contactB.id]);
  assert.deepEqual(warnings.map(w => w.values[3]), ['phone', 'email']);
  assert.ok(warnings.every(w => w.values[1] === newContactId));
});

test('two identifiers matching the same contact produce one candidate warning count and two evidence rows', async () => {
  const existing = { id: 'a8b0d1e2-1234-4234-9234-123456789abc' };
  const { warnings, pool } = poolWithMatches({ phoneMatches: [existing], emailMatches: [existing] });
  const result = await createLeadRepository(pool).acceptLead(lead());
  assert.equal(result.identityWarningCount, 1, 'warning count is distinct matched contacts');
  assert.equal(warnings.length, 2, 'both phone and email evidence must be preserved');
  assert.deepEqual(warnings.map(w => w.values[3]), ['phone', 'email']);
});

test('no matching identifiers creates a new contact without warnings', async () => {
  const { calls, warnings, pool } = poolWithMatches();
  const result = await createLeadRepository(pool).acceptLead(lead());
  assert.equal(result.identityWarningCount, 0);
  assert.deepEqual(result.identityMatchTypes, []);
  assert.equal(warnings.length, 0);
  assert.ok(calls.some(call => call.sql.includes('INSERT INTO key_contacts')));
});

test('duplicate provider submission returns before identity matching or new contact creation', async () => {
  const { calls, warnings, pool } = poolWithMatches({
    priorLead: { lead_id: 'c8b0d1e2-1234-4234-9234-123456789abc' }
  });
  const result = await createLeadRepository(pool).acceptLead(lead());
  assert.equal(result.duplicate, true);
  assert.equal(result.leadId, 'c8b0d1e2-1234-4234-9234-123456789abc');
  assert.equal(calls.some(call => call.sql.includes('FROM key_contacts')), false);
  assert.equal(calls.some(call => call.sql.includes('INSERT INTO key_contacts')), false);
  assert.equal(warnings.length, 0);
});

test('identity advisory locks are acquired in deterministic sorted order', async () => {
  const { calls, pool } = poolWithMatches({ phoneMatches: [{ id: 'a8b0d1e2-1234-4234-9234-123456789abc' }] });
  await createLeadRepository(pool).acceptLead(lead());
  const locks = calls.filter(call => call.sql.includes('pg_advisory_xact_lock')).map(call => call.values[0]);
  assert.deepEqual(locks, [
    'submission:test-provider:submission-1',
    'contact:email:incoming@example.test',
    'contact:phone:9001234567'
  ]);
});

test('warning persistence failure rolls back the new contact and lead', async () => {
  const existing = { id: 'a8b0d1e2-1234-4234-9234-123456789abc' };
  const { calls, pool } = poolWithMatches({ phoneMatches: [existing], failWarning: true });
  await assert.rejects(createLeadRepository(pool).acceptLead(lead()), /simulated_identity_warning_failure/);
  assert.ok(calls.some(call => call.sql === 'ROLLBACK'));
  assert.equal(calls.some(call => call.sql === 'COMMIT'), false);
});
