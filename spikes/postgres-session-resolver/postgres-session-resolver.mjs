import { createHash } from 'node:crypto';

const HASH = /^[a-f0-9]{64}$/i;

export function createPostgresSessionResolver({
  pool,
  cookieName = '__Host-key_os_session',
  idleTimeoutSeconds
}) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('postgres_pool_required');
  if (typeof cookieName !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(cookieName)) throw new TypeError('invalid_session_cookie_name');
  if (!Number.isSafeInteger(idleTimeoutSeconds) || idleTimeoutSeconds < 1) {
    throw new TypeError('positive_idle_timeout_required');
  }
  return async function resolveSession(request) {
    const raw = request?.headers?.cookie;
    if (typeof raw !== 'string' || raw.length > 8192) return null;
    const values = raw.split(';').filter(part => part.trim().startsWith(`${cookieName}=`));
    if (values.length !== 1) return null;
    const token = values[0].trim().slice(cookieName.length + 1);
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const result = await pool.query(
      `UPDATE key_sessions AS s
       SET last_seen_at = now(),
           idle_expires_at = LEAST(s.expires_at, now() + make_interval(secs => $2))
       FROM key_users AS u
       WHERE s.token_hash = $1
         AND s.user_id = u.id
         AND s.revoked_at IS NULL
         AND s.expires_at > now()
         AND s.idle_expires_at > now()
         AND u.active = true
       RETURNING s.user_id`,
      [tokenHash, idleTimeoutSeconds]
    );
    if (result.rowCount !== 1) return null;
    return Object.freeze({ userId: result.rows[0].user_id, sessionIdHash: tokenHash });
  };
}

/** Loads the session-bound CSRF hash only for a currently valid session and active user. */
export function createPostgresCsrfTokenHashLoader({ pool }) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('postgres_pool_required');
  return async function loadCsrfTokenHash(sessionIdHash) {
    if (typeof sessionIdHash !== 'string' || !HASH.test(sessionIdHash)) return null;
    const result = await pool.query(
      `SELECT s.csrf_token_hash
       FROM key_sessions AS s
       JOIN key_users AS u ON u.id = s.user_id
       WHERE s.token_hash = $1
         AND s.revoked_at IS NULL
         AND s.expires_at > now()
         AND s.idle_expires_at > now()
         AND u.active = true
       LIMIT 1`,
      [sessionIdHash.toLowerCase()]
    );
    return result.rowCount === 1 ? result.rows[0].csrf_token_hash : null;
  };
}
