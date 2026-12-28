import { readFirstSliceRuntimeConfig } from '../../../event-core/server/src/first-slice-runtime-config.mjs';

const EMAIL_PATTERN = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i;
const LOOPBACK_EVENT_CORE_URL = 'http://127.0.0.1:8787';
const TRUSTED_CADDY_CIDR = '127.0.0.1/32';
const STAGING_DATABASE_NAME = 'keyos_staging';
const DATABASE_SSL_URL_OPTIONS = new Set([
  'ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'sslpassword', 'sslnegotiation'
]);

export function parseAllowedEmails(value) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError('staging_email_allowlist_required');
  const emails = value.split(',').map(item => item.trim().toLowerCase());
  if (!emails.length || emails.length > 50 || emails.some(email => !email || email.includes('*') || !EMAIL_PATTERN.test(email))) {
    throw new TypeError('staging_email_allowlist_invalid');
  }
  if (new Set(emails).size !== emails.length) throw new TypeError('staging_email_allowlist_duplicate');
  return emails;
}

export function resolveQuickTunnelOrigin(logText) {
  if (typeof logText !== 'string') throw new TypeError('quick_tunnel_log_required');
  const candidates = [...logText.matchAll(/https:\/\/([a-z0-9-]+\.trycloudflare\.com)(?=[:/\s]|$)/gi)]
    .map(match => 'https://' + match[1].toLowerCase());
  const unique = [...new Set(candidates)];
  if (unique.length !== 1) throw new TypeError(unique.length ? 'quick_tunnel_origin_ambiguous' : 'quick_tunnel_origin_missing');
  const parsed = new URL(unique[0]);
  if (parsed.protocol !== 'https:' || parsed.hostname !== parsed.hostname.toLowerCase() ||
      !parsed.hostname.endsWith('.trycloudflare.com') || parsed.pathname !== '/' ||
      parsed.search || parsed.hash || parsed.username || parsed.password) {
    throw new TypeError('quick_tunnel_origin_invalid');
  }
  return parsed.origin;
}

function required(env, key) {
  const value = env[key];
  if (typeof value !== 'string' || !value.trim()) throw new TypeError('staging_config_required:' + key);
  return value;
}

function requireExactOrUnset(env, key, expected) {
  if (env[key] !== undefined && env[key] !== expected) throw new TypeError('staging_config_mismatch:' + key);
}

