import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { createHmac } from 'node:crypto';
import { createKeyHttpServer } from '../src/http-server.mjs';
import { createIngressHandler } from '../src/adapter.mjs';
import { createAuthenticatedCrmHttpHandler } from '../src/crm-http.mjs';
import { createBrowserMutationVerifier, hashCsrfToken } from '../src/browser-mutation-integrity.mjs';
import { hasPermission, KEY_OS_FIRST_SLICE_ACTION_POLICY } from '../src/authz.mjs';

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return `http://127.0.0.1:${server.address().port}`;
}

async function close(server) {
  await new Promise((resolve) => server.close(resolve));
}

function createTestServer() {
  const secret = 'test-secret';
  const ingress = createIngressHandler({
    repository: { async acceptLead(lead) { return { duplicate: false, leadId: lead.leadId }; } },
    providerSecrets: { 'form-test': secret },
    clock: () => new Date('2026-10-22T10:00:00Z')
  });
  const server = createKeyHttpServer({
    ingress,
    voiceTranscription: async () => ({ status: 200, body: { text: 'test' } }),
    getVoicePrincipal: () => ({ id: 'test-user' }),
    maxAudioBytes: 20 * 1024 * 1024,
    internalApiToken: 'test-token'
  });
  return { server, secret };
}

test('aborted JSON upload does not crash the server and health remains available', async (t) => {
  const { server } = createTestServer();
  const base = await listen(server);
  t.after(() => close(server));
  assert.equal((await fetch(`${base}/health`)).status, 200);

  await new Promise((resolve, reject) => {
    const socket = net.connect(Number(new URL(base).port), '127.0.0.1', () => {
      socket.write('POST /webhooks/forms/form-test HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: 1000\r\n\r\n{"a":1');
      setTimeout(() => { socket.destroy(); resolve(); }, 30);
    });
    socket.once('error', (error) => {
      if (error.code === 'ECONNRESET' || error.code === 'EPIPE') resolve();
      else reject(error);
    });
  });

  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal((await fetch(`${base}/health`)).status, 200);
  assert.equal(server.listening, true);
});

test('signed webhook still accepts a valid request with 202', async (t) => {
  const { server, secret } = createTestServer();
  const base = await listen(server);
  t.after(() => close(server));
  const body = JSON.stringify({ formService: 'form-test', formSubmissionId: 'sub-1', name: 'Test', phone: '+7 900 123-45-67' });
  const signature = createHmac('sha256', secret).update(body).digest('hex');
  const response = await fetch(`${base}/webhooks/forms/form-test`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-key-signature': signature }, body
  });
  assert.equal(response.status, 202);
});

test('JSON ingress body over 256 KiB still returns 413', async (t) => {
  const { server } = createTestServer();
  const base = await listen(server);
  t.after(() => close(server));
  const response = await fetch(`${base}/webhooks/forms/form-test`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: 'x'.repeat(256 * 1024 + 1)
  });
  assert.equal(response.status, 413);
});


test('employee login uses a streaming byte limit and passes only the socket peer as client context', async (t) => {
  let received = null;
  const server = createKeyHttpServer({
    ingress: async () => ({ status: 202, body: { accepted: true } }),
    voiceTranscription: async () => ({ status: 200, body: { text: 'test' } }),
    getVoicePrincipal: () => ({ id: 'test-user' }),
    maxAudioBytes: 20 * 1024 * 1024,
    internalApiToken: 'test-token',
    employeeLoginHandler: async request => {
      received = request;
      return { status: 200, body: { csrfToken: 'test' }, headers: { 'set-cookie': 'test-cookie' } };
    },
    loginMaxBodyBytes: 300
  });
  const base = await listen(server);
  t.after(() => close(server));

  const oversized = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'agent.one', password: 'x'.repeat(400) })
  });
  assert.equal(oversized.status, 413);
  assert.equal(received, null, 'oversized body must be rejected before invoking login handler');

  const accepted = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'agent.one', password: 'secret' })
  });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.headers.get('set-cookie'), 'test-cookie');
  assert.equal(received.remoteAddress, '127.0.0.1');
  assert.equal(received.headers['x-forwarded-for'], undefined);
  assert.equal(received.body.username, 'agent.one');
});

