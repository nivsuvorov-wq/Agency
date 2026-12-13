import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeLoginService } from '../src/employee-login-service.mjs';
import { createEmployeeLoginCredentialReader } from '../src/employee-login-credential-reader.mjs';

const userId = '00000000-0000-4000-8000-000000000002';
const dummyHash = '$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$SGFzaA';
const realHash = '$argon2id$v=19$m=19456,p=1,t=2$c2FsdDI$SGFzaDI';
const session = {
  sessionToken: 'A'.repeat(43),
  csrfToken: 'B'.repeat(43),
  expiresAt: '2026-11-02T04:00:00.000Z'
};
const activeCredential = {
  userId, username: 'agent.one', passwordHash: realHash, role: 'agent', active: true, mfaState: null
};
const command = {
  username: 'agent.one',
  password: 'correct horse battery staple',
  clientKey: 'trusted-client-key',
  requestId: 'login-request-1'
};

function harness(overrides = {}) {
  const calls = { rate: [], lookup: [], verify: [], sessions: [], challenges: [] };
  const dependencies = {
    credentialReader: {
      async findByUsername(username) {
        calls.lookup.push(username);
        return activeCredential;
      }
    },
    verifyPassword: async (hash, password) => {
      calls.verify.push({ hash, password });
      return hash === realHash && password === command.password;
    },
    dummyPasswordHash: dummyHash,
    rateLimiter: {
      async consume(input) { calls.rate.push(input); return true; }
    },
    sessionStore: {
      async issueSession(input) { calls.sessions.push(input); return session; }
    },
    challengeRepository: {
      async issue(input) {
        calls.challenges.push(input);
        return { token: 'T'.repeat(43), purpose: input.purpose, expiresAt: input.expiresAt };
      }
    },
    challengeTtlSeconds: 300,
    ...overrides
  };
  return { calls, service: createEmployeeLoginService(dependencies) };
}

test('login requires all security dependencies and a valid dummy Argon2id PHC hash', () => {
  assert.throws(() => createEmployeeLoginService(), /credential_reader_required/);
  assert.throws(() => createEmployeeLoginService({
    credentialReader: { findByUsername() {} },
    verifyPassword() {}, dummyPasswordHash: 'not-a-phc',
    rateLimiter: { consume() {} }, sessionStore: { issueSession() {} }
  }), /valid_dummy_phc_hash_required/);
  assert.throws(() => createEmployeeLoginService({
    credentialReader: { findByUsername() {} },
    verifyPassword() {}, dummyPasswordHash: dummyHash,
    sessionStore: { issueSession() {} },
    challengeRepository: { issue() {} }, challengeTtlSeconds: 300
  }), /shared_login_rate_limiter_required/);
});

test('successful login verifies stored hash and returns only CSRF token plus secure session cookie', async () => {
  const { service, calls } = harness();
  const result = await service.authenticate(command);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { csrfToken: session.csrfToken });
  assert.match(result.headers['set-cookie'], /^__Host-key_os_session=/);
  assert.match(result.headers['set-cookie'], /; Secure; HttpOnly; SameSite=Lax$/);
  assert.doesNotMatch(JSON.stringify(result.body), new RegExp(session.sessionToken));
  assert.match(result.headers['set-cookie'], new RegExp(session.sessionToken));
  assert.deepEqual(calls.sessions, [{ userId, expectedRole: 'agent', requestId: command.requestId }]);
  assert.equal(calls.verify.length, 1);
  assert.equal(calls.verify[0].hash, realHash);
  assert.deepEqual(calls.rate, [{ username: 'agent.one', clientKey: command.clientKey }]);
});

test('unknown username still performs dummy Argon2id verification and returns generic failure', async () => {
  const { service, calls } = harness({
    credentialReader: { async findByUsername() { return null; } }
  });
  const result = await service.authenticate(command);
  assert.equal(result.status, 401);
  assert.deepEqual(result.body, { error: 'invalid_credentials' });
  assert.equal(calls.verify.length, 1);
  assert.equal(calls.verify[0].hash, dummyHash);
  assert.equal(calls.sessions.length, 0);
});

test('inactive and unactivated credentials use dummy hash and cannot create a session', async () => {
  for (const credential of [
    { ...activeCredential, active: false },
    { ...activeCredential, passwordHash: null }
  ]) {
    const { service, calls } = harness({
      credentialReader: { async findByUsername() { return credential; } }
    });
    assert.equal((await service.authenticate(command)).status, 401);
    assert.equal(calls.verify[0].hash, dummyHash);
    assert.equal(calls.sessions.length, 0);
  }
});

