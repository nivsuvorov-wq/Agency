import { serializeSessionCookie } from './auth-session-store.mjs';

const USERNAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const PHC_ARGON2ID = /^\$argon2id\$v=19\$m=[1-9][0-9]*,(?:t=[1-9][0-9]*,p=[1-9][0-9]*|p=[1-9][0-9]*,t=[1-9][0-9]*)\$[A-Za-z0-9+/]+={0,2}\$[A-Za-z0-9+/]+={0,2}$/;
const ROLES = new Set(['agent', 'manager', 'admin', 'operations']);
const response = (status, body, headers = {}) => Object.freeze({
  status,
  body: Object.freeze(body),
  headers: Object.freeze({ 'cache-control': 'no-store', ...headers })
});
const invalid = () => response(400, { error: 'invalid_request' });
const unauthorized = () => response(401, { error: 'invalid_credentials' });
const unavailable = () => response(503, { error: 'authentication_temporarily_unavailable' });

/**
 * Composes credential lookup, shared abuse control, Argon2id verification and
 * Event Core session issuance. This is a service boundary, not an HTTP route.
 *
 * rateLimiter.consume MUST be atomic/shared across all application replicas and
 * must account for both username and a client key supplied by a trusted host layer.
 * clientKey must never be copied from an untrusted X-Forwarded-For header here.
 */
export function createEmployeeLoginService({
  credentialReader,
  verifyPassword,
  dummyPasswordHash,
  rateLimiter,
  sessionStore,
  challengeRepository,
  challengeTtlSeconds
} = {}) {
  if (!credentialReader || typeof credentialReader.findByUsername !== 'function') {
    throw new TypeError('employee_login_credential_reader_required');
  }
  if (typeof verifyPassword !== 'function' ||
      typeof dummyPasswordHash !== 'string' || !PHC_ARGON2ID.test(dummyPasswordHash)) {
    throw new TypeError('argon2id_verifier_and_valid_dummy_phc_hash_required');
  }
  if (!rateLimiter || typeof rateLimiter.consume !== 'function') {
    throw new TypeError('shared_login_rate_limiter_required');
  }
  if (!sessionStore || typeof sessionStore.issueSession !== 'function') {
    throw new TypeError('event_core_session_store_required');
  }
  if (!challengeRepository || typeof challengeRepository.issue !== 'function') {
    throw new TypeError('employee_auth_challenge_repository_required');
  }
  if (!Number.isSafeInteger(challengeTtlSeconds) || challengeTtlSeconds < 120 || challengeTtlSeconds > 600) {
    throw new TypeError('explicit_auth_challenge_ttl_required');
  }

  return Object.freeze({
    async authenticate(command = {}) {
      const username = command.username;
      const password = command.password;
      const clientKey = command.clientKey;
      const requestId = command.requestId;
      if (typeof username !== 'string' || !USERNAME.test(username) ||
          typeof password !== 'string' || password.length === 0 || password.length > 1024 ||
          typeof clientKey !== 'string' || !clientKey.trim() || clientKey.length > 200 ||
          typeof requestId !== 'string' || !requestId.trim() || requestId.length > 200) {
        return invalid();
      }

      let permitted;
      try {
        permitted = await rateLimiter.consume(Object.freeze({ username: username.toLowerCase(), clientKey }));
      } catch {
        return unavailable();
      }
      if (permitted !== true) return response(429, { error: 'too_many_attempts' });

      let credential;
      try {
        credential = await credentialReader.findByUsername(username);
      } catch {
        return unavailable();
      }

      const accountCandidate = credential &&
        credential.active === true &&
        ROLES.has(credential.role) &&
        typeof credential.userId === 'string' && UUID.test(credential.userId);
      const malformedStoredHash = accountCandidate && credential.passwordHash != null &&
        (typeof credential.passwordHash !== 'string' || !PHC_ARGON2ID.test(credential.passwordHash));
      const eligible = accountCandidate && !malformedStoredHash &&
        typeof credential.passwordHash === 'string' && PHC_ARGON2ID.test(credential.passwordHash);

      // Always perform one Argon2id verification, including unknown, inactive or
      // malformed accounts, to reduce username/account-state timing differences.
      const hash = eligible ? credential.passwordHash : dummyPasswordHash;
      let passwordMatches;
      try {
        passwordMatches = await verifyPassword(hash, password);
      } catch {
        return unavailable();
      }

      if (malformedStoredHash) return unavailable();
      if (!eligible || passwordMatches !== true) return unauthorized();

      // Managers/admins never receive a full session after password-only login.
      // Without enrolled MFA they receive only a short-lived enrollment capability;
      // with MFA they receive a one-time TOTP login challenge.
      if (credential.role === 'manager' || credential.role === 'admin') {
        const purpose = credential.mfaState === 'enabled' ? 'mfa_login' : 'mfa_enrollment';
        let challenge;
        try {
          challenge = await challengeRepository.issue({
            userId: credential.userId,
            purpose,
            expiresAt: new Date(Date.now() + challengeTtlSeconds * 1000),
            requestId
          });
        } catch {
          return unavailable();
        }
        if (!challenge || typeof challenge.token !== 'string' ||
            !(challenge.expiresAt instanceof Date || typeof challenge.expiresAt === 'string')) {
          return unavailable();
        }
        return response(202, {
          challengeToken: challenge.token,
          challengeType: purpose,
          expiresAt: challenge.expiresAt
        });
      }

      let session;
      try {
        session = await sessionStore.issueSession({
          userId: credential.userId,
          expectedRole: credential.role,
          requestId
        });
      } catch {
        return unavailable();
      }

      if (!session || typeof session.sessionToken !== 'string' ||
          typeof session.csrfToken !== 'string' || !TOKEN.test(session.csrfToken) ||
          !(session.expiresAt instanceof Date || typeof session.expiresAt === 'string' || typeof session.expiresAt === 'number')) {
        return unavailable();
      }

      let cookie;
      try {
        cookie = serializeSessionCookie(session.sessionToken, session.expiresAt);
      } catch {
        return unavailable();
      }

      return response(200, { csrfToken: session.csrfToken }, { 'set-cookie': cookie });
    }
  });
}
