import { createHash, randomBytes } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH = /^[a-f0-9]{64}$/i;
const COOKIE_NAME = '__Host-key_os_session';
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const ROLES = new Set(['agent', 'manager', 'admin', 'operations']);

const invalid = (field) => Object.assign(new Error('invalid_' + field), {
  code: 'KEY_AUTH_VALIDATION_ERROR',
  status: 400
});
const forbidden = () => Object.assign(new Error('auth_session_forbidden'), {
  code: 'KEY_AUTH_PERMISSION_DENIED',
  status: 403
});
const unauthorized = () => Object.assign(new Error('unauthorized'), {
  code: 'KEY_AUTH_UNAUTHORIZED',
  status: 401
});

function uuid(value, field) {
  if (typeof value !== 'string' || !UUID.test(value)) throw invalid(field);
  return value.toLowerCase();
}
function requestId(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 200) throw invalid('request_id');
  return value.trim();
}
function positiveSeconds(value, field) {
  if (!Number.isSafeInteger(value) || value < 1 || value > 31536000) throw invalid(field);
  return value;
}
function digest(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}
function parseCookie(request) {
  const raw = request?.headers?.cookie;
  if (typeof raw !== 'string' || raw.length > 8192) return null;
  const values = raw.split(';').filter(part => part.trim().startsWith(COOKIE_NAME + '='));
  if (values.length !== 1) return null;
  const token = values[0].trim().slice(COOKIE_NAME.length + 1);
  return TOKEN.test(token) ? token : null;
}
function newSecrets() {
  const sessionToken = randomBytes(32).toString('base64url');
  const csrfToken = randomBytes(32).toString('base64url');
  return {
    sessionToken,
    csrfToken,
    tokenHash: digest(sessionToken),
    csrfTokenHash: digest(csrfToken)
  };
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
async function appendAudit(client, actorId, eventType, sessionId, requestIdValue, afterState = {}) {
  await client.query(
    `INSERT INTO key_audit_events
       (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
     VALUES ($1,$2,'auth_session',$3,'{}'::jsonb,$4::jsonb,$5,now())`,
    [actorId, eventType, sessionId, JSON.stringify(afterState), requestIdValue]
  );
}
async function insertSession(client, userId, secrets, idleTimeoutSeconds, absoluteLifetimeSeconds) {
  const result = await client.query(
    `INSERT INTO key_sessions
       (user_id, token_hash, csrf_token_hash, expires_at, idle_expires_at)
     VALUES (
       $1,$2,$3,
       now() + make_interval(secs => $4),
       LEAST(now() + make_interval(secs => $4), now() + make_interval(secs => $5))
     )
     RETURNING id, expires_at, idle_expires_at`,
    [userId, secrets.tokenHash, secrets.csrfTokenHash, absoluteLifetimeSeconds, idleTimeoutSeconds]
  );
  return result.rows[0];
}

/**
 * Canonical Event Core opaque session persistence.
 * Password verification/account provisioning are deliberately separate services.
 * Runtime MUST supply owner-approved idle and absolute expiry values; there are no defaults.
 * Raw session/CSRF tokens are returned once to the caller and must never be logged or persisted.
 */
export function createPostgresAuthSessionStore({
  pool,
  idleTimeoutSeconds,
  absoluteLifetimeSeconds,
  authorizeRevokeAllSessions
} = {}) {
  if (!pool || typeof pool.connect !== 'function' || typeof pool.query !== 'function') {
    throw new TypeError('transaction_capable_postgres_pool_required');
  }
  const idleSeconds = positiveSeconds(idleTimeoutSeconds, 'idle_timeout_seconds');
  const absoluteSeconds = positiveSeconds(absoluteLifetimeSeconds, 'absolute_lifetime_seconds');
  if (idleSeconds > absoluteSeconds) throw invalid('session_lifetime_order');
  if (authorizeRevokeAllSessions != null && typeof authorizeRevokeAllSessions !== 'function') {
    throw new TypeError('invalid_revoke_all_sessions_policy');
  }

  return Object.freeze({
    async issueSession(command = {}) {
      const userId = uuid(command.userId, 'user_id');
      const request = requestId(command.requestId);
      const expectedRole = command.expectedRole ?? null;
      if (expectedRole !== null && !ROLES.has(expectedRole)) throw invalid('expected_role');
      const secrets = newSecrets();
      return withTransaction(pool, async client => {
        const user = expectedRole === null
          ? await client.query(
              'SELECT id FROM key_users WHERE id=$1 AND active=true FOR SHARE',
              [userId]
            )
          : await client.query(
              'SELECT id FROM key_users WHERE id=$1 AND active=true AND role=$2 FOR SHARE',
              [userId, expectedRole]
            );
        if (user.rowCount !== 1) throw unauthorized();
        const session = await insertSession(client, userId, secrets, idleSeconds, absoluteSeconds);
        await appendAudit(client, userId, 'auth.session.issued', session.id, request, {
          userId, absoluteExpiresAt: new Date(session.expires_at).toISOString()
        });
        return Object.freeze({
          sessionToken: secrets.sessionToken,
          csrfToken: secrets.csrfToken,
          sessionIdHash: secrets.tokenHash,
          expiresAt: session.expires_at,
          idleExpiresAt: session.idle_expires_at,
          cookieName: COOKIE_NAME
        });
      });
    },

    async resolveSession(request) {
      const token = parseCookie(request);
      if (!token) return null;
      const tokenHash = digest(token);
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
        [tokenHash, idleSeconds]
      );
      if (result.rowCount !== 1) return null;
      return Object.freeze({ userId: result.rows[0].user_id, sessionIdHash: tokenHash });
    },

    async loadCsrfTokenHash(sessionIdHash) {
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
    },

    async revokeCurrentSession(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const sessionIdHash = typeof command.sessionIdHash === 'string' && HASH.test(command.sessionIdHash)
        ? command.sessionIdHash.toLowerCase() : null;
      const request = requestId(command.requestId);
      if (!sessionIdHash) throw invalid('session_id_hash');
      return withTransaction(pool, async client => {
        const result = await client.query(
          `UPDATE key_sessions AS s
           SET revoked_at=now()
           FROM key_users AS u
           WHERE s.token_hash=$1 AND s.user_id=$2 AND u.id=s.user_id
             AND u.active=true AND s.revoked_at IS NULL
           RETURNING s.id`,
          [sessionIdHash, actorId]
        );
        if (result.rowCount !== 1) return Object.freeze({ revoked: false });
        await appendAudit(client, actorId, 'auth.session.revoked', result.rows[0].id, request, {
          userId: actorId, reason: 'self_logout'
        });
        return Object.freeze({ revoked: true });
      });
    },

    async rotateSession(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const oldSessionIdHash = typeof command.sessionIdHash === 'string' && HASH.test(command.sessionIdHash)
        ? command.sessionIdHash.toLowerCase() : null;
      const request = requestId(command.requestId);
      if (!oldSessionIdHash) throw invalid('session_id_hash');
      const secrets = newSecrets();
      return withTransaction(pool, async client => {
        const user = await client.query('SELECT id FROM key_users WHERE id=$1 AND active=true FOR UPDATE', [actorId]);
        if (user.rowCount !== 1) throw unauthorized();
        const current = await client.query(
          `SELECT s.id, s.user_id
           FROM key_sessions AS s
           JOIN key_users AS u ON u.id=s.user_id
           WHERE s.token_hash=$1 AND s.user_id=$2 AND u.active=true
             AND s.revoked_at IS NULL AND s.expires_at>now() AND s.idle_expires_at>now()
           FOR UPDATE OF s, u`,
          [oldSessionIdHash, actorId]
        );
        if (current.rowCount !== 1) throw unauthorized();
        const next = await insertSession(client, actorId, secrets, idleSeconds, absoluteSeconds);
        const revoked = await client.query(
          'UPDATE key_sessions SET revoked_at=now() WHERE id=$1 AND revoked_at IS NULL RETURNING id',
          [current.rows[0].id]
        );
        if (revoked.rowCount !== 1) throw unauthorized();
        await appendAudit(client, actorId, 'auth.session.rotated_out', current.rows[0].id, request, {
          replacementSessionId: next.id
        });
        await appendAudit(client, actorId, 'auth.session.rotated_in', next.id, request, {
          replacesSessionId: current.rows[0].id,
          absoluteExpiresAt: new Date(next.expires_at).toISOString()
        });
        return Object.freeze({
          sessionToken: secrets.sessionToken,
          csrfToken: secrets.csrfToken,
          sessionIdHash: secrets.tokenHash,
          expiresAt: next.expires_at,
          idleExpiresAt: next.idle_expires_at,
          cookieName: COOKIE_NAME
        });
      });
    },

    async revokeAllSessions(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const targetUserId = uuid(command.targetUserId, 'target_user_id');
      const request = requestId(command.requestId);
      if (typeof authorizeRevokeAllSessions !== 'function') throw forbidden();
      return withTransaction(pool, async client => {
        // Use the same globally sorted employee-row lock order as offboarding.
        const usersResult = await client.query(
          'SELECT id, role, active FROM key_users WHERE id = ANY($1::uuid[]) ORDER BY id FOR SHARE',
          [[...new Set([actorId, targetUserId])].sort()]
        );
        const users = new Map(usersResult.rows.map(user => [user.id, user]));
        const actor = users.get(actorId), target = users.get(targetUserId);
        if (!actor || actor.active !== true || !target) throw forbidden();
        let allowed = false;
        try {
          allowed = (await authorizeRevokeAllSessions(Object.freeze({
            actor: { id: actor.id, role: actor.role },
            target: { id: target.id, role: target.role, active: target.active }
          }))) === true;
        } catch { allowed = false; }
        if (!allowed) throw forbidden();
        const revoked = await client.query(
          `WITH changed AS (
             UPDATE key_sessions
             SET revoked_at=now()
             WHERE user_id=$1 AND revoked_at IS NULL
             RETURNING id
           )
           INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
           SELECT $2, 'auth.session.revoked_by_admin', 'auth_session', id,
                  '{}'::jsonb, jsonb_build_object('targetUserId',$1::text), $3, now()
           FROM changed
           RETURNING entity_id`,
          [targetUserId, actorId, request]
        );
        return Object.freeze({ revokedCount: revoked.rowCount });
      });
    }
  });
}