export function buildStagingEnvironments(env, origin) {
  if (!env || typeof env !== 'object') throw new TypeError('staging_environment_required');
  const parsedOrigin = new URL(origin);
  if (parsedOrigin.protocol !== 'https:' || parsedOrigin.origin !== origin ||
      !parsedOrigin.hostname.endsWith('.trycloudflare.com') || parsedOrigin.pathname !== '/' ||
      parsedOrigin.search || parsedOrigin.hash || parsedOrigin.username || parsedOrigin.password) {
    throw new TypeError('staging_public_origin_invalid');
  }
  if (required(env, 'KEY_STAGING_DATA_CLASSIFICATION') !== 'synthetic') {
    throw new TypeError('staging_synthetic_data_only');
  }
  const databaseUrl = required(env, 'DATABASE_URL');
  let database;
  try { database = new URL(databaseUrl); } catch { throw new TypeError('staging_database_url_invalid'); }
  const databaseName = decodeURIComponent(database.pathname.startsWith('/') ? database.pathname.slice(1) : '');
  const declaredDatabaseName = required(env, 'KEY_STAGING_DATABASE_NAME');
  const hasDatabaseSslUrlOverride = [...database.searchParams.keys()]
    .some(key => DATABASE_SSL_URL_OPTIONS.has(key.toLowerCase()));
  if (hasDatabaseSslUrlOverride) {
    throw new TypeError('staging_database_ssl_connection_string_overrides_not_allowed');
  }
  if (!['postgres:', 'postgresql:'].includes(database.protocol) ||
      !database.hostname.endsWith('.railway.internal') || !databaseName ||
      databaseName !== declaredDatabaseName || databaseName !== STAGING_DATABASE_NAME ||
      env.PGSSL?.toLowerCase() === 'disable' || env.PGSSLMODE?.toLowerCase() === 'disable' ||
      database.searchParams.get('sslmode')?.toLowerCase() === 'disable') {
    throw new TypeError('staging_database_must_be_named_synthetic_and_use_railway_private_network');
  }

  required(env, 'FORM_WEBHOOK_SECRET');
  required(env, 'INTERNAL_API_TOKEN');
  const bffSecret = required(env, 'KEY_OS_BFF_CLIENT_IDENTITY_SECRET');
  const localAdminSecret = required(env, 'KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET');
  if (Buffer.byteLength(bffSecret, 'utf8') < 32 || bffSecret !== localAdminSecret) {
    throw new TypeError('staging_bff_identity_secrets_must_match_and_be_32_bytes');
  }

  requireExactOrUnset(env, 'KEY_EVENT_CORE_URL', LOOPBACK_EVENT_CORE_URL);
  requireExactOrUnset(env, 'KEY_EVENT_CORE_ORIGIN', origin);
  requireExactOrUnset(env, 'KEY_LOCAL_ADMIN_PUBLIC_ORIGIN', origin);
  requireExactOrUnset(env, 'KEY_LOCAL_ADMIN_TRUSTED_PROXY_CIDRS', TRUSTED_CADDY_CIDR);
  requireExactOrUnset(env, 'KEY_OS_ALLOWED_ORIGINS', origin);

  // Pass only the variables consumed by the mounted Event Core server. Railway
  // platform metadata and unrelated project secrets must not cross this process boundary.
  const eventCoreKeys = [
    'DATABASE_URL', 'FORM_WEBHOOK_SECRET', 'INTERNAL_API_TOKEN', 'FORM_PROVIDER_ID', 'PGSSL',
    'KEY_OS_ARGON2_MEMORY_COST_KIB', 'KEY_OS_ARGON2_TIME_COST', 'KEY_OS_ARGON2_PARALLELISM',
    'KEY_OS_ARGON2_HASH_LENGTH', 'KEY_OS_ARGON2_SALT_LENGTH', 'KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET',
    'KEY_OS_LOGIN_RATE_WINDOW_SECONDS', 'KEY_OS_LOGIN_RATE_MAX_ATTEMPTS', 'KEY_OS_LOGIN_RATE_BLOCK_SECONDS',
    'KEY_OS_LOGIN_RATE_RETENTION_SECONDS', 'KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE',
    'KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS', 'KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS',
    'KEY_OS_LOGIN_MAX_BODY_BYTES'
  ];
  const eventCore = Object.fromEntries(eventCoreKeys
    .filter(key => typeof env[key] === 'string')
    .map(key => [key, env[key]]));
  Object.assign(eventCore, {
    NODE_ENV: 'production',
    HOST: '127.0.0.1',
    PORT: '8787',
    KEY_OS_ALLOWED_ORIGINS: origin,
    KEY_OS_BFF_CLIENT_IDENTITY_SECRET: bffSecret
  });
  const localAdmin = {
    NODE_ENV: 'production',
    HOST: '127.0.0.1',
    PORT: '4173',
    KEY_EVENT_CORE_URL: LOOPBACK_EVENT_CORE_URL,
    KEY_EVENT_CORE_ORIGIN: origin,
    KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET: localAdminSecret,
    KEY_LOCAL_ADMIN_PUBLIC_ORIGIN: origin,
    KEY_LOCAL_ADMIN_TRUSTED_PROXY_CIDRS: TRUSTED_CADDY_CIDR
  };
  readFirstSliceRuntimeConfig(eventCore);
  return { eventCore, localAdmin };
}