test('actual HTTP server dispatches bounded first-login password changes without creating a cookie', async (t) => {
  let received = null;
  const server = createKeyHttpServer({
    ingress: async () => ({ status: 202, body: { accepted: true } }),
    voiceTranscription: async () => ({ status: 200, body: { text: 'test' } }),
    getVoicePrincipal: () => ({ id: 'test-user' }),
    maxAudioBytes: 20 * 1024 * 1024,
    internalApiToken: 'test-token',
    employeeFirstLoginHandler: async request => {
      received = request;
      return { status: 200, body: { ok: true }, headers: { 'cache-control': 'no-store' } };
    },
    firstLoginMaxBodyBytes: 256
  });
  const base = await listen(server);
  t.after(() => close(server));
  const body = { challengeToken: 'T'.repeat(43), password: 'a-permanent-password-12' };
  const response = await fetch(base + '/api/auth/first-login/change', {
    method: 'POST',
    headers: { origin: 'https://crm.example.test', 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(response.headers.get('set-cookie'), null);
  assert.deepEqual(received.body, body);
  assert.equal(received.method, 'POST');
  assert.match(received.requestId, /^[0-9a-f-]{36}$/i);
  assert.equal(received.remoteAddress, '127.0.0.1');
});

test('actual HTTP server dispatches admin employee provisioning and dynamic temporary-password reissue paths', async (t) => {
  const received = [];
  const server = createKeyHttpServer({
    ingress: async () => ({ status: 202, body: { accepted: true } }),
    voiceTranscription: async () => ({ status: 200, body: { text: 'test' } }),
    getVoicePrincipal: () => ({ id: 'test-user' }),
    maxAudioBytes: 20 * 1024 * 1024,
    internalApiToken: 'test-token',
    employeeProvisionHandler: async request => {
      received.push(request);
      return { status: 201, body: { ok: true }, headers: { 'cache-control': 'no-store' } };
    },
    employeeProvisionMaxBodyBytes: 256
  });
  const base = await listen(server);
  t.after(() => close(server));
  const body = { username: 'new.agent', displayName: 'New Agent', email: null, role: 'agent', idempotencyKey: '123e4567-e89b-42d3-a456-426614174000' };
  const created = await fetch(base + '/api/auth/employees', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  assert.equal(created.status, 201);
  assert.deepEqual(received[0].body, body);
  const reissued = await fetch(base + '/api/auth/employees/new.agent/temporary-password', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}'
  });
  assert.equal(reissued.status, 201);
  assert.deepEqual(received[1].body, {});
  assert.match(received[1].url, /new\.agent\/temporary-password$/);
  const oversized = await fetch(base + '/api/auth/employees', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'x', data: 'z'.repeat(300) })
  });
  assert.equal(oversized.status, 413);
  assert.equal(received.length, 2);
});

