import { createHash, randomBytes } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const ARGON2ID_PHC = /^\$argon2id\$v=19\$m=[1-9][0-9]*,(?:t=[1-9][0-9]*,p=[1-9][0-9]*|p=[1-9][0-9]*,t=[1-9][0-9]*)\$[A-Za-z0-9+/]+={0,2}\$[A-Za-z0-9+/]+={0,2}$/;
const ROLES = new Set(['agent', 'manager', 'admin', 'operations']);

const invalid = (field) => Object.assign(new Error('invalid_' + field), {
  code: 'KEY_AUTH_VALIDATION_ERROR',
  status: 400
});
const forbidden = () => Object.assign(new Error('employee_credential_forbidden'), {
  code: 'KEY_AUTH_PERMISSION_DENIED',
  status: 403
});
const conflict = () => Object.assign(new Error('employee_credential_conflict'), {
  code: 'KEY_AUTH_CONFLICT',
  status: 409
});
const unauthorized = () => Object.assign(new Error('invalid_or_expired_one_time_token'), {
  code: 'KEY_AUTH_UNAUTHORIZED',
  status: 401
});
const unavailable = () => Object.assign(new Error('password_hash_service_unavailable'), {
  code: 'KEY_AUTH_SERVICE_UNAVAILABLE',
  status: 503
});

