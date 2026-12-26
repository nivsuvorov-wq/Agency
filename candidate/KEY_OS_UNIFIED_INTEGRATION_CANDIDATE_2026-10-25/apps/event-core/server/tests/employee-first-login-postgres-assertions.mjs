import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { createEmployeeCredentialRuntime } from '../src/employee-credential-runtime.mjs';
import { createEmployeeCredentialAuthorizationPolicies } from '../src/employee-credential-authorization.mjs';
import { createEmployeeLoginRuntime } from '../src/employee-login-runtime.mjs';

const ORIGIN = 'https://crm.example.test';
const ARGON2 = Object.freeze({
  memoryCostKiB: 19456,
  timeCost: 2,
  parallelism: 1,
  hashLength: 32,
  saltLength: 16
});
const RATE_LIMIT = Object.freeze({
  hmacSecret: 'mvp03-postgres-acceptance-rate-limit-secret-32-bytes',
  windowSeconds: 60,
  maxAttempts: 20,
  blockSeconds: 60,
  retentionSeconds: 3600,
  pruneBatchSize: 100
});
const SESSION = Object.freeze({
  idleTimeoutSeconds: 1800,
  absoluteLifetimeSeconds: 28800
});
const noPwnedMatch = async () => false;

function loginRequest(username, password) {
  const body = { username, password };
  return {
    method: 'POST',
    url: '/api/auth/login',
    headers: { origin: ORIGIN, 'content-type': 'application/json' },
    body,
    bodyBytes: Buffer.byteLength(JSON.stringify(body), 'utf8'),
    requestId: randomUUID(),
    remoteAddress: '127.0.0.1'
  };
}

function firstLoginRequest(challengeToken, password) {
  const body = { challengeToken, password };
  return {
    method: 'POST',
    url: '/api/auth/first-login/change',
    headers: { origin: ORIGIN, 'content-type': 'application/json' },
    body,
    bodyBytes: Buffer.byteLength(JSON.stringify(body), 'utf8'),
    requestId: randomUUID(),
    remoteAddress: '127.0.0.1'
  };
}

async function activeSessionCount(client, userId) {
  const result = await client.query(
    'SELECT count(*)::int AS count FROM key_sessions WHERE user_id=$1 AND revoked_at IS NULL',
    [userId]
  );
  return result.rows[0].count;
}

