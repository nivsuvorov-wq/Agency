import { decryptMfaSecret } from './mfa-secret-envelope.mjs';
import { verifyTotp } from './totp.mjs';
import { serializeSessionCookie } from './auth-session-store.mjs';

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const CSRF = /^[A-Za-z0-9_-]{43}$/;

function response(status, body, headers = {}) {
  return Object.freeze({
    status,
    body: Object.freeze(body),
    headers: Object.freeze({ 'cache-control': 'no-store', ...headers })
  });
}
function validateOptions(options) {
  if (!options || typeof options !== 'object' ||
      !['sha1', 'sha256', 'sha512'].includes(options.algorithm) ||
      ![6, 8].includes(options.digits) ||
      !Number.isSafeInteger(options.periodSeconds) ||
      options.periodSeconds < 15 || options.periodSeconds > 120 ||
      !Number.isSafeInteger(options.window) || options.window < 0 || options.window > 2) {
    throw new TypeError('explicit_employee_totp_policy_required');
  }
}

/**
 * Completes a password-authenticated manager/admin MFA challenge.
 * The pre-auth token is single-use, short-lived and stored only as a hash.
 * Counter advancement and challenge consumption happen in one DB transaction.
 */
export function createEmployeeMfaLoginService({
  challengeRepository,
  mfaRepository,
  keyProvider,
  totpOptions,
  sessionStore,
  rateLimiter,
  now = () => Date.now()
} = {}) {
  if (!challengeRepository ||
      typeof challengeRepository.inspect !== 'function' ||
      typeof challengeRepository.recordFailure !== 'function' ||
      typeof challengeRepository.completeTotp !== 'function') {
    throw new TypeError('employee_auth_challenge_repository_required');
  }
  if (!mfaRepository || typeof mfaRepository.loadEnabledSecret !== 'function') {
    throw new TypeError('employee_mfa_repository_required');
  }
  if (typeof keyProvider !== 'function') throw new TypeError('explicit_mfa_key_provider_required');
  validateOptions(totpOptions);
  if (!sessionStore || typeof sessionStore.issueSession !== 'function') {
    throw new TypeError('event_core_session_store_required');
  }
  if (!rateLimiter || typeof rateLimiter.consume !== 'function') {
    throw new TypeError('shared_mfa_rate_limiter_required');
  }
  if (typeof now !== 'function') throw new TypeError('mfa_clock_required');

  return Object.freeze({
    async verify(command = {}) {
      const token = command.challengeToken;
      const code = command.code;
      const clientKey = command.clientKey;
      const requestId = command.requestId;
      if (typeof token !== 'string' || !TOKEN.test(token) ||
          typeof code !== 'string' || !/^\d{6}$|^\d{8}$/.test(code) ||
          typeof clientKey !== 'string' || !clientKey.trim() || clientKey.length > 200 ||
          typeof requestId !== 'string' || !requestId.trim() || requestId.length > 200) {
        return response(400, { error: 'invalid_request' });
      }

      let challenge;
      try { challenge = await challengeRepository.inspect(token); }
      catch { return response(503, { error: 'authentication_temporarily_unavailable' }); }
      if (!challenge || challenge.purpose !== 'mfa_login' || typeof challenge.username !== 'string') {
        return response(401, { error: 'invalid_challenge' });
      }

      let permitted;
      try {
        permitted = await rateLimiter.consume({
          username: challenge.username,
          clientKey
        });
      } catch {
        return response(503, { error: 'authentication_temporarily_unavailable' });
      }
      if (permitted !== true) return response(429, { error: 'too_many_attempts' });

      let stored;
      try {
        stored = await mfaRepository.loadEnabledSecret({
          userId: challenge.userId,
          actorId: challenge.userId,
          requestId
        });
      } catch {
        return response(503, { error: 'authentication_temporarily_unavailable' });
      }
      if (!stored) return response(401, { error: 'invalid_challenge' });

      let secret;
      let verification;
      try {
        secret = await decryptMfaSecret({
          userId: challenge.userId,
          envelope: stored.secretEnvelope,
          keyProvider
        });
        verification = verifyTotp(
          secret,
          code,
          Math.floor(now() / 1000),
          totpOptions
        );
      } catch {
        return response(503, { error: 'authentication_temporarily_unavailable' });
      } finally {
        if (Buffer.isBuffer(secret)) secret.fill(0);
      }

      if (!verification.valid) {
        try {
          await challengeRepository.recordFailure({ token, requestId });
        } catch {
          return response(503, { error: 'authentication_temporarily_unavailable' });
        }
        return response(401, { error: 'invalid_challenge' });
      }

      let completed;
      try {
        completed = await challengeRepository.completeTotp({
          token,
          expectedPurpose: 'mfa_login',
          matchedCounter: verification.matchedCounter,
          requestId
        });
      } catch {
        return response(503, { error: 'authentication_temporarily_unavailable' });
      }
      if (!completed || completed.userId !== challenge.userId || !['manager', 'admin'].includes(completed.role)) {
        return response(401, { error: 'invalid_challenge' });
      }

      let session;
      try {
        session = await sessionStore.issueSession({
          userId: challenge.userId,
          expectedRole: completed.role,
          requestId
        });
      } catch {
        // Challenge is intentionally consumed before session issuance. The user
        // must restart login if persistence fails; a valid OTP cannot be replayed.
        return response(503, { error: 'authentication_temporarily_unavailable' });
      }
      if (!session || typeof session.sessionToken !== 'string' ||
          typeof session.csrfToken !== 'string' || !CSRF.test(session.csrfToken)) {
        return response(503, { error: 'authentication_temporarily_unavailable' });
      }
      try {
        const cookie = serializeSessionCookie(session.sessionToken, session.expiresAt);
        return response(200, { csrfToken: session.csrfToken }, { 'set-cookie': cookie });
      } catch {
        return response(503, { error: 'authentication_temporarily_unavailable' });
      }
    }
  });
}