test('actual HTTP server dispatches bounded JSON logout and preserves both clearing cookies', async (t) => {
  let received = null;
  const server = createKeyHttpServer({
    ingress: async () => ({ status: 202, body: { accepted: true } }),
    voiceTranscription: async () => ({ status: 200, body: { text: 'test' } }),
    getVoicePrincipal: () => ({ id: 'test-user' }),
    maxAudioBytes: 20 * 1024 * 1024,
    internalApiToken: 'test-token',
    employeeLogoutHandler: async request => {
      received = request;
      return { status: 200, body: { ok: true }, headers: { 'set-cookie': ['session-cleared', 'csrf-cleared'] } };
    },
    logoutMaxBodyBytes: 64
  });
  const base = await listen(server);
  t.after(() => close(server));
  const response = await fetch(base + '/api/auth/logout', {
    method: 'POST',
    headers: { cookie: '__Host-key_os_session=opaque', origin: 'https://crm.example.test', 'content-type': 'application/json' },
    body: '{}'
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(received.method, 'POST');
  assert.equal(received.url, '/api/auth/logout');
  assert.deepEqual(received.body, {});
  assert.equal(received.headers.cookie, '__Host-key_os_session=opaque');
  const cookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [response.headers.get('set-cookie')];
  assert.deepEqual(cookies, ['session-cleared', 'csrf-cleared']);
});

test('actual HTTP server does not expose CRM routes or process untrusted identity headers', async (t) => {
  let ingressCalls = 0;
  const server = createKeyHttpServer({
    ingress: async () => { ingressCalls++; return { status: 202, body: { accepted: true } }; },
    voiceTranscription: async () => ({ status: 200, body: { text: 'test' } }),
    getVoicePrincipal: () => ({ id: 'test-user' }),
    maxAudioBytes: 20 * 1024 * 1024,
    internalApiToken: 'test-token'
  });
  const base = await listen(server);
  t.after(() => close(server));

  const lead = await fetch(`${base}/api/crm/leads`, {
    headers: { 'x-user-id': 'untrusted-user', 'x-role': 'elevated' }
  });
  assert.equal(lead.status, 404);
  assert.deepEqual(await lead.json(), { error: 'not_found' });

  const taskMutation = await fetch(`${base}/api/crm/tasks/d8b0d1e2-1234-4234-9234-123456789abc/status`, {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
      'x-user-id': 'untrusted-user',
      'x-role': 'elevated'
    },
    body: JSON.stringify({ status: 'completed' })
  });
  assert.equal(taskMutation.status, 404);
  assert.deepEqual(await taskMutation.json(), { error: 'not_found' });
  assert.equal(ingressCalls, 0, 'unmounted CRM requests must not be forwarded to another handler');
});


test('actual HTTP server enforces trusted principal, exact Origin, session-bound CSRF and named action policy when a test handler is injected', async (t) => {
  const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
  const managerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const taskId = 'd8b0d1e2-1234-4234-9234-123456789abc';
  const rawSessionToken = 'A'.repeat(43);
  const sessionIdHash = 'a'.repeat(64);
  const csrfToken = 'B'.repeat(43);
  const origin = 'https://crm.example.test';
  let writes = 0;
  let actionChecks = 0;
  let currentRole = 'agent';
  const verifyMutationRequest = createBrowserMutationVerifier({
    allowedOrigins: [origin],
    loadCsrfTokenHash: async (hash) => hash === sessionIdHash ? hashCsrfToken(csrfToken) : null
  });
  const crmHandler = createAuthenticatedCrmHttpHandler({
    resolveSession: async (request) => {
      if (request.headers.cookie !== '__Host-key_os_session=' + rawSessionToken) {
        throw Object.assign(new Error('invalid session'), { status: 401 });
      }
      return { userId: currentRole === 'manager' ? managerId : agentId, sessionIdHash };
    },
    loadUser: async (id) => ({ id, role: currentRole, active: true }),
    verifyMutationRequest,
    authorizeAction: async (principal, action) => {
      actionChecks++;
      return hasPermission(principal, action, KEY_OS_FIRST_SLICE_ACTION_POLICY);
    },
    leadRepository: {
      async listAssignedLeads() { return []; },
      async getAssignedLead() { return null; }
    },
    taskRepository: {
      async listAssignedTasks() { return []; },
      async getAssignedTask() { return null; },
      async updateAssignedTaskStatus(principal, id, status) {
        assert.equal(principal.userId, agentId, 'actor must come from trusted principal, not request body');
        assert.equal(id, taskId);
        writes++;
        return { id, status };
      }
    }
  });
  const server = createKeyHttpServer({
    ingress: async () => ({ status: 202, body: { accepted: true } }),
    voiceTranscription: async () => ({ status: 200, body: { text: 'test' } }),
    getVoicePrincipal: () => ({ id: 'test-user' }),
    maxAudioBytes: 20 * 1024 * 1024,
    internalApiToken: 'test-token',
    crmHandler
  });
  const base = await listen(server);
  t.after(() => close(server));
  const url = base + '/api/crm/tasks/' + taskId + '/status';
  const headers = {
    cookie: '__Host-key_os_session=' + rawSessionToken,
    origin,
    'content-type': 'application/json',
    'x-csrf-token': csrfToken
  };

  const forgedBody = await fetch(url, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ status: 'completed', actorId: managerId, role: 'admin' })
  });
  assert.equal(forgedBody.status, 400, 'client-supplied actor and role fields must be rejected by the strict mutation schema');
  assert.equal(writes, 0);
  assert.equal(actionChecks, 0);

  const allowed = await fetch(url, {
    method: 'PATCH',
    headers: { ...headers, 'x-user-id': 'forged-admin', 'x-role': 'admin' },
    body: JSON.stringify({ status: 'completed' })
  });
  assert.equal(allowed.status, 200);
  assert.deepEqual(await allowed.json(), { item: { id: taskId, status: 'completed' } });
  assert.equal(writes, 1);
  assert.equal(actionChecks, 1);

  const badOrigin = await fetch(url, {
    method: 'PATCH',
    headers: { ...headers, origin: 'https://crm.example.test.attacker.invalid' },
    body: JSON.stringify({ status: 'completed' })
  });
  assert.equal(badOrigin.status, 403);
  assert.equal(writes, 1);
  assert.equal(actionChecks, 1, 'Origin/CSRF rejection must happen before action authorization');

  const badCsrf = await fetch(url, {
    method: 'PATCH',
    headers: { ...headers, 'x-csrf-token': 'C'.repeat(43) },
    body: JSON.stringify({ status: 'completed' })
  });
  assert.equal(badCsrf.status, 403);
  assert.equal(writes, 1);

  currentRole = 'manager';
  const managerMutation = await fetch(url, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ status: 'completed' })
  });
  assert.equal(managerMutation.status, 403, 'manager lead-read must not grant task status mutation');
  assert.equal(writes, 1);

  const invalidSession = await fetch(url, {
    method: 'PATCH',
    headers: { ...headers, cookie: '__Host-key_os_session=invalid' },
    body: JSON.stringify({ status: 'completed' })
  });
  assert.equal(invalidSession.status, 401);
  assert.equal(writes, 1);
});