export async function assertEmployeeFirstLoginLifecycle(client, pool) {
  const adminId = randomUUID();
  const username = 'first.login.agent';
  const permanentPassword = 'permanent-first-login-passphrase-2026';
  await client.query(
    'INSERT INTO key_users (id, email, display_name, role, active) VALUES ($1,$2,$3,$4,true)',
    [adminId, 'mvp03-admin-' + adminId + '@example.test', 'MVP-03 Admin', 'admin']
  );

  const loginRuntime = await createEmployeeLoginRuntime({
    pool,
    argon2Parameters: ARGON2,
    rateLimitPolicy: RATE_LIMIT,
    sessionPolicy: SESSION,
    allowedOrigins: [ORIGIN],
    maxLoginBodyBytes: 4096,
    firstLoginMaxBodyBytes: 4096,
    isCommonOrCompromised: noPwnedMatch,
    resolveTrustedClientKey: async () => '127.0.0.1'
  });
  const authorizationPolicies = createEmployeeCredentialAuthorizationPolicies({
    authorizeAction: loginRuntime.authorizeAction
  });
  const credentialRuntime = createEmployeeCredentialRuntime({
    pool,
    argon2Parameters: ARGON2,
    authorizationPolicies,
    isCommonOrCompromised: noPwnedMatch
  });
  const repository = credentialRuntime.credentialRepository;

  const provision = {
    actorId: adminId,
    username,
    displayName: 'First Login Agent',
    role: 'agent',
    email: null,
    idempotencyKey: 'mvp03-first-login-provision-1',
    requestId: randomUUID()
  };
  const created = await repository.provisionEmployeeWithTemporaryPassword(provision);
  assert.equal(created.duplicate, false);
  assert.match(created.temporaryPassword, /^[A-Za-z0-9_-]{43}$/);
  assert.ok(new Date(created.expiresAt).getTime() > Date.now());
  assert.equal(Object.hasOwn(created, 'password'), false);
  assert.equal(Object.hasOwn(created, 'passwordHash'), false);

  const initialCredential = await client.query(
    'SELECT password_hash, must_change_password, temporary_password_expires_at, version FROM key_user_credentials WHERE user_id=$1',
    [created.userId]
  );
  assert.equal(initialCredential.rowCount, 1);
  assert.match(initialCredential.rows[0].password_hash, /^\$argon2id\$v=19\$/);
  assert.equal(initialCredential.rows[0].must_change_password, true);
  assert.ok(initialCredential.rows[0].temporary_password_expires_at);
  assert.equal(await activeSessionCount(client, created.userId), 0, 'provisioning creates no employee session');

  const firstLogin = await loginRuntime.handleLoginRequest(loginRequest(username, created.temporaryPassword));
  assert.equal(firstLogin.status, 202);
  assert.equal(firstLogin.body.firstLoginRequired, true);
  assert.match(firstLogin.body.challengeToken, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(firstLogin.headers['set-cookie'], undefined, 'temporary password never creates a normal session');
  assert.equal(await activeSessionCount(client, created.userId), 0);

  const challengeHash = createHash('sha256').update(firstLogin.body.challengeToken, 'utf8').digest('hex');
  const challenge = await client.query(
    "SELECT token_hash, expires_at, credential_version, consumed_at FROM key_user_auth_challenges WHERE user_id=$1 AND purpose='first_login_change' AND consumed_at IS NULL",
    [created.userId]
  );
  assert.equal(challenge.rowCount, 1);
  assert.ok(Buffer.isBuffer(challenge.rows[0].token_hash));
  assert.equal(challenge.rows[0].token_hash.length, 32);
  assert.equal(challenge.rows[0].token_hash.toString('hex'), challengeHash, 'only the 32-byte SHA-256 challenge hash is stored');
  assert.notEqual(challenge.rows[0].token_hash.toString('utf8'), firstLogin.body.challengeToken);
  assert.equal(Number(challenge.rows[0].credential_version), Number(initialCredential.rows[0].version));
  assert.ok(new Date(challenge.rows[0].expires_at).getTime() > Date.now());
  assert.ok(new Date(challenge.rows[0].expires_at).getTime() <= Date.now() + 11 * 60 * 1000);

  const changed = await loginRuntime.handleFirstLoginPasswordChange(
    firstLoginRequest(firstLogin.body.challengeToken, permanentPassword)
  );
  assert.equal(changed.status, 200);
  assert.equal(changed.headers['set-cookie'], undefined);
  const afterChange = await client.query(
    'SELECT password_hash, must_change_password, temporary_password_expires_at, version FROM key_user_credentials WHERE user_id=$1',
    [created.userId]
  );
  assert.equal(afterChange.rows[0].must_change_password, false);
  assert.equal(afterChange.rows[0].temporary_password_expires_at, null);
  assert.match(afterChange.rows[0].password_hash, /^\$argon2id\$v=19\$/);
  assert.notEqual(afterChange.rows[0].password_hash, initialCredential.rows[0].password_hash);
  const consumedChallenge = await client.query(
    'SELECT consumed_at FROM key_user_auth_challenges WHERE token_hash=$1',
    [Buffer.from(challengeHash, 'hex')]
  );
  assert.ok(consumedChallenge.rows[0].consumed_at);

  const replay = await loginRuntime.handleFirstLoginPasswordChange(
    firstLoginRequest(firstLogin.body.challengeToken, 'another-permanent-password-2026')
  );
  assert.equal(replay.status, 401, 'first-login challenge is single-use');
  assert.equal(await activeSessionCount(client, created.userId), 0);

  const audit = await client.query(
    'SELECT event_type, to_jsonb(e)::text AS payload FROM key_audit_events AS e WHERE entity_id=$1 OR actor_id=$1',
    [created.userId]
  );
  const eventTypes = new Set(audit.rows.map(row => row.event_type));
  for (const required of [
    'auth.employee.provisioned',
    'auth.employee.temporary_password_issued',
    'auth.employee.first_login_challenge_issued',
    'auth.employee.first_login_challenge_consumed',
    'auth.employee.first_login_password_changed'
  ]) assert.ok(eventTypes.has(required), 'missing first-login audit event: ' + required);
  for (const row of audit.rows) {
    assert.equal(row.payload.includes(created.temporaryPassword), false, 'audit must not contain temporary password');
    assert.equal(row.payload.includes(permanentPassword), false, 'audit must not contain permanent password');
    assert.equal(row.payload.includes('password_hash'), false, 'audit must not expose password hash fields');
  }

  const normalLogin = await loginRuntime.handleLoginRequest(loginRequest(username, permanentPassword));
  assert.equal(normalLogin.status, 200, 'permanent password enables normal login');
  assert.ok(Array.isArray(normalLogin.headers['set-cookie']));
  const sessionCookie = normalLogin.headers['set-cookie'].find(value => value.startsWith('__Host-key_os_session='));
  assert.ok(sessionCookie);
  const sessionToken = sessionCookie.split(';', 1)[0].slice('__Host-key_os_session='.length);
  assert.ok(await loginRuntime.sessionStore.resolveSession({
    headers: { cookie: '__Host-key_os_session=' + sessionToken }
  }));
  assert.equal(await activeSessionCount(client, created.userId), 1);

  const reissued = await repository.issueTemporaryPassword({
    actorId: adminId,
    username,
    requestId: randomUUID()
  });
  assert.match(reissued.temporaryPassword, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(reissued.temporaryPassword, created.temporaryPassword);
  assert.equal(await loginRuntime.sessionStore.resolveSession({
    headers: { cookie: '__Host-key_os_session=' + sessionToken }
  }), null, 'admin reissue revokes the existing employee session');
  assert.equal(await activeSessionCount(client, created.userId), 0);
  assert.equal((await loginRuntime.handleLoginRequest(loginRequest(username, permanentPassword))).status, 401);
  assert.equal((await loginRuntime.handleLoginRequest(loginRequest(username, created.temporaryPassword))).status, 401);

  const secondTemporaryLogin = await loginRuntime.handleLoginRequest(
    loginRequest(username, reissued.temporaryPassword)
  );
  assert.equal(secondTemporaryLogin.status, 202);
  assert.equal(secondTemporaryLogin.headers['set-cookie'], undefined);
  assert.equal(await activeSessionCount(client, created.userId), 0);

  const concurrentPasswordA = 'permanent-password-concurrent-a-2026';
  const concurrentPasswordB = 'permanent-password-concurrent-b-2026';
  const concurrentChanges = await Promise.all([
    loginRuntime.handleFirstLoginPasswordChange(
      firstLoginRequest(secondTemporaryLogin.body.challengeToken, concurrentPasswordA)
    ),
    loginRuntime.handleFirstLoginPasswordChange(
      firstLoginRequest(secondTemporaryLogin.body.challengeToken, concurrentPasswordB)
    )
  ]);
  assert.deepEqual(concurrentChanges.map(result => result.status).sort(), [200, 401],
    'concurrent first-login submissions consume the challenge exactly once');
  const finalCredential = await client.query(
    'SELECT must_change_password, temporary_password_expires_at, password_hash FROM key_user_credentials WHERE user_id=$1',
    [created.userId]
  );
  assert.equal(finalCredential.rows[0].must_change_password, false);
  assert.equal(finalCredential.rows[0].temporary_password_expires_at, null);
  assert.match(finalCredential.rows[0].password_hash, /^\$argon2id\$v=19\$/);
  const passwordA = await loginRuntime.handleLoginRequest(loginRequest(username, concurrentPasswordA));
  const passwordB = passwordA.status === 200
    ? null
    : await loginRuntime.handleLoginRequest(loginRequest(username, concurrentPasswordB));
  assert.equal(passwordA.status === 200 || passwordB?.status === 200, true,
    'exactly one concurrent permanent password is accepted');

  const nonAdminReissue = await repository.issueTemporaryPassword({
    actorId: created.userId,
    username,
    requestId: randomUUID()
  }).then(() => null, error => error);
  assert.equal(nonAdminReissue?.status, 403, 'agents cannot issue temporary passwords');

  console.log('PASS: admin temporary-password provisioning, hash-only challenge, no pre-activation session, one-time permanent-password change, replay/concurrency protection, audit minimization and session revocation');
}
