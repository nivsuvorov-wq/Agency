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
  userId, username: 'agent.one', passwordHash: realHash, credentialVersion: 1,
  mustChangePassword: false, temporaryPasswordExpiresAt: null, temporaryPasswordValid: false,
  role: 'agent', active: true, mfaState: null
};
const command = {
  username: 'agent.one',
  password: 'correct horse battery staple',
  clientKey: 'trusted-client-key',
  requestId: 'login-request-1'
};

function harness(overrides = {}) {
  const calls = { rate: [], lookup: [], verify: [], sessions: [], audit: [] };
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
    securityAuditWriter: {
      async append(input) { calls.audit.push(input); return true; }
    },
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
    sessionStore: { issueSession() {} }
  }), /shared_login_rate_limiter_required/);
});

test('successful login verifies stored hash and returns only CSRF token plus secure session cookie', async () => {
  const { service, calls } = harness();
  const result = await service.authenticate(command);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { csrfToken: session.csrfToken });
  assert.equal(Array.isArray(result.headers['set-cookie']), true);
  assert.match(result.headers['set-cookie'][0], /^__Host-key_os_session=/);
  assert.match(result.headers['set-cookie'][0], /; Secure; HttpOnly; SameSite=Lax$/);
  assert.match(result.headers['set-cookie'][1], /^__Host-key_os_csrf=/);
  assert.match(result.headers['set-cookie'][1], /; Secure; SameSite=Strict$/);
  assert.doesNotMatch(result.headers['set-cookie'][1], /HttpOnly|Domain=/);
  assert.doesNotMatch(JSON.stringify(result.body), new RegExp(session.sessionToken));
  assert.match(result.headers['set-cookie'][0], new RegExp(session.sessionToken));
  assert.deepEqual(calls.sessions, [{ userId, expectedRole: 'agent', requestId: command.requestId }]);
  assert.equal(calls.verify.length, 1);
  assert.equal(calls.verify[0].hash, realHash);
  assert.deepEqual(calls.rate, [{ username: 'agent.one', clientKey: command.clientKey }]);
  assert.deepEqual(calls.audit, []);
});

test('temporary password returns a short-lived first-login challenge and never issues a normal session', async () => {
  const challenge = { token: 'T'.repeat(43), expiresAt: '2026-12-27T00:10:00.000Z' };
  const challengeCalls = [];
  const { service, calls } = harness({
    credentialReader: {
      async findByUsername() {
        return {
          ...activeCredential,
          mustChangePassword: true,
          credentialVersion: 7,
          temporaryPasswordExpiresAt: '2026-12-27T00:15:00.000Z',
          temporaryPasswordValid: true
        };
      }
    },
    firstLoginChallengeIssuer: async input => {
      challengeCalls.push(input);
      return challenge;
    }
  });
  const result = await service.authenticate(command);
  assert.equal(result.status, 202);
  assert.deepEqual(result.body, {
    firstLoginRequired: true,
    challengeToken: challenge.token,
    expiresAt: challenge.expiresAt
  });
  assert.equal(result.headers['set-cookie'], undefined);
  assert.deepEqual(calls.sessions, []);
  assert.deepEqual(challengeCalls, [{
    userId, expectedCredentialVersion: 7, requestId: command.requestId
  }]);
});

test('expired temporary password uses dummy verification and cannot obtain a first-login challenge', async () => {
  const challengeCalls = [];
  const { service, calls } = harness({
    credentialReader: {
      async findByUsername() {
        return { ...activeCredential, mustChangePassword: true, temporaryPasswordValid: false };
      }
    },
    firstLoginChallengeIssuer: async input => { challengeCalls.push(input); return { token: 'T'.repeat(43), expiresAt: new Date() }; }
  });
  const result = await service.authenticate(command);
  assert.equal(result.status, 401);
  assert.deepEqual(result.body, { error: 'invalid_credentials' });
  assert.equal(calls.verify[0].hash, dummyHash);
  assert.deepEqual(challengeCalls, []);
  assert.deepEqual(calls.sessions, []);
  assert.deepEqual(calls.audit, [{ eventType: 'auth.login.failed', reasonCode: 'invalid_credentials', requestId: command.requestId }]);
});

