import { createArgon2idAdapter } from './argon2id-adapter.mjs';
import { createEmployeeCredentialRepository } from './employee-credential-repository.mjs';
import { createEmployeePasswordPolicy } from './employee-password-policy.mjs';
import { createPwnedPasswordRangeChecker } from './pwned-password-range-checker.mjs';

const REQUIRED_AUTHORIZATION_POLICIES = Object.freeze([
  'authorizeProvisionEmployee',
  'authorizeIssueActivationToken',
  'authorizeIssuePasswordResetToken',
  'authorizeIssueTemporaryPassword',
  'authorizeDeactivateEmployee'
]);

/**
 * Compose employee credential lifecycle services without mounting HTTP routes.
 *
 * The default compromised-password checker uses the Pwned Passwords
 * k-anonymity range API. Only a five-hex SHA-1 prefix leaves this process;
 * network, HTTP and response failures reject the password (fail closed).
 * Tests may inject a deterministic checker. Authorization remains host-owned.
 * This factory does not mount routes or apply migrations.
 */
export function createEmployeeCredentialRuntime({
  pool,
  argon2Parameters,
  isCommonOrCompromised,
  passwordRangeFetch,
  passwordRangeTimeoutMs,
  authorizationPolicies
} = {}) {
  if (!pool || typeof pool.connect !== 'function' || typeof pool.query !== 'function') {
    throw new TypeError('canonical_event_core_postgres_pool_required');
  }
  if (!argon2Parameters || typeof argon2Parameters !== 'object') {
    throw new TypeError('explicit_argon2id_runtime_parameters_required');
  }
  if (isCommonOrCompromised !== undefined && typeof isCommonOrCompromised !== 'function') {
    throw new TypeError('common_or_compromised_password_checker_must_be_function');
  }
  if (!authorizationPolicies || typeof authorizationPolicies !== 'object') {
    throw new TypeError('explicit_employee_auth_policy_required');
  }
  for (const name of REQUIRED_AUTHORIZATION_POLICIES) {
    if (typeof authorizationPolicies[name] !== 'function') {
      throw new TypeError('missing_employee_auth_policy:' + name);
    }
  }

  const password = createArgon2idAdapter(argon2Parameters);
  const compromisedPasswordChecker = isCommonOrCompromised || createPwnedPasswordRangeChecker({
    ...(passwordRangeFetch ? { fetchImpl: passwordRangeFetch } : {}),
    ...(passwordRangeTimeoutMs !== undefined ? { timeoutMs: passwordRangeTimeoutMs } : {})
  });
  const passwordPolicy = createEmployeePasswordPolicy({ isCommonOrCompromised: compromisedPasswordChecker });
  const repository = createEmployeeCredentialRepository({
    pool,
    hashPassword: password.hashPassword,
    passwordPolicy,
    authorizeProvisionEmployee: authorizationPolicies.authorizeProvisionEmployee,
    authorizeIssueActivationToken: authorizationPolicies.authorizeIssueActivationToken,
    authorizeIssuePasswordResetToken: authorizationPolicies.authorizeIssuePasswordResetToken,
    authorizeIssueTemporaryPassword: authorizationPolicies.authorizeIssueTemporaryPassword,
    authorizeDeactivateEmployee: authorizationPolicies.authorizeDeactivateEmployee
  });

  return Object.freeze({
    credentialRepository: repository
  });
}
