import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeMfaHttpHandler } from '../src/employee-mfa-http.mjs';

const origin = 'https://crm.example.test';
const base = {
  method: 'POST',
  headers: { origin, 'content-type': 'application/json' },
  bodyBytes: 64,
  requestId: 'mfa-http-test-1',
  remoteAddress: '127.0.0.1'
};
const token = 'T'.repeat(43);

function harness(overrides = {}) {
  const calls = { enrollmentStart: [], enrollmentConfirm: [], verify: [], client: [] };
  const handler = createEmployeeMfaHttpHandler({
    enrollmentService: {
      async startEnrollment(input) {
        calls.enrollmentStart.push(input);
        return { started: true, expiresAt: new Date('2026-12-09T12:05:00Z'), otpauthUri: 'otpauth://totp/KEY%20Agency:owner?secret=ABC' };
      },
      async confirmEnrollment(input) {
        calls.enrollmentConfirm.push(input);
        return { enabled: true, enabledAt: new Date('2026-12-09T12:00:00Z') };
      }
    },
    loginService: {
      async verify(input) {
        calls.verify.push(input);
        return { status: 200, body: { csrfToken: 'C'.repeat(43) }, headers: { 'set-cookie': '__Host-key_os_session=' + 'S'.repeat(43) + '; Secure; HttpOnly' } };
      }
    },
    resolveTrustedClientKey: async input => {
      calls.client.push(input);
      return 'socket-derived-client-key';
    },
    allowedOrigins: [origin],
    maxBodyBytes: 4096,
    ...overrides
  });
  return { handler, calls };
}

test('MFA HTTP handler requires services, trusted client resolver, HTTPS allowlist and body bound', () => {
  assert.throws(() => createEmployeeMfaHttpHandler(), /employee_mfa_preauth_service_required/);
});

test('enrollment start and confirmation use challenge identity only', async () => {
  const { handler, calls } = harness();
  const start = await handler({
    ...base, url: '/api/auth/mfa/enrollment/start',
    body: { challengeToken: token }
  });
  assert.equal(start.status, 200);
  assert.match(start.body.otpauthUri, /^otpauth:\/\/totp\//);
  assert.deepEqual(calls.enrollmentStart, [{
    challengeToken: token, requestId: base.requestId
  }]);

  const confirm = await handler({
    ...base, url: '/api/auth/mfa/enrollment/confirm',
    body: { challengeToken: token, code: '123456' }
  });
  assert.equal(confirm.status, 200);
  assert.equal(confirm.body.enabled, true);
  assert.equal(calls.enrollmentConfirm.length, 1);
});

test('MFA login verification resolves client key from trusted host, not request body', async () => {
  const { handler, calls } = harness();
  const result = await handler({
    ...base, url: '/api/auth/mfa/verify',
    body: { challengeToken: token, code: '123456' }
  });
  assert.equal(result.status, 200);
  assert.equal(calls.verify[0].clientKey, 'socket-derived-client-key');
  assert.equal(Object.hasOwn(calls.verify[0], 'userId'), false);
  assert.equal(calls.client.length, 1);
});

test('Origin, method, content type, size and strict payload are checked before dispatch', async () => {
  const cases = [
    [{ ...base, url: '/api/auth/mfa/verify', headers: { ...base.headers, origin: 'https://evil.example' }, body: { challengeToken: token, code: '123456' } }, 403],
    [{ ...base, url: '/api/auth/mfa/verify', method: 'GET', body: { challengeToken: token, code: '123456' } }, 405],
    [{ ...base, url: '/api/auth/mfa/verify', headers: { ...base.headers, 'content-type': 'text/plain' }, body: { challengeToken: token, code: '123456' } }, 415],
    [{ ...base, url: '/api/auth/mfa/verify', bodyBytes: 4097, body: { challengeToken: token, code: '123456' } }, 413],
    [{ ...base, url: '/api/auth/mfa/verify', body: { challengeToken: token, code: '123456', userId: 'forged' } }, 400]
  ];
  for (const [request, expected] of cases) {
    const { handler, calls } = harness();
    assert.equal((await handler(request)).status, expected);
    assert.equal(calls.verify.length, 0);
    assert.equal(calls.enrollmentStart.length, 0);
  }
});
