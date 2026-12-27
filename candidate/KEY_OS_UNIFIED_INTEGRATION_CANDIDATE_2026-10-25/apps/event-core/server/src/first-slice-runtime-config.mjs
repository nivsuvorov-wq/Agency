import { createHmac, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';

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
  'KEY_OS_LOGIN_MAX_BODY_BYTES',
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

  const argon2Parameters = Object.freeze({
    memoryCostKiB: positiveInteger(env, 'KEY_OS_ARGON2_MEMORY_COST_KIB', { min: 8, max: 1048576 }),
    timeCost: positiveInteger(env, 'KEY_OS_ARGON2_TIME_COST', { max: 10 }),
    parallelism: positiveInteger(env, 'KEY_OS_ARGON2_PARALLELISM', { max: 16 }),
    hashLength: positiveInteger(env, 'KEY_OS_ARGON2_HASH_LENGTH', { min: 16, max: 128 }),
    saltLength: positiveInteger(env, 'KEY_OS_ARGON2_SALT_LENGTH', { min: 16, max: 128 })
  });
  if (argon2Parameters.memoryCostKiB < 8 * argon2Parameters.parallelism) {
    throw new TypeError('invalid_runtime_config:KEY_OS_ARGON2_MEMORY_COST_KIB');
  }

  const rateLimitPolicy = Object.freeze({
    hmacSecret,
    windowSeconds: positiveInteger(env, 'KEY_OS_LOGIN_RATE_WINDOW_SECONDS', { max: 86400 }),
    maxAttempts: positiveInteger(env, 'KEY_OS_LOGIN_RATE_MAX_ATTEMPTS', { max: 1000 }),
    blockSeconds: positiveInteger(env, 'KEY_OS_LOGIN_RATE_BLOCK_SECONDS', { max: 604800 }),
    retentionSeconds: positiveInteger(env, 'KEY_OS_LOGIN_RATE_RETENTION_SECONDS', { min: 2, max: 2592000 }),
    pruneBatchSize: positiveInteger(env, 'KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE', { max: 10000 })
  });
  if (rateLimitPolicy.retentionSeconds <= rateLimitPolicy.windowSeconds + rateLimitPolicy.blockSeconds) {
    throw new TypeError('invalid_runtime_config:KEY_OS_LOGIN_RATE_RETENTION_SECONDS');
  }

  const sessionPolicy = Object.freeze({
    idleTimeoutSeconds: positiveInteger(env, 'KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS', { min: 60, max: 2592000 }),
    absoluteLifetimeSeconds: positiveInteger(env, 'KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS', { min: 300, max: 31536000 })
  });
  if (sessionPolicy.idleTimeoutSeconds > sessionPolicy.absoluteLifetimeSeconds) {
    throw new TypeError('invalid_runtime_config:KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS');
  }

  return Object.freeze({
    allowedOrigins: Object.freeze(allowedOrigins),
    argon2Parameters,
    rateLimitPolicy,
    sessionPolicy,
    maxLoginBodyBytes: positiveInteger(env, 'KEY_OS_LOGIN_MAX_BODY_BYTES', { min: 256, max: 65536 })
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

/**
 * Verifies the Local Admin BFF's request-bound client-address assertion.
 * Unsigned requests retain the direct socket peer key for loopback development.
 * Any partial/invalid assertion fails closed; only the local BFF peer is accepted.
 */
export function createBffClientKeyResolver({ secret, now = () => Date.now() } = {}) {
  if (secret !== undefined && (typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < 32)) {
    throw new TypeError('bff_client_identity_secret_min_32_bytes_required');
  }
  return async function resolveBffClientKey(request = {}) {
    const headers = request.headers || {};
    const address = headers['x-key-os-client-address'];
    const timestamp = headers['x-key-os-client-timestamp'];
    const signature = headers['x-key-os-client-signature'];
    const supplied = [address, timestamp, signature].some(value => value !== undefined);
    const peer = request.remoteAddress;
    if (!supplied) {
      if (secret && !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(peer)) {
        throw new TypeError('bff_client_identity_peer_rejected');
      }
      return resolveSocketClientKey(request);
    }
    if (!secret || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(peer)) {
      throw new TypeError('bff_client_identity_peer_rejected');
    }
    if (typeof address !== 'string' || isIP(address) === 0 ||
        typeof timestamp !== 'string' || !/^\d{10}$/.test(timestamp) ||
        typeof signature !== 'string' || !/^[a-f0-9]{64}$/.test(signature)) {
      throw new TypeError('bff_client_identity_invalid');
    }
    const age = Math.abs(Math.floor(now() / 1000) - Number(timestamp));
    if (age > 30) throw new TypeError('bff_client_identity_expired');
    if (typeof request.method !== 'string' || typeof request.url !== 'string' ||
        !request.url.startsWith('/') || request.url.includes('#')) {
      throw new TypeError('bff_client_identity_request_invalid');
    }
    const canonical = ['key-os-client-identity-v1', timestamp, request.method.toUpperCase(), request.url, address].join('\n');
    const expected = createHmac('sha256', secret).update(canonical, 'utf8').digest();
    const actual = Buffer.from(signature, 'hex');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      throw new TypeError('bff_client_identity_signature_invalid');
    }
    return address;
  };
}
