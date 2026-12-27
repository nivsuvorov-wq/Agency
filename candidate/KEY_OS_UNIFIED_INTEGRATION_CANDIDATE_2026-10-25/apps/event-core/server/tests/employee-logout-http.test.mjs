import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeLogoutHttpHandler } from '../src/employee-logout-http.mjs';

const principal = {
  userId: 'a8b0d1e2-1234-4234-9234-123456789abc',
  role: 'agent',
  active: true,
  sessionIdHash: 'a'.repeat(64)
};
const request = {
  method: 'POST',
  url: '/api/auth/logout',
  headers: {
    origin: 'https://key-os.example',
    'content-type': 'application/json',
    'x-csrf-token': 'A'.repeat(43)
  },
  body: {},
  requestId: 'logout-request-1'
};

function harness({ principalValue = principal, resolveError = null, verified = true } = {}) {
  const calls = [];
  return {
    calls,
    handler: createEmployeeLogoutHttpHandler({
      resolvePrincipal: async req => {
        calls.push(['resolve', req]);
        if (resolveError) throw resolveError;
        return principalValue;
      },
      verifyMutationRequest: async (req, actor) => {
        calls.push(['verify', req, actor]);
        return verified;
      },
      sessionStore: {
        async revokeCurrentSession(command) {
          calls.push(['revoke', command]);
          return { revoked: true };
        }
      }
    })
  };
}

test('logout verifies the session-bound mutation and revokes only the current session', async () => {
  const { handler, calls } = harness();
  const response = await handler(request);
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { ok: true });
  assert.equal(Array.isArray(response.headers['set-cookie']), true);
  assert.match(response.headers['set-cookie'][0], /__Host-key_os_session=; Path=\//);
  assert.match(response.headers['set-cookie'][0], /HttpOnly; SameSite=Lax/);
  assert.match(response.headers['set-cookie'][1], /__Host-key_os_csrf=; Path=\//);
  assert.match(response.headers['set-cookie'][1], /Secure; SameSite=Strict/);
  assert.doesNotMatch(response.headers['set-cookie'][1], /HttpOnly|Domain=/);
  assert.deepEqual(calls.map(call => call[0]), ['resolve', 'verify', 'revoke']);
  assert.deepEqual(calls[2][1], {
    actorId: principal.userId,
    sessionIdHash: principal.sessionIdHash,
    requestId: request.requestId
  });
});

test('logout rejects a live session mutation without valid CSRF and does not revoke', async () => {
  const { handler, calls } = harness({ verified: false });
  const response = await handler(request);
  assert.equal(response.status, 403);
  assert.deepEqual(calls.map(call => call[0]), ['resolve', 'verify']);
});

test('logout of a missing or expired session clears the stale cookie idempotently', async () => {
  const { handler, calls } = harness({ resolveError: Object.assign(new Error('unauthorized'), { status: 401 }) });
  const response = await handler(request);
  assert.equal(response.status, 200);
  assert.equal(response.body.ok, true);
  assert.equal(Array.isArray(response.headers['set-cookie']), true);
  assert.equal(response.headers['set-cookie'].length, 2);
  assert.match(response.headers['set-cookie'][0], /^__Host-key_os_session=;.*Max-Age=0/);
  assert.match(response.headers['set-cookie'][1], /^__Host-key_os_csrf=;.*Max-Age=0/);
  assert.deepEqual(calls.map(call => call[0]), ['resolve']);
});

test('logout rejects unsupported methods, query strings and non-empty bodies', async () => {
  const { handler, calls } = harness();
  assert.equal((await handler({ ...request, method: 'GET' })).status, 405);
  assert.equal((await handler({ ...request, url: '/api/auth/logout?next=/' })).status, 404);
  assert.equal((await handler({ ...request, body: { userId: principal.userId } })).status, 400);
  assert.equal(calls.length, 0);
});
