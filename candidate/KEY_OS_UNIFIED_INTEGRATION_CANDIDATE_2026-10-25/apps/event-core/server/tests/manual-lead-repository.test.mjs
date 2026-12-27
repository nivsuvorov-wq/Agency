import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createManualLeadRepository } from '../src/manual-lead-repository.mjs';

const actorId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const contactId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'c8b0d1e2-1234-4234-9234-123456789abc';

function poolHarness({ duplicate = false, duplicateHash = null, identityMatch = false, emailMatch = false, emailMatchId = contactId, managerActive = true } = {}) {
  const calls = [];
  const pool = {
    calls,
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ sql, values });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: managerActive }], rowCount: 1 };
          if (sql.includes("provider='manual'")) return duplicate
            ? { rows: [{ lead_id: leadId, contact_id: contactId, request_hash: duplicateHash }], rowCount: 1 }
            : { rows: [], rowCount: 0 };
          if (sql.includes('FROM key_contacts WHERE phone_key')) return identityMatch
            ? { rows: [{ id: contactId }], rowCount: 1 }
            : { rows: [], rowCount: 0 };
          if (sql.includes('FROM key_contacts WHERE lower(email)')) return emailMatch
            ? { rows: [{ id: emailMatchId }], rowCount: 1 }
            : { rows: [], rowCount: 0 };
          if (sql.includes('INSERT INTO key_contacts')) return { rows: [{ id: contactId }], rowCount: 1 };
          if (sql.includes('INSERT INTO key_leads')) return { rows: [{ lead_id: leadId }], rowCount: 1 };
          if (sql.includes('INSERT INTO key_audit_events')) return { rows: [], rowCount: 1 };
          throw new Error('unexpected_sql:' + sql);
        },
        release() {}
      };
    }
  };
  return pool;
}
const command = {
  principal: { userId: actorId, role: 'manager', active: true, authMethod: 'server-session', sessionIdHash: 'a'.repeat(64) }, requestId: 'manual-create-001',
  requestType: 'purchase',
  contact: { name: 'Тестовый контакт', phone: '+7 (900) 111-22-33', email: 'demo@example.test' },
  source: 'Avito', channel: 'phone', interest: 'Двухкомнатная квартира'
};
const expectedHash = createHash('sha256').update(JSON.stringify({ requestType: command.requestType, contact: command.contact, source: command.source, channel: command.channel, interest: command.interest })).digest('hex');

test('creates contact, lead and audit atomically using trusted actor', async () => {
  const pool = poolHarness();
  const result = await createManualLeadRepository(pool).createLead(command);
  assert.deepEqual(result, { duplicate: false, leadId, contactId });
  const sql = pool.calls.map(x => x.sql);
  assert.equal(sql[0], 'BEGIN');
  assert.ok(sql.some(x => x.includes('INSERT INTO key_contacts')));
  assert.ok(sql.some(x => x.includes('INSERT INTO key_leads')));
  assert.ok(sql.some(x => x.includes('INSERT INTO key_audit_events')));
  assert.equal(sql.at(-1), 'COMMIT');
  const phoneLookup = pool.calls.find(x => x.sql.includes('FROM key_contacts WHERE phone_key'));
  assert.equal(phoneLookup.values[0], '9001112233');
  const leadInsert = pool.calls.find(x => x.sql.includes('INSERT INTO key_leads'));
  assert.equal(leadInsert.values[1], 'manual');
  assert.equal(leadInsert.values[2], command.requestId);
  assert.equal(leadInsert.values[3], 'purchase');
  assert.equal(leadInsert.values[7], expectedHash);
  assert.match(leadInsert.sql, /request_type/);
  assert.match(leadInsert.sql, /'new'/);
  const audit = pool.calls.find(x => x.sql.includes('INSERT INTO key_audit_events'));
  assert.equal(audit.values[0], command.principal.userId);
});

test('same request ID returns existing result without creating duplicate records', async () => {
  const pool = poolHarness({ duplicate: true, duplicateHash: expectedHash });
  const result = await createManualLeadRepository(pool).createLead(command);
  assert.deepEqual(result, { duplicate: true, leadId, contactId });
  assert.equal(pool.calls.some(x => x.sql.includes('INSERT INTO key_contacts')), false);
  assert.equal(pool.calls.some(x => x.sql.includes('INSERT INTO key_leads')), false);
});


test('reusing an idempotency key with a different payload is a conflict', async () => {
  const pool = poolHarness({ duplicate: true, duplicateHash: '0'.repeat(64) });
  await assert.rejects(createManualLeadRepository(pool).createLead(command), error => error.code === 'KEY_MANUAL_LEAD_IDEMPOTENCY_CONFLICT');
  assert.equal(pool.calls.at(-1).sql, 'ROLLBACK');
});

test('existing phone/email identity is never auto-merged or duplicated', async () => {
  const pool = poolHarness({ identityMatch: true });
  await assert.rejects(createManualLeadRepository(pool).createLead(command), error => error.code === 'KEY_CONTACT_IDENTITY_CONFLICT');
  assert.equal(pool.calls.some(x => x.sql.includes('INSERT INTO key_contacts')), false);
  assert.equal(pool.calls.at(-1).sql, 'ROLLBACK');
});

test('manual intake rejects email-only and phone-to-A/email-to-B matches without a review candidate', async () => {
  const splitContactId = 'd8b0d1e2-1234-4234-9234-123456789abc';
  for (const options of [
    { emailMatch: true },
    { identityMatch: true, emailMatch: true, emailMatchId: splitContactId }
  ]) {
    const pool = poolHarness(options);
    await assert.rejects(
      createManualLeadRepository(pool).createLead(command),
      error => error.code === 'KEY_CONTACT_IDENTITY_CONFLICT'
    );
    assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_contacts')), false);
    assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_leads')), false);
    assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_audit_events')), false);
    assert.equal(pool.calls.at(-1).sql, 'ROLLBACK');
    if (options.emailMatch && options.identityMatch) {
      assert.ok(pool.calls.some(call => call.sql.includes('FROM key_contacts WHERE phone_key')));
      assert.ok(pool.calls.some(call => call.sql.includes('FROM key_contacts WHERE lower(email)')));
    }
  }
});

test('requires explicit purchase type, usable contact identity and trusted manager before opening transaction', async () => {
  const pool = poolHarness();
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, requestType: 'sale' }), /invalid_request_type/);
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, requestType: undefined }), /invalid_request_type/);
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, contact: { name: 'No identifier' } }), /invalid_contact_phone_or_email/);
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, contact: { ...command.contact, phone: '1234' } }), /invalid_contact_phone/);
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, contact: { ...command.contact, email: 'not-an-email' } }), /invalid_contact_email/);
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, status: 'new' }), /invalid_unsupported_fields/);
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, principal: { ...command.principal, role: 'agent' } }), error => error.status === 403);
  const inactivePool = poolHarness({ managerActive: false });
  await assert.rejects(createManualLeadRepository(inactivePool).createLead(command), error => error.status === 403);
  assert.equal(inactivePool.calls.at(-1).sql, 'ROLLBACK');
  assert.equal(pool.calls.length, 0);
});
