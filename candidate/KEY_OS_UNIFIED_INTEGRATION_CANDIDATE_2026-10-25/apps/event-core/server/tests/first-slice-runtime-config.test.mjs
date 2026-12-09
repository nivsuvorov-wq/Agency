import test from 'node:test';
import assert from 'node:assert/strict';
import { readFirstSliceRuntimeConfig, resolveSocketClientKey } from '../src/first-slice-runtime-config.mjs';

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
  KEY_OS_AUTH_CHALLENGE_TTL_SECONDS: '300',
  KEY_OS_MFA_ENCRYPTION_KEY_ID: 'test-key-v1',
  KEY_OS_MFA_ENCRYPTION_KEY_BASE64: 'A'.repeat(43) + '=',
  KEY_OS_MFA_ISSUER: 'KEY Agency',
  KEY_OS_TOTP_ALGORITHM: 'sha1',
  KEY_OS_TOTP_DIGITS: '6',
  KEY_OS_TOTP_PERIOD_SECONDS: '30',
  KEY_OS_TOTP_WINDOW: '1',
  KEY_OS_MFA_ENROLLMENT_TTL_SECONDS: '300',
  KEY_OS_MFA_CHALLENGE_MAX_ATTEMPTS: '5'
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
  assert.equal(config.mfaEncryptionKey.length, 32);
  assert.equal(config.mfaEncryptionKeyId, 'test-key-v1');
  assert.deepEqual(config.totpOptions, { algorithm: 'sha1', digits: 6, periodSeconds: 30, window: 1 });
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
