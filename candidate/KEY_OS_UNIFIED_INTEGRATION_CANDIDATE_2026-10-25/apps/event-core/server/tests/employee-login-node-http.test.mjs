import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { createKeyHttpServer } from '../src/http-server.mjs';
import { createEmployeeLoginHttpHandler } from '../src/employee-login-http.mjs';

const origin = 'https://crm.example.test';
const cookie = '__Host-key_os_session=' + 'S'.repeat(43) + '; Path=/; Secure; HttpOnly; SameSite=Lax';

function dependencies(employeeLoginHandler = null, loginMaxBodyBytes = 1024) {
  return {
    ingress: async () => ({ status: 200, body: { ok: true } }),
    voiceTranscription: async () => ({ status: 200, body: { text: 'ok' } }),
    getVoicePrincipal: () => null,
    maxAudioBytes: 1024,
    internalApiToken: 'test-only-internal-token',
    employeeLoginHandler,
    loginMaxBodyBytes
  };
}

async function withServer(options, callback) {
  const server = createKeyHttpServer(options);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  try {
    await callback('http://127.0.0.1:' + address.port);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

test('active HTTP server returns 404 for login when no handler is explicitly injected', async () => {
  await withServer(dependencies(), async baseUrl => {
    const response = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'agent.one', password: 'password' })
    });
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: 'not_found' });
  });
});

test('actual Node HTTP login seam enforces method, JSON, Origin, byte limit and secure response', async () => {
  const calls = { login: [], client: [] };
  const loginHandler = createEmployeeLoginHttpHandler({
    loginService: {
      async authenticate(input) {
        calls.login.push(input);
        return {
          status: 200,
          body: { csrfToken: 'C'.repeat(43) },
          headers: { 'set-cookie': cookie }
        };
      }
    },
    resolveTrustedClientKey: async request => {
      calls.client.push(request);
      return 'trusted-socket-key';
    },
    allowedOrigins: [origin],
    maxBodyBytes: 1024
  });

  await withServer(dependencies(loginHandler, 1024), async baseUrl => {
    const validBody = JSON.stringify({ username: 'agent.one', password: 'correct horse battery staple' });

    const wrongMethod = await fetch(baseUrl + '/api/auth/login', { method: 'GET' });
    assert.equal(wrongMethod.status, 405);

    const wrongContentType = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST', headers: { origin, 'content-type': 'text/plain' }, body: validBody
    });
    assert.equal(wrongContentType.status, 415);

    const hostileOrigin = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
      body: validBody
    });
    assert.equal(hostileOrigin.status, 403);

    const malformed = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: '{'
    });
    assert.equal(malformed.status, 400);

    const tooLarge = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST', headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'agent.one', password: 'x'.repeat(1500) })
    });
    assert.equal(tooLarge.status, 413);

    const success = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.77' },
      body: validBody
    });
    assert.equal(success.status, 200);
    assert.deepEqual(await success.json(), { csrfToken: 'C'.repeat(43) });
    assert.equal(success.headers.get('cache-control'), 'no-store');
    assert.match(success.headers.get('set-cookie'), /^__Host-key_os_session=/);
    assert.equal(calls.login.length, 1);
    assert.equal(calls.login[0].clientKey, 'trusted-socket-key');
    assert.notEqual(calls.login[0].clientKey, '203.0.113.77');
    assert.match(calls.login[0].requestId, /^[0-9a-f-]{36}$/i);
  });
});

test('HTTP server rejects invalid login body-limit configuration when handler is injected', () => {
  assert.throws(
    () => createKeyHttpServer(dependencies(async () => ({ status: 200, body: {}, headers: {} }), 0)),
    /invalid_login_body_limit/
  );
});