function uuid(value, field) {
  if (typeof value !== 'string' || !UUID.test(value)) throw invalid(field);
  return value.toLowerCase();
}
function text(value, field, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw invalid(field);
  return value.trim();
}
function optionalEmail(value) {
  if (value == null || value === '') return null;
  const email = text(value, 'email', 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalid('email');
  return email;
}
function username(value) {
  const result = text(value, 'username', 64);
  if (result.length < 3 || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(result)) throw invalid('username');
  return result;
}
function requestId(value) {
  return text(value, 'request_id', 200);
}
function idempotencyKey(value) {
  return text(value, 'idempotency_key', 200);
}
function tokenDigest(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}
function expiry(value) {
  const result = new Date(value);
  if (Number.isNaN(result.getTime())) throw invalid('expires_at');
  return result;
}
async function withTransaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
async function lockCommand(client, actorId, key, namespace) {
  await client.query(
    'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
    [namespace + ':' + actorId + ':' + key]
  );
}
async function lockUsers(client, userIds) {
  const ids = [...new Set(userIds)].sort();
  const result = await client.query(
    'SELECT id, role, active FROM key_users WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE',
    [ids]
  );
  return result.rows;
}
async function lockActor(client, actorId) {
  const result = await client.query(
    'SELECT id, role, active FROM key_users WHERE id=$1 FOR SHARE',
    [actorId]
  );
  const actor = result.rows[0];
  if (!actor || actor.active !== true) throw forbidden();
  return actor;
}
async function authorize(policy, context) {
  let allowed = false;
  try { allowed = (await policy(Object.freeze(context))) === true; } catch { allowed = false; }
  if (!allowed) throw forbidden();
}
function sameProvisioningPayload(row, expected) {
  return row.username === expected.username &&
    row.display_name === expected.displayName &&
    (row.email ?? null) === expected.email &&
    row.role === expected.role;
}
async function revokeUserSessions(client, actorId, userId, request, eventType) {
  const result = await client.query(
    `WITH changed AS (
       UPDATE key_sessions
       SET revoked_at=now()
       WHERE user_id=$1 AND revoked_at IS NULL
       RETURNING id
     )
     INSERT INTO key_audit_events
       (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
     SELECT $2, $3, 'auth_session', id, '{}'::jsonb,
            jsonb_build_object('userId',$1::text), $4, now()
     FROM changed
     RETURNING entity_id`,
    [userId, actorId, eventType, request]
  );
  return result.rowCount;
}
async function hashPassword(password, hasher, passwordPolicy, purpose, role) {
  if (typeof password !== 'string' || password.length === 0) throw invalid('password');
  let accepted = false;
  try { accepted = (await passwordPolicy(password, Object.freeze({ purpose, role }))) === true; }
  catch { accepted = false; }
  if (!accepted) throw invalid('password_policy');
  let encoded;
  try { encoded = await hasher(password); }
  catch { throw unavailable(); }
  if (typeof encoded !== 'string' || !ARGON2ID_PHC.test(encoded)) throw unavailable();
  return encoded;
}

/**
 * Internal employee account provisioning and one-time credential activation/reset.
 * The concrete Argon2id implementation and password policy are injected and mandatory;
 * this module chooses neither deployment parameters nor the unresolved minimum length.
 * No login or HTTP route is mounted by this repository.
 */
export function createEmployeeCredentialRepository({
  pool,
  hashPassword: argon2idHash,
  passwordPolicy,
  authorizeProvisionEmployee,
  authorizeIssueActivationToken,
  authorizeIssuePasswordResetToken,
  authorizeIssueTemporaryPassword,
  authorizeDeactivateEmployee
} = {}) {
  if (!pool || typeof pool.connect !== 'function' || typeof pool.query !== 'function') {
    throw new TypeError('transaction_capable_postgres_pool_required');
  }
  if (typeof argon2idHash !== 'function' || typeof passwordPolicy !== 'function') {
    throw new TypeError('argon2id_hasher_and_explicit_password_policy_required');
  }
  for (const policy of [
    authorizeProvisionEmployee, authorizeIssueActivationToken,
    authorizeIssuePasswordResetToken, authorizeIssueTemporaryPassword, authorizeDeactivateEmployee
  ]) {
    if (typeof policy !== 'function') throw new TypeError('explicit_employee_auth_policy_required');
  }

  async function issueOneTimeToken(command, purpose, policy) {
    const actorId = uuid(command.actorId, 'actor_id');
    const userId = uuid(command.userId, 'user_id');
    const request = requestId(command.requestId);
    const expiresAt = expiry(command.expiresAt);
    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = tokenDigest(rawToken);

    return withTransaction(pool, async client => {
      await lockCommand(client, actorId, request, 'employee-one-time-token');
      const lockedUsers = await lockUsers(client, [actorId, userId]);
      const actor = lockedUsers.find(user => user.id === actorId);
      const targetUser = lockedUsers.find(user => user.id === userId);
      if (!actor || actor.active !== true || !targetUser || targetUser.active !== true) throw forbidden();
      const credential = await client.query(
        'SELECT activated_at FROM key_user_credentials WHERE user_id=$1 FOR UPDATE',
        [userId]
      );
      if (credential.rowCount !== 1) throw conflict();
      const target = { ...targetUser, activated_at: credential.rows[0].activated_at };
      if (purpose === 'activation' && target.activated_at != null) throw conflict();
      if (purpose === 'password_reset' && target.activated_at == null) throw conflict();
      await authorize(policy, {
        actor: { id: actor.id, role: actor.role },
        target: { id: target.id, role: target.role, active: target.active },
        purpose
      });
      const clock = await client.query('SELECT now() AS current_time');
      if (expiresAt <= new Date(clock.rows[0].current_time)) throw invalid('expires_at');

      await client.query(
        `UPDATE key_user_activation_tokens
         SET revoked_at=now(), revoked_by=$3, last_request_id=$4
         WHERE user_id=$1 AND purpose=$2
           AND consumed_at IS NULL AND revoked_at IS NULL`,
        [userId, purpose, actorId, request]
      );
      const inserted = await client.query(
        `INSERT INTO key_user_activation_tokens
           (user_id, purpose, token_hash, created_by, expires_at, request_id, last_request_id)
         VALUES ($1,$2,$3,$4,$5,$6,$6)
         RETURNING id, expires_at`,
        [userId, purpose, tokenHash, actorId, expiresAt, request]
      );
      return Object.freeze({
        token: rawToken,
        purpose,
        expiresAt: inserted.rows[0].expires_at,
        userId
      });
    });
  }

  async function completeOneTimePassword(command, purpose) {
    const rawToken = command.token;
    if (typeof rawToken !== 'string' || !TOKEN.test(rawToken)) throw unauthorized();
    const request = requestId(command.requestId);
    const tokenHash = tokenDigest(rawToken);
    const candidate = await pool.query(
      `SELECT t.id, t.user_id, u.role
       FROM key_user_activation_tokens AS t
       JOIN key_users AS u ON u.id=t.user_id
       WHERE t.token_hash=$1 AND t.purpose=$2
         AND t.consumed_at IS NULL AND t.revoked_at IS NULL AND t.expires_at>now()`,
      [tokenHash, purpose]
    );
    if (candidate.rowCount !== 1) throw unauthorized();
    const encodedPassword = await hashPassword(command.password, argon2idHash, passwordPolicy, purpose, candidate.rows[0].role);

    return withTransaction(pool, async client => {
      const userResult = await client.query(
        'SELECT id, role, active FROM key_users WHERE id=$1 FOR UPDATE',
        [candidate.rows[0].user_id]
      );
      const targetUser = userResult.rows[0];
      if (!targetUser || targetUser.active !== true || targetUser.role !== candidate.rows[0].role) throw unauthorized();
      const credentialResult = await client.query(
        'SELECT activated_at FROM key_user_credentials WHERE user_id=$1 FOR UPDATE',
        [targetUser.id]
      );
      const target = { ...targetUser, activated_at: credentialResult.rows[0]?.activated_at ?? null };
      const tokenResult = await client.query(
        `SELECT id, user_id, purpose
         FROM key_user_activation_tokens
         WHERE id=$1 AND token_hash=$2 AND purpose=$3
           AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>now()
         FOR UPDATE`,
        [candidate.rows[0].id, tokenHash, purpose]
      );
      const token = tokenResult.rows[0];
      if (!token || token.user_id !== target.id) throw unauthorized();
      if (purpose === 'activation' && target.activated_at != null) throw unauthorized();
      if (purpose === 'password_reset' && target.activated_at == null) throw unauthorized();

      const updated = await client.query(
        `UPDATE key_user_credentials
         SET password_hash=$2,
             activated_at=COALESCE(activated_at,now()),
             password_changed_at=now(),
             updated_by=$3,
             version=version+1,
             last_request_id=$4
         WHERE user_id=$1
         RETURNING user_id`,
        [target.id, encodedPassword, target.id, request]
      );
      if (updated.rowCount !== 1) throw unauthorized();
      const consumed = await client.query(
        `UPDATE key_user_activation_tokens
         SET consumed_at=now(), consumed_by=$2, last_request_id=$3
         WHERE id=$1 AND consumed_at IS NULL AND revoked_at IS NULL
         RETURNING id`,
        [token.id, target.id, request]
      );
      if (consumed.rowCount !== 1) throw unauthorized();
      const revokedSessions = await revokeUserSessions(
        client, target.id, target.id, request, 'auth.session.revoked_on_credential_change'
      );
      return Object.freeze({ changed: true, userId: target.id, revokedSessions });
    });
  }

  return Object.freeze({
    async provisionEmployee(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const displayName = command.displayName == null ? '' : text(command.displayName, 'display_name', 200);
      const login = username(command.username);
      const email = optionalEmail(command.email);
      const role = command.role;
      if (!ROLES.has(role)) throw invalid('role');
      const request = requestId(command.requestId);
      const key = idempotencyKey(command.idempotencyKey);

      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, key, 'employee-provision');
        const actor = await lockActor(client, actorId);
        await authorize(authorizeProvisionEmployee, {
          actor: { id: actor.id, role: actor.role },
          employee: { username: login, role, email }
        });
        const prior = await client.query(
          `SELECT c.user_id, c.username, u.display_name, u.email, u.role
           FROM key_user_credentials AS c
           JOIN key_users AS u ON u.id=c.user_id
           WHERE c.provisioned_by=$1 AND c.idempotency_key=$2
           FOR SHARE OF c, u`,
          [actorId, key]
        );
        if (prior.rowCount) {
          if (!sameProvisioningPayload(prior.rows[0], { username: login, displayName, email, role })) throw conflict();
          return Object.freeze({ duplicate: true, userId: prior.rows[0].user_id, username: login });
        }
        const insertedUser = await client.query(
          `INSERT INTO key_users (email, display_name, role, active)
           VALUES ($1,$2,$3,true)
           RETURNING id`,
          [email, displayName, role]
        );
        const userId = insertedUser.rows[0].id;
        await client.query(
          `INSERT INTO key_user_credentials
             (user_id, username, password_hash, provisioned_by, updated_by,
              idempotency_key, version, last_request_id)
           VALUES ($1,$2,NULL,$3,$3,$4,1,$5)`,
          [userId, login, actorId, key, request]
        );
        return Object.freeze({ duplicate: false, userId, username: login });
      });
    },

    async provisionEmployeeWithTemporaryPassword(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const displayName = command.displayName == null ? '' : text(command.displayName, 'display_name', 200);
      const login = username(command.username);
      const email = optionalEmail(command.email);
      const role = command.role;
      if (!ROLES.has(role)) throw invalid('role');
      const request = requestId(command.requestId);
      const key = idempotencyKey(command.idempotencyKey);
      const temporaryPassword = randomBytes(32).toString('base64url');
      const encodedPassword = await hashPassword(
        temporaryPassword, argon2idHash, passwordPolicy, 'temporary_password', role
      );

      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, key, 'employee-provision-temporary-password');
        const actor = await lockActor(client, actorId);
        await authorize(authorizeProvisionEmployee, {
          actor: { id: actor.id, role: actor.role },
          employee: { username: login, role, email },
          purpose: 'temporary_password'
        });
        const prior = await client.query(
          `SELECT c.user_id, c.username, u.display_name, u.email, u.role
           FROM key_user_credentials AS c
           JOIN key_users AS u ON u.id=c.user_id
           WHERE c.provisioned_by=$1 AND c.idempotency_key=$2
           FOR SHARE OF c, u`,
          [actorId, key]
        );
        if (prior.rowCount) {
          if (!sameProvisioningPayload(prior.rows[0], { username: login, displayName, email, role })) throw conflict();
          return Object.freeze({ duplicate: true, userId: prior.rows[0].user_id, username: login });
        }
        const insertedUser = await client.query(
          `INSERT INTO key_users (email, display_name, role, active)
           VALUES ($1,$2,$3,true)
           RETURNING id`,
          [email, displayName, role]
        );
        const userId = insertedUser.rows[0].id;
        await client.query(
          `INSERT INTO key_user_credentials
             (user_id, username, password_hash, provisioned_by, updated_by,
              idempotency_key, version, last_request_id)
           VALUES ($1,$2,NULL,$3,$3,$4,1,$5)`,
          [userId, login, actorId, key, request]
        );
        const credential = await client.query(
          `UPDATE key_user_credentials
           SET password_hash=$2, activated_at=now(), password_changed_at=now(),
               must_change_password=true,
               temporary_password_expires_at=now() + interval '24 hours',
               updated_by=$3, version=version+1, last_request_id=$4
           WHERE user_id=$1
           RETURNING temporary_password_expires_at`,
          [userId, encodedPassword, actorId, request + ':temporary']
        );
        if (credential.rowCount !== 1) throw conflict();
        return Object.freeze({
          duplicate: false,
          userId,
          username: login,
          temporaryPassword,
          expiresAt: credential.rows[0].temporary_password_expires_at
        });
      });
    },

    async issueTemporaryPassword(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const login = username(command.username);
      const request = requestId(command.requestId);
      const temporaryPassword = randomBytes(32).toString('base64url');
      const encodedPassword = await hashPassword(
        temporaryPassword, argon2idHash, passwordPolicy, 'temporary_password', 'agent'
      );

      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, request, 'employee-temporary-password-reissue');
        // Resolve the immutable username to an ID, then lock actor and target
        // together in the same sorted order used by employee deactivation.
        const candidate = await client.query(
          `SELECT u.id
           FROM key_user_credentials AS c
           JOIN key_users AS u ON u.id=c.user_id
           WHERE c.username_normalized=lower($1)`,
          [login]
        );
        const targetUserId = candidate.rows[0]?.id;
        if (!targetUserId) throw conflict();
        const lockedUsers = await lockUsers(client, [actorId, targetUserId]);
        const actor = lockedUsers.find(user => user.id === actorId);
        const targetUser = lockedUsers.find(user => user.id === targetUserId);
        if (!actor || actor.active !== true || !targetUser ||
            targetUser.active !== true || targetUser.role !== 'agent') throw conflict();
        await authorize(authorizeIssueTemporaryPassword, {
          actor: { id: actor.id, role: actor.role },
          target: { id: targetUser.id, role: targetUser.role, active: targetUser.active },
          purpose: 'temporary_password'
        });
        const credentialResult = await client.query(
          'SELECT version FROM key_user_credentials WHERE user_id=$1 FOR UPDATE',
          [targetUserId]
        );
        if (credentialResult.rowCount !== 1) throw conflict();
        const target = { ...targetUser, version: credentialResult.rows[0].version };
        const updated = await client.query(
          `UPDATE key_user_credentials
           SET password_hash=$2, activated_at=COALESCE(activated_at,now()),
               password_changed_at=now(), must_change_password=true,
               temporary_password_expires_at=now() + interval '24 hours',
               updated_by=$3, version=version+1, last_request_id=$4
           WHERE user_id=$1 AND version=$5
           RETURNING temporary_password_expires_at`,
          [target.id, encodedPassword, actorId, request, target.version]
        );
        if (updated.rowCount !== 1) throw conflict();
        const revokedSessions = await revokeUserSessions(
          client, actorId, target.id, request + ':sessions', 'auth.session.revoked_on_temporary_password_reissue'
        );
        await client.query(
          `UPDATE key_user_auth_challenges
           SET consumed_at=now(), last_request_id=$2
           WHERE user_id=$1 AND purpose='first_login_change' AND consumed_at IS NULL`,
          [target.id, request + ':challenges']
        );
        return Object.freeze({
          duplicate: false,
          userId: target.id,
          username: login,
          temporaryPassword,
          expiresAt: updated.rows[0].temporary_password_expires_at,
          revokedSessions
        });
      });
    },

    issueActivationToken(command = {}) {
      return issueOneTimeToken(command, 'activation', authorizeIssueActivationToken);
    },

    issuePasswordResetToken(command = {}) {
      return issueOneTimeToken(command, 'password_reset', authorizeIssuePasswordResetToken);
    },

    activateAccount(command = {}) {
      return completeOneTimePassword(command, 'activation');
    },

    completePasswordReset(command = {}) {
      return completeOneTimePassword(command, 'password_reset');
    },

    async deactivateEmployee(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const userId = uuid(command.userId, 'user_id');
      const request = requestId(command.requestId);
      if (actorId === userId) throw forbidden();
      return withTransaction(pool, async client => {
        const lockedUsers = await lockUsers(client, [actorId, userId]);
        const actor = lockedUsers.find(user => user.id === actorId);
        const target = lockedUsers.find(user => user.id === userId);
        if (!actor || actor.active !== true || !target) throw forbidden();
        await authorize(authorizeDeactivateEmployee, {
          actor: { id: actor.id, role: actor.role },
          target: { id: target.id, role: target.role, active: target.active }
        });
        if (target.active === true && target.role === 'admin') {
          // A transaction-scoped advisory lock serializes every admin offboarding
          // invariant check without requiring table ownership or broad runtime ACLs.
          // lockUsers runs first to preserve the existing employee-row lock order.
          await client.query(
            "SELECT pg_advisory_xact_lock(hashtextextended('key-os:admin-deactivation-invariant', 0))"
          );
          const activeAdmins = await client.query(
            "SELECT count(*)::int AS active_admin_count FROM key_users WHERE role='admin' AND active=true"
          );
          const count = Number(activeAdmins.rows[0]?.active_admin_count);
          if (!Number.isSafeInteger(count) || count <= 1) throw forbidden();
        }
        if (target.active === true) {
          await client.query('UPDATE key_users SET active=false, updated_at=now() WHERE id=$1', [userId]);
        }
        const revokedSessions = await revokeUserSessions(
          client, actorId, userId, request, 'auth.session.revoked_on_deactivation'
        );
        const revokedTokens = await client.query(
          `UPDATE key_user_activation_tokens
           SET revoked_at=now(), revoked_by=$2, last_request_id=$3
           WHERE user_id=$1 AND consumed_at IS NULL AND revoked_at IS NULL
           RETURNING id`,
          [userId, actorId, request]
        );
        const revokedFirstLoginChallenges = await client.query(
          `UPDATE key_user_auth_challenges
           SET consumed_at=now(), last_request_id=$2
           WHERE user_id=$1 AND purpose='first_login_change' AND consumed_at IS NULL
           RETURNING id`,
          [userId, request + ':first-login-challenges']
        );
        if (target.active === true) {
          await client.query(
            `INSERT INTO key_audit_events
               (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
             VALUES ($1,'auth.employee.deactivated','employee',$2,
                     jsonb_build_object('active',true), jsonb_build_object('active',false),$3,now())`,
            [actorId, userId, request]
          );
        }
        return Object.freeze({
          deactivated: target.active === true,
          revokedSessions,
          revokedTokens: revokedTokens.rowCount,
          revokedFirstLoginChallenges: revokedFirstLoginChallenges.rowCount
        });
      });
    }
  });
}
