import { Pool } from 'pg';
import { readLoginRateLimitPolicy } from '../src/first-slice-runtime-config.mjs';
import { createPostgresLoginRateLimiter } from '../src/login-rate-limiter.mjs';

function safeErrorCode(error) {
  const candidate = typeof error?.message === 'string' ? error.message : '';
  return /^[A-Za-z0-9_:.-]{1,120}$/.test(candidate)
    ? candidate
    : 'login_rate_limit_cleanup_failed';
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (typeof connectionString !== 'string' || !connectionString.trim()) {
    throw new Error('database_url_required');
  }

  const rateLimitPolicy = readLoginRateLimitPolicy(process.env);
  const pool = new Pool({
    connectionString,
    ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: true },
    max: 1,
    application_name: 'key-os-login-rate-limit-cleanup'
  });

  try {
    const limiter = createPostgresLoginRateLimiter({ pool, ...rateLimitPolicy });
    const result = await limiter.pruneExpired();
    process.stdout.write(JSON.stringify({
      event: 'login_rate_limit_cleanup_completed',
      deletedCount: result.deletedCount
    }) + '\n');
  } finally {
    await pool.end();
  }
}

main().catch(error => {
  process.stderr.write(JSON.stringify({
    event: 'login_rate_limit_cleanup_failed',
    errorCode: safeErrorCode(error)
  }) + '\n');
  process.exitCode = 1;
});
