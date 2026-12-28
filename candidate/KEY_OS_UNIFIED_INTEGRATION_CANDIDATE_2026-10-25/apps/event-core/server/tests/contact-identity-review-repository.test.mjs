import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createContactIdentityReviewRepository } from '../src/contact-identity-review-repository.mjs';

const managerId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const caseId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const provisionalId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const survivorId = 'd8b0d1e2-1234-4234-9234-123456789abc';
const mergeEventId = 'e8b0d1e2-1234-4234-9234-123456789abc';
const unmergeEventId = 'f8b0d1e2-1234-4234-9234-123456789abc';
const requestId = '018f47a2-7f10-7a11-8b12-9c13d4e5f678';
const mergeHash = createHash('sha256').update(JSON.stringify({ action: 'merge', reviewCaseId: caseId, survivorContactId: survivorId })).digest('hex');
const unmergeHash = createHash('sha256').update(JSON.stringify({ action: 'unmerge', mergeEventId })).digest('hex');
const principal = { userId: managerId, role: 'manager', active: true, authMethod: 'server-session', sessionIdHash: 'a'.repeat(64) };

function poolHarness({ prior = [], participants = [provisionalId, survivorId], original = null, remaining = 0 } = {}) {
  const calls = [];
  const pool = {
    calls,
    async query(sql, values = []) {
      calls.push({ kind: 'pool', sql: String(sql), values });
      if (String(sql).includes('FROM key_contact_identity_review_cases') && String(sql).includes("status='open'")) {
        return { rowCount: 1, rows: [{ case_id: caseId, lead_id: 'lead-1', provisional_contact_id: provisionalId, match_summary: { candidateCount: 1 }, created_at: '2026-12-27T00:00:00Z' }] };
      }
      if (String(sql).includes('WITH participants AS')) {
        return { rowCount: 2, rows: [
          { review_case_id: caseId, contact_id: provisionalId, canonical_contact_id: provisionalId, is_provisional: true, matched_kinds: [], name: 'Incoming', phones: ['+7 900 000-00-01'], emails: [] },
          { review_case_id: caseId, contact_id: survivorId, canonical_contact_id: survivorId, is_provisional: false, matched_kinds: ['phone'], name: 'Existing', phones: ['+7 900 000-00-01'], emails: ['existing@example.test'] }
        ] };
      }
      throw new Error('unexpected_pool_sql:' + sql);
    },
    async connect() {
      return {
        async query(sql, values = []) {
          const text = String(sql);
          calls.push({ kind: 'client', sql: text, values });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(text)) return { rowCount: 0, rows: [] };
          if (text.includes('pg_advisory_xact_lock')) return { rowCount: 1, rows: [] };
          if (text.includes('SELECT id,role,active FROM key_users')) return { rowCount: 1, rows: [{ id: managerId, role: 'manager', active: true }] };
          if (text.includes('FROM key_contact_identity_review_cases') && text.includes("status='open'")) return { rowCount: 1, rows: [{ case_id: caseId, lead_id: 'lead-1', provisional_contact_id: provisionalId, status: 'open', match_summary: { phoneMatches: 1, emailMatches: 1, candidateCount: 1 }, created_at: '2026-12-27T00:00:00Z' }] };
          if (text.includes('SELECT DISTINCT roots.root_id AS contact_id')) return {
            rowCount: participants.length, rows: participants.map(contact_id => ({ contact_id }))
          };
          if (text.includes('WITH participants AS')) return { rowCount: 2, rows: [{ review_case_id: caseId, contact_id: provisionalId, canonical_contact_id: provisionalId, is_provisional: true, matched_kinds: [], name: 'Incoming', phones: ['+7 900 000-00-02'], emails: ['incoming@example.test'] }, { review_case_id: caseId, contact_id: survivorId, canonical_contact_id: survivorId, is_provisional: false, matched_kinds: ['email','phone'], name: 'Existing', phones: ['+7 900 000-00-01'], emails: ['existing@example.test'] }] };
          if (text.includes('FROM key_contact_merge_events merged') && text.includes('source.active_merge_event_id=merged.id')) return { rowCount: 1, rows: [{ merge_event_id: mergeEventId, review_case_id: caseId, source_contact_id: provisionalId, target_contact_id: survivorId, source_name: 'Incoming', source_phones: ['+7 900 000-00-02'], source_emails: ['incoming@example.test'], target_name: 'Existing', target_phones: ['+7 900 000-00-01'], target_emails: ['existing@example.test'], created_at: '2026-12-27T00:00:00Z' }] };
          if (text.includes('SELECT id,action,request_hash FROM key_contact_merge_events')) return { rowCount: prior.length, rows: prior };
          if (text.includes('SELECT id,provisional_contact_id,status')) return { rowCount: 1, rows: [{ id: caseId, provisional_contact_id: provisionalId, status: 'open' }] };
          if (text.includes('SELECT id,status FROM key_contact_identity_review_cases')) return { rowCount: 1, rows: [{ id: caseId, status: 'merged' }] };
          if (text.includes('SELECT DISTINCT roots.root_id AS contact_id')) return { rowCount: participants.length, rows: participants.map(contact_id => ({ contact_id })) };
          if (text.includes('SELECT id,merged_into_contact_id FROM key_contacts')) return { rowCount: participants.length, rows: participants.map(id => ({ id, merged_into_contact_id: null })) };
          if (text.includes('INSERT INTO key_contact_merge_events') && text.includes("'merged'")) return { rowCount: 1, rows: [{ id: mergeEventId }] };
          if (text.includes('INSERT INTO key_contact_merge_events') && text.includes("'unmerged'")) return { rowCount: 1, rows: [{ id: unmergeEventId }] };
          if (text.includes('INSERT INTO key_audit_events')) return { rowCount: 1, rows: [] };
          if (text.includes('UPDATE key_contacts') && text.includes('SET merged_into_contact_id=$2')) return { rowCount: 1, rows: [{ id: provisionalId }] };
          if (text.includes('UPDATE key_contacts') && text.includes('SET merged_into_contact_id=NULL')) return { rowCount: 1, rows: [{ id: provisionalId }] };
          if (text.includes('UPDATE key_contact_identity_review_cases') && text.includes("SET status='merged'")) return { rowCount: 1, rows: [] };
          if (text.includes('SELECT id,review_case_id,source_contact_id,target_contact_id,action')) return original
            ? { rowCount: 1, rows: [original] } : { rowCount: 0, rows: [] };
          if (text.includes('SELECT id FROM key_contacts') && text.includes('active_merge_event_id=$3')) return { rowCount: 1, rows: [{ id: provisionalId }] };
          if (text.includes('SELECT count(*)::int AS count')) return { rowCount: 1, rows: [{ count: remaining }] };
          if (text.includes('UPDATE key_contact_identity_review_cases') && text.includes("SET status='open'")) return { rowCount: 1, rows: [] };
          throw new Error('unexpected_client_sql:' + text);
        },
        release() {}
      };
    }
  };
  return pool;
}

