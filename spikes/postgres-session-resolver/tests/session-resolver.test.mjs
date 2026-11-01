import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { createPostgresSessionResolver, createPostgresCsrfTokenHashLoader } from '../postgres-session-resolver.mjs';

const userId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const cookieName = '__Host-key_os_session';
const idleTimeoutSeconds = 1800; // Test fixture only; production value remains an environment/owner deployment setting.
const token = randomBytes(32).toString('base64url');
const tokenHash = createHash('sha256').update(token).digest('hex');

function fakePool({ rowCount = 1, error = null, csrfTokenHash = 'b'.repeat(64) } = {}) {
  const calls = [];
  return {
    calls,
    async query(sql, values) {
      calls.push({ sql, values });
      if (error) throw error;
      return {
        rowCount,
        rows: rowCount ? [{ user_id: userId, csrf_token_hash: csrfTokenHash }] : []
      };
    }
  };
}

test('approved __Host cookie resolves only by token hash and slides idle expiry within absolute expiry', async () => {
  const pool = fakePool();
  const resolve = createPostgresSessionResolver({ pool, idleTimeoutSeconds });
  const session = await resolve({ headers: { cookie: `theme=dark; ${cookieName}=${token}` } });
  assert.deepEqual(session, { userId, sessionIdHash: tokenHash });
  assert.equal(Object.isFrozen(session), true);
  assert.deepEqual(pool.calls[0].values, [tokenHash, idleTimeoutSeconds]);
  assert.equal(pool.calls[0].sql.includes(token), false);
  assert.match(pool.calls[0].sql, /UPDATE key_sessions AS s/);
  assert.match(pool.calls[0].sql, /idle_expires_at = LEAST\(s\.expires_at/);
  assert.match(pool.calls[0].sql, /revoked_at IS NULL/);
  assert.match(pool.calls[0].sql, /expires_at > now\(\)/);
  assert.match(pool.calls[0].sql, /idle_expires_at > now\(\)/);
  assert.match(pool.calls[0].sql, /u\.active = true/);
  assert.match(pool.calls[0].sql, /last_seen_at = now\(\)/);
});

test('missing, malformed, duplicate, or oversized cookies are rejected before DB access', async () => {
  const pool = fakePool();
  const resolve = createPostgresSessionResolver({ pool, idleTimeoutSeconds });
  for (const cookie of [
    undefined, '', `${cookieName}=short`,
    `${cookieName}=${token}; ${cookieName}=${token}`,
    `${cookieName}=${token}!`,
    'x='.padEnd(8193, 'a')
  ]) {
    assert.equal(await resolve({ headers: cookie === undefined ? {} : { cookie } }), null);
  }
  assert.equal(pool.calls.length, 0);
});

test('unknown, absolute-expired, idle-expired, revoked, or inactive-user sessions return null', async () => {
  const pool = fakePool({ rowCount: 0 });
  const resolve = createPostgresSessionResolver({ pool, idleTimeoutSeconds });
  assert.equal(await resolve({ headers: { cookie: `${cookieName}=${token}` } }), null);
  assert.equal(pool.calls.length, 1);
});

test('database errors propagate to the principal boundary', async () => {
  const pool = fakePool({ error: new Error('database unavailable') });
  const resolve = createPostgresSessionResolver({ pool, idleTimeoutSeconds });
  await assert.rejects(resolve({ headers: { cookie: `${cookieName}=${token}` } }), /database unavailable/);
});

test('cookie name and idle timeout are validated', async () => {
  assert.throws(() => createPostgresSessionResolver({ pool: fakePool(), idleTimeoutSeconds }), /positive_idle_timeout_required/);
  assert.throws(() => createPostgresSessionResolver({ pool: fakePool(), cookieName: 'bad=name', idleTimeoutSeconds }), /invalid_session_cookie_name/);
  assert.throws(() => createPostgresSessionResolver({ pool: fakePool(), idleTimeoutSeconds: 0 }), /positive_idle_timeout_required/);
  const pool = fakePool();
  const resolve = createPostgresSessionResolver({ pool, cookieName: '__Host-key_os', idleTimeoutSeconds });
  assert.equal((await resolve({ headers: { cookie: `__Host-key_os=${token}` } })).userId, userId);
});

test('CSRF hash loader reads only an active, unexpired session and returns no raw token', async () => {
  const csrfTokenHash = 'c'.repeat(64);
  const pool = fakePool({ csrfTokenHash });
  const load = createPostgresCsrfTokenHashLoader({ pool });
  assert.equal(await load(tokenHash), csrfTokenHash);
  assert.deepEqual(pool.calls[0].values, [tokenHash]);
  assert.match(pool.calls[0].sql, /csrf_token_hash/);
  assert.match(pool.calls[0].sql, /idle_expires_at > now\(\)/);
  assert.match(pool.calls[0].sql, /expires_at > now\(\)/);
  assert.match(pool.calls[0].sql, /revoked_at IS NULL/);
  assert.equal(await load('not-a-hash'), null);
});

test('CSRF hash loader propagates database errors', async () => {
  const load = createPostgresCsrfTokenHashLoader({ pool: fakePool({ error: new Error('database unavailable') }) });
  await assert.rejects(load(tokenHash), /database unavailable/);
});
