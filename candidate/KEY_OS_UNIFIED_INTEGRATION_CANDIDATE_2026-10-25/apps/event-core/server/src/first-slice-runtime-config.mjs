const REQUIRED = [
  'KEY_OS_ALLOWED_ORIGINS',
  'KEY_OS_ARGON2_MEMORY_COST_KIB',
  'KEY_OS_ARGON2_TIME_COST',
  'KEY_OS_ARGON2_PARALLELISM',
  'KEY_OS_ARGON2_HASH_LENGTH',
  'KEY_OS_ARGON2_SALT_LENGTH',
  'KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET',
  'KEY_OS_LOGIN_RATE_WINDOW_SECONDS',
  'KEY_OS_LOGIN_RATE_MAX_ATTEMPTS',
  'KEY_OS_LOGIN_RATE_BLOCK_SECONDS',
  'KEY_OS_LOGIN_RATE_RETENTION_SECONDS',
  'KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE',
  'KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS',
  'KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS',
  'KEY_OS_LOGIN_MAX_BODY_BYTES',\n  'KEY_OS_AUTH_CHALLENGE_TTL_SECONDS'
];

function requiredString(env, key) {
  const value = env[key];
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError('missing_required_runtime_config:' + key);
  }
  return value.trim();
}

function positiveInteger(env, key, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  const raw = requiredString(env, key);
  if (!/^[0-9]+$/.test(raw)) throw new TypeError('invalid_runtime_config:' + key);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new TypeError('invalid_runtime_config:' + key);
  }
  return value;
}

/**
 * Reads owner-approved first-slice runtime policy. No security-sensitive
 * operational values are defaulted. Missing or malformed values prevent startup.
 */
export function readFirstSliceRuntimeConfig(env = process.env) {
  if (!env || typeof env !== 'object') throw new TypeError('runtime_environment_required');
  for (const key of REQUIRED) requiredString(env, key);

  const allowedOrigins = requiredString(env, 'KEY_OS_ALLOWED_ORIGINS')
    .split(',')
    .map(value => value.trim());
  if (!allowedOrigins.length || allowedOrigins.some(value => !value)) {
    throw new TypeError('invalid_runtime_config:KEY_OS_ALLOWED_ORIGINS');
  }
  const uniqueOrigins = new Set(allowedOrigins);
  if (uniqueOrigins.size !== allowedOrigins.length ||
      allowedOrigins.some(value => {
        try {
          const parsed = new URL(value);
          return parsed.protocol !== 'https:' || parsed.origin !== value;
        } catch { return true; }
      })) {
    throw new TypeError('invalid_runtime_config:KEY_OS_ALLOWED_ORIGINS');
  }

  const hmacSecret = requiredString(env, 'KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET');
  if (Buffer.byteLength(hmacSecret, 'utf8') < 32) {
    throw new TypeError('invalid_runtime_config:KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET');
  }

  return Object.freeze({
    allowedOrigins: Object.freeze(allowedOrigins),
    argon2Parameters: Object.freeze({
      memoryCostKiB: positiveInteger(env, 'KEY_OS_ARGON2_MEMORY_COST_KIB'),
      timeCost: positiveInteger(env, 'KEY_OS_ARGON2_TIME_COST'),
      parallelism: positiveInteger(env, 'KEY_OS_ARGON2_PARALLELISM'),
      hashLength: positiveInteger(env, 'KEY_OS_ARGON2_HASH_LENGTH', { min: 16 }),
      saltLength: positiveInteger(env, 'KEY_OS_ARGON2_SALT_LENGTH', { min: 16 })
    }),
    rateLimitPolicy: Object.freeze({
      hmacSecret,
      windowSeconds: positiveInteger(env, 'KEY_OS_LOGIN_RATE_WINDOW_SECONDS'),
      maxAttempts: positiveInteger(env, 'KEY_OS_LOGIN_RATE_MAX_ATTEMPTS'),
      blockSeconds: positiveInteger(env, 'KEY_OS_LOGIN_RATE_BLOCK_SECONDS'),
      retentionSeconds: positiveInteger(env, 'KEY_OS_LOGIN_RATE_RETENTION_SECONDS'),
      pruneBatchSize: positiveInteger(env, 'KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE', { max: 10000 })
    }),
    sessionPolicy: Object.freeze({
      idleTimeoutSeconds: positiveInteger(env, 'KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS', { max: 31536000 }),
      absoluteLifetimeSeconds: positiveInteger(env, 'KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS', { max: 31536000 })
    }),
    maxLoginBodyBytes: positiveInteger(env, 'KEY_OS_LOGIN_MAX_BODY_BYTES', { min: 256, max: 65536 }),\n    authChallengeTtlSeconds: positiveInteger(env, 'KEY_OS_AUTH_CHALLENGE_TTL_SECONDS', { min: 120, max: 600 })
  });
}

/**
 * Only the TCP peer address is trusted. Forwarding headers are deliberately ignored;
 * a reverse proxy must preserve the network boundary or supply a separately reviewed
 * trusted-proxy resolver before this policy is changed.
 */
export async function resolveSocketClientKey(request) {
  const address = request?.remoteAddress;
  if (typeof address !== 'string' || !address.trim() || address.length > 200) {
    throw new TypeError('trusted_socket_peer_address_required');
  }
  return address;
}