test('review queue returns full PII only through the manager-scoped case workflow', async () => {
  const pool = poolHarness();
  const repo = createContactIdentityReviewRepository(pool);
  const items = await repo.listOpenCases(principal);
  assert.equal(items.length, 1);
  assert.equal(items[0].caseId, caseId);
  assert.equal(items[0].participants.length, 2);
  assert.equal(items[0].participants[1].phone, '+7 900 000-00-01');
  assert.equal(items[0].participants[1].email, 'existing@example.test');
  const clientCalls = pool.calls.filter(call => call.kind === 'client');
  assert.equal(clientCalls[0].sql, 'BEGIN');
  assert.ok(clientCalls.findIndex(call => call.sql.includes('FROM key_users')) < clientCalls.findIndex(call => call.sql.includes('FROM key_contact_identity_review_cases')));
  assert.equal(clientCalls.at(-1).sql, 'COMMIT');
  let calls = 0;
  const deniedRepo = createContactIdentityReviewRepository({
    async query() { calls++; },
    async connect() {
      calls++;
      return { async query() { calls++; return { rowCount: 0, rows: [] }; }, release() {} };
    }
  });
  await assert.rejects(deniedRepo.listOpenCases({ ...principal, role: 'agent' }), error => error.status === 403);
  assert.equal(calls, 0);
});

