import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeLoginHttpHandler } from '../src/employee-login-http.mjs';

const allowedOrigin = 'https://crm.example.test';
const request = {
  method: 'POST',
  url: '/api/auth/login',
  headers: {
    origin: allowedOrigin,
    'content-type': 'application/json; charset=utf-8',
    'x-forwarded-for': '203.0.113.99'
  },
  body: { username: 'agent.one', password: 'correct horse battery staple' },
  bodyBytes: 80,
  requestId: 'request-login-1'
};

function harness(overrides = {}) {
  const calls = { client: [], login: [] };
  const handler = createEmployeeLoginHttpHandler({
    loginService: {
      async authenticate(input) {
        calls.login.push(input);
        return {
          status: 200,
          body: { csrfToken: 'C'.repeat(43) },
          headers: { 'set-cookie': '__Host-key_os_session=' + 'S'.repeat(43) + '; Path=/; Secure; HttpOnly; SameSite=Lax' }
        };
      }
    },
    resolveTrustedClientKey: async input => {
      calls.client.push(input);
      return 'trusted-socket-derived-client-key';
    },
    allowedOrigins: [allowedOrigin],
    maxBodyBytes: 4096,
    ...overrides
  });
  return { handler, calls };
}

test('login HTTP handler requires service, trusted client resolver, HTTPS origins and body limit', () => {
  assert.throws(() => createEmployeeLoginHttpHandler(), /employee_login_service_required/);
  assert.throws(() => createEmployeeLoginHttpHandler({
    loginService: { authenticate() {} }, allowedOrigins: [allowedOrigin], maxBodyBytes: 4096
  }), /trusted_client_key_resolver_required/);
  assert.throws(() => createEmployeeLoginHttpHandler({
    loginService: { authenticate() {} }, resolveTrustedClientKey() {},
    allowedOrigins: ['http://crm.example.test'], maxBodyBytes: 4096
  }), /invalid_https_origin_allowlist/);
  assert.throws(() => createEmployeeLoginHttpHandler({
    loginService: { authenticate() {} }, resolveTrustedClientKey() {},
    allowedOrigins: [allowedOrigin], maxBodyBytes: 0
  }), /invalid_login_body_limit/);
});

test('successful login maps secure cookie and CSRF token without trusting forwarded headers', async () => {
  const { handler, calls } = harness();
  const result = await handler(request);
  assert.equal(result.status, 200);
  assert.equal(result.body.csrfToken, 'C'.repeat(43));
  assert.match(result.headers['set-cookie'], /^__Host-key_os_session=/);
  assert.equal(calls.login[0].clientKey, 'trusted-socket-derived-client-key');
  assert.notEqual(calls.login[0].clientKey, request.headers['x-forwarded-for']);
  assert.equal(calls.login[0].requestId, request.requestId);
});

test('path, method, Origin and content type are checked before client lookup or login', async () => {
  const cases = [
    [{ ...request, url: '/api/auth/other' }, 404],
    [{ ...request, method: 'GET' }, 405],
    [{ ...request, headers: { ...request.headers, origin: 'https://evil.example.test' } }, 403],
    [{ ...request, headers: { ...request.headers, origin: 'null' } }, 403],
    [{ ...request, headers: { ...request.headers, 'content-type': 'text/plain' } }, 415]
  ];
  for (const [input, status] of cases) {
    const { handler, calls } = harness();
    assert.equal((await handler(input)).status, status);
    assert.equal(calls.client.length, 0);
    assert.equal(calls.login.length, 0);
  }
});

test('oversized and malformed requests are rejected before rate limiting', async () => {
  const tooLarge = harness();
  assert.equal((await tooLarge.handler({ ...request, bodyBytes: 4097 })).status, 413);
  assert.equal(tooLarge.calls.client.length, 0);

  for (const body of [null, [], { username: 'agent.one', password: 'x', role: 'admin' }, { username: 1, password: 'x' }]) {
    const { handler, calls } = harness();
    assert.equal((await handler({ ...request, body })).status, 400);
    assert.equal(calls.client.length, 0);
  }
});

test('missing request ID, trusted-client failure and login service failure fail closed', async () => {
  const missingRequestId = harness();
  assert.equal((await missingRequestId.handler({ ...request, requestId: '' })).status, 400);
  assert.equal(missingRequestId.calls.client.length, 0);

  const clientFailure = harness({
    resolveTrustedClientKey: async () => { throw new Error('proxy trust unavailable'); }
  });
  assert.equal((await clientFailure.handler(request)).status, 503);
  assert.equal(clientFailure.calls.login.length, 0);

  const loginFailure = harness({
    loginService: { async authenticate() { throw new Error('database detail'); } }
  });
  const result = await loginFailure.handler(request);
  assert.equal(result.status, 503);
  assert.equal(JSON.stringify(result).includes('database detail'), false);
});
