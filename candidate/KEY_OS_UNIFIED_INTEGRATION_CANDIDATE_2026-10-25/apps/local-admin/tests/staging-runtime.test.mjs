import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStagingEnvironments,
  parseAllowedEmails,
  resolveQuickTunnelOrigin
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

test('runtime environments are exact-origin bound, loopback-only and least-privilege', () => {
  const origin = 'https://new-staging.trycloudflare.com';
  const env = validEnv();
  env.NODE_ENV = 'development';
  env.RAILWAY_API_TOKEN = 'railway-platform-secret';
  env.UNRELATED_PROJECT_SECRET = 'must-not-cross-process-boundary';
  env.OPENAI_API_KEY = 'voice-provider-secret';
  env.VOICE_API_TOKEN = 'voice-service-secret';
  env.VOICE_TRUST_PROXY_AUTH = 'false';
  env.VOICE_TRANSCRIPTION_MODEL = 'gpt-transcribe';
  const { eventCore, localAdmin } = buildStagingEnvironments(env, origin);
  assert.equal(eventCore.NODE_ENV, 'production');
  assert.equal(localAdmin.NODE_ENV, 'production');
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
  assert.equal(eventCore.KEY_STAGING_DATA_CLASSIFICATION, undefined);
  assert.equal(eventCore.KEY_STAGING_DATABASE_NAME, undefined);
  assert.equal(eventCore.KEY_LOCAL_ADMIN_PUBLIC_ORIGIN, undefined);
  assert.equal(eventCore.RAILWAY_API_TOKEN, undefined);
  assert.equal(eventCore.UNRELATED_PROJECT_SECRET, undefined);
  assert.equal(eventCore.OPENAI_API_KEY, undefined, 'unapproved external voice processing must remain disabled in staging');
  assert.equal(eventCore.VOICE_API_TOKEN, undefined);
  assert.equal(eventCore.VOICE_TRUST_PROXY_AUTH, undefined);
  assert.equal(eventCore.VOICE_TRANSCRIPTION_MODEL, undefined);
  assert.equal(eventCore.DATABASE_URL, env.DATABASE_URL);
  assert.equal(eventCore.FORM_WEBHOOK_SECRET, env.FORM_WEBHOOK_SECRET);
  assert.equal(eventCore.INTERNAL_API_TOKEN, env.INTERNAL_API_TOKEN);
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
  for (const sslOption of [
    'sslmode=no-verify', 'sslmode=disable', 'sslmode=require', 'sslmode=verify-full',
    'ssl=false', 'ssl=0', 'sslcert=%2Ftmp%2Fclient.crt', 'sslkey=%2Ftmp%2Fclient.key',
    'sslrootcert=%2Ftmp%2Fca.crt', 'sslpassword=secret', 'sslnegotiation=direct'
  ]) {
    const urlOverride = validEnv();
    urlOverride.DATABASE_URL += '?' + sslOption;
    assert.throws(() => buildStagingEnvironments(urlOverride, origin), /staging_database_ssl_connection_string_overrides_not_allowed/, sslOption);
  }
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
