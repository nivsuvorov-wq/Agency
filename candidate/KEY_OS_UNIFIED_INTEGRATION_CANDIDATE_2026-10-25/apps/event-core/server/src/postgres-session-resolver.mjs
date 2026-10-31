import { createHash } from 'node:crypto';

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const DEFAULT_COOKIE_NAME = 'key_os_session';
const MAX_COOKIE_HEADER_BYTES = 8192;

function readSessionToken(request, cookieName) {
  const headers = request?.headers;
  const raw = headers && typeof headers.get === 'function'
    ? headers.get('cookie')
    : headers?.cookie ?? headers?.Cookie;
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_COOKIE_HEADER_BYTES) return null;

  let found = null;
  for (const part of raw.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 1) continue;
    const name = part.slice(0, separator).trim();
    if (name !== cookieName) continue;
    if (found !== null) return null;
    found = part.slice(separator + 1).trim();
  }
  return found && TOKEN.test(found) ? found : null;
}

/**
 * Resolves an opaque, random, HttpOnly session cookie against PostgreSQL.
 * This adapter validates an existing session only: it does not issue cookies,
 * implement login/logout, or replace the host's CSRF/Origin protection.
 */
export function createPostgresSessionResolver({ pool, cookieName = DEFAULT_COOKIE_NAME }) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('postgres_pool_required');
  if (typeof cookieName !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(cookieName)) {
    throw new TypeError('invalid_session_cookie_name');
  }

  return async function resolveSession(request) {
    const token = readSessionToken(request, cookieName);
    if (!token) return null;

    const tokenHash = createHash('sha256').update(token, 'utf8').digest('hex');
    const result = await pool.query(
      `SELECT s.user_id
       FROM key_sessions s
       JOIN key_users u ON u.id = s.user_id
       WHERE s.token_hash = $1
         AND s.revoked_at IS NULL
         AND s.expires_at > now()
         AND u.active = true
       LIMIT 1`,
      [tokenHash]
    );
    if (result.rowCount !== 1) return null;

    return Object.freeze({
      userId: result.rows[0].user_id,
      sessionIdHash: tokenHash
    });
  };
}

export const KEY_OS_SESSION_COOKIE_NAME = DEFAULT_COOKIE_NAME;
