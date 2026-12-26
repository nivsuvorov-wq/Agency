import { createHash, randomBytes } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const PHC_ARGON2ID = /^\$argon2id\$v=19\$m=[1-9][0-9]*,(?:t=[1-9][0-9]*,p=[1-9][0-9]*|p=[1-9][0-9]*,t=[1-9][0-9]*)\$[A-Za-z0-9+/]+={0,2}\$[A-Za-z0-9+/]+={0,2}$/;
const MAX_FAILED_ATTEMPTS = 5;
const CHALLENGE_TTL_SECONDS = 600;

function requestId(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 200) {
    throw new TypeError('first_login_request_id_required');
  }
  return value.trim();
}
function userId(value) {
  if (typeof value !== 'string' || !UUID.test(value)) throw new TypeError('first_login_user_id_required');
  return value.toLowerCase();
}
function version(value) {
  const result = Number(value);
  if (!Number.isSafeInteger(result) || result < 1) throw new TypeError('first_login_credential_version_required');
  return result;
}
function tokenHash(value) {
  if (typeof value !== 'string' || !TOKEN.test(value)) throw invalid('invalid_or_expired_challenge');
  return createHash('sha256').update(value, 'utf8').digest();
}
function invalid(code) {
  const error = new Error(code);
  error.status = 400;
  error.code = code;
  return error;
}
function unauthorized() {
  const error = new Error('invalid_or_expired_challenge');
  error.status = 401;
  error.code = 'invalid_or_expired_challenge';
  return error;
}
function unavailable() {
  const error = new Error('first_login_temporarily_unavailable');
  error.status = 503;
  error.code = 'first_login_temporarily_unavailable';
  return error;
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

/**
 * First-login challenge lifecycle. Only SHA-256 token hashes are persisted.
 * The temporary password can obtain a challenge but can never create a session.
 * The challenge is bound to the credential version and is consumed atomically
 * with the permanent-password update and session revocation.
 */
export function createEmployeeFirstLoginRepository({
  pool,
  hashPassword,
  passwordPolicy,
  generateToken = () => randomBytes(32).toString('base64url')
} = {}) {
  if (!pool || typeof pool.query !== 'function' || typeof pool.connect !== 'function') {
    throw new TypeError('canonical_event_core_postgres_pool_required');
  }
  if (typeof hashPassword !== 'function' || typeof passwordPolicy !== 'function') {
    throw new TypeError('argon2id_hasher_and_password_policy_required');
  }
  if (typeof generateToken !== 'function') throw new TypeError('first_login_token_generator_required');

  async function recordFailure(hash, request) {
    await pool.query(
      `UPDATE key_user_auth_challenges
       SET failed_attempts=failed_attempts+1, last_request_id=$2
       WHERE token_hash=$1 AND purpose='first_login_change'
         AND consumed_at IS NULL AND expires_at>now()
         AND failed_attempts<$3`,
      [hash, request + ':failed', MAX_FAILED_ATTEMPTS]
    ).catch(() => {});
  }

  return Object.freeze({
    async issueChallenge(command = {}) {
      const id = userId(command.userId);
      const expectedVersion = version(command.expectedCredentialVersion);
      const request = requestId(command.requestId);
      const token = generateToken();
      const hash = tokenHash(token);
      const issued = await withTransaction(pool, async client => {
        const target = await client.query(
          `SELECT u.id, u.active, c.must_change_password,
                  c.temporary_password_expires_at,\n                  (c.temporary_password_expires_at > now()) AS temporary_password_valid, c.version
           FROM key_users AS u
           JOIN key_user_credentials AS c ON c.user_id=u.id
           WHERE u.id=$1
           FOR UPDATE OF u, c`,
          [id]
        );
        if (target.rowCount !== 1) throw unauthorized();
        const row = target.rows[0];
        if (row.active !== true || row.must_change_password !== true ||
            Number(row.version) !== expectedVersion ||
            row.temporary_password_valid !== true) {
          throw unauthorized();
        }
        await client.query(
          `UPDATE key_user_auth_challenges
           SET consumed_at=now(), last_request_id=$2
           WHERE user_id=$1 AND purpose='first_login_change' AND consumed_at IS NULL`,
          [id, request + ':supersede']
        );
        const inserted = await client.query(
          `INSERT INTO key_user_auth_challenges
             (user_id, purpose, token_hash, expires_at, credential_version, last_request_id)
           VALUES ($1,'first_login_change',$2,now() + interval '10 minutes',$3,$4)
           RETURNING expires_at`,
          [id, hash, expectedVersion, request]
        );
        if (inserted.rowCount !== 1) throw unavailable();
        return inserted.rows[0];
      });
      return Object.freeze({ token, expiresAt: issued.expires_at });
    },

    async completePasswordChange(command = {}) {
      const hash = tokenHash(command.challengeToken);
      const request = requestId(command.requestId);
      const password = command.password;
      if (typeof password !== 'string' || password.length < 12 || password.length > 1024) {
        await recordFailure(hash, request);
        throw invalid('password_policy_rejected');
      }

      const candidate = await pool.query(
        `SELECT ch.id AS challenge_id, ch.user_id, ch.credential_version,
                ch.failed_attempts, u.role, u.active,
                c.must_change_password, c.version
         FROM key_user_auth_challenges AS ch
         JOIN key_users AS u ON u.id=ch.user_id
         JOIN key_user_credentials AS c ON c.user_id=ch.user_id
         WHERE ch.token_hash=$1 AND ch.purpose='first_login_change'
           AND ch.consumed_at IS NULL AND ch.expires_at>now()
           AND ch.failed_attempts<$2 AND u.active=true
         LIMIT 1`,
        [hash, MAX_FAILED_ATTEMPTS]
      );
      if (candidate.rowCount !== 1 ||
          candidate.rows[0].must_change_password !== true ||
          Number(candidate.rows[0].version) !== Number(candidate.rows[0].credential_version)) {
        throw unauthorized();
      }
      const target = candidate.rows[0];

      let permitted = false;
      try {
        permitted = await passwordPolicy(password, Object.freeze({
          purpose: 'first_login_change',
          role: target.role
        }));
      } catch {
        permitted = false;
      }
      if (permitted !== true) {
        await recordFailure(hash, request);
        throw invalid('password_policy_rejected');
      }

      let encodedPassword;
      try {
        encodedPassword = await hashPassword(password);
      } catch {
        throw unavailable();
      }
      if (typeof encodedPassword !== 'string' || !PHC_ARGON2ID.test(encodedPassword)) {
        throw unavailable();
      }

      return withTransaction(pool, async client => {
        const locked = await client.query(
          `SELECT u.id, u.role, u.active, c.must_change_password, c.version
           FROM key_users AS u
           JOIN key_user_credentials AS c ON c.user_id=u.id
           WHERE u.id=$1
           FOR UPDATE OF u, c`,
          [target.user_id]
        );
        if (locked.rowCount !== 1) throw unauthorized();
        const user = locked.rows[0];
        if (user.active !== true || user.role !== target.role ||
            user.must_change_password !== true ||
            Number(user.version) !== Number(target.credential_version)) {
          throw unauthorized();
        }

        const challenge = await client.query(
          `SELECT id, user_id, credential_version
           FROM key_user_auth_challenges
           WHERE id=$1 AND token_hash=$2 AND purpose='first_login_change'
             AND consumed_at IS NULL AND expires_at>now()
             AND failed_attempts<$3
           FOR UPDATE`,
          [target.challenge_id, hash, MAX_FAILED_ATTEMPTS]
        );
        if (challenge.rowCount !== 1 ||
            challenge.rows[0].user_id !== target.user_id ||
            Number(challenge.rows[0].credential_version) !== Number(user.version)) {
          throw unauthorized();
        }

        const updated = await client.query(
          `UPDATE key_user_credentials
           SET password_hash=$2, must_change_password=false,
               temporary_password_expires_at=NULL, password_changed_at=now(),
               updated_by=$3, version=version+1, last_request_id=$4
           WHERE user_id=$1 AND version=$5 AND must_change_password=true
           RETURNING version`,
          [target.user_id, encodedPassword, target.user_id, request + ':credential', user.version]
        );
        if (updated.rowCount !== 1) throw unauthorized();

        const consumed = await client.query(
          `UPDATE key_user_auth_challenges
           SET consumed_at=now(), last_request_id=$2
           WHERE id=$1 AND consumed_at IS NULL
           RETURNING id`,
          [target.challenge_id, request + ':challenge']
        );
        if (consumed.rowCount !== 1) throw unauthorized();

        const sessions = await client.query(
          `WITH changed AS (
             UPDATE key_sessions
             SET revoked_at=now()
             WHERE user_id=$1 AND revoked_at IS NULL
             RETURNING id
           )
           INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
           SELECT $2, 'auth.session.revoked_on_first_login_password_change',
                  'auth_session', id, '{}'::jsonb,
                  jsonb_build_object('userId',$1::text), $3, now()
           FROM changed
           RETURNING entity_id`,
          [target.user_id, target.user_id, request + ':sessions']
        );
        return Object.freeze({
          changed: true,
          userId: target.user_id,
          credentialVersion: Number(updated.rows[0].version),
          revokedSessions: sessions.rowCount
        });
      });
    }
  });
}
