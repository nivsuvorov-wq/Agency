import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createEmployeeCredentialRepository } from '../src/employee-credential-repository.mjs';
import { createPostgresAuthSessionStore } from '../src/auth-session-store.mjs';
import { createArgon2idAdapter } from '../src/argon2id-adapter.mjs';
import { createEmployeeLoginRuntime } from '../src/employee-login-runtime.mjs';
import { createCrmHttpHandler } from '../src/crm-http.mjs';

const argon2Parameters = { memoryCostKiB: 8192, timeCost: 1, parallelism: 1, hashLength: 32, saltLength: 16 };
const activationPassword = 'correct-horse-battery';
const allow = () => true;

export async function assertEmployeeCredentialLifecycle(client, pool) {
  const managerId = randomUUID();
  await client.query(
    `INSERT INTO key_users (id, email, display_name, role)
     VALUES ($1,'credential-manager@example.test','Credential Manager','manager')`,
    [managerId]
  );

  const password = createArgon2idAdapter(argon2Parameters);
  const repo = createEmployeeCredentialRepository({
    pool,
    hashPassword: password.hashPassword,
    passwordPolicy: async value => value.length >= 12,
    authorizeProvisionEmployee: allow,
    authorizeIssueActivationToken: allow,
    authorizeIssuePasswordResetToken: allow,
    authorizeDeactivateEmployee: allow
  });

  const employeeEmail = 'credential-agent-' + managerId + '@example.test';
  const provision = {
    actorId: managerId,
    username: 'new.agent',
    displayName: 'New Agent',
    role: 'agent',
    email: employeeEmail,
    idempotencyKey: 'pg-employee-provision-1',
    requestId: 'pg-employee-provision-request-1'
  };
  const created = await repo.provisionEmployee(provision);
  assert.equal(created.duplicate, false);
  const replay = await repo.provisionEmployee(provision);
  assert.equal(replay.duplicate, true);
  const employeeId = created.userId;

  const identity = await client.query(
    `SELECT u.email, u.active, c.username, c.password_hash, c.activated_at
     FROM key_users AS u JOIN key_user_credentials AS c ON c.user_id=u.id
     WHERE u.id=$1`,
    [employeeId]
  );
  assert.equal(identity.rows[0].email, employeeEmail, 'invitation requires a deliverable employee email');
  assert.equal(identity.rows[0].active, true);
  assert.equal(identity.rows[0].username, 'new.agent');
  assert.equal(identity.rows[0].password_hash, null, 'no default password is created');
  assert.equal(identity.rows[0].activated_at, null);

  const activation = await repo.issueActivationToken({
    actorId: managerId, userId: employeeId,
    expiresAt: new Date(Date.now() + 3600000), requestId: 'pg-activation-issue-1'
  });
  const storedActivation = await client.query(
    'SELECT token_hash, consumed_at, revoked_at FROM key_user_activation_tokens WHERE user_id=$1 AND purpose=$2',
    [employeeId, 'activation']
  );
  assert.equal(storedActivation.rowCount, 1);
  assert.notEqual(storedActivation.rows[0].token_hash, activation.token);
  assert.equal(storedActivation.rows[0].token_hash.length, 64);

  const activated = await repo.activateAccount({
    token: activation.token,
    password: activationPassword,
    requestId: 'pg-activation-complete-1'
  });
  assert.equal(activated.changed, true);
  const credential = await client.query(
    'SELECT password_hash, activated_at, password_changed_at FROM key_user_credentials WHERE user_id=$1',
    [employeeId]
  );
  assert.match(credential.rows[0].password_hash, /^\$argon2id\$v=19\$/);
  assert.ok(credential.rows[0].activated_at);
  assert.ok(credential.rows[0].password_changed_at);
  assert.ok((await client.query(
    'SELECT consumed_at FROM key_user_activation_tokens WHERE user_id=$1 AND purpose=$2',
    [employeeId, 'activation']
  )).rows[0].consumed_at);

  // Prove the activated password is consumed by the real login reader/verifier,
  // that login issues a PostgreSQL session, and that the session opens CRM as agent.
  const loginRuntime = await createEmployeeLoginRuntime({
    pool,
    argon2Parameters,
    rateLimitPolicy: {
      hmacSecret: 'postgres-acceptance-login-hmac-secret-32-bytes',
      windowSeconds: 60, maxAttempts: 5, blockSeconds: 120,
      retentionSeconds: 3600, pruneBatchSize: 100
    },
    sessionPolicy: { idleTimeoutSeconds: 1800, absoluteLifetimeSeconds: 28800 },
    allowedOrigins: ['https://crm.example.test'],
    maxLoginBodyBytes: 4096,
    resolveTrustedClientKey: async () => 'postgres-acceptance-trusted-client'
  });
  const login = await loginRuntime.handleLoginRequest({
    method: 'POST',
    url: '/api/auth/login',
    headers: {
      origin: 'https://crm.example.test',
      'content-type': 'application/json; charset=utf-8'
    },
    body: { username: 'new.agent', password: activationPassword },
    bodyBytes: Buffer.byteLength(JSON.stringify({ username: 'new.agent', password: activationPassword })),
    requestId: 'pg-employee-login-after-activation'
  });
  assert.equal(login.status, 200, 'activated employee password must authenticate');
  assert.match(login.headers['set-cookie'], /^__Host-key_os_session=/);
  const sessionCookie = login.headers['set-cookie'].split(';', 1)[0];
  const crm = createCrmHttpHandler({
    resolvePrincipal: loginRuntime.resolvePrincipal,
    leadRepository: {},
    taskRepository: {},
    authorizeAction: loginRuntime.authorizeAction
  });
  const crmMe = await crm({
    method: 'GET',
    url: '/api/crm/me',
    headers: { cookie: sessionCookie }
  });
  assert.equal(crmMe.status, 200, 'authenticated agent session must reach CRM');
  assert.deepEqual(crmMe.body, { user: { id: employeeId, role: 'agent' } });
  const principal = await loginRuntime.resolvePrincipal({ headers: { cookie: sessionCookie } });
  assert.equal(await loginRuntime.authorizeAction(principal, 'task.status.complete'), true);
  assert.equal(await loginRuntime.authorizeAction(principal, 'lead.assign'), false,
    'agent session must not gain manager-only assignment permission');

  await assert.rejects(
    repo.activateAccount({
      token: activation.token, password: 'correct-horse-battery',
      requestId: 'pg-activation-replay-1'
    }),
    error => error?.status === 401
  );

  const sessions = createPostgresAuthSessionStore({
    pool, idleTimeoutSeconds: 1800, absoluteLifetimeSeconds: 28800,
    authorizeRevokeAllSessions: allow
  });
  const beforeReset = { sessionToken: sessionCookie.slice(sessionCookie.indexOf('=') + 1) };
  const reset = await repo.issuePasswordResetToken({
    actorId: managerId, userId: employeeId,
    expiresAt: new Date(Date.now() + 3600000), requestId: 'pg-password-reset-issue-1'
  });
  const resetResult = await repo.completePasswordReset({
    token: reset.token,
    password: 'another-correct-passphrase',
    requestId: 'pg-password-reset-complete-1'
  });
  assert.equal(resetResult.changed, true);
  assert.equal(resetResult.revokedSessions, 1);
  assert.equal(await sessions.resolveSession({
    headers: { cookie: '__Host-key_os_session=' + beforeReset.sessionToken }
  }), null, 'password reset revokes all active employee sessions');

  const afterReset = await sessions.issueSession({ userId: employeeId, requestId: 'pg-auth-session-before-offboard' });
  const pendingReset = await repo.issuePasswordResetToken({
    actorId: managerId, userId: employeeId,
    expiresAt: new Date(Date.now() + 3600000), requestId: 'pg-password-reset-issue-2'
  });
  const offboarded = await repo.deactivateEmployee({
    actorId: managerId, userId: employeeId, requestId: 'pg-employee-offboard-1'
  });
  assert.equal(offboarded.deactivated, true);
  assert.equal(offboarded.revokedSessions, 1);
  assert.equal(offboarded.revokedTokens, 1);
  assert.equal(await sessions.resolveSession({
    headers: { cookie: '__Host-key_os_session=' + afterReset.sessionToken }
  }), null, 'offboarding revokes all sessions');
  const revokedToken = await client.query(
    'SELECT revoked_at, revoked_by FROM key_user_activation_tokens WHERE user_id=$1 AND request_id=$2',
    [employeeId, 'pg-password-reset-issue-2']
  );
  assert.equal(revokedToken.rowCount, 1);
  assert.ok(revokedToken.rows[0].revoked_at);
  assert.equal(revokedToken.rows[0].revoked_by, managerId);

  await assert.rejects(
    client.query('UPDATE key_user_credentials SET username=$2 WHERE user_id=$1', [employeeId, 'renamed.agent']),
    error => error?.code === '55000'
  );
  const inactive = await client.query('SELECT active FROM key_users WHERE id=$1', [employeeId]);
  assert.equal(inactive.rows[0].active, false);

  const events = await client.query(
    `SELECT event_type, count(*)::int AS n FROM key_audit_events
     WHERE entity_id=$1 GROUP BY event_type`,
    [employeeId]
  );
  const types = new Set(events.rows.map(row => row.event_type));
  for (const required of [
    'auth.employee.provisioned', 'auth.employee.activated',
    'auth.employee.password_changed', 'auth.employee.deactivated'
  ]) assert.ok(types.has(required), 'missing audit event: ' + required);

  console.log('PASS: manager provisioning, real Argon2id activation-to-login, PostgreSQL session-to-CRM agent access, role authorization, one-time tokens, reset/session revocation and offboarding');
}
