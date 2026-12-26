import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createEmployeeCredentialRepository } from '../src/employee-credential-repository.mjs';
import { createEmployeeFirstLoginRepository } from '../src/employee-first-login-repository.mjs';
import { createEmployeeLoginCredentialReader } from '../src/employee-login-credential-reader.mjs';
import { createEmployeeLoginService } from '../src/employee-login-service.mjs';
import { createPostgresAuthSessionStore } from '../src/auth-session-store.mjs';

const DUMMY_PHC = '$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$SGFzaA';
const allow = async () => true;

/**
 * PostgreSQL acceptance for the admin-issued temporary password -> employee-owned
 * permanent password transition. Hashing and rate limiting are injected test
 * adapters; all credential, challenge, audit and session state is real PostgreSQL.
 */
export async function assertEmployeeFirstLoginLifecycle(client, pool) {
  const adminId = randomUUID();
  await client.query(
    `INSERT INTO key_users (id, email, display_name, role)
     VALUES ($1,'first-login-admin@example.test','First Login Admin','admin')`,
    [adminId]
  );

  const hashes = new Map();
  let hashSequence = 0;
  const hashPassword = async password => {
    hashSequence += 1;
    const salt = Buffer.from('first-login-salt-' + hashSequence).toString('base64');
    const digest = Buffer.from('first-login-digest-' + hashSequence).toString('base64');
    const encoded = '$argon2id$v=19$m=19456,t=2,p=1$' + salt + '$' + digest;
    hashes.set(encoded, password);
    return encoded;
  };
  const verifyPassword = async (encoded, password) => hashes.get(encoded) === password;
  const credentialRepository = createEmployeeCredentialRepository({
    pool,
    hashPassword,
    passwordPolicy: allow,
    authorizeProvisionEmployee: allow,
    authorizeIssueActivationToken: allow,
    authorizeIssuePasswordResetToken: allow,
    authorizeIssueTemporaryPassword: allow,
    authorizeDeactivateEmployee: allow
  });
  const sessionStore = createPostgresAuthSessionStore({
    pool,
    idleTimeoutSeconds: 1800,
    absoluteLifetimeSeconds: 28800
  });
  const firstLoginRepository = createEmployeeFirstLoginRepository({
    pool,
    hashPassword,
    passwordPolicy: allow
  });
  const credentialReader = createEmployeeLoginCredentialReader({ pool });
  const loginService = createEmployeeLoginService({
    credentialReader,
    verifyPassword,
    dummyPasswordHash: DUMMY_PHC,
    rateLimiter: { consume: async () => true },
    sessionStore,
    firstLoginChallengeIssuer: firstLoginRepository.issueChallenge
  });

  const provisioned = await credentialRepository.provisionEmployeeWithTemporaryPassword({
    actorId: adminId,
    username: 'first.login.agent',
    displayName: 'First Login Agent',
    email: null,
    role: 'agent',
    idempotencyKey: randomUUID(),
    requestId: randomUUID()
  });
  assert.equal(provisioned.duplicate, false);
  assert.match(provisioned.temporaryPassword, /^[A-Za-z0-9_-]{43}$/);

  const initial = await client.query(
    `SELECT password_hash, must_change_password, temporary_password_expires_at, version
     FROM key_user_credentials WHERE user_id=$1`,
    [provisioned.userId]
  );
  assert.equal(initial.rowCount, 1);
  assert.notEqual(initial.rows[0].password_hash, provisioned.temporaryPassword);
  assert.equal(initial.rows[0].must_change_password, true);
  assert.ok(new Date(initial.rows[0].temporary_password_expires_at).getTime() > Date.now());
  assert.equal(Number(initial.rows[0].version), 2);

  const temporaryLogin = await loginService.authenticate({
    username: provisioned.username,
    password: provisioned.temporaryPassword,
    clientKey: 'postgres-first-login-acceptance',
    requestId: randomUUID()
  });
  assert.equal(temporaryLogin.status, 202);
  assert.equal(temporaryLogin.body.firstLoginRequired, true);
  assert.equal(temporaryLogin.headers['set-cookie'], undefined,
    'temporary password must never create a normal session');
  assert.match(temporaryLogin.body.challengeToken, /^[A-Za-z0-9_-]{43}$/);

  const sessionsBeforeChange = await client.query(
    'SELECT count(*)::int AS n FROM key_sessions WHERE user_id=$1',
    [provisioned.userId]
  );
  assert.equal(sessionsBeforeChange.rows[0].n, 0);

  const challenge = await client.query(
    `SELECT id, token_hash, purpose, credential_version, consumed_at, expires_at
     FROM key_user_auth_challenges WHERE user_id=$1 AND purpose='first_login_change'`,
    [provisioned.userId]
  );
  assert.equal(challenge.rowCount, 1);
  assert.equal(challenge.rows[0].token_hash.toString('hex'),
    createHash('sha256').update(temporaryLogin.body.challengeToken, 'utf8').digest('hex'));
  assert.equal(Number(challenge.rows[0].credential_version), 2);
  assert.equal(challenge.rows[0].consumed_at, null);

  const permanentPassword = 'employee-selected-permanent-passphrase';
  const changed = await firstLoginRepository.completePasswordChange({
    challengeToken: temporaryLogin.body.challengeToken,
    password: permanentPassword,
    requestId: randomUUID()
  });
  assert.equal(changed.changed, true);
  assert.equal(changed.userId, provisioned.userId);
  assert.equal(changed.credentialVersion, 3);
  assert.equal(changed.revokedSessions, 0);

  const completed = await client.query(
    `SELECT password_hash, must_change_password, temporary_password_expires_at, version
     FROM key_user_credentials WHERE user_id=$1`,
    [provisioned.userId]
  );
  assert.equal(completed.rows[0].must_change_password, false);
  assert.equal(completed.rows[0].temporary_password_expires_at, null);
  assert.equal(Number(completed.rows[0].version), 3);
  assert.equal(hashes.get(completed.rows[0].password_hash), permanentPassword);
  const consumed = await client.query(
    'SELECT consumed_at FROM key_user_auth_challenges WHERE id=$1',
    [challenge.rows[0].id]
  );
  assert.ok(consumed.rows[0].consumed_at);

  await assert.rejects(
    firstLoginRepository.completePasswordChange({
      challengeToken: temporaryLogin.body.challengeToken,
      password: permanentPassword,
      requestId: randomUUID()
    }),
    error => error?.status === 401
  );

  const oldTemporaryPassword = await loginService.authenticate({
    username: provisioned.username,
    password: provisioned.temporaryPassword,
    clientKey: 'postgres-first-login-acceptance',
    requestId: randomUUID()
  });
  assert.equal(oldTemporaryPassword.status, 401);

  const permanentLogin = await loginService.authenticate({
    username: provisioned.username,
    password: permanentPassword,
    clientKey: 'postgres-first-login-acceptance',
    requestId: randomUUID()
  });
  assert.equal(permanentLogin.status, 200);
  assert.ok(Array.isArray(permanentLogin.headers['set-cookie']));
  const sessionCookie = permanentLogin.headers['set-cookie'][0].split(';', 1)[0];
  assert.ok(await sessionStore.resolveSession({ headers: { cookie: sessionCookie } }));

  const reissued = await credentialRepository.issueTemporaryPassword({
    actorId: adminId,
    username: provisioned.username,
    requestId: randomUUID()
  });
  assert.match(reissued.temporaryPassword, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(reissued.temporaryPassword, provisioned.temporaryPassword);
  assert.equal(await sessionStore.resolveSession({ headers: { cookie: sessionCookie } }), null,
    'temporary-password reissue revokes existing sessions');

  const reissuedCredential = await client.query(
    `SELECT must_change_password, temporary_password_expires_at, version
     FROM key_user_credentials WHERE user_id=$1`,
    [provisioned.userId]
  );
  assert.equal(reissuedCredential.rows[0].must_change_password, true);
  assert.ok(reissuedCredential.rows[0].temporary_password_expires_at);
  assert.equal(Number(reissuedCredential.rows[0].version), 4);

  const events = await client.query(
    'SELECT event_type FROM key_audit_events WHERE entity_id=$1 OR actor_id=$2',
    [provisioned.userId, adminId]
  );
  const eventTypes = new Set(events.rows.map(row => row.event_type));
  for (const required of [
    'auth.employee.provisioned',
    'auth.employee.temporary_password_issued',
    'auth.employee.first_login_password_changed',
    'auth.session.revoked_on_temporary_password_reissue'
  ]) {
    assert.ok(eventTypes.has(required), 'missing audit event: ' + required);
  }

  console.log('PASS: PostgreSQL temporary-password provisioning, no-session first login, hash-only challenge, employee-selected permanent password, replay rejection, session revocation and audited reissue');
}