test('actual HTTP server dispatches bounded JSON admin employee deactivation by employee UUID', async (t) => {
  const received = [];
  const server = createKeyHttpServer({
    ingress: async () => ({ status: 202, body: { accepted: true } }),
    voiceTranscription: async () => ({ status: 200, body: { text: 'test' } }),
    getVoicePrincipal: () => ({ id: 'test-user' }),
    maxAudioBytes: 20 * 1024 * 1024,
    internalApiToken: 'test-token',
    employeeDeactivationHandler: async request => {
      received.push(request);
      return { status: 200, body: { ok: true }, headers: { 'cache-control': 'no-store' } };
    },
    employeeDeactivationMaxBodyBytes: 128
  });
  const base = await listen(server);
  t.after(() => close(server));
  const employeeId = '123e4567-e89b-42d3-a456-426614174000';
  const path = '/api/auth/employees/' + employeeId + '/deactivate';
  const response = await fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}'
  });
  assert.equal(response.status, 200);
  assert.deepEqual(received[0].body, {});
  assert.equal(received[0].url, path);
  assert.equal(received[0].method, 'POST');
  const wrongMethod = await fetch(base + path, { method: 'GET' });
  assert.equal(wrongMethod.status, 405);
  const oversized = await fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ value: 'x'.repeat(200) })
  });
  assert.equal(oversized.status, 413);
  assert.equal(received.length, 1);
});


test('readiness endpoint fails closed unless the injected dependency check succeeds', async (t) => {
  let readiness = true;
  const server = createKeyHttpServer({
    ingress: async () => ({ status: 202, body: { accepted: true } }),
    voiceTranscription: async () => ({ status: 200, body: { text: 'test' } }),
    getVoicePrincipal: () => ({ id: 'test-user' }),
    maxAudioBytes: 20 * 1024 * 1024,
    internalApiToken: 'test-token',
    readinessHandler: async () => {
      if (readiness === 'error') throw new Error('database_secret');
      return readiness;
    }
  });
  const base = await listen(server);
  t.after(() => close(server));

  const available = await fetch(base + '/ready');
  assert.equal(available.status, 200);
  assert.deepEqual(await available.json(), { ok: true });

  readiness = false;
  const unavailable = await fetch(base + '/ready');
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), { ok: false });

  readiness = 'error';
  const dependencyFailure = await fetch(base + '/ready');
  assert.equal(dependencyFailure.status, 503);
  assert.deepEqual(await dependencyFailure.json(), { ok: false });
});

test('readiness endpoint fails closed when no dependency check is configured', async (t) => {
  const { server } = createTestServer();
  const base = await listen(server);
  t.after(() => close(server));
  const response = await fetch(base + '/ready');
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { ok: false });
});

test('admin employee directory GET is mounted as a bodyless bounded auth route', async t => {
  const received = [];
  const server = createKeyHttpServer({
    ingress: async () => ({ status: 404, body: {} }),
    voiceTranscription: async () => ({ status: 501, body: {} }),
    getVoicePrincipal: () => null,
    maxAudioBytes: 1024,
    internalApiToken: 'test-token',
    employeeProvisionHandler: async () => ({ status: 201, body: { ok: true } }),
    employeeDirectoryHandler: async request => {
      received.push(request);
      return { status: 200, body: { employees: [] } };
    }
  });
  const base = await listen(server);
  t.after(() => close(server));
  const result = await fetch(base + '/api/auth/employees');
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { employees: [] });
  assert.equal(received.length, 1);
  assert.equal(received[0].method, 'GET');
  assert.equal(received[0].url, '/api/auth/employees');
  assert.match(received[0].requestId, /^[0-9a-f-]{36}$/i);
  const wrongMethod = await fetch(base + '/api/auth/employees', { method: 'DELETE' });
  assert.equal(wrongMethod.status, 405);
  const bodyRequest = await fetch(base + '/api/auth/employees', {
    method: 'GET', headers: { 'content-type': 'application/json' }, body: undefined
  });
  assert.equal(bodyRequest.status, 200);
  assert.equal(received.length, 2);
});


