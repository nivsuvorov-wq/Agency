import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  createPostgresAuthSessionStore,
  serializeSessionCookie,
  serializeClearedSessionCookie,
  serializeCsrfTokenCookie,
  serializeClearedCsrfTokenCookie,
  KEY_OS_SESSION_COOKIE_NAME
} from '../src/auth-session-store.mjs';

const actorId = '00000000-0000-4000-8000-000000000001';
const targetId = '00000000-0000-4000-8000-000000000002';
const sessionId = '00000000-0000-4000-8000-000000000003';
const replacementId = '00000000-0000-4000-8000-000000000004';
const csrfHash = 'b'.repeat(64);
const options = { idleTimeoutSeconds: 1800, absoluteLifetimeSeconds: 28800 };
const hash = value => createHash('sha256').update(value).digest('hex');

function createPool(handler) {
  const calls = [];
  return {
    calls,
    async query(sql, values) {
      calls.push({ sql, values });
      return handler(sql, values);
    },
    async connect() {
      return {
        async query(sql, values) {
          calls.push({ sql, values });
          return handler(sql, values);
        },
        release() {}
      };
    }
  };
}
const empty = () => ({ rows: [], rowCount: 0 });

test('session store requires explicit valid idle and absolute lifetimes', () => {
  assert.throws(() => createPostgresAuthSessionStore({ pool: createPool(empty) }), /invalid_idle_timeout_seconds/);
  assert.throws(() => createPostgresAuthSessionStore({ pool: createPool(empty), ...options, idleTimeoutSeconds: 0 }), /invalid_idle_timeout_seconds/);
  assert.throws(() => createPostgresAuthSessionStore({ pool: createPool(empty), ...options, idleTimeoutSeconds: 1800, absoluteLifetimeSeconds: 1200 }), /invalid_session_lifetime_order/);
  assert.throws(() => createPostgresAuthSessionStore({ pool: { query() {} }, ...options }), /transaction_capable_postgres_pool_required/);
});

