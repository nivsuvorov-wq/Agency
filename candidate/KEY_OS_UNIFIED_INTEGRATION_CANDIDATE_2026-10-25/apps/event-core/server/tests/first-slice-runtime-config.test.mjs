import test from 'node:test';
import assert from 'node:assert/strict';
import { readFirstSliceRuntimeConfig, resolveSocketClientKey, createBffClientKeyResolver } from '../src/first-slice-runtime-config.mjs';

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

test('BFF client identity signature is accepted only from loopback and is request-bound', async () => {
  const { createHmac } = await import('node:crypto');
  const secret = 'bff-client-identity-test-secret-at-least-32-bytes';
  const now = 1766865600000;
  const timestamp = String(Math.floor(now / 1000));
  const request = {
    remoteAddress: '127.0.0.1',
    method: 'POST',
    url: '/api/auth/login',
    headers: { 'x-key-os-client-address': '203.0.113.9', 'x-key-os-client-timestamp': timestamp }
  };
  const canonical = ['key-os-client-identity-v1', timestamp, 'POST', request.url, '203.0.113.9'].join('\n');
  request.headers['x-key-os-client-signature'] = createHmac('sha256', secret).update(canonical).digest('hex');
  const resolve = createBffClientKeyResolver({ secret, now: () => now });
  assert.equal(await resolve(request), '203.0.113.9');
  await assert.rejects(resolve({ ...request, remoteAddress: '198.51.100.10' }), /peer_rejected/);
  await assert.rejects(resolve({ ...request, url: '/api/auth/employees' }), /signature_invalid/);
  await assert.rejects(resolve({ ...request, headers: { ...request.headers, 'x-key-os-client-timestamp': String(Number(timestamp) - 60) } }), /expired/);
});

test('partial or unsigned client identity metadata cannot override the socket peer', async () => {
  const resolve = createBffClientKeyResolver({ secret: 'bff-client-identity-test-secret-at-least-32-bytes' });
  await assert.rejects(resolve({
    remoteAddress: '127.0.0.1',
    method: 'POST',
    url: '/api/auth/login',
    headers: { 'x-key-os-client-address': '203.0.113.9' }
  }), /invalid/);
  assert.equal(await resolve({ remoteAddress: '127.0.0.1', headers: {} }), '127.0.0.1');
});

test('when BFF identity is configured, unsigned requests are accepted only from loopback', async () => {
  const resolve = createBffClientKeyResolver({
    secret: 'bff-client-identity-test-secret-at-least-32-bytes'
  });
  assert.equal(await resolve({ remoteAddress: '127.0.0.1', headers: {} }), '127.0.0.1');
  await assert.rejects(resolve({ remoteAddress: '198.51.100.10', headers: {} }), /peer_rejected/);
});
