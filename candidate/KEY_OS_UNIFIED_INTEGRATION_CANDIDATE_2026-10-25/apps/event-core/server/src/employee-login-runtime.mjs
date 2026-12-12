import { createArgon2idAdapter } from './argon2id-adapter.mjs';
import { createEmployeeLoginCredentialReader } from './employee-login-credential-reader.mjs';
import { createEmployeeLoginService } from './employee-login-service.mjs';
import { createEmployeeLoginHttpHandler } from './employee-login-http.mjs';
import { createPostgresLoginRateLimiter } from './login-rate-limiter.mjs';
import { createPostgresAuthSessionStore } from './auth-session-store.mjs';
import { createPrincipalResolver, createFirstSliceActionAuthorizer } from './authz.mjs';
import { createSessionMutationVerifier } from './session-mutation-integrity.mjs';
import { createEmployeeAuthChallengeRepository } from './employee-auth-challenge-repository.mjs';
import { createEmployeeMfaRepository } from './employee-mfa-repository.mjs';
import { createEmployeeMfaEnrollmentService } from './employee-mfa-enrollment-service.mjs';
import { createEmployeeMfaPreauthService } from './employee-mfa-preauth-service.mjs';
import { createEmployeeMfaLoginService } from './employee-mfa-login-service.mjs';
import { createEmployeeMfaHttpHandler } from './employee-mfa-http.mjs';
import { createEmployeeLogoutHttpHandler } from './employee-logout-http.mjs';

/**
 * Compose the first-slice Event Core employee-auth services over one canonical
 * PostgreSQL pool. This factory does NOT mount routes or start a server.
 *
 * Every operational/security parameter is explicit and must be approved and
 * benchmarked before use. The returned handlers are integration candidates only.
 */
export async function createEmployeeLoginRuntime({
  pool,
  argon2Parameters,
  rateLimitPolicy,
  sessionPolicy,
  allowedOrigins,
  maxLoginBodyBytes,
  authChallengeTtlSeconds,
  mfaEncryptionKeyId,
  mfaEncryptionKey,
  mfaIssuer,
  totpOptions,
  mfaEnrollmentTtlSeconds,
  mfaChallengeMaxAttempts,
  resolveTrustedClientKey
} = {}) {
  if (!pool || typeof pool.query !== 'function' || typeof pool.connect !== 'function') {
    throw new TypeError('canonical_event_core_postgres_pool_required');
  }
  if (!argon2Parameters || typeof argon2Parameters !== 'object') {
    throw new TypeError('explicit_argon2id_runtime_parameters_required');
  }
  if (!rateLimitPolicy || typeof rateLimitPolicy !== 'object') {
    throw new TypeError('explicit_login_rate_limit_policy_required');
  }
  if (!sessionPolicy || typeof sessionPolicy !== 'object') {
    throw new TypeError('explicit_session_policy_required');
  }
  if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0) {
    throw new TypeError('explicit_allowed_origins_required');
  }
  if (typeof mfaEncryptionKeyId !== 'string' || !Buffer.isBuffer(mfaEncryptionKey) || mfaEncryptionKey.length !== 32) {
    throw new TypeError('explicit_mfa_encryption_key_required');
  }
  if (typeof resolveTrustedClientKey !== 'function') {
    throw new TypeError('trusted_client_key_resolver_required');
  }

  // All stores below share this exact pool: no second persistence owner is created.
  const password = createArgon2idAdapter(argon2Parameters);
  const dummyPasswordHash = await password.createDummyPasswordHash();
  const credentialReader = createEmployeeLoginCredentialReader({ pool });
  const rateLimiter = createPostgresLoginRateLimiter({ ...rateLimitPolicy, pool });
  const sessionStore = createPostgresAuthSessionStore({ ...sessionPolicy, pool });
  const challengeRepository = createEmployeeAuthChallengeRepository({ pool, maxFailedAttempts: mfaChallengeMaxAttempts });
  const keyProvider = async requestedKeyId => requestedKeyId === mfaEncryptionKeyId
    ? Buffer.from(mfaEncryptionKey) : null;
  const managerMfaPolicy = async ({ actor, target }) =>
    actor.id === target.id && target.active === true && ['manager', 'admin'].includes(actor.role);
  const mfaRepository = createEmployeeMfaRepository({
    pool,
    keyProvider,
    authorizeStartEnrollment: managerMfaPolicy,
    authorizeConfirmEnrollment: managerMfaPolicy,
    authorizeVerifyTotp: managerMfaPolicy
  });
  const enrollmentDomain = createEmployeeMfaEnrollmentService({
    repository: mfaRepository,
    keyProvider,
    keyId: mfaEncryptionKeyId,
    issuer: mfaIssuer,
    totpOptions,
    enrollmentTtlSeconds: mfaEnrollmentTtlSeconds
  });
  const enrollmentPreauth = createEmployeeMfaPreauthService({
    challengeRepository,
    enrollmentService: enrollmentDomain
  });
  const mfaLoginService = createEmployeeMfaLoginService({
    challengeRepository,
    mfaRepository,
    keyProvider,
    totpOptions,
    sessionStore,
    rateLimiter
  });
  const handleMfaRequest = createEmployeeMfaHttpHandler({
    enrollmentService: enrollmentPreauth,
    loginService: mfaLoginService,
    resolveTrustedClientKey,
    allowedOrigins,
    maxBodyBytes: maxLoginBodyBytes
  });
  const loginService = createEmployeeLoginService({
    credentialReader,
    verifyPassword: password.verifyPassword,
    dummyPasswordHash,
    rateLimiter,
    sessionStore,
    challengeRepository,
    challengeTtlSeconds: authChallengeTtlSeconds
  });
  const handleLoginRequest = createEmployeeLoginHttpHandler({
    loginService,
    resolveTrustedClientKey,
    allowedOrigins,
    maxBodyBytes: maxLoginBodyBytes
  });
  const resolvePrincipal = createPrincipalResolver({
    resolveSession: request => sessionStore.resolveSession(request),
    loadUser: async userId => {
      const result = await pool.query(
        'SELECT id, role, active FROM key_users WHERE id=$1 LIMIT 1',
        [userId]
      );
      if (result.rowCount !== 1) return null;
      return Object.freeze(result.rows[0]);
    }
  });
  const verifyMutationRequest = createSessionMutationVerifier({
    sessionStore,
    allowedOrigins
  });
  const handleLogoutRequest = createEmployeeLogoutHttpHandler({
    resolvePrincipal,
    verifyMutationRequest,
    sessionStore
  });
  const authorizeAction = createFirstSliceActionAuthorizer();

  return Object.freeze({
    handleLoginRequest,
    handleMfaRequest,
    handleLogoutRequest,
    mfaRepository,
    challengeRepository,
    sessionStore,
    rateLimiter,
    resolvePrincipal,
    authorizeAction,
    verifyMutationRequest,
    cleanupExpiredLoginBuckets: () => rateLimiter.pruneExpired()
  });
}