test('merge selects only a participant, creates one alias event and preserves original contact rows', async () => {
  const pool = poolHarness();
  const repo = createContactIdentityReviewRepository(pool);
  const result = await repo.mergeReviewCase(principal, { reviewCaseId: caseId, survivorContactId: survivorId, requestId });
  assert.deepEqual(result, { duplicate: false, reviewCaseId: caseId, survivorContactId: survivorId, mergeEventIds: [mergeEventId] });
  const sql = pool.calls.filter(call => call.kind === 'client');
  assert.ok(sql.some(call => call.sql.includes('INSERT INTO key_contact_merge_events') && call.sql.includes("'merged'")));
  const pointer = sql.find(call => call.sql.includes('UPDATE key_contacts') && call.sql.includes('SET merged_into_contact_id=$2'));
  assert.deepEqual(pointer.values.slice(0, 4), [provisionalId, survivorId, managerId, mergeEventId]);
  assert.ok(sql.some(call => call.sql.includes("SET status='merged'")));
  const audit = sql.filter(call => call.sql.includes('INSERT INTO key_audit_events'));
  assert.equal(audit.length, 1, 'merge must append one audit event for its alias');
  assert.equal(audit[0].values[1], mergeEventId);
  assert.deepEqual(JSON.parse(audit[0].values[2]), {
    reviewCaseId: caseId, sourceContactId: provisionalId, targetContactId: survivorId
  });
  assert.equal(JSON.stringify(audit).includes('+7 900 000-00-01'), false);
  assert.equal(JSON.stringify(audit).includes('existing@example.test'), false);
  assert.equal(sql.at(-1).sql, 'COMMIT');
  assert.ok(!JSON.stringify(sql.map(call => call.values)).includes('+7 900 000-00-01'));
});

test('merge retries replay the original event without inserting another alias', async () => {
  const pool = poolHarness({ prior: [{ id: mergeEventId, action: 'merged', request_hash: mergeHash }] });
  const repo = createContactIdentityReviewRepository(pool);
  const result = await repo.mergeReviewCase(principal, { reviewCaseId: caseId, survivorContactId: survivorId, requestId });
  assert.equal(result.duplicate, true);
  assert.equal(pool.calls.some(call => call.kind === 'client' && call.sql.includes('INSERT INTO key_contact_merge_events')), false);
});

test('merge refuses a survivor outside the review case and rolls back', async () => {
  const pool = poolHarness({ participants: [provisionalId] });
  const repo = createContactIdentityReviewRepository(pool);
  await assert.rejects(repo.mergeReviewCase(principal, { reviewCaseId: caseId, survivorContactId: survivorId, requestId }),
    error => error.status === 409 && error.code === 'contact_identity_survivor_not_in_review_case');
  assert.equal(pool.calls.filter(call => call.kind === 'client').at(-1).sql, 'ROLLBACK');
});

test('unmerge removes only the referenced active alias and records a compensating event', async () => {
  const pool = poolHarness({
    original: { id: mergeEventId, review_case_id: caseId, source_contact_id: provisionalId, target_contact_id: survivorId, action: 'merged' },
    remaining: 0
  });
  const repo = createContactIdentityReviewRepository(pool);
  const result = await repo.unmergeContact(principal, { mergeEventId, requestId });
  assert.deepEqual(result, { duplicate: false, mergeEventId, unmergeEventId, reviewCaseReopened: true });
  const sql = pool.calls.filter(call => call.kind === 'client');
  assert.ok(sql.some(call => call.sql.includes('reverses_event_id') && call.sql.includes("'unmerged'")));
  const clear = sql.find(call => call.sql.includes('SET merged_into_contact_id=NULL'));
  assert.deepEqual(clear.values, [provisionalId, mergeEventId]);
  assert.ok(sql.some(call => call.sql.includes("SET status='open'")));
  const audit = sql.filter(call => call.sql.includes('INSERT INTO key_audit_events'));
  assert.equal(audit.length, 1, 'unmerge must append one compensating audit event');
  assert.equal(audit[0].values[1], unmergeEventId);
  assert.deepEqual(JSON.parse(audit[0].values[2]), {
    reviewCaseId: caseId,
    sourceContactId: provisionalId,
    targetContactId: survivorId,
    reversesEventId: mergeEventId
  });
  assert.equal(JSON.stringify(audit).includes('+7 900 000-00-01'), false);
  assert.equal(JSON.stringify(audit).includes('existing@example.test'), false);
  assert.equal(sql.at(-1).sql, 'COMMIT');
});

