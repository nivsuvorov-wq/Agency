import test from 'node:test';
import assert from 'node:assert/strict';
import { createFirstSliceCrmRuntime } from '../src/first-slice-crm-runtime.mjs';
import { createFirstSliceActionAuthorizer } from '../src/authz.mjs';
import { createKeyHttpServer } from '../src/http-server.mjs';

const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const taskId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const origin = 'https://crm.example.test';

function fakePool() {
  const calls = [];
  const pool = {
    calls,
    async query(sql, values = []) {
      calls.push({ kind: 'pool', sql, values });
      if (sql.includes('FROM key_leads AS l') && sql.includes('WHERE l.lead_id = $1::uuid AND l.responsible_user_id')) {
        return { rows: [{ lead_id: leadId, contact_id: agentId, responsible_user_id: agentId }] };
      }
      if (sql.includes('FROM key_leads AS l') && sql.includes('WHERE l.responsible_user_id')) return { rows: [] };
      if (sql.includes('FROM key_contacts AS c')) return { rows: [] };
      if (sql.includes('FROM key_users') && sql.includes("role='agent'")) return { rows: [{ id: 'd8b0d1e2-1234-4234-9234-123456789abc', display_name: 'Agent One', email: 'agent@example.test' }] };
      if (sql.includes('FROM key_tasks AS t') && sql.includes('JOIN key_leads')) return { rows: [] };
      throw new Error('unexpected_pool_query');
    },
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ kind: 'client', sql, values });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };
          if (sql.includes('pg_advisory_xact_lock')) return { rowCount: 1, rows: [] };
          if (sql.includes('SELECT id, role, active') && sql.includes('FROM key_users')) {
            return { rowCount: 2, rows: [
              { id: agentId, role: 'manager', active: true },
              { id: 'd8b0d1e2-1234-4234-9234-123456789abc', role: 'agent', active: true }
            ] };
          }
          if (sql.includes('SELECT payload_hash, result') && sql.includes('key_lead_assignment_commands')) {
            return { rowCount: 0, rows: [] };
          }
          if (sql.includes('SELECT lead_id, responsible_user_id, assignment_version') && sql.includes('FROM key_leads')) {
            return { rowCount: 1, rows: [{ lead_id: leadId, responsible_user_id: null, assignment_version: 1 }] };
          }
          if (sql.includes('UPDATE key_leads') && sql.includes('SET responsible_user_id')) {
            return { rowCount: 1, rows: [{ assignment_version: 2 }] };
          }
          if (sql.includes('pg_advisory_xact_lock')) return { rowCount: 1, rows: [] };
          if (sql.includes('SELECT t.id, t.contact_id, t.lead_id')) {
            return { rowCount: 1, rows: [{
              id: taskId, contact_id: leadId, lead_id: leadId, title: 'Follow up',
              status: 'open', assignment_version: 4, updated_at: '2026-11-01T00:00:00.000Z'
            }] };
          }
          if (sql.includes('UPDATE key_tasks AS t')) {
            return { rowCount: 1, rows: [{
              id: taskId, contact_id: leadId, lead_id: leadId, title: 'Follow up',
              status: values[2], assignment_version: 5, updated_at: '2026-11-01T00:01:00.000Z'
            }] };
          }
          if (sql.includes('FROM key_leads') && sql.includes('FOR UPDATE')) {
            return { rowCount: 1, rows: [{ lead_id: leadId, responsible_user_id: agentId }] };
          }
          if (sql.includes('FROM key_interactions i')) return { rowCount: 0, rows: [] };
          if (sql.includes('FROM key_contacts WHERE id=$1 FOR UPDATE')) return { rowCount: 1, rows: [{ id: values[0] }] };
          if (sql.includes('FROM key_users WHERE id=$1 AND active=true')) return { rowCount: 1, rows: [{ id: values[0] }] };
          if (sql.includes('INSERT INTO key_interactions')) return { rowCount: 1, rows: [{ id: 'd8b0d1e2-1234-4234-9234-123456789abc' }] };
          if (sql.includes('INSERT INTO key_tasks')) return { rowCount: 1, rows: [{ id: 'e8b0d1e2-1234-4234-9234-123456789abc' }] };
          if (sql.includes('INSERT INTO key_lead_assignments')) return { rowCount: 1, rows: [] };
          if (sql.includes('INSERT INTO key_lead_assignment_commands')) return { rowCount: 1, rows: [] };
          if (sql.includes('INSERT INTO key_audit_events')) return { rowCount: 1, rows: [] };
          throw new Error('unexpected_transaction_query');
        },
        release() { calls.push({ kind: 'release' }); }
      };
    }
  };
  return pool;
}