test('session issuance stores only token hashes and appends audit atomically', async () => {
  const pool = createPool(async (sql, values) => {
    if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return empty();
    if (sql.includes('FROM key_users')) return { rows: [{ id: actorId }], rowCount: 1 };
    if (sql.includes('INSERT INTO key_sessions')) {
      assert.equal(values[0], actorId);
      assert.match(values[1], /^[a-f0-9]{64}$/);
      assert.match(values[2], /^[a-f0-9]{64}$/);
      return { rows: [{ id: sessionId, expires_at: new Date('2026-11-02T04:00:00Z'), idle_expires_at: new Date('2026-11-01T20:30:00Z') }], rowCount: 1 };
    }
    if (sql.includes('INSERT INTO key_audit_events')) {
      assert.equal(values[0], actorId);
      assert.equal(values[1], 'auth.session.issued');
      assert.equal(values[2], sessionId);
      assert.equal(values[3].includes('sessionToken'), false);
      return { rows: [], rowCount: 1 };
    }
    throw new Error('unexpected_query');
  });
  const store = createPostgresAuthSessionStore({ pool, ...options });
  const issued = await store.issueSession({ userId: actorId, requestId: 'login-request-1' });
  assert.match(issued.sessionToken, /^[A-Za-z0-9_-]{43}$/);
  assert.match(issued.csrfToken, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(issued.sessionIdHash, hash(issued.sessionToken));
  assert.notEqual(issued.sessionIdHash, issued.sessionToken);
  assert.equal(issued.cookieName, KEY_OS_SESSION_COOKIE_NAME);
  assert.equal(pool.calls.at(-1).sql, 'COMMIT');
  const serializedCalls = JSON.stringify(pool.calls);
  assert.equal(serializedCalls.includes(issued.sessionToken), false);
  assert.equal(serializedCalls.includes(issued.csrfToken), false);
});

test('session issuance can require the exact role checked by the login service', async () => {
  const pool = createPool(async (sql, values) => {
    if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return empty();
    if (sql.includes('FROM key_users')) {
      assert.match(sql, /active=true AND role=\$2 FOR SHARE/);
      assert.deepEqual(values, [actorId, 'agent']);
      return { rows: [{ id: actorId }], rowCount: 1 };
    }
    if (sql.includes('INSERT INTO key_sessions')) {
      return { rows: [{ id: sessionId, expires_at: new Date('2026-11-02T04:00:00Z'), idle_expires_at: new Date('2026-11-01T20:30:00Z') }], rowCount: 1 };
    }
    if (sql.includes('INSERT INTO key_audit_events')) return { rows: [], rowCount: 1 };
    throw new Error('unexpected_query');
  });
  const store = createPostgresAuthSessionStore({ pool, ...options });
  await store.issueSession({ userId: actorId, expectedRole: 'agent', requestId: 'role-bound-login' });
  assert.ok(pool.calls.some(call => call.sql.includes('active=true AND role=$2')));
});

test('session issuance rolls back if its audit append fails', async () => {
  const pool = createPool(async sql => {
    if (sql === 'BEGIN' || sql === 'ROLLBACK') return empty();
    if (sql.includes('FROM key_users')) return { rows: [{ id: actorId }], rowCount: 1 };
    if (sql.includes('INSERT INTO key_sessions')) return { rows: [{ id: sessionId, expires_at: new Date(), idle_expires_at: new Date() }], rowCount: 1 };
    if (sql.includes('INSERT INTO key_audit_events')) throw new Error('audit_unavailable');
    throw new Error('unexpected_query');
  });
  const store = createPostgresAuthSessionStore({ pool, ...options });
  await assert.rejects(store.issueSession({ userId: actorId, requestId: 'login-request-2' }), /audit_unavailable/);
  assert.ok(pool.calls.some(call => call.sql === 'ROLLBACK'));
  assert.equal(pool.calls.some(call => call.sql === 'COMMIT'), false);
});

test('session resolver rejects malformed or duplicate cookies before database access', async () => {
  const pool = createPool(async () => { throw new Error('database_should_not_be_touched'); });
  const store = createPostgresAuthSessionStore({ pool, ...options });
  for (const cookie of [
    undefined,
    '',
    KEY_OS_SESSION_COOKIE_NAME + '=short',
    KEY_OS_SESSION_COOKIE_NAME + '=bad!',
    KEY_OS_SESSION_COOKIE_NAME + '=' + 'a'.repeat(43) + '; ' + KEY_OS_SESSION_COOKIE_NAME + '=' + 'b'.repeat(43),
    'x='.padEnd(8193, 'x')
  ]) {
    assert.equal(await store.resolveSession({ headers: cookie === undefined ? {} : { cookie } }), null);
  }
  assert.equal(pool.calls.length, 0);
});

test('session resolver hashes the opaque cookie and slides idle expiry within absolute expiry', async () => {
  let valuesSeen;
  const token = 'A'.repeat(43);
  const pool = createPool(async (sql, values) => {
    valuesSeen = values;
    assert.match(sql, /UPDATE key_sessions AS s/);
    assert.match(sql, /LEAST\(s\.expires_at, now\(\) \+ make_interval/);
    assert.match(sql, /s\.expires_at > now\(\)/);
    assert.match(sql, /s\.idle_expires_at > now\(\)/);
    assert.match(sql, /u\.active = true/);
    return { rows: [{ user_id: actorId }], rowCount: 1 };
  });
  const store = createPostgresAuthSessionStore({ pool, ...options });
  const resolved = await store.resolveSession({ headers: { cookie: 'theme=dark; ' + KEY_OS_SESSION_COOKIE_NAME + '=' + token } });
  assert.deepEqual(resolved, { userId: actorId, sessionIdHash: hash(token) });
  assert.deepEqual(valuesSeen, [hash(token), options.idleTimeoutSeconds]);
  assert.equal(JSON.stringify(pool.calls).includes(token), false);
});

test('CSRF hash lookup is bound to the active, unexpired server session', async () => {
  let valuesSeen;
  const pool = createPool(async (sql, values) => {
    valuesSeen = values;
    assert.match(sql, /csrf_token_hash/);
    assert.match(sql, /s\.revoked_at IS NULL/);
    assert.match(sql, /s\.expires_at > now\(\)/);
    assert.match(sql, /s\.idle_expires_at > now\(\)/);
    assert.match(sql, /u\.active = true/);
    return { rows: [{ csrf_token_hash: csrfHash }], rowCount: 1 };
  });
  const store = createPostgresAuthSessionStore({ pool, ...options });
  assert.equal(await store.loadCsrfTokenHash('a'.repeat(64)), csrfHash);
  assert.deepEqual(valuesSeen, ['a'.repeat(64)]);
  assert.equal(await store.loadCsrfTokenHash('raw-session-token'), null);
});

test('self logout revokes only the actor-owned session and audits in one transaction', async () => {
  const pool = createPool(async sql => {
    if (sql === 'BEGIN' || sql === 'COMMIT') return empty();
    if (sql.includes('UPDATE key_sessions AS s')) return { rows: [{ id: sessionId }], rowCount: 1 };
    if (sql.includes('INSERT INTO key_audit_events')) return empty();
    throw new Error('unexpected_query');
  });
  const store = createPostgresAuthSessionStore({ pool, ...options });
  const result = await store.revokeCurrentSession({
    actorId, sessionIdHash: 'a'.repeat(64), requestId: 'logout-1'
  });
  assert.deepEqual(result, { revoked: true });
  assert.ok(pool.calls.find(call => call.sql.includes('UPDATE key_sessions AS s')).sql.includes('s.user_id=$2'));
  assert.equal(pool.calls.at(-1).sql, 'COMMIT');
});

test('session rotation atomically issues a replacement and revokes the old session', async () => {
  const pool = createPool(async sql => {
    if (sql === 'BEGIN' || sql === 'COMMIT') return empty();
    if (sql.includes('SELECT id FROM key_users WHERE id=$1 AND active=true FOR UPDATE')) return { rows: [{ id: actorId }], rowCount: 1 };
    if (sql.includes('SELECT s.id, s.user_id')) { assert.match(sql, /FOR UPDATE OF s, u/); return { rows: [{ id: sessionId, user_id: actorId }], rowCount: 1 }; }
    if (sql.includes('INSERT INTO key_sessions')) return { rows: [{ id: replacementId, expires_at: new Date('2026-11-02T04:00:00Z'), idle_expires_at: new Date('2026-11-01T20:30:00Z') }], rowCount: 1 };
    if (sql.includes('UPDATE key_sessions SET revoked_at')) return { rows: [{ id: sessionId }], rowCount: 1 };
    if (sql.includes('INSERT INTO key_audit_events')) return empty();
    throw new Error('unexpected_query');
  });
  const store = createPostgresAuthSessionStore({ pool, ...options });
  const rotated = await store.rotateSession({
    actorId, sessionIdHash: 'a'.repeat(64), requestId: 'rotate-1'
  });
  assert.match(rotated.sessionToken, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(rotated.sessionIdHash, 'a'.repeat(64));
  assert.equal(pool.calls.filter(call => call.sql.includes('INSERT INTO key_audit_events')).length, 2);
  assert.equal(pool.calls.at(-1).sql, 'COMMIT');
});

test('revoke-all requires a dedicated policy and fails closed on policy exceptions', async () => {
  const pool = createPool(async sql => {
    if (sql === 'BEGIN' || sql === 'ROLLBACK') return empty();
    if (sql.includes('FROM key_users') && sql.includes('id = ANY($1::uuid[])')) return {
      rows: [
        { id: actorId, role: 'manager', active: true },
        { id: targetId, role: 'agent', active: true }
      ],
      rowCount: 2
    };
    throw new Error('mutation_must_not_run');
  });
  const noPolicy = createPostgresAuthSessionStore({ pool, ...options });
  await assert.rejects(
    noPolicy.revokeAllSessions({ actorId, targetUserId: targetId, requestId: 'revoke-all-1' }),
    error => error?.code === 'KEY_AUTH_PERMISSION_DENIED'
  );
  const throwingPolicy = createPostgresAuthSessionStore({
    pool, ...options, authorizeRevokeAllSessions: () => { throw new Error('policy_secret'); }
  });
  await assert.rejects(
    throwingPolicy.revokeAllSessions({ actorId, targetUserId: targetId, requestId: 'revoke-all-2' }),
    error => error?.code === 'KEY_AUTH_PERMISSION_DENIED' && !error.message.includes('policy_secret')
  );
  assert.equal(pool.calls.some(call => call.sql.includes('WITH changed AS')), false);
});

test('authorized revoke-all audits every revoked session without exposing token hashes', async () => {
  const pool = createPool(async (sql, values) => {
    if (sql === 'BEGIN' || sql === 'COMMIT') return empty();
    if (sql.includes('FROM key_users') && sql.includes('id = ANY($1::uuid[])')) {
      assert.deepEqual(values[0], [actorId, targetId], 'actor and target employee locks use stable sorted order');
      return { rows: [
        { id: actorId, role: 'admin', active: true },
        { id: targetId, role: 'agent', active: true }
      ], rowCount: 2 };
    }
    if (sql.includes('WITH changed AS')) return { rows: [{ entity_id: sessionId }, { entity_id: replacementId }], rowCount: 2 };
    throw new Error('unexpected_query');
  });
  const store = createPostgresAuthSessionStore({
    pool, ...options, authorizeRevokeAllSessions: async context =>
      context.actor.role === 'admin' && context.target.id === targetId
  });
  const result = await store.revokeAllSessions({ actorId, targetUserId: targetId, requestId: 'revoke-all-3' });
  assert.deepEqual(result, { revokedCount: 2 });
  const audit = pool.calls.find(call => call.sql.includes('WITH changed AS'));
  assert.equal(audit.values[0], targetId);
  assert.equal(audit.values[1], actorId);
  assert.equal(audit.values[2], 'revoke-all-3');
});

test('session cookie serialization follows the approved host-only security attributes', () => {
  const token = 'A'.repeat(43);
  const cookie = serializeSessionCookie(token, '2026-11-02T04:00:00.000Z');
  assert.match(cookie, /^__Host-key_os_session=/);
  assert.match(cookie, /; Path=\//);
  assert.match(cookie, /; Secure/);
  assert.match(cookie, /; HttpOnly/);
  assert.match(cookie, /; SameSite=Lax/);
  assert.doesNotMatch(cookie, /; Domain=/i);
  assert.match(serializeClearedSessionCookie(), /Max-Age=0/);
  assert.throws(() => serializeSessionCookie('short', new Date()), /invalid_session_token/);
});


test('CSRF restoration cookie is host-only, readable by same-origin UI and cleared on logout', () => {
  const token = 'B'.repeat(43);
  const cookie = serializeCsrfTokenCookie(token, '2026-11-02T04:00:00.000Z');
  assert.match(cookie, /^__Host-key_os_csrf=/);
  assert.match(cookie, /; Path=\//);
  assert.match(cookie, /; Secure/);
  assert.match(cookie, /; SameSite=Strict/);
  assert.doesNotMatch(cookie, /HttpOnly|; Domain=/i);
  assert.match(serializeClearedCsrfTokenCookie(), /Max-Age=0/);
  assert.throws(() => serializeCsrfTokenCookie('short', new Date()), /invalid_csrf_token/);
});
