import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { encryptMfaSecret } from '../src/mfa-secret-envelope.mjs';
import { generateTotp } from '../src/totp.mjs';
import { createEmployeeMfaLoginService } from '../src/employee-mfa-login-service.mjs';

const userId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const keyId = 'mfa-key-v1';
const key = randomBytes(32);
const secret = Buffer.from('12345678901234567890', 'ascii');
const now = 1_700_000_000_000;
const options = { algorithm: 'sha1', digits: 6, periodSeconds: 30, window: 1 };
const token = 'T'.repeat(43);
const requestId = 'mfa-login-test-1';

async function harness({ validChallenge = true, validCode = true, complete = true } = {}) {
  const calls = { inspect: [], failures: [], complete: [], sessions: [], rate: [], secretReads: [] };
  const envelope = await encryptMfaSecret({
    userId, secret, keyId, keyProvider: async id => id === keyId ? key : null
  });
  const challengeRepository = {
    async inspect(value) {
      calls.inspect.push(value);
      return validChallenge ? { userId, username: 'owner.manager', purpose: 'mfa_login' } : null;
    },
    async recordFailure(value) { calls.failures.push(value); return { failedAttempts: 1, locked: false }; },
    async completeTotp(value) {
      calls.complete.push(value);
      return complete ? { userId, purpose: 'mfa_login', role: 'manager' } : null;
    }
  };
  const mfaRepository = {
    async loadEnabledSecret(value) {
      calls.secretReads.push(value);
      return { secretEnvelope: envelope, lastAcceptedCounter: -1 };
    }
  };
  const sessionStore = {
    async issueSession(value) {
      calls.sessions.push(value);
      return {
        sessionToken: 'S'.repeat(43),
        csrfToken: 'C'.repeat(43),
        expiresAt: new Date(now + 3_600_000)
      };
    }
  };
  const rateLimiter = { async consume(value) { calls.rate.push(value); return true; } };
  const service = createEmployeeMfaLoginService({
    challengeRepository, mfaRepository,
    keyProvider: async id => id === keyId ? key : null,
    totpOptions: options, sessionStore, rateLimiter, now: () => now
  });
  const code = validCode ? generateTotp(secret, Math.floor(now / 1000), options) : '000000';
  return { service, calls, command: { challengeToken: token, code, clientKey: 'trusted-client', requestId } };
}

test('MFA login requires challenge, encrypted-secret, rate-limit and session dependencies', () => {
  assert.throws(() => createEmployeeMfaLoginService(), /employee_auth_challenge_repository_required/);
});

test('valid one-time TOTP challenge creates session only after atomic counter/challenge completion', async () => {
  const { service, calls, command } = await harness();
  const result = await service.verify(command);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { csrfToken: 'C'.repeat(43) });
  assert.match(result.headers['set-cookie'], /^__Host-key_os_session=/);
  assert.equal(calls.complete.length, 1);
  assert.equal(calls.complete[0].matchedCounter, Math.floor((now / 1000) / 30));
  assert.deepEqual(calls.sessions, [{ userId, expectedRole: 'manager', requestId }]);
  assert.equal(calls.rate.length, 1);
  assert.deepEqual(calls.rate[0], { username: 'owner.manager', clientKey: 'trusted-client' });
});

test('invalid TOTP records a failed attempt and never issues a session', async () => {
  const { service, calls, command } = await harness({ validCode: false });
  const result = await service.verify(command);
  assert.equal(result.status, 401);
  assert.deepEqual(result.body, { error: 'invalid_challenge' });
  assert.equal(calls.failures.length, 1);
  assert.equal(calls.complete.length, 0);
  assert.equal(calls.sessions.length, 0);
});

test('invalid or wrong-purpose challenge is rejected before secret lookup', async () => {
  const { service, calls, command } = await harness({ validChallenge: false });
  const result = await service.verify(command);
  assert.equal(result.status, 401);
  assert.equal(calls.secretReads.length, 0);
  assert.equal(calls.sessions.length, 0);
});

test('replayed or concurrently consumed challenge cannot issue a second session', async () => {
  const { service, calls, command } = await harness({ complete: false });
  const result = await service.verify(command);
  assert.equal(result.status, 401);
  assert.equal(calls.sessions.length, 0);
});

test('malformed challenge input is rejected before repository or rate limiter', async () => {
  const { service, calls, command } = await harness();
  const result = await service.verify({ ...command, challengeToken: 'bad' });
  assert.equal(result.status, 400);
  assert.equal(calls.inspect.length, 0);
  assert.equal(calls.rate.length, 0);
});