function authRuntime(role = 'agent') {
  return {
    async resolvePrincipal() {
      return { userId: agentId, role, active: true, authMethod: 'server-session', sessionIdHash: 'a'.repeat(64) };
    },
    authorizeAction: createFirstSliceActionAuthorizer(),
    async verifyMutationRequest(request) {
      return request.headers?.origin === origin && request.headers?.['x-csrf-token'] === 'csrf-test';
    }
  };
}

async function withServer(options, callback) {
  const server = createKeyHttpServer({
    ingress: async () => ({ status: 200, body: {} }),
    voiceTranscription: async () => ({ status: 200, body: {} }),
    getVoicePrincipal: () => null,
    maxAudioBytes: 1024,
    internalApiToken: 'test-only',
    ...options
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  try {
    await callback('http://127.0.0.1:' + server.address().port);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

test('CRM runtime refuses incomplete auth or a non-canonical pool', () => {
  assert.throws(() => createFirstSliceCrmRuntime(), /canonical_event_core_postgres_pool_required/);
  assert.throws(() => createFirstSliceCrmRuntime({ pool: fakePool() }), /complete_employee_auth_runtime_required/);
});

test('composed CRM handler reads through scoped repositories and denies manager task access', async () => {
  const pool = fakePool();
  const runtime = createFirstSliceCrmRuntime({ pool, authRuntime: authRuntime('agent') });
  assert.equal(runtime.bankIntegrations.tochka.getStatus().provider, 'tochka');
  assert.equal(runtime.bankIntegrations.tochka.getStatus().configured, false);
  assert.equal(runtime.bankIntegrations.tochka.getStatus().paymentCapabilities, false);
  assert.equal(runtime.bankIntegrations.tochkaStatementArchive.enabled, false);
  assert.equal(runtime.bankIntegrations.tochkaImportPipeline.getStatus().enabled, false);
  assert.equal(runtime.bankIntegrations.tochkaImportPipeline.getStatus().cashMovementCreationEnabled, false);
  assert.equal(typeof runtime.bankIntegrations.tochkaStatementRegistry.buildDraft, 'function');
  assert.equal('deleteStatementArtifact' in runtime.bankIntegrations.tochkaStatementArchive, false);
  const preparedRuntime = createFirstSliceCrmRuntime({
    pool: fakePool(),
    authRuntime: authRuntime('manager'),
    tochkaAccountId: 'account-001',
    tochkaTransport: {
      async initStatement() { return { statementId: 'statement-001' }; },
      async getStatement() { return { envelope: {}, rawBody: Buffer.from('{}') }; }
    },
    statementArchiveStorage: { enabled: true, async putStatementArtifact() { return {}; } },
    tochkaIdentityLookup: { async findExistingSourceIdentities() { return []; } },
    tochkaMovementMatcher: { async findExactMatches() { return []; } }
  });
  assert.equal(preparedRuntime.bankIntegrations.tochka.getStatus().configured, true);
  assert.equal(preparedRuntime.bankIntegrations.tochkaImportPipeline.getStatus().enabled, true);
  assert.equal(preparedRuntime.bankIntegrations.tochkaImportPipeline.getStatus().reconciliationEnabled, false);
  const leads = await runtime.handleCrmRequest({ method: 'GET', url: '/api/crm/leads' });
  assert.equal(leads.status, 200);
  const tasks = await runtime.handleCrmRequest({ method: 'GET', url: '/api/crm/tasks' });
  assert.equal(tasks.status, 200);
  const contacts = await runtime.handleCrmRequest({ method: 'GET', url: '/api/crm/contacts/' + leadId });
  assert.equal(contacts.status, 404);

  const managerRuntime = createFirstSliceCrmRuntime({ pool: fakePool(), authRuntime: authRuntime('manager') });
  assert.equal((await managerRuntime.handleCrmRequest({ method: 'GET', url: '/api/crm/tasks' })).status, 403);
  const agents = await managerRuntime.handleCrmRequest({ method: 'GET', url: '/api/crm/agents?limit=10' });
  assert.equal(agents.status, 200);
  assert.equal(agents.body.items[0].display_name, 'Agent One');
  assert.equal((await managerRuntime.handleCrmRequest({ method: 'GET', url: '/api/crm/contacts/' + leadId })).status, 403);
});

test('actual Node HTTP boundary assigns an unassigned lead through the manager runtime', async () => {
  const pool = fakePool();
  const crm = createFirstSliceCrmRuntime({ pool, authRuntime: authRuntime('manager') });
  const targetAgentId = 'd8b0d1e2-1234-4234-9234-123456789abc';
  await withServer({ crmHandler: crm.handleCrmRequest }, async baseUrl => {
    const response = await fetch(baseUrl + '/api/crm/leads/' + leadId + '/assignment', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', 'x-csrf-token': 'csrf-test' },
      body: JSON.stringify({
        targetAgentId,
        expectedCurrentAssigneeId: null,
        expectedLeadVersion: 1,
        requestId: 'http-lead-assignment-1'
      })
    });
    assert.equal(response.status, 201);
    const payload = await response.json();
    assert.equal(payload.item.assigneeId, targetAgentId);
    assert.equal(payload.item.leadVersion, 2);
    const sql = pool.calls.filter(x => x.kind === 'client').map(x => x.sql);
    assert.ok(sql.includes('BEGIN'));
    assert.ok(sql.some(x => x.includes('UPDATE key_leads') && x.includes('responsible_user_id')));
    assert.ok(sql.some(x => x.includes('INSERT INTO key_lead_assignments')));
    assert.ok(sql.some(x => x.includes('INSERT INTO key_lead_assignment_commands')));
    assert.ok(sql.some(x => x.includes('INSERT INTO key_audit_events')));
    assert.ok(sql.includes('COMMIT'));
  });
});

test('actual Node HTTP boundary authorizes task completion and writes audit transactionally', async () => {
  const pool = fakePool();
  const crm = createFirstSliceCrmRuntime({ pool, authRuntime: authRuntime('agent') });
  await withServer({ crmHandler: crm.handleCrmRequest }, async baseUrl => {
    const response = await fetch(baseUrl + '/api/crm/tasks/' + taskId + '/status', {
      method: 'PATCH',
      headers: { origin, 'content-type': 'application/json', 'x-csrf-token': 'csrf-test' },
      body: JSON.stringify({ status: 'completed' })
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).item.status, 'completed');
    const sql = pool.calls.filter(x => x.kind === 'client').map(x => x.sql);
    assert.ok(sql.some(x => x.includes('FOR UPDATE OF t')));
    assert.ok(sql.some(x => x.includes('UPDATE key_tasks AS t')));
    assert.ok(sql.some(x => x.includes('INSERT INTO key_audit_events')));
    assert.ok(sql.indexOf('INSERT INTO key_audit_events') < sql.indexOf('COMMIT'));
  });
});

test('actual Node HTTP boundary records an assigned-agent interaction and next task atomically', async () => {
  const pool = fakePool();
  const crm = createFirstSliceCrmRuntime({ pool, authRuntime: authRuntime('agent') });
  await withServer({ crmHandler: crm.handleCrmRequest }, async baseUrl => {
    const response = await fetch(baseUrl + '/api/crm/leads/' + leadId + '/interactions', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', 'x-csrf-token': 'csrf-test' },
      body: JSON.stringify({
        idempotencyKey: 'http-interaction-command-1',
        channel: 'phone',
        direction: 'outbound',
        occurredAt: '2026-12-09T12:00:00.000Z',
        outcome: 'connected',
        notes: 'Discussed buyer requirements',
        nextTask: { title: 'Send shortlist', dueAt: '2026-12-10T12:00:00.000Z', priority: 'normal' }
      })
    });
    assert.equal(response.status, 201);
    const payload = await response.json();
    assert.equal(payload.item.duplicate, false);
    const sql = pool.calls.filter(x => x.kind === 'client').map(x => x.sql);
    assert.ok(sql.includes('BEGIN'));
    assert.ok(sql.some(x => x.includes('FROM key_leads') && x.includes('FOR UPDATE')));
    assert.ok(sql.some(x => x.includes('INSERT INTO key_interactions')));
    assert.ok(sql.some(x => x.includes('INSERT INTO key_tasks')));
    assert.equal(sql.filter(x => x.includes('INSERT INTO key_audit_events')).length, 2);
    assert.ok(sql.indexOf('INSERT INTO key_audit_events') < sql.indexOf('COMMIT'));
  });
});

test('actual Node HTTP boundary denies manager task status and rejects bad CSRF before writes', async () => {
  const managerPool = fakePool();
  const managerCrm = createFirstSliceCrmRuntime({ pool: managerPool, authRuntime: authRuntime('manager') });
  await withServer({ crmHandler: managerCrm.handleCrmRequest }, async baseUrl => {
    const response = await fetch(baseUrl + '/api/crm/tasks/' + taskId + '/status', {
      method: 'PATCH',
      headers: { origin, 'content-type': 'application/json', 'x-csrf-token': 'csrf-test' },
      body: JSON.stringify({ status: 'completed' })
    });
    assert.equal(response.status, 403);
    assert.equal(managerPool.calls.some(x => x.kind === 'client' && x.sql.includes('UPDATE key_tasks')), false);
  });

  const agentPool = fakePool();
  const agentCrm = createFirstSliceCrmRuntime({ pool: agentPool, authRuntime: {
    ...authRuntime('agent'),
    async verifyMutationRequest() { return false; }
  } });
  await withServer({ crmHandler: agentCrm.handleCrmRequest }, async baseUrl => {
    const response = await fetch(baseUrl + '/api/crm/tasks/' + taskId + '/status', {
      method: 'PATCH',
      headers: { origin, 'content-type': 'application/json', 'x-csrf-token': 'bad' },
      body: JSON.stringify({ status: 'completed' })
    });
    assert.equal(response.status, 403);
    assert.equal(agentPool.calls.some(x => x.kind === 'client' && x.sql.includes('UPDATE key_tasks')), false);
  });
});


test('runtime booking policy permits only the lead current responsible agent as booking beneficiary', async () => {
  const managerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const assignedAgentId = 'd8b0d1e2-1234-4234-9234-123456789abc';
  const otherAgentId = 'e8b0d1e2-1234-4234-9234-123456789abc';
  const contactId = 'f8b0d1e2-1234-4234-9234-123456789abc';
  const calls = [];
  const pool = {
    calls,
    async query() { throw new Error('unexpected_pool_level_query'); },
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ sql, values });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };
          if (sql.includes('pg_advisory_xact_lock')) return { rowCount: 1, rows: [] };
          if (sql.includes('SELECT id, role, active FROM key_users WHERE id=$1 FOR SHARE')) {
            const id = values[0];
            return { rowCount: 1, rows: [id === managerId
              ? { id, role: 'manager', active: true }
              : { id, role: 'agent', active: true }] };
          }
          if (sql.includes('FROM key_deals d') && sql.includes('idempotency_key')) return { rowCount: 0, rows: [] };
          if (sql.includes('FROM key_leads') && sql.includes('FOR UPDATE')) {
            return { rowCount: 1, rows: [{
              lead_id: leadId, contact_id: contactId, responsible_user_id: assignedAgentId
            }] };
          }
          if (sql.includes('INSERT INTO key_deals')) return { rowCount: 1, rows: [{
            id: '11111111-1111-4111-8111-111111111111',
            lead_id: leadId, contact_id: contactId, booking_agent_id: values[2], booked_at: values[3]
          }] };
          throw new Error('unexpected_booking_query: ' + sql);
        },
        release() {}
      };
    }
  };
  const runtime = createFirstSliceCrmRuntime({
    pool,
    authRuntime: {
      async resolvePrincipal() {
        return { userId: managerId, role: 'manager', active: true };
      },
      authorizeAction: createFirstSliceActionAuthorizer(),
      async verifyMutationRequest() { return true; }
    }
  });
  const url = '/api/crm/leads/' + leadId + '/deals';
  const command = agent => ({
    idempotencyKey: 'runtime-booking-' + agent,
    bookingAgentId: agent,
    bookedAt: '2026-12-11T12:00:00.000Z'
  });

  await withServer({ crmHandler: runtime.handleCrmRequest }, async baseUrl => {
    const denied = await fetch(baseUrl + url, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', 'x-csrf-token': 'csrf-test' },
      body: JSON.stringify(command(otherAgentId))
    });
    assert.equal(denied.status, 403);
    assert.equal(calls.some(call => call.sql.includes('INSERT INTO key_deals')), false,
      'a manager cannot book on behalf of an agent who is not currently responsible for the lead');

    const accepted = await fetch(baseUrl + url, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', 'x-csrf-token': 'csrf-test' },
      body: JSON.stringify(command(assignedAgentId))
    });
    assert.equal(accepted.status, 201);
    const payload = await accepted.json();
    assert.equal(payload.item.bookingAgentId, assignedAgentId);
  });
  const insert = calls.find(call => call.sql.includes('INSERT INTO key_deals'));
  assert.ok(insert);
  assert.equal(insert.values[2], assignedAgentId);
});
