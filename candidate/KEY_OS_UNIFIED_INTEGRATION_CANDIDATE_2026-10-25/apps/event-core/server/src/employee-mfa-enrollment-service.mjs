import { randomBytes } from 'node:crypto';
import { decryptMfaSecret } from './mfa-secret-envelope.mjs';
import { verifyTotp } from './totp.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const USERNAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function requiredId(value) {
  if (typeof value !== 'string' || !UUID.test(value)) throw new TypeError('valid_mfa_user_id_required');
  return value.toLowerCase();
}
function requiredRequestId(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 200) {
    throw new TypeError('valid_mfa_request_id_required');
  }
  return value.trim();
}
function encodeBase32(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32[(value << (5 - bits)) & 31];
  return output;
}
function validateTotpOptions(options) {
  if (!options || typeof options !== 'object' || Array.isArray(options) ||
      !['sha1', 'sha256', 'sha512'].includes(options.algorithm) ||
      ![6, 8].includes(options.digits) ||
      !Number.isSafeInteger(options.periodSeconds) || options.periodSeconds < 15 ||
      options.periodSeconds > 120 || !Number.isSafeInteger(options.window) ||
      options.window < 0 || options.window > 2) {
    throw new TypeError('explicit_employee_totp_policy_required');
  }
}
function buildOtpAuthUri({ issuer, username, secret, options }) {
  const label = encodeURIComponent(issuer + ':' + username);
  const query = new URLSearchParams({
    secret,
    issuer,
    algorithm: options.algorithm.toUpperCase(),
    digits: String(options.digits),
    period: String(options.periodSeconds)
  });
  return 'otpauth://totp/' + label + '?' + query.toString();
}

/**
 * Owner-authenticated employee TOTP enrollment domain service.
 * The caller must enforce a valid employee session, Origin and CSRF before
 * exposing these methods over HTTP. The repository encrypts the secret at rest.
 */
export function createEmployeeMfaEnrollmentService({
  repository,
  keyProvider,
  keyId,
  issuer,
  totpOptions,
  enrollmentTtlSeconds,
  now = () => Date.now(),
  generateSecret = () => randomBytes(20)
} = {}) {
  if (!repository ||
      typeof repository.startEnrollment !== 'function' ||
      typeof repository.loadPendingSecret !== 'function' ||
      typeof repository.confirmEnrollment !== 'function') {
    throw new TypeError('employee_mfa_repository_required');
  }
  if (typeof keyProvider !== 'function') throw new TypeError('explicit_mfa_key_provider_required');
  if (typeof keyId !== 'string' || !/^[A-Za-z0-9._-]{1,64}$/.test(keyId)) {
    throw new TypeError('explicit_mfa_encryption_key_id_required');
  }
  if (typeof issuer !== 'string' || !issuer.trim() || issuer.trim().length > 64 ||
      /[:/?#]/.test(issuer)) throw new TypeError('valid_mfa_issuer_required');
  validateTotpOptions(totpOptions);
  if (!Number.isSafeInteger(enrollmentTtlSeconds) ||
      enrollmentTtlSeconds < 120 || enrollmentTtlSeconds > 900) {
    throw new TypeError('explicit_mfa_enrollment_ttl_required');
  }
  if (typeof now !== 'function' || typeof generateSecret !== 'function') {
    throw new TypeError('mfa_clock_and_secret_generator_required');
  }

  return Object.freeze({
    async startEnrollment(command = {}) {
      const userId = requiredId(command.userId);
      const actorId = requiredId(command.actorId);
      const requestId = requiredRequestId(command.requestId);
      if (userId !== actorId) throw new Error('mfa_self_enrollment_required');
      if (typeof command.username !== 'string' || !USERNAME.test(command.username)) {
        throw new TypeError('valid_mfa_username_required');
      }
      const secret = generateSecret();
      if (!Buffer.isBuffer(secret) || secret.length !== 20) {
        if (Buffer.isBuffer(secret)) secret.fill(0);
        throw new Error('mfa_secret_generator_invalid_output');
      }
      try {
        const expiresAt = new Date(now() + enrollmentTtlSeconds * 1000);
        const enrollment = await repository.startEnrollment({
          userId, actorId, secret, keyId, expiresAt, requestId
        });
        return Object.freeze({
          state: enrollment.state,
          expiresAt: enrollment.expiresAt,
          otpauthUri: buildOtpAuthUri({
            issuer: issuer.trim(),
            username: command.username,
            secret: encodeBase32(secret),
            options: totpOptions
          })
        });
      } finally {
        secret.fill(0);
      }
    },

    async confirmEnrollment(command = {}) {
      const userId = requiredId(command.userId);
      const actorId = requiredId(command.actorId);
      const requestId = requiredRequestId(command.requestId);
      if (userId !== actorId) throw new Error('mfa_self_enrollment_required');
      if (typeof command.code !== 'string') throw new TypeError('valid_totp_code_required');
      const pending = await repository.loadPendingSecret({ userId, actorId, requestId });
      if (!pending) return Object.freeze({ enabled: false });
      let secret;
      try {
        secret = await decryptMfaSecret({
          userId,
          envelope: pending.secretEnvelope,
          keyProvider
        });
        const timestampSeconds = Math.floor(now() / 1000);
        const verification = verifyTotp(secret, command.code, timestampSeconds, totpOptions);
        if (!verification.valid) return Object.freeze({ enabled: false });
        const enabled = await repository.confirmEnrollment({
          userId, actorId, matchedCounter: verification.matchedCounter, requestId
        });
        return Object.freeze({
          enabled: enabled.state === 'enabled',
          enabledAt: enabled.enabledAt
        });
      } finally {
        if (Buffer.isBuffer(secret)) secret.fill(0);
      }
    }
  });
}
