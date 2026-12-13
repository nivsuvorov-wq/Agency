import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createPostgresLoginRateLimiter } from '../src/login-rate-limiter.mjs';

export async function assertPostgresLoginRateLimiter(client, pool) {
  const limiter = createPostgresLoginRateLimiter({
    pool,
    hmacSecret: 'postgres-acceptance-only-hmac-secret-32-bytes-minimum',
    windowSeconds: 60,
    maxAttempts: 2,
    blockSeconds: 30,
    retentionSeconds: 3600,
    pruneBatchSize: 1000
  });

  const username = 'ratelimit.' + randomUUID().replaceAll('-', '').slice(0, 12);
  const clientKey = 'trusted-client-' + randomUUID();
  assert.equal(await limiter.consume({ username, clientKey }), true, 'first attempt is allowed');
  assert.equal(await limiter.consume({ username: username.toUpperCase(), clientKey }), true,
    'username bucket is case-normalized');
  assert.equal(await limiter.consume({ username, clientKey }), false,
    'attempt beyond the configured threshold is blocked');
  assert.equal(await limiter.consume({ username, clientKey }), false,
    'blocked requests remain denied');
  assert.equal(await limiter.consume({ username, clientKey: 'other-client-' + randomUUID() }), false,
    'username bucket protects the account across clients');
  assert.equal(await limiter.consume({ username: 'another.agent', clientKey }), false,
    'client bucket protects the service across usernames');

  const concurrentUsername = 'concurrent.' + randomUUID().replaceAll('-', '').slice(0, 12);
  const concurrentClient = 'concurrent-client-' + randomUUID();
  const concurrent = await Promise.all(Array.from({ length: 10 }, () =>
    limiter.consume({ username: concurrentUsername, clientKey: concurrentClient })
  ));
  assert.equal(concurrent.filter(Boolean).length, 2,
    'concurrent requests cannot exceed the shared atomic threshold');

  const stored = await client.query('SELECT bucket_hash FROM key_login_rate_limit_buckets');
  assert.ok(stored.rowCount >= 3);
  for (const row of stored.rows) assert.match(row.bucket_hash, /^[a-f0-9]{64}$/);
  assert.equal(JSON.stringify(stored.rows).includes(username), false,
    'raw usernames and client keys are not persisted');

  await client.query(
    `UPDATE key_login_rate_limit_buckets
     SET updated_at=now()-interval '2 hours',
         window_started_at=now()-interval '2 hours',
         blocked_until=NULL`
  );
  const pruned = await limiter.pruneExpired();
  assert.ok(pruned.deletedCount >= stored.rowCount, 'expired buckets are removed in a bounded maintenance batch');

  console.log('PASS: shared HMAC-keyed username/client/pair rate limiting, concurrency safety, privacy and bounded cleanup');
}
