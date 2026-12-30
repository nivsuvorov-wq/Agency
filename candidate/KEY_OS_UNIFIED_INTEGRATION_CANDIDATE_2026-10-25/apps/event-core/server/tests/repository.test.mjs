import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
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

function providerRequestHash(value) {
  return createHash('sha256').update(JSON.stringify({
    provider: value.provider,
    submissionId: value.submissionId,
    externalLeadId: value.externalLeadId,
    contact: value.contact,
    source: value.source,
    channel: value.channel,
    utm: value.utm,
    hasPaidAttribution: value.hasPaidAttribution,
    property: value.property,
    interestType: value.interestType,
    interest: value.interest,
    status: value.status
  })).digest('hex');
}

function providerPool({ matches = [], prior = null, insertConflict = false, racePrior = null, agents = [], lastAssigneeId = null } = {}) {
  const calls = [];
  let leadInsertAttempted = false;
  const client = {
    async query(sql, values = []) {
      const text = String(sql);
      calls.push({ sql: text, values });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(text)) return { rowCount: null, rows: [] };
      if (text.includes('pg_advisory_xact_lock')) return { rowCount: 1, rows: [] };
      if (text.includes("SELECT lead_id, raw_metadata->>'requestHash' AS request_hash") && text.includes('FROM key_leads WHERE provider=$1 AND submission_id=$2')) {
        const existing = leadInsertAttempted ? racePrior : prior;
        return existing ? { rowCount: 1, rows: [existing] } : { rowCount: 0, rows: [] };
      }
      if (text.includes('SELECT last_assignee_id')) return { rowCount: 1, rows: [{ last_assignee_id: lastAssigneeId }] };\n      if (text.includes('SELECT id') && text.includes('FROM key_users') && text.includes("role = 'agent'")) {\n        const eligible = agents.filter(agent => !values[0] || agent > values[0]).sort();\n        return eligible.length ? { rowCount: 1, rows: [{ id: eligible[0] }] } : { rowCount: 0, rows: [] };\n      }\n      if (text.includes('UPDATE key_leads') && text.includes('responsible_user_id')) return { rowCount: 1, rows: [{ assignment_version: 2 }] };\n      if (text.includes('UPDATE key_lead_assignment_rotation_state')) { lastAssigneeId = values[0]; return { rowCount: 1, rows: [] }; }\n      if (text.includes('INSERT INTO key_lead_assignments') || text.includes('INSERT INTO key_audit_events')) return { rowCount: 1, rows: [] };\n      if (text.includes('SELECT roots.root_id AS contact_id')) return { rowCount: matches.length, rows: matches };
      if (text.includes('INSERT INTO key_contacts')) return { rowCount: 1, rows: [{ id: 'a8b0d1e2-1234-4234-9234-123456789abc' }] };
      if (text.includes('INSERT INTO key_contact_points')) return { rowCount: 1, rows: [] };
      if (text.includes('INSERT INTO key_leads')) {
        leadInsertAttempted = true;
        return insertConflict ? { rowCount: 0, rows: [] } : { rowCount: 1, rows: [{ lead_id: values[0] }] };
      }
      if (text.includes('INSERT INTO key_contact_identity_review_cases')) return { rowCount: 1, rows: [{ id: 'c8b0d1e2-1234-4234-9234-123456789abc' }] };
      if (text.includes('INSERT INTO key_contact_identity_review_candidates')) return { rowCount: 1, rows: [] };
      throw new Error('Unexpected SQL: ' + text);
    },
    release() {}
  };
  return { calls, pool: { async connect() { return client; } } };
}

