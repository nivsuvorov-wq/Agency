import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStagingEnvironments,
  parseAllowedEmails,
  resolveQuickTunnelOrigin,
  waitForStagingReadiness
} from '../deploy/staging/staging-runtime.mjs';

const secret = 's'.repeat(48);
const validEnv = () => ({
  KEY_STAGING_DATA_CLASSIFICATION: 'synthetic',
  DATABASE_URL: 'postgresql://staging:secret@postgres.railway.internal:5432/keyos_staging',
  KEY_STAGING_DATABASE_NAME: 'keyos_staging',
  KEY_STAGING_ALLOWED_EMAILS: 'agent@example.com',
  FORM_WEBHOOK_SECRET: 'f'.repeat(40),
  INTERNAL_API_TOKEN: 'i'.repeat(40),
  KEY_OS_BFF_CLIENT_IDENTITY_SECRET: secret,
  KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET: secret,
  KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET: 'h'.repeat(48),
  KEY_OS_ARGON2_MEMORY_COST_KIB: '65536',
  KEY_OS_ARGON2_TIME_COST: '3',
  KEY_OS_ARGON2_PARALLELISM: '2',
  KEY_OS_ARGON2_HASH_LENGTH: '32',
  KEY_OS_ARGON2_SALT_LENGTH: '16',
  KEY_OS_LOGIN_RATE_WINDOW_SECONDS: '60',
  KEY_OS_LOGIN_RATE_MAX_ATTEMPTS: '5',
  KEY_OS_LOGIN_RATE_BLOCK_SECONDS: '300',
  KEY_OS_LOGIN_RATE_RETENTION_SECONDS: '3600',
  KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE: '500',
  KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS: '1800',
  KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS: '28800',
  KEY_OS_LOGIN_MAX_BODY_BYTES: '4096'
});

test('email allowlist requires exact valid addresses and rejects wildcard domains', () => {
  assert.deepEqual(parseAllowedEmails('Agent@example.com, owner+staging@example.org'), [
    'agent@example.com', 'owner+staging@example.org'
  ]);
  assert.throws(() => parseAllowedEmails(''), /staging_email_allowlist_required/);
  assert.throws(() => parseAllowedEmails('*@example.com'), /staging_email_allowlist_invalid/);
  assert.throws(() => parseAllowedEmails('agent@example.com,agent@example.com'), /staging_email_allowlist_duplicate/);
  assert.throws(() => parseAllowedEmails('agent@example.com,not-an-email'), /staging_email_allowlist_invalid/);
});

test('quick tunnel origin parser accepts one generated HTTPS trycloudflare origin only', () => {
  assert.equal(
    resolveQuickTunnelOrigin('INF Your quick Tunnel has been created! Visit it at https://quiet-sample.trycloudflare.com'),
    'https://quiet-sample.trycloudflare.com'
  );
  assert.throws(() => resolveQuickTunnelOrigin('tunnel ready'), /quick_tunnel_origin_missing/);
  assert.throws(() => resolveQuickTunnelOrigin('https://one.trycloudflare.com https://two.trycloudflare.com'), /quick_tunnel_origin_ambiguous/);
  assert.throws(() => resolveQuickTunnelOrigin('https://example.com'), /quick_tunnel_origin_missing/);
});

test('runtime environments are exact-origin bound and keep both app processes loopback-only', () => {
  const origin = 'https://new-staging.trycloudflare.com';
  const { eventCore, localAdmin } = buildStagingEnvironments(validEnv(), origin);
  assert.equal(eventCore.HOST, '127.0.0.1');
  assert.equal(eventCore.PORT, '8787');
  assert.equal(eventCore.KEY_OS_ALLOWED_ORIGINS, origin);
  assert.equal(localAdmin.HOST, '127.0.0.1');
  assert.equal(localAdmin.PORT, '4173');
  assert.equal(localAdmin.KEY_LOCAL_ADMIN_PUBLIC_ORIGIN, origin);
  assert.equal(localAdmin.KEY_EVENT_CORE_ORIGIN, origin);
  assert.equal(localAdmin.KEY_LOCAL_ADMIN_TRUSTED_PROXY_CIDRS, '127.0.0.1/32');
  assert.equal(localAdmin.KEY_EVENT_CORE_URL, 'http://127.0.0.1:8787');
  assert.equal(localAdmin.DATABASE_URL, undefined);
  assert.equal(localAdmin.INTERNAL_API_TOKEN, undefined);
  assert.equal(localAdmin.KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET, undefined);
  assert.equal(localAdmin.KEY_STAGING_ALLOWED_EMAILS, undefined);
  assert.equal(eventCore.KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET, undefined);
  assert.equal(eventCore.KEY_STAGING_ALLOWED_EMAILS, undefined);
});

