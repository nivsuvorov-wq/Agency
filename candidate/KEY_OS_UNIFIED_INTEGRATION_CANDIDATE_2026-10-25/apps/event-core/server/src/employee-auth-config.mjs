function requiredText(env, name) {
  const value = env[name];
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError('missing_employee_auth_config_' + name);
  }
  return value.trim();
}

function integer(env, name, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  const raw = requiredText(env, name);
  if (!/^[0-9]+$/.test(raw)) throw new TypeError('invalid_employee_auth_config_' + name);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new TypeError('invalid_employee_auth_config_' + name);
  }
  return value;
}

function httpsOrigins(env) {
  const raw = requiredText(env, 'AUTH_ALLOWED_ORIGINS');
  const origins = raw.split(',').map(value => value.trim());
  if (!origins.length || origins.some(value => {
    try {
      const parsed = new URL(value);
      return parsed.protocol !== 'https:' || parsed.origin !== value;
    } catch { return true; }
  }) || new Set(origins).size !== origins.length) {
    throw new TypeError('invalid_employee_auth_config_AUTH_ALLOWED_ORIGINS');
  }
  return origins;
}

/**
 * Read the opt-in first-slice auth configuration.
 * Disabled by default: existing ingress/voice routes continue to start unchanged.
 * When enabled, every cryptographic, abuse-control and session value is mandatory;
 * no production security defaults are silently selected here.
 */
export function readEmployeeAuthConfig(env = process.env) {
  const flag = env.KEY_OS_AUTH_ENABLED;
  if (flag === undefined || flag === 'false') return null;
  if (flag !== 'true') throw new TypeError('invalid_employee_auth_config_KEY_OS_AUTH_ENABLED');

  const argon2Parameters = Object.freeze({
    memoryCostKiB: integer(env, 'ARGON2_MEMORY_COST_KIB', { min: 8, max: 1048576 }),
    timeCost: integer(env, 'ARGON2_TIME_COST', { min: 1, max: 10 }),
    parallelism: integer(env, 'ARGON2_PARALLELISM', { min: 1, max: 16 }),
    hashLength: integer(env, 'ARGON2_HASH_LENGTH', { min: 16, max: 128 }),
    saltLength: integer(env, 'ARGON2_SALT_LENGTH', { min: 16, max: 128 })
  });
  if (argon2Parameters.memoryCostKiB < 8 * argon2Parameters.parallelism) {
    throw new TypeError('invalid_employee_auth_config_ARGON2_MEMORY_COST_KIB');
  }

  const hmacSecret = requiredText(env, 'LOGIN_RATE_LIMIT_HMAC_SECRET');
  if (Buffer.byteLength(hmacSecret, 'utf8') < 32) {
    throw new TypeError('invalid_employee_auth_config_LOGIN_RATE_LIMIT_HMAC_SECRET');
  }
  const rateLimitPolicy = Object.freeze({
    hmacSecret,
    windowSeconds: integer(env, 'LOGIN_RATE_LIMIT_WINDOW_SECONDS', { min: 1, max: 86400 }),
    maxAttempts: integer(env, 'LOGIN_RATE_LIMIT_MAX_ATTEMPTS', { min: 1, max: 1000 }),
    blockSeconds: integer(env, 'LOGIN_RATE_LIMIT_BLOCK_SECONDS', { min: 1, max: 604800 }),
    retentionSeconds: integer(env, 'LOGIN_RATE_LIMIT_RETENTION_SECONDS', { min: 2, max: 2592000 }),
    pruneBatchSize: integer(env, 'LOGIN_RATE_LIMIT_PRUNE_BATCH_SIZE', { min: 1, max: 10000 })
  });
  if (rateLimitPolicy.retentionSeconds <= rateLimitPolicy.windowSeconds + rateLimitPolicy.blockSeconds) {
    throw new TypeError('invalid_employee_auth_config_LOGIN_RATE_LIMIT_RETENTION_SECONDS');
  }

  const sessionPolicy = Object.freeze({
    idleTimeoutSeconds: integer(env, 'AUTH_SESSION_IDLE_TIMEOUT_SECONDS', { min: 60, max: 2592000 }),
    absoluteLifetimeSeconds: integer(env, 'AUTH_SESSION_ABSOLUTE_LIFETIME_SECONDS', { min: 300, max: 31536000 })
  });
  if (sessionPolicy.idleTimeoutSeconds > sessionPolicy.absoluteLifetimeSeconds) {
    throw new TypeError('invalid_employee_auth_config_AUTH_SESSION_IDLE_TIMEOUT_SECONDS');
  }

  const allowedOrigins = Object.freeze(httpsOrigins(env));

  const mailRelayFields = [
    env.AUTH_CREDENTIAL_MAIL_RELAY_URL,
    env.AUTH_CREDENTIAL_MAIL_RELAY_TOKEN,
    env.AUTH_PUBLIC_APP_ORIGIN
  ];
  const credentialEmailRelay = mailRelayFields.every(value => value === undefined || value === '')
    ? null
    : Object.freeze({
        endpoint: requiredText(env, 'AUTH_CREDENTIAL_MAIL_RELAY_URL'),
        bearerToken: requiredText(env, 'AUTH_CREDENTIAL_MAIL_RELAY_TOKEN'),
        publicAppOrigin: requiredText(env, 'AUTH_PUBLIC_APP_ORIGIN')
      });

  if (credentialEmailRelay && !allowedOrigins.includes(credentialEmailRelay.publicAppOrigin)) {
    throw new TypeError('invalid_employee_auth_config_AUTH_PUBLIC_APP_ORIGIN');
  }

  return Object.freeze({
    argon2Parameters,
    rateLimitPolicy,
    sessionPolicy,
    allowedOrigins,
    maxLoginBodyBytes: integer(env, 'AUTH_LOGIN_MAX_BODY_BYTES', { min: 256, max: 65536 }),
    maxCredentialCompletionBodyBytes: integer(env, 'AUTH_CREDENTIAL_COMPLETION_MAX_BODY_BYTES', { min: 256, max: 16384 }),
    credentialTokenTtlSeconds: integer(env, 'AUTH_CREDENTIAL_TOKEN_TTL_SECONDS', { min: 300, max: 86400 }),
    credentialEmailRelay
  });
}