test('first-login challenge issuance fails closed and never creates a session', async () => {
  const missingIssuer = harness({
    credentialReader: {
      async findByUsername() {
        return { ...activeCredential, mustChangePassword: true, credentialVersion: 2, temporaryPasswordValid: true };
      }
    }
  });
  assert.equal((await missingIssuer.service.authenticate(command)).status, 503);
  assert.deepEqual(missingIssuer.calls.sessions, []);

  const issuerFailure = harness({
    credentialReader: {
      async findByUsername() {
        return { ...activeCredential, mustChangePassword: true, credentialVersion: 2, temporaryPasswordValid: true };
      }
    },
    firstLoginChallengeIssuer: async () => { throw Object.assign(new Error('expired'), { status: 401 }); }
  });
  assert.equal((await issuerFailure.service.authenticate(command)).status, 401);
  assert.deepEqual(issuerFailure.calls.sessions, []);
  assert.deepEqual(issuerFailure.calls.audit, [{ eventType: 'auth.login.failed', reasonCode: 'invalid_credentials', requestId: command.requestId }]);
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
  assert.deepEqual(calls.audit, [{ eventType: 'auth.login.failed', reasonCode: 'invalid_credentials', requestId: command.requestId }]);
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
    assert.deepEqual(calls.audit, [{ eventType: 'auth.login.failed', reasonCode: 'invalid_credentials', requestId: command.requestId }]);
  }
});

test('MFA is deferred for every role: valid password issues a normal session', async () => {
  for (const role of ['agent', 'manager', 'admin', 'operations']) {
    for (const mfaState of [null, 'enabled']) {
      const { service, calls } = harness({
        credentialReader: {
          async findByUsername() { return { ...activeCredential, role, mfaState }; }
        }
      });
      const result = await service.authenticate(command);
      assert.equal(result.status, 200, role + ' / ' + String(mfaState));
      assert.deepEqual(result.body, { csrfToken: session.csrfToken });
      assert.match(result.headers['set-cookie'][0], /^__Host-key_os_session=/);
      assert.match(result.headers['set-cookie'][1], /^__Host-key_os_csrf=/);
      assert.deepEqual(calls.sessions, [{ userId, expectedRole: role, requestId: command.requestId }]);
    }
  }
});

test('wrong password does not create a session and response does not reveal account state', async () => {
  const { service, calls } = harness({
    verifyPassword: async () => false
  });
  const result = await service.authenticate(command);
  assert.equal(result.status, 401);
  assert.deepEqual(result.body, { error: 'invalid_credentials' });
  assert.equal(calls.sessions.length, 0);
  assert.deepEqual(calls.audit, [{ eventType: 'auth.login.failed', reasonCode: 'invalid_credentials', requestId: command.requestId }]);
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
  assert.deepEqual(calls.audit, [{ eventType: 'auth.login.rate_limited', reasonCode: 'rate_limit_exceeded', requestId: command.requestId }]);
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
  assert.deepEqual(calls.audit, []);
  const invalidRequestId = await service.authenticate({ ...command, requestId: 'invalid request id' });
  assert.equal(invalidRequestId.status, 400);
  assert.deepEqual(calls.audit, []);
});

test('credential reader uses parameterized username lookup and returns only internal credential fields', async () => {
  const calls = [];
  const pool = {
    async query(sql, values) {
      calls.push({ sql, values });
      return { rowCount: 1, rows: [{
        user_id: userId, username: 'agent.one', password_hash: realHash,
        version: 1, must_change_password: false, temporary_password_expires_at: null,
        temporary_password_valid: false, role: 'agent', active: true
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


test('security audit write failure fails closed without exposing authentication details', async () => {
  const { service, calls } = harness({
    verifyPassword: async () => false,
    securityAuditWriter: { async append() { throw new Error('audit storage detail'); } }
  });
  const result = await service.authenticate(command);
  assert.equal(result.status, 503);
  assert.equal(result.body.error, 'authentication_temporarily_unavailable');
  assert.equal(JSON.stringify(result).includes('audit storage detail'), false);
  assert.deepEqual(calls.sessions, []);
});
