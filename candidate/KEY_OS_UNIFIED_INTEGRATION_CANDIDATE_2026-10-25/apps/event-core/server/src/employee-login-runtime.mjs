import { createArgon2idAdapter } from './argon2id-adapter.mjs';
import { createEmployeeLoginCredentialReader } from './employee-login-credential-reader.mjs';
import { createEmployeeLoginService } from './employee-login-service.mjs';
import { createEmployeeLoginHttpHandler } from './employee-login-http.mjs';
import { createPostgresLoginRateLimiter } from './login-rate-limiter.mjs';
import { createPostgresAuthSessionStore } from './auth-session-store.mjs';
import { createPrincipalResolver, createFirstSliceActionAuthorizer } from './authz.mjs';
import { createSessionMutationVerifier } from './session-mutation-integrity.mjs';
import { createEmployeeLogoutHttpHandler } from './employee-logout-http.mjs';
import { createHash } from 'node:crypto';
import { createEmployeeCredentialRepository } from './employee-credential-repository.mjs';
import { createEmployeePasswordPolicy } from './employee-password-policy.mjs';
import { createLocalAgentProvisioningPolicies } from './employee-credential-authorization.mjs';
import { createEmployeeCredentialPublicHttpHandler } from './employee-credential-public-http.mjs';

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
  resolveTrustedClientKey,
  isCommonOrCompromised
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
  if (typeof resolveTrustedClientKey !== 'function') {
    throw new TypeError('trusted_client_key_resolver_required');
  }
  if (typeof isCommonOrCompromised !== 'function') {
    throw new TypeError('common_or_compromised_password_checker_required');
  }

  // All stores below share this exact pool: no second persistence owner is created.
  const password = createArgon2idAdapter(argon2Parameters);
  const dummyPasswordHash = await password.createDummyPasswordHash();
  const credentialReader = createEmployeeLoginCredentialReader({ pool });
  const rateLimiter = createPostgresLoginRateLimiter({ ...rateLimitPolicy, pool });
  const sessionStore = createPostgresAuthSessionStore({ ...sessionPolicy, pool });
  // MFA is explicitly deferred for every role in the first slice. Keep the
  // route seam mounted but return a non-enumerating disabled response; do not
  // initialize MFA keys, challenge storage or TOTP services as login prerequisites.
  const handleMfaRequest = async () => Object.freeze({
    status: 404,
    body: Object.freeze({ error: 'mfa_deferred' }),
    headers: Object.freeze({ 'cache-control': 'no-store' })
  });
  const loginService = createEmployeeLoginService({
    credentialReader,
    verifyPassword: password.verifyPassword,
    dummyPasswordHash,
    rateLimiter,
    sessionStore
  });
  const handleLoginRequest = createEmployeeLoginHttpHandler({
    loginService,
    resolveTrustedClientKey,
    allowedOrigins,
    maxBodyBytes: maxLoginBodyBytes
  });

  // Activation/reset share the canonical credential tables, Argon2id adapter,
  // PostgreSQL pool, and distributed limiter. Completion never issues a session.
  const credentialRepository = createEmployeeCredentialRepository({
    pool,
    hashPassword: password.hashPassword,
    passwordPolicy: createEmployeePasswordPolicy({ isCommonOrCompromised }),
    ...createLocalAgentProvisioningPolicies()
  });
  const handleCredentialCompletion = createEmployeeCredentialPublicHttpHandler({
    credentialRepository,
    allowedOrigins,
    maxBodyBytes: Math.min(maxLoginBodyBytes, 16384),
    consumeRateLimit: async request => {
      const clientKey = await resolveTrustedClientKey(request);
      const tokenSubject = 'token.' + createHash('sha256')
        .update(request.body.token, 'utf8').digest('hex').slice(0, 32);
      return rateLimiter.consume({ username: tokenSubject, clientKey });
    }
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
  const authorizeAction = createFirstSliceActionAuthorizer();
  const handleLogoutRequest = createEmployeeLogoutHttpHandler({
    resolvePrincipal,
    verifyMutationRequest,
    sessionStore
  });

  return Object.freeze({
    handleLoginRequest,
    handleCredentialCompletion,
    handleLogoutRequest,
    handleMfaRequest,
    sessionStore,
    rateLimiter,
    resolvePrincipal,
    authorizeAction,
    verifyMutationRequest,
    cleanupExpiredLoginBuckets: () => rateLimiter.pruneExpired()
  });
}
