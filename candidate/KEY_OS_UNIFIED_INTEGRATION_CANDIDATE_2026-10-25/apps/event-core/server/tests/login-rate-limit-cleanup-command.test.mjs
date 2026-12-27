import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(new URL('../scripts/cleanup-login-rate-limit-buckets.mjs', import.meta.url));

function run(env) {
  return spawnSync(process.execPath, [scriptPath], { env, encoding: 'utf8' });
}

test('rate-limit cleanup command fails closed when DATABASE_URL is absent', () => {
  const result = run({ ...process.env, DATABASE_URL: '' });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.deepEqual(JSON.parse(result.stderr), {
    event: 'login_rate_limit_cleanup_failed',
    errorCode: 'database_url_required'
  });
});

test('rate-limit cleanup command validates policy before opening a database connection', () => {
  const env = {
    ...process.env,
    DATABASE_URL: 'postgres://not-used.invalid/key_os',
    KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET: '',
    KEY_OS_LOGIN_RATE_WINDOW_SECONDS: '',
    KEY_OS_LOGIN_RATE_MAX_ATTEMPTS: '',
    KEY_OS_LOGIN_RATE_BLOCK_SECONDS: '',
    KEY_OS_LOGIN_RATE_RETENTION_SECONDS: '',
    KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE: ''
  };
  const result = run(env);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.deepEqual(JSON.parse(result.stderr), {
    event: 'login_rate_limit_cleanup_failed',
    errorCode: 'missing_required_runtime_config:KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET'
  });
});
