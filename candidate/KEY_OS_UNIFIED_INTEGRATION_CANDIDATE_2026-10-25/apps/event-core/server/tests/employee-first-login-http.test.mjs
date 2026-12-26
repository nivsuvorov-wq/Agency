import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createEmployeeFirstLoginHttpHandler } from '../src/employee-first-login-http.mjs';

const requestId = randomUUID();
const challengeToken = 'T'.repeat(43);
const password = 'a-strong-permanent-password';

function makeHandler(overrides = {}) {
  const calls = [];
  const handler = createEmployeeFirstLoginHttpHandler({
    firstLoginRepository: {
      async completePasswordChange(command) {
        calls.push(command);
        return { changed: true, userId: randomUUID() };
      }
    },
    resolveTrustedClientKey: async () => 'trusted-client-key',
    consumeRateLimit: async value => { calls.push(value); return true; },
    allowedOrigins: ['https://crm.local'],
    ...overrides
  });
  return { handler, calls };
}
function request(overrides = {}) {
  const body = { challengeToken, password };
  return {
    method: 'POST',
    url: '/api/auth/first-login/change',
    headers: { origin: 'https://crm.local', 'content-type': 'application/json' },
    body,
    bodyBytes: Buffer.byteLength(JSON.stringify(body)),
    requestId,
    ...overrides
  };
}

test('completes first-login password change with a no-store response and no session cookie', async () => {
  const { handler, calls } = makeHandler();
  const result = await handler(request());
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { ok: true });
  assert.equal(result.headers['cache-control'], 'no-store');
  assert.equal(result.headers['referrer-policy'], 'no-referrer');
  assert.equal(result.headers['set-cookie'], undefined);
  assert.match(calls[0].username, /^first-login-[A-Za-z0-9_-]{43}$/);
  assert.ok(calls[0].username.length <= 64);
  assert.notEqual(calls[0].username, challengeToken);
  assert.equal(calls[1].challengeToken, challengeToken);
  assert.equal(calls[1].password, password);
});

test('rejects origin, content type, malformed body and extra fields before repository access', async () => {
  const { handler, calls } = makeHandler();
  assert.equal((await handler(request({ headers: { origin: 'https://evil.example', 'content-type': 'application/json' } }))).status, 403);
  assert.equal((await handler(request({ headers: { origin: 'https://crm.local', 'content-type': 'text/plain' } }))).status, 415);
  const extra = { challengeToken, password, remember: true };
  assert.equal((await handler(request({ body: extra, bodyBytes: Buffer.byteLength(JSON.stringify(extra)) }))).status, 400);
  assert.equal(calls.some(call => call.challengeToken === challengeToken), false);
});

test('enforces body limit and rate limit without exposing challenge material', async () => {
  const limited = makeHandler({ consumeRateLimit: async () => false });
  assert.equal((await limited.handler(request())).status, 429);
  assert.equal(limited.calls.some(call => call.challengeToken === challengeToken), false);

  const oversized = makeHandler({ maxBodyBytes: 256 });
  assert.equal((await oversized.handler(request({ bodyBytes: 257 }))).status, 413);
});

test('maps expired challenges and password policy rejection to stable public errors', async () => {
  const expired = makeHandler({
    firstLoginRepository: { async completePasswordChange() { throw Object.assign(new Error('secret db detail'), { status: 401 }); } }
  });
  const a = await expired.handler(request());
  assert.equal(a.status, 401);
  assert.deepEqual(a.body, { error: 'invalid_or_expired_challenge' });
  assert.equal(JSON.stringify(a).includes('secret db detail'), false);

  const rejected = makeHandler({
    firstLoginRepository: { async completePasswordChange() { throw Object.assign(new Error('password policy'), { status: 400 }); } }
  });
  const b = await rejected.handler(request());
  assert.equal(b.status, 400);
  assert.deepEqual(b.body, { error: 'password_policy_rejected' });
});