/** Readable synchronizer token cookie used only to rehydrate the in-memory request header after a page reload. */
export function serializeCsrfTokenCookie(csrfToken, expiresAt) {
  if (typeof csrfToken !== 'string' || !TOKEN.test(csrfToken)) throw invalid('csrf_token');
  const expires = new Date(expiresAt);
  if (Number.isNaN(expires.getTime())) throw invalid('csrf_expiry');
  return '__Host-key_os_csrf=' + csrfToken +
    '; Path=/; Expires=' + expires.toUTCString() +
    '; Secure; SameSite=Strict';
}

/** Clear the readable synchronizer token using the same host-only security attributes. */
export function serializeClearedCsrfTokenCookie() {
  return '__Host-key_os_csrf=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; Secure; SameSite=Strict';
}

/** Exact D-04 cookie attributes. No Domain attribute is ever emitted. */
export function serializeSessionCookie(sessionToken, expiresAt) {
  if (typeof sessionToken !== 'string' || !TOKEN.test(sessionToken)) throw invalid('session_token');
  const expires = new Date(expiresAt);
  if (Number.isNaN(expires.getTime())) throw invalid('session_expiry');
  return COOKIE_NAME + '=' + sessionToken +
    '; Path=/; Expires=' + expires.toUTCString() +
    '; Secure; HttpOnly; SameSite=Lax';
}

/** Clear the host-only session cookie using the same security attributes. */
export function serializeClearedSessionCookie() {
  return COOKIE_NAME +
    '=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; Secure; HttpOnly; SameSite=Lax';
}

export const KEY_OS_SESSION_COOKIE_NAME = COOKIE_NAME;
