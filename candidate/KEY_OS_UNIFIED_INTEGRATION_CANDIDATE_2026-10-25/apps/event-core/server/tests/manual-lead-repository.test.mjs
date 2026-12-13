import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createManualLeadRepository } from '../src/manual-lead-repository.mjs';

const actorId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const contactId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'c8b0d1e2-1234-4234-9234-123456789abc';

function poolHarness({ duplicate = false, duplicateHash = null, identityMatch = false, managerActive = true } = {}) {
  const calls = [];
  let auditCount = 0;
  let lastAudit = null;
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
          if (sql.includes('FROM key_contacts WHERE lower(email)')) return { rows: [], rowCount: 0 };
          if (sql.includes('INSERT INTO key_contacts')) return { rows: [{ id: contactId }], rowCount: 1 };
          if (sql.includes('INSERT INTO key_leads')) return { rows: [{ lead_id: leadId }], rowCount: 1 };
          if (sql.includes('INSERT INTO key_audit_events')) {
            auditCount += 1;
            lastAudit = {
              id: String(auditCount), event_type: 'lead.created.manual', entity_type: 'lead',
              entity_id: leadId, occurred_at: new Date('2026-12-10T10:00:00.000Z'),
              after_state: JSON.parse(values[2])
            };
            return { rows: [lastAudit], rowCount: 1 };
          }
          if (/SELECT id::text AS id, event_type/.test(sql) && sql.includes('FROM key_audit_events')) {
            return { rows: lastAudit ? [lastAudit] : [], rowCount: lastAudit ? 1 : 0 };
          }
          if (sql.includes('INSERT INTO key_workflow_trigger_outbox')) return { rows: [{ id: '22222222-2222-4222-8222-222222222222' }], rowCount: 1 };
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
  contact: { name: 'Тестовый контакт', phone: '+7 (900) 111-22-33', email: 'demo@example.test' },
  source: 'Avito', channel: 'phone', property: 'Квартира', interestType: 'buy', interest: 'Двухкомнатная квартира', status: 'new'
};
const expectedHash = createHash('sha256').update(JSON.stringify({ contact: command.contact, source: command.source, channel: command.channel, property: command.property, interestType: command.interestType, interest: command.interest, status: command.status })).digest('hex');

test('creates contact, lead and audit atomically using trusted actor', async () => {
  const pool = poolHarness();
  const result = await createManualLeadRepository(pool).createLead(command);
  assert.deepEqual(result, { duplicate: false, leadId, contactId });
  const sql = pool.calls.map(x => x.sql);
  assert.equal(sql[0], 'BEGIN');
  assert.ok(sql.some(x => x.includes('INSERT INTO key_contacts')));
  assert.ok(sql.some(x => x.includes('INSERT INTO key_leads')));
  assert.ok(sql.some(x => x.includes('INSERT INTO key_audit_events')));
  assert.ok(sql.some(x => x.includes('INSERT INTO key_workflow_trigger_outbox')));
  assert.equal(sql.at(-1), 'COMMIT');
  const phoneLookup = pool.calls.find(x => x.sql.includes('FROM key_contacts WHERE phone_key'));
  assert.equal(phoneLookup.values[0], '9001112233');
  const leadInsert = pool.calls.find(x => x.sql.includes('INSERT INTO key_leads'));
  assert.equal(leadInsert.values[1], 'manual');
  assert.equal(leadInsert.values[2], command.requestId);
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

test('requires a usable contact identity and validates status before opening transaction', async () => {
  const pool = poolHarness();
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, contact: { name: 'No identifier' } }), /invalid_contact_phone_or_email/);
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, status: 'deleted' }), /invalid_status/);
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, principal: { ...command.principal, role: 'agent' } }), error => error.status === 403);
  const inactivePool = poolHarness({ managerActive: false });
  await assert.rejects(createManualLeadRepository(inactivePool).createLead(command), error => error.status === 403);
  assert.equal(inactivePool.calls.at(-1).sql, 'ROLLBACK');
  assert.equal(pool.calls.length, 0);
});
