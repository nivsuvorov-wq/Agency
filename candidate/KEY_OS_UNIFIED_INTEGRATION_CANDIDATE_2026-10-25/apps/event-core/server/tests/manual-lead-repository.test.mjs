import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createManualLeadRepository } from '../src/manual-lead-repository.mjs';

const actorId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const contactId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const agentId = 'd8b0d1e2-1234-4234-9234-123456789abc';

function poolHarness({ duplicate = false, duplicateHash = null, matches = [], managerActive = true, agentActive = true } = {}) {
  const calls = [];
  const pool = {
    calls,
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ sql, values });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return values[0] === actorId
            ? { rows: [{ id: actorId, role: 'manager', active: managerActive }], rowCount: 1 }
            : { rows: agentActive ? [{ id: agentId, role: 'agent', active: true }] : [], rowCount: agentActive ? 1 : 0 };
          if (sql.includes("provider='manual'")) return duplicate
            ? { rows: [{ lead_id: leadId, contact_id: contactId, request_hash: duplicateHash }], rowCount: 1 }
            : { rows: [], rowCount: 0 };
          if (sql.includes('SELECT roots.root_id AS contact_id')) return { rows: matches, rowCount: matches.length };
          if (sql.includes('INSERT INTO key_contact_points')) return { rows: [], rowCount: 1 };
          if (sql.includes('INSERT INTO key_contact_identity_review_cases')) return { rows: [{ id: 'd8b0d1e2-1234-4234-9234-123456789abc' }], rowCount: 1 };
          if (sql.includes('INSERT INTO key_contact_identity_review_candidates')) return { rows: [], rowCount: 1 };
          if (sql.includes('INSERT INTO key_contacts')) return { rows: [{ id: contactId }], rowCount: 1 };
          if (sql.includes('INSERT INTO key_leads')) return { rows: [{ lead_id: leadId }], rowCount: 1 };
          if (sql.includes('UPDATE key_leads')) return { rows: [{ assignment_version: 2 }], rowCount: 1 };
          if (sql.includes('INSERT INTO key_lead_assignments')) return { rows: [], rowCount: 1 };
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
const expectedHash = createHash('sha256').update(JSON.stringify({ requestType: command.requestType, contact: command.contact, source: command.source, channel: command.channel, interest: command.interest, assignedAgentId: null })).digest('hex');

test('creates provisional contact points, lead and audit atomically using trusted actor', async () => {
  const pool = poolHarness();
  const result = await createManualLeadRepository(pool).createLead(command);
  assert.deepEqual(result, { duplicate: false, leadId, contactId });
  const sql = pool.calls.map(x => x.sql);
  assert.equal(sql[0], 'BEGIN');
  const contactInsert = pool.calls.find(x => x.sql.includes('INSERT INTO key_contacts'));
  assert.match(contactInsert.sql, /VALUES \(\$1,'','',/);
  assert.equal(contactInsert.values[0], command.contact.name);
  const points = pool.calls.filter(x => x.sql.includes('INSERT INTO key_contact_points'));
  assert.equal(points.length, 2);
  assert.deepEqual(points.map(x => x.values.slice(1, 3)), [
    [command.contact.phone, '9001112233'],
    [command.contact.email, 'demo@example.test']
  ]);
  assert.ok(sql.some(x => x.includes('INSERT INTO key_leads')));
  assert.ok(sql.some(x => x.includes('INSERT INTO key_audit_events')));
  assert.equal(sql.at(-1), 'COMMIT');
  const identityLookup = pool.calls.find(x => x.sql.includes('SELECT roots.root_id AS contact_id'));
  assert.deepEqual(identityLookup.values, ['9001112233', 'demo@example.test']);
  const leadInsert = pool.calls.find(x => x.sql.includes('INSERT INTO key_leads'));
  assert.equal(leadInsert.values[1], 'manual');
  assert.equal(leadInsert.values[2], command.requestId);
  assert.equal(leadInsert.values[3], 'purchase');
  assert.equal(leadInsert.values[7], expectedHash);
  assert.match(leadInsert.sql, /request_type/);
  assert.match(leadInsert.sql, /'new'/);
  assert.match(leadInsert.sql, /'manual_manager_ui'/);
  assert.equal(leadInsert.values[8], null, 'no explicit recipient allows the shared database trigger to allocate');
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

test('legacy manual idempotency rows without a payload hash still replay the original result', async () => {
  const pool = poolHarness({ duplicate: true, duplicateHash: null });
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

test('phone and email matching different contacts creates a provisional lead and preserves both review candidates', async () => {
  const matches = [
    { contact_id: contactId, matched_kinds: ['phone'] },
    { contact_id: 'e8b0d1e2-1234-4234-9234-123456789abc', matched_kinds: ['email'] }
  ];
  const pool = poolHarness({ matches });
  const result = await createManualLeadRepository(pool).createLead(command);
  assert.deepEqual(result, { duplicate: false, leadId, contactId });
  const leadInsert = pool.calls.find(x => x.sql.includes('INSERT INTO key_leads'));
  assert.equal(leadInsert.values[0], contactId, 'lead remains linked to its own provisional contact');
  assert.equal(pool.calls.filter(x => x.sql.includes('INSERT INTO key_contact_identity_review_candidates')).length, 2);
  const review = pool.calls.find(x => x.sql.includes('INSERT INTO key_contact_identity_review_cases'));
  assert.deepEqual(JSON.parse(review.values[2]), { phoneMatches: 1, emailMatches: 1, candidateCount: 2 });
  const audit = pool.calls.find(x => x.sql.includes('INSERT INTO key_audit_events'));
  assert.ok(!JSON.stringify(audit.values).includes(command.contact.phone));
  assert.ok(!JSON.stringify(audit.values).includes(command.contact.email));
});

test('requires explicit purchase type, usable contact identity and trusted manager before opening transaction', async () => {
  const pool = poolHarness();
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, requestType: 'sale' }), /invalid_request_type/);
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, requestType: undefined }), /invalid_request_type/);
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, contact: { name: 'No identifier' } }), /invalid_contact_phone_or_email/);
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, status: 'new' }), /invalid_unsupported_fields/);
  await assert.rejects(createManualLeadRepository(pool).createLead({ ...command, principal: { ...command.principal, role: 'agent' } }), error => error.status === 403);
  const inactivePool = poolHarness({ managerActive: false });
  await assert.rejects(createManualLeadRepository(inactivePool).createLead(command), error => error.status === 403);
  assert.equal(inactivePool.calls.at(-1).sql, 'ROLLBACK');
  assert.equal(pool.calls.length, 0);
});


