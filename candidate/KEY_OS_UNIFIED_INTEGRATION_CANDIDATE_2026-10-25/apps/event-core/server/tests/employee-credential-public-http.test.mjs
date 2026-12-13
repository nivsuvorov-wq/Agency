import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeCredentialPublicHttpHandler } from '../src/employee-credential-public-http.mjs';

const origin = 'https://app.example.test';
const base = {
  method: 'POST',
  url: '/api/auth/activate',
  headers: { origin, 'content-type': 'application/json; charset=utf-8' },
  body: { token: 'A'.repeat(43), password: 'a'.repeat(12) },
  bodyBytes: 64,
  requestId: 'request-1'
};
function handler(overrides = {}) {
  const calls = [];
  const credentialRepository = {
    async activateAccount(command) { calls.push(['activate', command]); return { changed: true }; },
    async completePasswordReset(command) { calls.push(['reset', command]); return { changed: true }; }
  };
  const instance = createEmployeeCredentialPublicHttpHandler({
    credentialRepository,
    allowedOrigins: [origin],
    maxBodyBytes: 4096,
    consumeRateLimit: async () => true,
    ...overrides
  });
  return { instance, calls };
}

test('activation accepts only a same-origin JSON token/password command and returns no-store success', async () => {
  const { instance, calls } = handler();
  const result = await instance(base);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { ok: true });
  assert.equal(result.headers['cache-control'], 'no-store');
  assert.equal(result.headers['referrer-policy'], 'no-referrer');
  assert.deepEqual(calls, [['activate', {
    token: base.body.token, password: base.body.password, requestId: base.requestId
  }]]);
});

test('password reset dispatches to the distinct reset completion operation', async () => {
  const { instance, calls } = handler();
  const result = await instance({ ...base, url: '/api/auth/password-reset' });
  assert.equal(result.status, 200);
  assert.equal(calls[0][0], 'reset');
});

test('cross-origin, non-JSON, oversized and malformed requests are rejected before repository access', async () => {
  const { instance, calls } = handler();
  assert.equal((await instance({ ...base, headers: { ...base.headers, origin: 'https://evil.test' } })).status, 403);
  assert.equal((await instance({ ...base, headers: { origin, 'content-type': 'text/plain' } })).status, 415);
  assert.equal((await instance({ ...base, bodyBytes: 4097 })).status, 413);
  assert.equal((await instance({ ...base, body: { token: base.body.token, password: base.body.password, role: 'admin' } })).status, 400);
  assert.equal(calls.length, 0);
});

test('rate limit is mandatory and runs before token consumption', async () => {
  assert.throws(() => createEmployeeCredentialPublicHttpHandler({
    credentialRepository: { activateAccount() {}, completePasswordReset() {} },
    allowedOrigins: [origin], maxBodyBytes: 4096
  }), /credential_completion_rate_limiter_required/);
  const { instance, calls } = handler({ consumeRateLimit: async () => false });
  assert.equal((await instance(base)).status, 429);
  assert.equal(calls.length, 0);
});

test('invalid/expired tokens do not reveal token state and backend failures stay generic', async () => {
  const { instance } = handler({
    credentialRepository: {
      async activateAccount() { throw Object.assign(new Error('invalid_or_expired_one_time_token'), { status: 401 }); },
      async completePasswordReset() { throw new Error('database_secret_detail'); }
    }
  });
  assert.deepEqual((await instance(base)).body, { error: 'invalid_or_expired_link' });
  assert.deepEqual((await instance({ ...base, url: '/api/auth/password-reset' })).body,
    { error: 'authentication_temporarily_unavailable' });
});

test('configuration rejects a missing allowlist or missing rate limiter', () => {
  assert.throws(() => createEmployeeCredentialPublicHttpHandler({
    credentialRepository: { activateAccount() {}, completePasswordReset() {} },
    allowedOrigins: [], maxBodyBytes: 4096, consumeRateLimit: async () => true
  }), /explicit_https_origin_allowlist_required/);
});