test('runtime fails closed for non-synthetic data, public database, mismatched secrets and stale origins', () => {
  const origin = 'https://new-staging.trycloudflare.com';
  const wrongData = validEnv(); wrongData.KEY_STAGING_DATA_CLASSIFICATION = 'production';
  assert.throws(() => buildStagingEnvironments(wrongData, origin), /staging_synthetic_data_only/);
  const publicDb = validEnv(); publicDb.DATABASE_URL = 'postgresql://user:secret@db.example.com:5432/keyos';
  assert.throws(() => buildStagingEnvironments(publicDb, origin), /staging_database_must_be_named_synthetic_and_use_railway_private_network/);
  const mismatch = validEnv(); mismatch.KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET = 'x'.repeat(48);
  assert.throws(() => buildStagingEnvironments(mismatch, origin), /staging_bff_identity_secrets_must_match_and_be_32_bytes/);
  const sslDisabled = validEnv(); sslDisabled.PGSSL = 'disable';
  assert.throws(() => buildStagingEnvironments(sslDisabled, origin), /staging_database_must_be_named_synthetic_and_use_railway_private_network/);
  const sslModeDisabled = validEnv(); sslModeDisabled.PGSSLMODE = 'disable';
  assert.throws(() => buildStagingEnvironments(sslModeDisabled, origin), /staging_database_must_be_named_synthetic_and_use_railway_private_network/);
  const dbNameMismatch = validEnv(); dbNameMismatch.KEY_STAGING_DATABASE_NAME = 'keyos_production';
  assert.throws(() => buildStagingEnvironments(dbNameMismatch, origin), /staging_database_must_be_named_synthetic_and_use_railway_private_network/);
  const misleadingStagingName = validEnv();
  misleadingStagingName.DATABASE_URL = 'postgresql://staging:secret@postgres.railway.internal:5432/keyos_production_staging';
  misleadingStagingName.KEY_STAGING_DATABASE_NAME = 'keyos_production_staging';
  assert.throws(() => buildStagingEnvironments(misleadingStagingName, origin), /staging_database_must_be_named_synthetic_and_use_railway_private_network/);
  const staleOrigin = validEnv(); staleOrigin.KEY_LOCAL_ADMIN_PUBLIC_ORIGIN = 'https://old.trycloudflare.com';
  assert.throws(() => buildStagingEnvironments(staleOrigin, origin), /staging_config_mismatch/);
  const missingPolicy = validEnv(); delete missingPolicy.KEY_OS_ARGON2_TIME_COST;
  assert.throws(() => buildStagingEnvironments(missingPolicy, origin), /missing_required_runtime_config:KEY_OS_ARGON2_TIME_COST/);
});


test('staging readiness requires a database-backed Event Core session lookup through the BFF', async () => {
  const calls = [];
  const responses = [
    { statusCode: 200, body: { authProxyEnabled: true, mode: 'EVENT_CORE_AUTH' } },
    { statusCode: 503, body: { error: 'authentication_temporarily_unavailable' } },
    { statusCode: 200, body: { authProxyEnabled: true, mode: 'EVENT_CORE_AUTH' } },
    { statusCode: 401, body: { error: 'unauthorized' } }
  ];
  let now = 0;
  await waitForStagingReadiness({
    origin: 'https://staging-test.trycloudflare.com',
    requestImpl: async request => {
      calls.push(request);
      return responses.shift();
    },
    timeoutMs: 1000,
    retryIntervalMs: 10,
    nowImpl: () => now,
    delayImpl: async ms => { now += ms; }
  });
  assert.deepEqual(calls.map(call => call.path), [
    '/api/runtime', '/api/crm/me', '/api/runtime', '/api/crm/me'
  ]);
  assert.equal(calls[1].headers.cookie, '__Host-key_os_session=' + 'A'.repeat(43));
  assert.equal(calls[1].timeoutMs, 5000);
});

test('staging readiness rejects a config-only proxy response and non-authenticated database probe responses', async () => {
  let now = 0;
  const calls = [];
  await assert.rejects(waitForStagingReadiness({
    origin: 'https://staging-test.trycloudflare.com',
    requestImpl: async request => {
      calls.push(request);
      if (request.path === '/api/runtime') {
        return { statusCode: 200, body: { authProxyEnabled: true, mode: 'EVENT_CORE_AUTH' } };
      }
      return { statusCode: 400, body: { error: 'invalid_request' } };
    },
    timeoutMs: 1000,
    retryIntervalMs: 1000,
    nowImpl: () => now,
    delayImpl: async ms => { now += ms; }
  }), /staging_event_core_database_not_ready/);
  assert.deepEqual(calls.map(call => call.path), ['/api/runtime', '/api/crm/me']);
});

test('staging readiness does not probe Event Core when the Local Admin auth proxy is not ready', async () => {
  let now = 0;
  const calls = [];
  await assert.rejects(waitForStagingReadiness({
    origin: 'https://staging-test.trycloudflare.com',
    requestImpl: async request => {
      calls.push(request);
      return { statusCode: 200, body: { authProxyEnabled: false, mode: 'LOCAL_DEMO' } };
    },
    timeoutMs: 1000,
    retryIntervalMs: 1000,
    nowImpl: () => now,
    delayImpl: async ms => { now += ms; }
  }), /staging_event_core_database_not_ready/);
  assert.deepEqual(calls.map(call => call.path), ['/api/runtime']);
});
