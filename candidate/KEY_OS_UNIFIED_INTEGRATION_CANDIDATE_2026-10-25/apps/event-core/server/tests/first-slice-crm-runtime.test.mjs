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
      if (sql.includes('FROM key_leads AS l') && sql.includes('WHERE l.responsible_user_id')) return { rows: [] };
      if (sql.includes('FROM key_contacts AS c')) return { rows: [] };
      if (sql.includes('FROM key_tasks AS t') && sql.includes('JOIN key_leads')) return { rows: [] };
      throw new Error('unexpected_pool_query');
    },
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ kind: 'client', sql, values });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };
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
  const leads = await runtime.handleCrmRequest({ method: 'GET', url: '/api/crm/leads' });
  assert.equal(leads.status, 200);
  const tasks = await runtime.handleCrmRequest({ method: 'GET', url: '/api/crm/tasks' });
  assert.equal(tasks.status, 200);
  const contacts = await runtime.handleCrmRequest({ method: 'GET', url: '/api/crm/contacts/' + leadId });
  assert.equal(contacts.status, 404);

  const managerRuntime = createFirstSliceCrmRuntime({ pool: fakePool(), authRuntime: authRuntime('manager') });
  assert.equal((await managerRuntime.handleCrmRequest({ method: 'GET', url: '/api/crm/tasks' })).status, 403);
  assert.equal((await managerRuntime.handleCrmRequest({ method: 'GET', url: '/api/crm/contacts/' + leadId })).status, 403);
});

test('actual Node HTTP boundary authorizes task completion and writes audit transactionally', async () => {
  const pool = fakePool();
  const crm = createFirstSliceCrmRuntime({ pool, authRuntime: authRuntime('agent') });
  await withServer({ crmHandler: crm.handleCrmRequest }, async baseUrl => {
    const response = await fetch(baseUrl + '/api/crm/tasks/' + taskId + '/status', {
      method: 'PATCH',
      headers: {
        origin,
        'content-type': 'application/json',
        'x-csrf-token': 'csrf-test'
      },
      body: JSON.stringify({ status: 'completed' })
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).item.status, 'completed');
    const sql = pool.calls.filter(x => x.kind === 'client').map(x => x.sql);
    assert.ok(sql.some(x => x.includes('FOR UPDATE OF t')), 'task ownership/status must be checked under row lock');
    assert.ok(sql.some(x => x.includes('UPDATE key_tasks AS t')));
    assert.ok(sql.some(x => x.includes('INSERT INTO key_audit_events')));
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
