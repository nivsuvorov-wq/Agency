import { createHmac } from 'node:crypto';

const USERNAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/;

function positiveInteger(value, field, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < 1 || value > max) {
    throw new TypeError('invalid_login_rate_limit_' + field);
  }
  return value;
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
 * PostgreSQL-backed fixed-window login limiter.
 *
 * Three HMAC-keyed buckets are consumed atomically per attempt:
 * - normalized username (protects one account across clients),
 * - trusted client key (protects the service from one source),
 * - username/client pair (limits concentrated retries).
 *
 * All thresholds are required configuration. No default policy is invented here.
 * The host must derive clientKey from the trusted socket/proxy boundary, never from
 * an untrusted request header. Call pruneExpired() from a controlled maintenance job.
 */
export function createPostgresLoginRateLimiter({
  pool,
  hmacSecret,
  windowSeconds,
  maxAttempts,
  blockSeconds,
  retentionSeconds,
  pruneBatchSize
} = {}) {
  if (!pool || typeof pool.connect !== 'function' || typeof pool.query !== 'function') {
    throw new TypeError('transaction_capable_postgres_pool_required');
  }
  if (!(typeof hmacSecret === 'string' || Buffer.isBuffer(hmacSecret)) ||
      Buffer.byteLength(hmacSecret) < 32) {
    throw new TypeError('login_rate_limit_hmac_secret_min_32_bytes_required');
  }

  const window = positiveInteger(windowSeconds, 'window_seconds');
  const attemptsLimit = positiveInteger(maxAttempts, 'max_attempts');
  const block = positiveInteger(blockSeconds, 'block_seconds');
  const retention = positiveInteger(retentionSeconds, 'retention_seconds');
  const batch = positiveInteger(pruneBatchSize, 'prune_batch_size', 10000);
  if (retention <= window + block) {
    throw new TypeError('login_rate_limit_retention_must_exceed_window_plus_block');
  }

  const secret = Buffer.isBuffer(hmacSecret) ? Buffer.from(hmacSecret) : Buffer.from(hmacSecret, 'utf8');
  const bucketHash = (kind, value) => createHmac('sha256', secret)
    .update(kind, 'utf8').update('\0').update(value, 'utf8').digest('hex');

  return Object.freeze({
    async consume(command = {}) {
      const username = command.username;
      const clientKey = command.clientKey;
      if (typeof username !== 'string' || !USERNAME.test(username) ||
          typeof clientKey !== 'string' || !clientKey.trim() || clientKey.length > 200) {
        throw new TypeError('invalid_login_rate_limit_subject');
      }
      const normalizedUsername = username.toLowerCase();
      const keys = [
        bucketHash('username', normalizedUsername),
        bucketHash('client', clientKey),
        bucketHash('pair', normalizedUsername + '\0' + clientKey)
      ].sort();

      return withTransaction(pool, async client => {
        let allowed = true;
        for (const key of keys) {
          const result = await client.query(
            `INSERT INTO key_login_rate_limit_buckets
               (bucket_hash, window_started_at, attempts, blocked_until, updated_at)
             VALUES ($1, now(), 1, NULL, now())
             ON CONFLICT (bucket_hash) DO UPDATE
             SET window_started_at = CASE
                   WHEN key_login_rate_limit_buckets.blocked_until > now()
                     THEN key_login_rate_limit_buckets.window_started_at
                   WHEN key_login_rate_limit_buckets.window_started_at
                        + make_interval(secs => $2) <= now()
                        OR (key_login_rate_limit_buckets.blocked_until IS NOT NULL
                            AND key_login_rate_limit_buckets.blocked_until <= now())
                     THEN now()
                   ELSE key_login_rate_limit_buckets.window_started_at
                 END,
                 attempts = CASE
                   WHEN key_login_rate_limit_buckets.blocked_until > now()
                     THEN key_login_rate_limit_buckets.attempts
                   WHEN key_login_rate_limit_buckets.window_started_at
                        + make_interval(secs => $2) <= now()
                        OR (key_login_rate_limit_buckets.blocked_until IS NOT NULL
                            AND key_login_rate_limit_buckets.blocked_until <= now())
                     THEN 1
                   ELSE key_login_rate_limit_buckets.attempts + 1
                 END,
                 blocked_until = CASE
                   WHEN key_login_rate_limit_buckets.blocked_until > now()
                     THEN key_login_rate_limit_buckets.blocked_until
                   WHEN key_login_rate_limit_buckets.window_started_at
                        + make_interval(secs => $2) <= now()
                        OR (key_login_rate_limit_buckets.blocked_until IS NOT NULL
                            AND key_login_rate_limit_buckets.blocked_until <= now())
                     THEN NULL
                   WHEN key_login_rate_limit_buckets.attempts + 1 > $3
                     THEN now() + make_interval(secs => $4)
                   ELSE NULL
                 END,
                 updated_at = now()
             RETURNING blocked_until`,
            [key, window, attemptsLimit, block]
          );
          if (result.rowCount !== 1) throw new Error('login_rate_limit_write_failed');
          if (result.rows[0].blocked_until != null) allowed = false;
        }
        return allowed;
      });
    },

    async pruneExpired() {
      return withTransaction(pool, async client => {
        const result = await client.query(
          `WITH stale AS (
             SELECT bucket_hash
             FROM key_login_rate_limit_buckets
             WHERE updated_at < now() - make_interval(secs => $1)
               AND (blocked_until IS NULL OR blocked_until <= now())
             ORDER BY updated_at
             LIMIT $2
             FOR UPDATE SKIP LOCKED
           )
           DELETE FROM key_login_rate_limit_buckets AS buckets
           USING stale
           WHERE buckets.bucket_hash = stale.bucket_hash
           RETURNING buckets.bucket_hash`,
          [retention, batch]
        );
        return Object.freeze({ deletedCount: result.rowCount });
      });
    }
  });
}
