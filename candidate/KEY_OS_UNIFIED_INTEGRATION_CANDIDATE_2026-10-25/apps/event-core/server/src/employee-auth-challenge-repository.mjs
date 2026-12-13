import { createHash, randomBytes } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const PURPOSES = new Set(['mfa_enrollment', 'mfa_login']);

function validUserId(value) {
  if (typeof value !== 'string' || !UUID.test(value)) throw new TypeError('valid_auth_challenge_user_id_required');
  return value.toLowerCase();
}
function validRequestId(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 200) {
    throw new TypeError('valid_auth_challenge_request_id_required');
  }
  return value.trim();
}
function validExpiry(value) {
  const result = new Date(value);
  if (Number.isNaN(result.getTime()) || result.getTime() <= Date.now()) {
    throw new TypeError('future_auth_challenge_expiry_required');
  }
  return result;
}
function tokenHash(token) {
  if (typeof token !== 'string' || !TOKEN.test(token)) throw new TypeError('valid_auth_challenge_token_required');
  return createHash('sha256').update(token, 'utf8').digest();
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
 * Stores only hashes of short-lived pre-authentication bearer tokens.
 * Challenge purpose and user identity are always read from PostgreSQL, never
 * accepted from a browser payload. No full session is issued by this module.
 */
export function createEmployeeAuthChallengeRepository({
  pool,
  generateToken = () => randomBytes(32).toString('base64url'),
  maxFailedAttempts
} = {}) {
  if (!pool || typeof pool.query !== 'function' || typeof pool.connect !== 'function') {
    throw new TypeError('canonical_event_core_postgres_pool_required');
  }
  if (typeof generateToken !== 'function') throw new TypeError('auth_challenge_token_generator_required');
  if (!Number.isSafeInteger(maxFailedAttempts) || maxFailedAttempts < 1 || maxFailedAttempts > 10) {
    throw new TypeError('auth_challenge_attempt_limit_required');
  }

  return Object.freeze({
    async issue({ userId, purpose, expiresAt, requestId } = {}) {
      const id = validUserId(userId);
      const request = validRequestId(requestId);
      const expiry = validExpiry(expiresAt);
      if (!PURPOSES.has(purpose)) throw new TypeError('valid_auth_challenge_purpose_required');
      const token = generateToken();
      const hash = tokenHash(token);
      const result = await pool.query(
        `WITH invalidated AS (
           UPDATE key_user_auth_challenges
           SET consumed_at=now(), last_request_id=$5
           WHERE user_id=$1 AND purpose=$2 AND consumed_at IS NULL
           RETURNING id
         )
         INSERT INTO key_user_auth_challenges
           (user_id, purpose, token_hash, expires_at, last_request_id)
         SELECT u.id, $2, $3, $4, $5
         FROM key_users u
         WHERE u.id=$1 AND u.active=true
         RETURNING id, expires_at`,
        [id, purpose, hash, expiry, request]
      );
      if (result.rowCount !== 1) throw new Error('auth_challenge_employee_unavailable');
      return Object.freeze({
        token,
        purpose,
        expiresAt: result.rows[0].expires_at
      });
    },

    async inspect(token) {
      const hash = tokenHash(token);
      const result = await pool.query(
        `SELECT c.user_id, c.purpose, c.expires_at, c.failed_attempts, cred.username
         FROM key_user_auth_challenges c
         JOIN key_users u ON u.id=c.user_id
         JOIN key_user_credentials cred ON cred.user_id=c.user_id
         WHERE c.token_hash=$1 AND c.consumed_at IS NULL
           AND c.expires_at>now() AND c.failed_attempts<$2 AND u.active=true
         LIMIT 1`,
        [hash, maxFailedAttempts]
      );
      if (result.rowCount !== 1) return null;
      return Object.freeze({
        userId: result.rows[0].user_id,
        purpose: result.rows[0].purpose,
        expiresAt: result.rows[0].expires_at,
        failedAttempts: Number(result.rows[0].failed_attempts),
        username: result.rows[0].username
      });
    },

    async recordFailure({ token, requestId } = {}) {
      const hash = tokenHash(token);
      const request = validRequestId(requestId);
      const result = await pool.query(
        `UPDATE key_user_auth_challenges
         SET failed_attempts=failed_attempts+1, last_request_id=$2
         WHERE token_hash=$1 AND consumed_at IS NULL
           AND expires_at>now() AND failed_attempts<$3
         RETURNING failed_attempts`,
        [hash, request, maxFailedAttempts]
      );
      return result.rowCount === 1
        ? Object.freeze({ failedAttempts: Number(result.rows[0].failed_attempts), locked: Number(result.rows[0].failed_attempts) >= maxFailedAttempts })
        : Object.freeze({ failedAttempts: maxFailedAttempts, locked: true });
    },

    async completeEnrollment({ token, requestId } = {}) {
      const hash = tokenHash(token);
      const request = validRequestId(requestId);
      return withTransaction(pool, async client => {
        const challenge = await client.query(
          `SELECT c.id, c.user_id
           FROM key_user_auth_challenges c
           JOIN key_user_mfa m ON m.user_id=c.user_id AND m.state='enabled'
           JOIN key_users u ON u.id=c.user_id AND u.active=true
           WHERE c.token_hash=$1 AND c.purpose='mfa_enrollment'
             AND c.consumed_at IS NULL AND c.expires_at>now()
             AND c.failed_attempts<$2
           FOR UPDATE OF c, m, u`,
          [hash, maxFailedAttempts]
        );
        if (challenge.rowCount !== 1) return false;
        const consumed = await client.query(
          `UPDATE key_user_auth_challenges
           SET consumed_at=now(), last_request_id=$2
           WHERE id=$1 AND consumed_at IS NULL
           RETURNING id`,
          [challenge.rows[0].id, request]
        );
        return consumed.rowCount === 1;
      });
    },

    async completeTotp({ token, expectedPurpose, matchedCounter, requestId } = {}) {
      const hash = tokenHash(token);
      const request = validRequestId(requestId);
      if (!PURPOSES.has(expectedPurpose)) throw new TypeError('valid_auth_challenge_purpose_required');
      if (!Number.isSafeInteger(matchedCounter) || matchedCounter < 0) {
        throw new TypeError('valid_auth_challenge_totp_counter_required');
      }
      return withTransaction(pool, async client => {
        const challenge = await client.query(
          `SELECT id, user_id, purpose
           FROM key_user_auth_challenges
           WHERE token_hash=$1 AND purpose=$2 AND consumed_at IS NULL
             AND expires_at>now() AND failed_attempts<$3
           FOR UPDATE`,
          [hash, expectedPurpose, maxFailedAttempts]
        );
        if (challenge.rowCount !== 1) return null;
        const userId = challenge.rows[0].user_id;
        const user = await client.query(
          `SELECT id, role FROM key_users
           WHERE id=$1 AND active=true AND role IN ('manager','admin')
           FOR UPDATE`,
          [userId]
        );
        if (user.rowCount !== 1) return null;
        const mfa = await client.query(
          `UPDATE key_user_mfa
           SET last_accepted_counter=$1, updated_by=$2,
               version=version+1, last_request_id=$3
           WHERE user_id=$2 AND state='enabled'
             AND last_accepted_counter<$1
           RETURNING user_id`,
          [matchedCounter, userId, request]
        );
        if (mfa.rowCount !== 1) return null;
        const consumed = await client.query(
          `UPDATE key_user_auth_challenges
           SET consumed_at=now(), last_request_id=$2
           WHERE id=$1 AND consumed_at IS NULL
           RETURNING user_id, purpose`,
          [challenge.rows[0].id, request]
        );
        if (consumed.rowCount !== 1) return null;
        return Object.freeze({ userId, purpose: consumed.rows[0].purpose, role: user.rows[0].role });
      });
    }
  });
}
