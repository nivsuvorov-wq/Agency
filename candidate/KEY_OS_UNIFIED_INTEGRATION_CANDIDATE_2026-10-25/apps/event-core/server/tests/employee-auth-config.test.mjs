import test from 'node:test';
import assert from 'node:assert/strict';
import { readEmployeeAuthConfig } from '../src/employee-auth-config.mjs';

const valid = {
  KEY_OS_AUTH_ENABLED: 'true',
  ARGON2_MEMORY_COST_KIB: '19456',
  ARGON2_TIME_COST: '2',
  ARGON2_PARALLELISM: '1',
  ARGON2_HASH_LENGTH: '32',
  ARGON2_SALT_LENGTH: '16',
  LOGIN_RATE_LIMIT_HMAC_SECRET: '0123456789abcdef0123456789abcdef',
  LOGIN_RATE_LIMIT_WINDOW_SECONDS: '300',
  LOGIN_RATE_LIMIT_MAX_ATTEMPTS: '8',
  LOGIN_RATE_LIMIT_BLOCK_SECONDS: '900',
  LOGIN_RATE_LIMIT_RETENTION_SECONDS: '86400',
  LOGIN_RATE_LIMIT_PRUNE_BATCH_SIZE: '500',
  AUTH_SESSION_IDLE_TIMEOUT_SECONDS: '3600',
  AUTH_SESSION_ABSOLUTE_LIFETIME_SECONDS: '43200',
  AUTH_ALLOWED_ORIGINS: 'https://agency.example',
  AUTH_LOGIN_MAX_BODY_BYTES: '4096',
  AUTH_CREDENTIAL_COMPLETION_MAX_BODY_BYTES: '4096',
  AUTH_CREDENTIAL_TOKEN_TTL_SECONDS: '1800'
};

test('employee auth is disabled by default and requires an explicit opt-in', () => {
  assert.equal(readEmployeeAuthConfig({}), null);
  assert.equal(readEmployeeAuthConfig({ KEY_OS_AUTH_ENABLED: 'false' }), null);
  assert.throws(() => readEmployeeAuthConfig({ KEY_OS_AUTH_ENABLED: 'yes' }), /KEY_OS_AUTH_ENABLED/);
});

test('enabled auth config returns only explicit validated values', () => {
  const config = readEmployeeAuthConfig(valid);
  assert.deepEqual(config.argon2Parameters, {
    memoryCostKiB: 19456, timeCost: 2, parallelism: 1, hashLength: 32, saltLength: 16
  });
  assert.deepEqual(config.rateLimitPolicy, {
    hmacSecret: valid.LOGIN_RATE_LIMIT_HMAC_SECRET,
    windowSeconds: 300, maxAttempts: 8, blockSeconds: 900,
    retentionSeconds: 86400, pruneBatchSize: 500
  });
  assert.deepEqual(config.sessionPolicy, {
    idleTimeoutSeconds: 3600, absoluteLifetimeSeconds: 43200
  });
  assert.deepEqual(config.allowedOrigins, ['https://agency.example']);
  assert.equal(config.maxLoginBodyBytes, 4096);
  assert.equal(config.maxCredentialCompletionBodyBytes, 4096);
  assert.equal(config.credentialTokenTtlSeconds, 1800);
});

test('enabled auth fails closed when any required value is missing', () => {
  const missing = { ...valid };
  delete missing.AUTH_ALLOWED_ORIGINS;
  assert.throws(() => readEmployeeAuthConfig(missing), /AUTH_ALLOWED_ORIGINS/);
});

test('auth config rejects weak secrets, invalid origins and inconsistent limits', () => {
  assert.throws(() => readEmployeeAuthConfig({
    ...valid, LOGIN_RATE_LIMIT_HMAC_SECRET: 'short'
  }), /LOGIN_RATE_LIMIT_HMAC_SECRET/);
  assert.throws(() => readEmployeeAuthConfig({
    ...valid, AUTH_ALLOWED_ORIGINS: 'http://agency.example'
  }), /AUTH_ALLOWED_ORIGINS/);
  assert.throws(() => readEmployeeAuthConfig({
    ...valid, AUTH_SESSION_IDLE_TIMEOUT_SECONDS: '50000'
  }), /AUTH_SESSION_IDLE_TIMEOUT_SECONDS/);
  assert.throws(() => readEmployeeAuthConfig({
    ...valid, LOGIN_RATE_LIMIT_RETENTION_SECONDS: '1000'
  }), /LOGIN_RATE_LIMIT_RETENTION_SECONDS/);
});


test('credential mail relay is optional as a complete unit and partial configuration fails closed', () => {
  assert.equal(readEmployeeAuthConfig(valid).credentialEmailRelay, null);
  const configured = readEmployeeAuthConfig({
    ...valid,
    AUTH_CREDENTIAL_MAIL_RELAY_URL: 'https://mail-relay.example.test/v1/send',
    AUTH_CREDENTIAL_MAIL_RELAY_TOKEN: 'a'.repeat(32),
    AUTH_PUBLIC_APP_ORIGIN: 'https://agency.example'
  });
  assert.deepEqual(configured.credentialEmailRelay, {
    endpoint: 'https://mail-relay.example.test/v1/send',
    bearerToken: 'a'.repeat(32),
    publicAppOrigin: 'https://agency.example'
  });
  assert.throws(() => readEmployeeAuthConfig({
    ...valid,
    AUTH_CREDENTIAL_MAIL_RELAY_URL: 'https://mail-relay.example.test/v1/send'
  }), /AUTH_CREDENTIAL_MAIL_RELAY_TOKEN/);

  assert.throws(() => readEmployeeAuthConfig({
    ...valid,
    AUTH_CREDENTIAL_MAIL_RELAY_URL: 'https://mail-relay.example.test/v1/send',
    AUTH_CREDENTIAL_MAIL_RELAY_TOKEN: 'a'.repeat(32),
    AUTH_PUBLIC_APP_ORIGIN: 'https://wrong-origin.example'
  }), /AUTH_PUBLIC_APP_ORIGIN/);
});