test('unexpected HTTP failures return a correlated 500 and emit redacted route-template diagnostics', async (t) => {
  const events = [];
  const server = createKeyHttpServer({
    ingress: async () => {
      throw Object.assign(new Error('database connection string secret-body-marker'), { code: 'ECONNRESET' });
    },
    voiceTranscription: async () => ({ status: 200, body: { text: 'test' } }),
    getVoicePrincipal: () => ({ id: 'test-user' }),
    maxAudioBytes: 20 * 1024 * 1024,
    internalApiToken: 'test-token',
    logger: event => events.push(event)
  });
  const base = await listen(server);
  t.after(() => close(server));

  const response = await fetch(base + '/webhooks/forms/private-provider?token=secret-query-marker', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-private-marker': 'secret-header-marker'
    },
    body: 'secret-body-marker'
  });
  assert.equal(response.status, 500);
  const body = await response.json();
  assert.equal(body.error, 'internal_server_error');
  assert.match(body.requestId, /^[0-9a-f-]{36}$/i);
  assert.equal(response.headers.get('x-request-id'), body.requestId);
  assert.equal(events.length, 1);

  const { stackLocation, ...event } = events[0];
  assert.deepEqual(event, {
    event: 'http_request_failed',
    requestId: body.requestId,
    method: 'POST',
    routeTemplate: '/webhooks/forms/:provider',
    errorName: 'Error',
    errorCode: 'ECONNRESET'
  });
  assert.match(stackLocation, /^[A-Za-z0-9_.-]+:\d+:\d+$/);
  assert.doesNotMatch(
    JSON.stringify(events),
    /database connection string|secret-body-marker|secret-header-marker|secret-query-marker|private-provider/
  );
  assert.doesNotMatch(JSON.stringify(body), /database|secret|private-provider/);
});

test('a failing HTTP error logger does not destabilize the server or change the correlated 500 response', async (t) => {
  const server = createKeyHttpServer({
    ingress: async () => { throw new Error('internal failure'); },
    voiceTranscription: async () => ({ status: 200, body: { text: 'test' } }),
    getVoicePrincipal: () => ({ id: 'test-user' }),
    maxAudioBytes: 20 * 1024 * 1024,
    internalApiToken: 'test-token',
    logger: () => { throw new Error('logger failure secret'); }
  });
  const base = await listen(server);
  t.after(() => close(server));

  const response = await fetch(base + '/webhooks/forms/form-test', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}'
  });
  assert.equal(response.status, 500);
  const body = await response.json();
  assert.match(body.requestId, /^[0-9a-f-]{36}$/i);
  assert.equal(response.headers.get('x-request-id'), body.requestId);
  assert.equal((await fetch(base + '/health')).status, 200);
  assert.equal(server.listening, true);
});

test('voice transcription failures are treated as internal errors rather than invalid client audio', async (t) => {
  const events = [];
  const server = createKeyHttpServer({
    ingress: async () => ({ status: 202, body: { accepted: true } }),
    voiceTranscription: async () => {
      throw Object.assign(new Error('voice provider secret'), { code: 'EVOICE' });
    },
    getVoicePrincipal: () => ({ id: 'test-user' }),
    maxAudioBytes: 20 * 1024 * 1024,
    internalApiToken: 'test-token',
    logger: event => events.push(event)
  });
  const base = await listen(server);
  t.after(() => close(server));

  const response = await fetch(base + '/api/voice/transcribe', {
    method: 'POST',
    headers: { 'content-type': 'audio/wav' },
    body: Buffer.from('synthetic-audio')
  });
  assert.equal(response.status, 500);
  const body = await response.json();
  assert.match(body.requestId, /^[0-9a-f-]{36}$/i);
  assert.equal(events.length, 1);
  assert.equal(events[0].requestId, body.requestId);
  assert.equal(events[0].method, 'POST');
  assert.equal(events[0].routeTemplate, '/api/voice/transcribe');
  assert.equal(events[0].errorCode, 'EVOICE');
  assert.doesNotMatch(JSON.stringify(events), /voice provider secret/);
});
