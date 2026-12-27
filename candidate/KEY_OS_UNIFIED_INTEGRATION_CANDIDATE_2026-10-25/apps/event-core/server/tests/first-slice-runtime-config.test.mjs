import test from 'node:test';
import assert from 'node:assert/strict';
import { readFirstSliceRuntimeConfig, readLoginRateLimitPolicy, resolveSocketClientKey } from '../src/first-slice-runtime-config.mjs';

const validEnv = () => ({
  KEY_OS_ALLOWED_ORIGINS: 'https://crm.example.test',
  KEY_OS_ARGON2_MEMORY_COST_KIB: '65536',
  KEY_OS_ARGON2_TIME_COST: '3',
  KEY_OS_ARGON2_PARALLELISM: '2',
  KEY_OS_ARGON2_HASH_LENGTH: '32',
  KEY_OS_ARGON2_SALT_LENGTH: '16',
  KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET: 'test-secret-with-more-than-thirty-two-bytes',
  KEY_OS_LOGIN_RATE_WINDOW_SECONDS: '60',
  KEY_OS_LOGIN_RATE_MAX_ATTEMPTS: '5',
  KEY_OS_LOGIN_RATE_BLOCK_SECONDS: '300',
  KEY_OS_LOGIN_RATE_RETENTION_SECONDS: '3600',
  KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE: '500',
  KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS: '1800',
  KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS: '28800',
  KEY_OS_LOGIN_MAX_BODY_BYTES: '4096',
});

test('login rate-limit policy parser accepts only its six required settings and applies no defaults', () => {
  const env = {
    KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET: 'test-secret-with-more-than-thirty-two-bytes',
    KEY_OS_LOGIN_RATE_WINDOW_SECONDS: '60',
    KEY_OS_LOGIN_RATE_MAX_ATTEMPTS: '5',
    KEY_OS_LOGIN_RATE_BLOCK_SECONDS: '300',
    KEY_OS_LOGIN_RATE_RETENTION_SECONDS: '3600',
    KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE: '500'
  };
  assert.deepEqual(readLoginRateLimitPolicy(env), {
    hmacSecret: env.KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET,
    windowSeconds: 60,
    maxAttempts: 5,
    blockSeconds: 300,
    retentionSeconds: 3600,
    pruneBatchSize: 500
  });
  assert.throws(() => readLoginRateLimitPolicy({ ...env, KEY_OS_LOGIN_RATE_RETENTION_SECONDS: '360' }),
    /KEY_OS_LOGIN_RATE_RETENTION_SECONDS/);
  assert.throws(() => readLoginRateLimitPolicy({ ...env, KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET: 'short' }),
    /KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET/);
  assert.throws(() => readLoginRateLimitPolicy({}), /missing_required_runtime_config/);
});

test('first-slice runtime config requires explicit security policy and applies no defaults', () => {
  assert.throws(() => readFirstSliceRuntimeConfig({}), /missing_required_runtime_config/);
  const config = readFirstSliceRuntimeConfig(validEnv());
  assert.deepEqual(config.argon2Parameters, {
    memoryCostKiB: 65536, timeCost: 3, parallelism: 2, hashLength: 32, saltLength: 16
  });
  assert.deepEqual(config.sessionPolicy, {
    idleTimeoutSeconds: 1800, absoluteLifetimeSeconds: 28800
  });
  assert.equal(config.maxLoginBodyBytes, 4096);
  assert.deepEqual(config.allowedOrigins, ['https://crm.example.test']);
});

test('first-slice runtime config rejects weak secrets, invalid origins and unsafe numbers', () => {
  const shortSecret = validEnv();
  shortSecret.KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET = 'too-short';
  assert.throws(() => readFirstSliceRuntimeConfig(shortSecret), /KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET/);

  const invalidOrigin = validEnv();
  invalidOrigin.KEY_OS_ALLOWED_ORIGINS = 'http://crm.example.test';
  assert.throws(() => readFirstSliceRuntimeConfig(invalidOrigin), /KEY_OS_ALLOWED_ORIGINS/);

  const duplicateOrigin = validEnv();
  duplicateOrigin.KEY_OS_ALLOWED_ORIGINS = 'https://crm.example.test,https://crm.example.test';
  assert.throws(() => readFirstSliceRuntimeConfig(duplicateOrigin), /KEY_OS_ALLOWED_ORIGINS/);

  const invalidNumber = validEnv();
  invalidNumber.KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS = '0';
  assert.throws(() => readFirstSliceRuntimeConfig(invalidNumber), /SESSION_IDLE_TIMEOUT_SECONDS/);

  const excessiveMemory = validEnv();
  excessiveMemory.KEY_OS_ARGON2_MEMORY_COST_KIB = '1048577';
  assert.throws(() => readFirstSliceRuntimeConfig(excessiveMemory), /KEY_OS_ARGON2_MEMORY_COST_KIB/);

  const excessiveTime = validEnv();
  excessiveTime.KEY_OS_ARGON2_TIME_COST = '11';
  assert.throws(() => readFirstSliceRuntimeConfig(excessiveTime), /KEY_OS_ARGON2_TIME_COST/);

  const excessiveParallelism = validEnv();
  excessiveParallelism.KEY_OS_ARGON2_PARALLELISM = '17';
  assert.throws(() => readFirstSliceRuntimeConfig(excessiveParallelism), /KEY_OS_ARGON2_PARALLELISM/);

  const invalidMemoryRatio = validEnv();
  invalidMemoryRatio.KEY_OS_ARGON2_MEMORY_COST_KIB = '8';
  invalidMemoryRatio.KEY_OS_ARGON2_PARALLELISM = '2';
  assert.throws(() => readFirstSliceRuntimeConfig(invalidMemoryRatio), /KEY_OS_ARGON2_MEMORY_COST_KIB/);

  const invalidRateRetention = validEnv();
  invalidRateRetention.KEY_OS_LOGIN_RATE_RETENTION_SECONDS = '360';
  assert.throws(() => readFirstSliceRuntimeConfig(invalidRateRetention), /KEY_OS_LOGIN_RATE_RETENTION_SECONDS/);

  const invalidSessionOrder = validEnv();
  invalidSessionOrder.KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS = '3600';
  invalidSessionOrder.KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS = '1800';
  assert.throws(() => readFirstSliceRuntimeConfig(invalidSessionOrder), /KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS/);
});

test('trusted login client key uses socket peer address and ignores forwarding headers', async () => {
  assert.equal(await resolveSocketClientKey({
    remoteAddress: '127.0.0.1',
    headers: { 'x-forwarded-for': '203.0.113.99' }
  }), '127.0.0.1');
  await assert.rejects(resolveSocketClientKey({
    headers: { 'x-forwarded-for': '203.0.113.99' }
  }), /trusted_socket_peer_address_required/);
});