test('immutable merge-event reads avoid UPDATE locks while mutable pointer rows remain serialized', async () => {
  const mergePool = poolHarness();
  const mergeRepo = createContactIdentityReviewRepository(mergePool);
  await mergeRepo.mergeReviewCase(principal, { reviewCaseId: caseId, survivorContactId: survivorId, requestId });
  const mergeCalls = mergePool.calls.filter(call => call.kind === 'client');
  const mergeEventReads = mergeCalls.filter(call => call.sql.includes('FROM key_contact_merge_events'));
  assert.ok(mergeEventReads.length > 0);
  assert.ok(mergeEventReads.every(call => !/FOR UPDATE/i.test(call.sql)));
  assert.ok(mergeCalls.some(call => call.sql.includes('FROM key_contact_identity_review_cases') && /FOR UPDATE/i.test(call.sql)));
  assert.ok(mergeCalls.some(call => call.sql.includes('FROM key_contacts') && /FOR UPDATE/i.test(call.sql)));

  const unmergePool = poolHarness({
    original: { id: mergeEventId, review_case_id: caseId, source_contact_id: provisionalId, target_contact_id: survivorId, action: 'merged' },
    remaining: 0
  });
  const unmergeRepo = createContactIdentityReviewRepository(unmergePool);
  await unmergeRepo.unmergeContact(principal, { mergeEventId, requestId });
  const unmergeCalls = unmergePool.calls.filter(call => call.kind === 'client');
  const unmergeEventReads = unmergeCalls.filter(call => call.sql.includes('FROM key_contact_merge_events'));
  assert.ok(unmergeEventReads.length > 0);
  assert.ok(unmergeEventReads.every(call => !/FOR UPDATE/i.test(call.sql)));
  assert.ok(unmergeCalls.some(call => call.sql.includes('FROM key_contact_identity_review_cases') && /FOR UPDATE/i.test(call.sql)));
  assert.ok(unmergeCalls.some(call => call.sql.includes('FROM key_contacts') && /FOR UPDATE/i.test(call.sql)));
});

test('unmerge retry replays and a stale or already-reversed alias is rejected', async () => {
  const prior = [{ id: unmergeEventId, action: 'unmerged', request_hash: unmergeHash }];
  const retryPool = poolHarness({ prior });
  const repo = createContactIdentityReviewRepository(retryPool);
  const retry = await repo.unmergeContact(principal, { mergeEventId, requestId });
  assert.equal(retry.duplicate, true);
  assert.equal(retryPool.calls.some(call => call.kind === 'client' && call.sql.includes('INSERT INTO key_contact_merge_events')), false);

  const stalePool = poolHarness({ original: { id: mergeEventId, review_case_id: caseId, source_contact_id: provisionalId, target_contact_id: survivorId, action: 'merged' } });
  const staleClient = stalePool.connect;
  const repoStale = createContactIdentityReviewRepository({
    async query() { throw new Error('unused'); },
    async connect() {
      const client = await staleClient.call(stalePool);
      const originalQuery = client.query.bind(client);
      client.query = async (sql, values) => {
        if (String(sql).includes('SELECT id FROM key_contacts') && String(sql).includes('active_merge_event_id=$3')) return { rowCount: 0, rows: [] };
        return originalQuery(sql, values);
      };
      return client;
    }
  });
  await assert.rejects(repoStale.unmergeContact(principal, { mergeEventId, requestId }), error => error.status === 409);
});


test('active merge PII is read only after an active-manager check in the same transaction', async () => {
  const pool = poolHarness();
  const repo = createContactIdentityReviewRepository(pool);
  const items = await repo.listActiveMerges(principal, { limit: 50 });
  assert.equal(items.length, 1);
  assert.equal(items[0].sourceContact.name, 'Incoming');
  assert.equal(items[0].targetContact.name, 'Existing');
  const clientCalls = pool.calls.filter(call => call.kind === 'client');
  assert.equal(clientCalls[0].sql, 'BEGIN');
  const activeManagerIndex = clientCalls.findIndex(call => call.sql.includes('FROM key_users'));
  const piiReadIndex = clientCalls.findIndex(call => call.sql.includes('FROM key_contact_merge_events merged'));
  assert.ok(activeManagerIndex >= 0 && activeManagerIndex < piiReadIndex);
  assert.equal(clientCalls.at(-1).sql, 'COMMIT');
});