test('manager and admin passwords issue only a short-lived MFA pre-auth challenge', async () => {
  for (const role of ['manager', 'admin']) {
    const { service, calls } = harness({
      credentialReader: { async findByUsername() { return { ...activeCredential, role, mfaState: null }; } }
    });
    const result = await service.authenticate(command);
    assert.equal(result.status, 202);
    assert.equal(result.body.challengeType, 'mfa_enrollment');
    assert.equal(result.body.challengeToken, 'T'.repeat(43));
    assert.equal(calls.sessions.length, 0);
    assert.equal(calls.challenges.length, 1);
  }
});

test('manager with enabled MFA receives a login challenge, not an enrollment challenge', async () => {
  const { service, calls } = harness({
    credentialReader: {
      async findByUsername() {
        return { ...activeCredential, role: 'manager', mfaState: 'enabled' };
      }
    }
  });
  const result = await service.authenticate(command);
  assert.equal(result.status, 202);
  assert.equal(result.body.challengeType, 'mfa_login');
  assert.equal(calls.sessions.length, 0);
  assert.equal(calls.challenges[0].purpose, 'mfa_login');
});

test('wrong password does not create a session and response does not reveal account state', async () => {
  const { service, calls } = harness({
    verifyPassword: async () => false
  });
  const result = await service.authenticate(command);
  assert.equal(result.status, 401);
  assert.deepEqual(result.body, { error: 'invalid_credentials' });
  assert.equal(calls.sessions.length, 0);
});

test('shared rate limiter denial prevents credential lookup and password verification', async () => {
  const { service, calls } = harness({
    rateLimiter: { async consume(input) { calls.rate.push(input); return false; } }
  });
  const result = await service.authenticate(command);
  assert.equal(result.status, 429);
  assert.equal(calls.lookup.length, 0);
  assert.equal(calls.verify.length, 0);
  assert.equal(calls.sessions.length, 0);
});

test('rate limiter and credential store outages fail closed as 503', async () => {
  const rateFailure = harness({ rateLimiter: { async consume() { throw new Error('offline'); } } });
  assert.equal((await rateFailure.service.authenticate(command)).status, 503);
  const storeFailure = harness({ credentialReader: { async findByUsername() { throw new Error('offline'); } } });
  assert.equal((await storeFailure.service.authenticate(command)).status, 503);
});

test('malformed stored PHC hash is not treated as an ordinary wrong password', async () => {
  const { service, calls } = harness({
    credentialReader: { async findByUsername() { return { ...activeCredential, passwordHash: 'broken' }; } }
  });
  const result = await service.authenticate(command);
  assert.equal(result.status, 503);
  assert.equal(calls.verify[0].hash, dummyHash);
  assert.equal(calls.sessions.length, 0);
});

test('verifier and session store failures fail closed without exposing details', async () => {
  const verifierFailure = harness({ verifyPassword: async () => { throw new Error('native addon detail'); } });
  const a = await verifierFailure.service.authenticate(command);
  assert.equal(a.status, 503);
  assert.equal(JSON.stringify(a).includes('native addon detail'), false);

  const sessionFailure = harness({ sessionStore: { async issueSession() { throw new Error('db detail'); } } });
  const b = await sessionFailure.service.authenticate(command);
  assert.equal(b.status, 503);
  assert.equal(JSON.stringify(b).includes('db detail'), false);
});

test('invalid input is rejected before rate limiting', async () => {
  const { service, calls } = harness();
  const result = await service.authenticate({ ...command, clientKey: '' });
  assert.equal(result.status, 400);
  assert.equal(calls.rate.length, 0);
});

test('credential reader uses parameterized username lookup and returns only internal credential fields', async () => {
  const calls = [];
  const pool = {
    async query(sql, values) {
      calls.push({ sql, values });
      return { rowCount: 1, rows: [{
        user_id: userId, username: 'agent.one', password_hash: realHash,
        role: 'agent', active: true
      }] };
    }
  };
  const reader = createEmployeeLoginCredentialReader({ pool });
  const credential = await reader.findByUsername('agent.one');
  assert.deepEqual(calls[0].values, ['agent.one']);
  assert.match(calls[0].sql, /WHERE c\.username_normalized = lower\(\$1\)/);
  assert.deepEqual(credential, activeCredential);
  assert.equal(await reader.findByUsername('x; DROP TABLE key_users'), null);
});