test('manual intake characterization: retains its stricter phone-length and email-shape guards', async () => {
  const pool = poolHarness();
  await assert.rejects(
    createManualLeadRepository(pool).createLead({
      ...command,
      contact: { ...command.contact, email: 'not-an-email' }
    }),
    /invalid_contact_email/
  );
  await assert.rejects(
    createManualLeadRepository(pool).createLead({
      ...command,
      contact: { name: command.contact.name, phone: '1234', email: '' }
    }),
    /invalid_contact_phone/
  );
  assert.equal(pool.calls.length, 0, 'manual intake rejects these values before opening a database connection');
});


test('explicit manager-selected agent is validated and assigned atomically without using the automatic cursor', async () => {
  const pool = poolHarness();
  const result = await createManualLeadRepository(pool).createLead({ ...command, assignedAgentId: agentId });
  assert.deepEqual(result, { duplicate: false, leadId, contactId });
  const leadInsert = pool.calls.find(call => call.sql.includes('INSERT INTO key_leads'));
  assert.equal(leadInsert.values[8], agentId);
  const recipientCheck = pool.calls.find(call => call.sql.includes('SELECT id, role, active FROM key_users') && call.values[0] === agentId);
  assert.deepEqual(recipientCheck.values, [agentId]);
  const assignmentUpdate = pool.calls.find(call => call.sql.includes('UPDATE key_leads'));
  assert.deepEqual(assignmentUpdate.values, [leadId, agentId]);
  const history = pool.calls.find(call => call.sql.includes('INSERT INTO key_lead_assignments'));
  assert.deepEqual(history.values.slice(0, 3), [leadId, agentId, actorId]);
  assert.equal(history.values[3], 'manual:' + createHash('sha256').update(JSON.stringify({
    requestType: command.requestType, contact: command.contact, source: command.source,
    channel: command.channel, interest: command.interest, assignedAgentId: agentId
  })).digest('hex'));
  const assignmentAudit = pool.calls.find(call => call.sql.includes('INSERT INTO key_audit_events') && call.values[1] === leadId);
  assert.equal(assignmentAudit.values[0], actorId);
  assert.equal(JSON.parse(assignmentAudit.values[2]).responsibleUserId, agentId);
  assert.ok(!pool.calls.some(call => call.sql.includes('key_lead_assignment_rotation_state')),
    'explicit manager choice must not advance or read the round-robin cursor');
});

test('explicit manager assignment replay is idempotent and binds the selected agent into the payload hash', async () => {
  const explicitHash = createHash('sha256').update(JSON.stringify({
    requestType: command.requestType, contact: command.contact, source: command.source,
    channel: command.channel, interest: command.interest, assignedAgentId: agentId
  })).digest('hex');
  const pool = poolHarness({ duplicate: true, duplicateHash: explicitHash, agentActive: false });
  const result = await createManualLeadRepository(pool).createLead({ ...command, assignedAgentId: agentId });
  assert.deepEqual(result, { duplicate: true, leadId, contactId });
  assert.equal(pool.calls.some(call => call.sql.includes('SELECT id, role, active FROM key_users') && call.values[0] === agentId), false,
    'an exact retry returns the original assignment even if the agent later becomes inactive');
  assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_lead_assignments')), false);
  const changedSelection = poolHarness({ duplicate: true, duplicateHash: explicitHash });
  await assert.rejects(
    createManualLeadRepository(changedSelection).createLead({ ...command, assignedAgentId: 'e8b0d1e2-1234-4234-9234-123456789abc' }),
    error => error.code === 'KEY_MANUAL_LEAD_IDEMPOTENCY_CONFLICT'
  );
});

test('explicit recipient must be an active agent', async () => {
  const pool = poolHarness({ agentActive: false });
  await assert.rejects(
    createManualLeadRepository(pool).createLead({ ...command, assignedAgentId: agentId }),
    /invalid_assigned_agent_id/
  );
  assert.equal(pool.calls.at(-1).sql, 'ROLLBACK');
  assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_leads')), false);
});
