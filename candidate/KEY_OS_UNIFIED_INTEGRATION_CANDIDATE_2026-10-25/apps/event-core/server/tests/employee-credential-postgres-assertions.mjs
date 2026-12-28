import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createEmployeeCredentialRepository } from '../src/employee-credential-repository.mjs';
import { createPostgresAuthSessionStore } from '../src/auth-session-store.mjs';

const PHC = '$argon2id$v=19$m=19456,p=1,t=2$c2FsdA$SGFzaA';
const allow = () => true;

export async function assertEmployeeCredentialLifecycle(client, pool) {
  const adminId = randomUUID();
  await client.query(
    `INSERT INTO key_users (id, email, display_name, role)
     VALUES ($1,'credential-admin@example.test','Credential Admin','admin')`,
    [adminId]
  );

  const repo = createEmployeeCredentialRepository({
    pool,
    hashPassword: async () => PHC,
    passwordPolicy: async value => value.length >= 12,
    authorizeProvisionEmployee: allow,
    authorizeIssueActivationToken: allow,
    authorizeIssuePasswordResetToken: allow,
    authorizeIssueTemporaryPassword: allow,
    authorizeDeactivateEmployee: allow
  });

  const provision = {
    actorId: adminId,
    username: 'new.agent',
    displayName: 'New Agent',
    role: 'agent',
    email: null,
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
  assert.equal(identity.rows[0].email, null, 'work email is optional');
  assert.equal(identity.rows[0].active, true);
  assert.equal(identity.rows[0].username, 'new.agent');
  assert.equal(identity.rows[0].password_hash, null, 'no default password is created');
  assert.equal(identity.rows[0].activated_at, null);

  const activation = await repo.issueActivationToken({
    actorId: adminId, userId: employeeId,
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
    password: 'correct-horse-battery',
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
  const beforeReset = await sessions.issueSession({ userId: employeeId, requestId: 'pg-auth-session-before-reset' });
  const reset = await repo.issuePasswordResetToken({
    actorId: adminId, userId: employeeId,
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
    actorId: adminId, userId: employeeId,
    expiresAt: new Date(Date.now() + 3600000), requestId: 'pg-password-reset-issue-2'
  });
  const offboarded = await repo.deactivateEmployee({
    actorId: adminId, userId: employeeId, requestId: 'pg-employee-offboard-1'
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
  assert.equal(revokedToken.rows[0].revoked_by, adminId);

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

  // Two admins concurrently attempt to deactivate one another. The transaction-scoped
  // advisory lock must serialize the transactions so exactly one admin remains.
  const secondAdminId = randomUUID();
  await client.query(
    "INSERT INTO key_users (id, display_name, role, active) VALUES ($1,'Concurrent Admin','admin',true)",
    [secondAdminId]
  );
  const competing = await Promise.allSettled([
    repo.deactivateEmployee({
      actorId: adminId, userId: secondAdminId, requestId: 'pg-admin-race-a'
    }),
    repo.deactivateEmployee({
      actorId: secondAdminId, userId: adminId, requestId: 'pg-admin-race-b'
    })
  ]);
  assert.equal(competing.filter(result => result.status === 'fulfilled').length, 1,
    'exactly one concurrent admin deactivation may commit');
  const denied = competing.find(result => result.status === 'rejected');
  assert.equal(denied?.reason?.status, 403,
    'the second request must be denied after its acting admin is deactivated');
  const survivingAdmins = await client.query(
    "SELECT id FROM key_users WHERE role='admin' AND active=true"
  );
  assert.equal(survivingAdmins.rowCount, 1, 'concurrent offboarding must preserve one active admin');
  const survivingAdminId = survivingAdmins.rows[0].id;
  await assert.rejects(
    repo.deactivateEmployee({
      actorId: survivingAdminId, userId: survivingAdminId,
      requestId: 'pg-admin-self-deactivation'
    }),
    error => error?.status === 403
  );
  const afterSelfAttempt = await client.query(
    "SELECT count(*)::int AS active_admin_count FROM key_users WHERE role='admin' AND active=true"
  );
  assert.equal(afterSelfAttempt.rows[0].active_admin_count, 1,
    'self-deactivation must leave the sole active administrator intact');

  console.log('PASS: employee provisioning, immutable username, one-time activation/reset, hash-only tokens, session revocation and offboarding');
}
