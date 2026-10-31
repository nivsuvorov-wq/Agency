import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { createPostgresSessionResolver } from '../src/postgres-session-resolver.mjs';

const userId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const token = randomBytes(32).toString('base64url');
const tokenHash = createHash('sha256').update(token).digest('hex');

function fakePool({ rowCount = 1, error = null } = {}) {
  const calls = [];
  return {
    calls,
    async query(sql, values) {
      calls.push({ sql, values });
      if (error) throw error;
      return { rowCount, rows: rowCount ? [{ user_id: userId }] : [] };
    }
  };
}

test('opaque cookie resolves only by its SHA-256 hash', async () => {
  const pool = fakePool();
  const resolve = createPostgresSessionResolver({ pool });
  const session = await resolve({ headers: { cookie: `theme=dark; key_os_session=${token}` } });
  assert.deepEqual(session, { userId, sessionIdHash: tokenHash });
  assert.equal(Object.isFrozen(session), true);
  assert.deepEqual(pool.calls[0].values, [tokenHash]);
  assert.equal(pool.calls[0].sql.includes(token), false);
  assert.match(pool.calls[0].sql, /revoked_at IS NULL/);
  assert.match(pool.calls[0].sql, /expires_at > now\(\)/);
  assert.match(pool.calls[0].sql, /u\.active = true/);
});

test('missing, malformed, duplicate, or oversized cookies are rejected before DB access', async () => {
  const pool = fakePool();
  const resolve = createPostgresSessionResolver({ pool });
  for (const cookie of [
    undefined, '', 'key_os_session=short',
    `key_os_session=${token}; key_os_session=${token}`,
    `key_os_session=${token}!`,
    'x='.padEnd(8193, 'a')
  ]) {
    assert.equal(await resolve({ headers: cookie === undefined ? {} : { cookie } }), null);
  }
  assert.equal(pool.calls.length, 0);
});

test('unknown, expired, revoked, or inactive-user sessions return null', async () => {
  const pool = fakePool({ rowCount: 0 });
  const resolve = createPostgresSessionResolver({ pool });
  assert.equal(await resolve({ headers: { cookie: `key_os_session=${token}` } }), null);
  assert.equal(pool.calls.length, 1);
});

test('database failures propagate to the fail-closed principal boundary', async () => {
  const pool = fakePool({ error: new Error('database unavailable') });
  const resolve = createPostgresSessionResolver({ pool });
  await assert.rejects(resolve({ headers: { cookie: `key_os_session=${token}` } }), /database unavailable/);
});

test('cookie name is validated and configurable', async () => {
  assert.throws(() => createPostgresSessionResolver({ pool: fakePool(), cookieName: 'bad=name' }), /invalid_session_cookie_name/);
  const pool = fakePool();
  const resolve = createPostgresSessionResolver({ pool, cookieName: '__Host-key_os' });
  assert.equal((await resolve({ headers: { cookie: `__Host-key_os=${token}` } })).userId, userId);
});
