import { serializeSessionCookie, serializeCsrfTokenCookie } from './auth-session-store.mjs';

const USERNAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const REQUEST_ID = /^[A-Za-z0-9._:-]{1,200}$/;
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
  securityAuditWriter,
  firstLoginChallengeIssuer = null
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
  if (!securityAuditWriter || typeof securityAuditWriter.append !== 'function') {
    throw new TypeError('minimized_security_audit_writer_required');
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
          typeof requestId !== 'string' || !REQUEST_ID.test(requestId)) {
        return invalid();
      }

      let permitted;
      try {
        permitted = await rateLimiter.consume(Object.freeze({ username: username.toLowerCase(), clientKey }));
      } catch {
        return unavailable();
      }
      if (permitted !== true) {
        try {
          await securityAuditWriter.append({
            eventType: 'auth.login.rate_limited',
            reasonCode: 'rate_limit_exceeded',
            requestId
          });
        } catch {
          return unavailable();
        }
        return response(429, { error: 'too_many_attempts' });
      }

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
      const temporaryPasswordEligible = credential?.mustChangePassword !== true ||
        (Number.isSafeInteger(Number(credential.credentialVersion)) && Number(credential.credentialVersion) > 0 &&
         credential.temporaryPasswordValid === true);
      const eligible = accountCandidate && !malformedStoredHash && temporaryPasswordEligible &&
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
      if (!eligible || passwordMatches !== true) {
        try {
          await securityAuditWriter.append({
            eventType: 'auth.login.failed',
            reasonCode: 'invalid_credentials',
            requestId
          });
        } catch {
          return unavailable();
        }
        return unauthorized();
      }

      if (credential.mustChangePassword === true) {
        if (typeof firstLoginChallengeIssuer !== 'function') return unavailable();
        let challenge;
        try {
          challenge = await firstLoginChallengeIssuer(Object.freeze({
            userId: credential.userId,
            expectedCredentialVersion: Number(credential.credentialVersion),
            requestId
          }));
        } catch (error) {
          if (error?.status !== 401) return unavailable();
          try {
            await securityAuditWriter.append({
              eventType: 'auth.login.failed',
              reasonCode: 'invalid_credentials',
              requestId
            });
          } catch {
            return unavailable();
          }
          return unauthorized();
        }
        if (!challenge || typeof challenge.token !== 'string' || !TOKEN.test(challenge.token) ||
            !(challenge.expiresAt instanceof Date || typeof challenge.expiresAt === 'string' || typeof challenge.expiresAt === 'number') ||
            !Number.isFinite(new Date(challenge.expiresAt).getTime())) return unavailable();
        return response(202, {
          firstLoginRequired: true,
          challengeToken: challenge.token,
          expiresAt: new Date(challenge.expiresAt).toISOString()
        });
      }

      // First-slice owner policy (2026-12-12): MFA is deferred for every role.
      // A valid password creates the normal server-side session regardless of role
      // or any legacy MFA state. MFA storage/challenge modules are not login gates.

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

      let cookies;
      try {
        cookies = [
          serializeSessionCookie(session.sessionToken, session.expiresAt),
          serializeCsrfTokenCookie(session.csrfToken, session.expiresAt)
        ];
      } catch {
        return unavailable();
      }

      return response(200, { csrfToken: session.csrfToken }, { 'set-cookie': cookies });
    }
  });
}