test('provider ingress creates a provisional contact with versioned points and no legacy identity columns', async () => {
  const { calls, pool } = providerPool();
  const result = await createLeadRepository(pool).acceptLead(lead());
  assert.deepEqual(result, { duplicate: false, leadId: lead().leadId });
  const contactInsert = calls.find(call => call.sql.includes('INSERT INTO key_contacts'));
  assert.match(contactInsert.sql, /\(name,phone,email,first_touch,last_paid_touch/);
  assert.match(contactInsert.sql, /VALUES \(\$1,'','',/);
  assert.deepEqual(contactInsert.values.slice(0, 1), ['Incoming Name']);
  const points = calls.filter(call => call.sql.includes('INSERT INTO key_contact_points'));
  assert.equal(points.length, 2);
  assert.deepEqual(points.map(call => call.values.slice(1, 3)), [
    ['+7 (900) 123-45-67', '9001234567'],
    ['incoming@example.test', 'incoming@example.test']
  ]);
  const leadInsert = calls.find(call => call.sql.includes('INSERT INTO key_leads'));
  assert.equal(leadInsert.values[1], 'a8b0d1e2-1234-4234-9234-123456789abc');
  assert.equal(JSON.parse(leadInsert.values.at(-1)).requestHash, providerRequestHash(lead()));
  assert.equal(calls.at(-1).sql, 'COMMIT');
});

test('provider intake characterization: current phone normalizer accepts a four-digit value without a format validator', async () => {
  const input = lead({
    contact: { name: 'Short Phone', phone: '1234', email: '' }
  });
  const { calls, pool } = providerPool();
  await createLeadRepository(pool).acceptLead(input);
  const phonePoint = calls.find(call =>
    call.sql.includes("VALUES ($1::uuid,'phone',$2,$3,$4,true)")
  );
  assert.ok(phonePoint);
  assert.deepEqual(phonePoint.values.slice(1, 3), ['1234', '1234']);
});

test('provider intake characterization: email-v1 accepts malformed non-empty text without syntax validation', async () => {
  const input = lead({
    contact: { name: 'Malformed Email', phone: '', email: 'not-an-email' }
  });
  const { calls, pool } = providerPool();
  await createLeadRepository(pool).acceptLead(input);
  const emailPoint = calls.find(call =>
    call.sql.includes("VALUES ($1::uuid,'email',$2,$3,$4,true)")
  );
  assert.ok(emailPoint);
  assert.deepEqual(emailPoint.values.slice(1, 3), ['not-an-email', 'not-an-email']);
});

test('provider ingress preserves all phone/email candidates in a PII-free review case without attaching', async () => {
  const matches = [
    { contact_id: 'b8b0d1e2-1234-4234-9234-123456789abc', matched_kinds: ['phone'] },
    { contact_id: 'c8b0d1e2-1234-4234-9234-123456789abc', matched_kinds: ['email'] }
  ];
  const { calls, pool } = providerPool({ matches });
  await createLeadRepository(pool).acceptLead(lead());
  const contactInsert = calls.find(call => call.sql.includes('INSERT INTO key_contacts'));
  assert.ok(contactInsert, 'a new provisional contact is always created');
  const leadInsert = calls.find(call => call.sql.includes('INSERT INTO key_leads'));
  assert.equal(leadInsert.values[1], 'a8b0d1e2-1234-4234-9234-123456789abc',
    'the new lead is linked to its own provisional contact, not either candidate');
  assert.equal(calls.filter(call => call.sql.includes('INSERT INTO key_contact_identity_review_candidates')).length, 2);
  const review = calls.find(call => call.sql.includes('INSERT INTO key_contact_identity_review_cases'));
  assert.ok(review);
  assert.deepEqual(JSON.parse(review.values[2]), { phoneMatches: 1, emailMatches: 1, candidateCount: 2 });
  const metadata = JSON.parse(leadInsert.values.at(-1));
  assert.equal(metadata.hasPaidAttribution, false);
  assert.match(metadata.requestHash, /^[a-f0-9]{64}$/);
  assert.ok(!JSON.stringify(review.values).includes('9001234567'));
  assert.ok(!JSON.stringify(review.values).includes('incoming@example.test'));
});

test('provider exact retry replays the original lead without creating another contact', async () => {
  const original = lead();
  const { calls, pool } = providerPool({
    prior: { lead_id: original.leadId, request_hash: providerRequestHash(original) }
  });
  const result = await createLeadRepository(pool).acceptLead(original);
  assert.deepEqual(result, { duplicate: true, leadId: original.leadId });
  assert.equal(calls.some(call => call.sql.includes('INSERT INTO key_contacts')), false);
  assert.equal(calls.some(call => call.sql.includes('INSERT INTO key_leads')), false);
});

test('provider reuse of a submission ID with changed payload conflicts before identity writes', async () => {
  const original = lead();
  const changed = lead({ contact: { ...original.contact, name: 'Changed payload' } });
  const { calls, pool } = providerPool({
    prior: { lead_id: original.leadId, request_hash: providerRequestHash(original) }
  });
  await assert.rejects(createLeadRepository(pool).acceptLead(changed),
    error => error.code === 'KEY_PROVIDER_SUBMISSION_IDEMPOTENCY_CONFLICT');
  assert.equal(calls.some(call => call.sql.includes('INSERT INTO key_contacts')), false);
  assert.equal(calls.at(-1).sql, 'ROLLBACK');
});

test('provider unique-key race verifies the winning payload hash before returning duplicate', async () => {
  const original = lead();
  const changed = lead({ contact: { ...original.contact, name: 'Concurrent changed payload' } });
  const { calls, pool } = providerPool({
    insertConflict: true,
    racePrior: { lead_id: original.leadId, request_hash: providerRequestHash(original) }
  });
  await assert.rejects(createLeadRepository(pool).acceptLead(changed),
    error => error.code === 'KEY_PROVIDER_SUBMISSION_IDEMPOTENCY_CONFLICT');
  assert.ok(calls.some(call => call.sql.includes('SELECT lead_id, raw_metadata->>')));
  assert.equal(calls.at(-1).sql, 'ROLLBACK');
});

test('provider identity locks are deterministic opaque hashes, not raw identifiers', async () => {
  const { calls, pool } = providerPool();
  await createLeadRepository(pool).acceptLead(lead());
  const lockValues = calls.filter(call => call.sql.includes('pg_advisory_xact_lock')).map(call => call.values[0]);
  const expected = [
    'contact-identity:' + createHash('sha256').update('phone:9001234567').digest('hex'),
    'contact-identity:' + createHash('sha256').update('email:incoming@example.test').digest('hex')
  ].sort();
  assert.deepEqual(lockValues.slice(1), expected);
  assert.ok(lockValues.every(value => !value.includes('9001234567') && !value.includes('incoming@example.test')));
});


test('new inbound leads receive one deterministic round-robin turn among active-agent candidates', async () => {
  const agents = [
    'b8b0d1e2-1234-4234-9234-123456789abc',
    'c8b0d1e2-1234-4234-9234-123456789abc',
    'd8b0d1e2-1234-4234-9234-123456789abc'
  ];
  const { calls, pool } = providerPool({ agents, lastAssigneeId: agents[0] });
  await createLeadRepository(pool).acceptLead(lead());
  const recipientQuery = calls.find(call => call.sql.includes('FROM key_users') && call.sql.includes("role = 'agent'"));
  assert.deepEqual(recipientQuery.values, [agents[0]]);
  assert.ok(calls.some(call => call.sql.includes('UPDATE key_leads') && call.sql.includes('responsible_user_id')));
  assert.ok(calls.some(call => call.sql.includes('UPDATE key_lead_assignment_rotation_state')));
  const history = calls.find(call => call.sql.includes('INSERT INTO key_lead_assignments'));
  assert.ok(history.sql.includes("'system.automation'"));
  assert.equal(history.values[0], lead().leadId);
  assert.match(history.values[2], /^inbound:[a-f0-9]{64}$/);
  const audit = calls.find(call => call.sql.includes('INSERT INTO key_audit_events'));
  assert.ok(audit.sql.includes("'system.automation'"));
  assert.deepEqual(JSON.parse(audit.values[1]), {
    responsibleUserId: agents[1], assignmentVersion: 2
  });
});

test('round-robin wraps to the first eligible active agent when the cursor reaches the end', async () => {
  const agents = [
    'b8b0d1e2-1234-4234-9234-123456789abc',
    'c8b0d1e2-1234-4234-9234-123456789abc'
  ];
  const { calls, pool } = providerPool({ agents, lastAssigneeId: agents[1] });
  await createLeadRepository(pool).acceptLead(lead());
  const recipientQueries = calls.filter(call => call.sql.includes('FROM key_users') && call.sql.includes("role = 'agent'"));
  assert.equal(recipientQueries.length, 2);
  assert.deepEqual(recipientQueries[0].values, [agents[1]]);
  assert.deepEqual(recipientQueries[1].values, []);
  assert.ok(calls.some(call => call.sql.includes('INSERT INTO key_lead_assignments')));
});

test('no active agents leaves inbound lead unassigned and does not advance the rotation cursor', async () => {
  const { calls, pool } = providerPool({ agents: [] });
  await createLeadRepository(pool).acceptLead(lead());
  assert.ok(calls.some(call => call.sql.includes('INSERT INTO key_leads')));
  assert.ok(!calls.some(call => call.sql.includes('UPDATE key_leads') && call.sql.includes('responsible_user_id')));
  assert.ok(!calls.some(call => call.sql.includes('UPDATE key_lead_assignment_rotation_state')));
  assert.ok(!calls.some(call => call.sql.includes('INSERT INTO key_lead_assignments')));
  assert.ok(!calls.some(call => call.sql.includes('INSERT INTO key_audit_events')));
});

test('provider replay returns before acquiring the round-robin lock', async () => {
  const original = lead();
  const { calls, pool } = providerPool({
    prior: { lead_id: original.leadId, request_hash: providerRequestHash(original) },
    agents: ['b8b0d1e2-1234-4234-9234-123456789abc']
  });
  const result = await createLeadRepository(pool).acceptLead(original);
  assert.deepEqual(result, { duplicate: true, leadId: original.leadId });
  assert.equal(calls.some(call => call.values?.[0] === 'key-os:inbound-lead-round-robin:v1'), false);
});
