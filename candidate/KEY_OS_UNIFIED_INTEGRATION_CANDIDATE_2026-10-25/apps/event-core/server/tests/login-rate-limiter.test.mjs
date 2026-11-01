import test from 'node:test';
import assert from 'node:assert/strict';
import { createPostgresLoginRateLimiter } from '../src/login-rate-limiter.mjs';

const config = {
  hmacSecret: 'test-only-rate-limit-hmac-secret-at-least-32-bytes',
  windowSeconds: 60,
  maxAttempts: 3,
  blockSeconds: 120,
  retentionSeconds: 3600,
  pruneBatchSize: 100
};

function fakePool({ blockedAt = -1, failAt = -1, pruneCount = 0 } = {}) {
  const calls = [];
  let bucketCount = 0;
  const handler = async (sql, values) => {
    calls.push({ sql, values });
    if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [], rowCount: 0 };
    if (sql.includes('INSERT INTO key_login_rate_limit_buckets')) {
      const index = bucketCount++;
      if (index === failAt) throw new Error('database_secret');
      return {
        rows: [{ blocked_until: index === blockedAt ? new Date('2026-11-01T22:00:00Z') : null }],
        rowCount: 1
      };
    }
    if (sql.includes('WITH stale AS')) return { rows: Array.from({ length: pruneCount }, () => ({ bucket_hash: 'a'.repeat(64) })), rowCount: pruneCount };
    throw new Error('unexpected_query');
  };
  return {
    calls,
    async query(sql, values) { return handler(sql, values); },
    async connect() {
      return {
        async query(sql, values) { return handler(sql, values); },
        release() {}
      };
    }
  };
}

test('rate limiter requires explicit shared-store and threshold configuration', () => {
  assert.throws(() => createPostgresLoginRateLimiter(), /transaction_capable_postgres_pool_required/);
  const pool = fakePool();
  assert.throws(() => createPostgresLoginRateLimiter({ pool, ...config, hmacSecret: 'short' }), /hmac_secret_min_32_bytes/);
  assert.throws(() => createPostgresLoginRateLimiter({ pool, ...config, windowSeconds: 0 }), /window_seconds/);
  assert.throws(() => createPostgresLoginRateLimiter({ pool, ...config, retentionSeconds: 100 }), /retention_must_exceed/);
});

test('consume atomically updates username, client and pair HMAC buckets', async () => {
  const pool = fakePool();
  const limiter = createPostgresLoginRateLimiter({ pool, ...config });
  assert.equal(await limiter.consume({ username: 'Agent.One', clientKey: 'trusted-socket-key' }), true);
  const writes = pool.calls.filter(call => call.sql.includes('INSERT INTO key_login_rate_limit_buckets'));
  assert.equal(writes.length, 3);
  assert.ok(writes.every(call => /^[a-f0-9]{64}$/.test(call.values[0])));
  assert.ok(writes.every(call => call.values[1] === config.windowSeconds));
  assert.ok(writes.every(call => call.values[2] === config.maxAttempts));
  assert.ok(writes.every(call => call.values[3] === config.blockSeconds));
  assert.equal(JSON.stringify(writes).includes('Agent.One'), false);
  assert.equal(JSON.stringify(writes).includes('trusted-socket-key'), false);
  assert.equal(pool.calls.at(-1).sql, 'COMMIT');
});

test('a blocked bucket denies the attempt but still consumes all dimensions atomically', async () => {
  const pool = fakePool({ blockedAt: 1 });
  const limiter = createPostgresLoginRateLimiter({ pool, ...config });
  assert.equal(await limiter.consume({ username: 'agent.one', clientKey: 'trusted-socket-key' }), false);
  assert.equal(pool.calls.filter(call => call.sql.includes('INSERT INTO key_login_rate_limit_buckets')).length, 3);
  assert.equal(pool.calls.at(-1).sql, 'COMMIT');
});

test('database failures roll back and propagate to the login service', async () => {
  const pool = fakePool({ failAt: 1 });
  const limiter = createPostgresLoginRateLimiter({ pool, ...config });
  await assert.rejects(
    limiter.consume({ username: 'agent.one', clientKey: 'trusted-socket-key' }),
    /database_secret/
  );
  assert.equal(pool.calls.at(-1).sql, 'ROLLBACK');
});

test('invalid subjects are rejected before database access', async () => {
  const pool = fakePool();
  const limiter = createPostgresLoginRateLimiter({ pool, ...config });
  await assert.rejects(limiter.consume({ username: 'x', clientKey: 'trusted' }), /invalid_login_rate_limit_subject/);
  assert.equal(pool.calls.length, 0);
});

test('pruneExpired uses bounded batches and returns a deletion count', async () => {
  const pool = fakePool({ pruneCount: 7 });
  const limiter = createPostgresLoginRateLimiter({ pool, ...config });
  assert.deepEqual(await limiter.pruneExpired(), { deletedCount: 7 });
  const prune = pool.calls.find(call => call.sql.includes('WITH stale AS'));
  assert.deepEqual(prune.values, [config.retentionSeconds, config.pruneBatchSize]);
  assert.match(prune.sql, /FOR UPDATE SKIP LOCKED/);
});
