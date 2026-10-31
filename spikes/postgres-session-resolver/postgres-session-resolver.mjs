import { createHash } from 'node:crypto';

export function createPostgresSessionResolver({ pool, cookieName = 'key_os_session' }) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('postgres_pool_required');
  if (typeof cookieName !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(cookieName)) throw new TypeError('invalid_session_cookie_name');
  return async function resolveSession(request) {
    const raw = request?.headers?.cookie;
    if (typeof raw !== 'string' || raw.length > 8192) return null;
    const values = raw.split(';').filter(part => part.trim().startsWith(`${cookieName}=`));
    if (values.length !== 1) return null;
    const token = values[0].trim().slice(cookieName.length + 1);
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const result = await pool.query('SELECT s.user_id FROM key_sessions s JOIN key_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND u.active=true LIMIT 1', [tokenHash]);
    if (result.rowCount !== 1) return null;
    return Object.freeze({ userId: result.rows[0].user_id, sessionIdHash: tokenHash });
  };
}
