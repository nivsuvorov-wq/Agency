import { createArgon2idAdapter } from './argon2id-adapter.mjs';
import { createEmployeeCredentialRepository } from './employee-credential-repository.mjs';
import { createEmployeePasswordPolicy } from './employee-password-policy.mjs';

const REQUIRED_AUTHORIZATION_POLICIES = Object.freeze([
  'authorizeProvisionEmployee',
  'authorizeIssueActivationToken',
  'authorizeIssuePasswordResetToken',
  'authorizeDeactivateEmployee'
]);

/**
 * Compose employee credential lifecycle services without mounting HTTP routes.
 *
 * The compromised-password checker and every authorization decision are
 * explicit host-owned dependencies. No provider, network request, role policy,
 * route, or database migration is selected implicitly by this module.
 */
export function createEmployeeCredentialRuntime({
  pool,
  argon2Parameters,
  isCommonOrCompromised,
  authorizationPolicies
} = {}) {
  if (!pool || typeof pool.connect !== 'function' || typeof pool.query !== 'function') {
    throw new TypeError('canonical_event_core_postgres_pool_required');
  }
  if (!argon2Parameters || typeof argon2Parameters !== 'object') {
    throw new TypeError('explicit_argon2id_runtime_parameters_required');
  }
  if (typeof isCommonOrCompromised !== 'function') {
    throw new TypeError('common_or_compromised_password_checker_required');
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
  const passwordPolicy = createEmployeePasswordPolicy({ isCommonOrCompromised });
  const repository = createEmployeeCredentialRepository({
    pool,
    hashPassword: password.hashPassword,
    passwordPolicy,
    authorizeProvisionEmployee: authorizationPolicies.authorizeProvisionEmployee,
    authorizeIssueActivationToken: authorizationPolicies.authorizeIssueActivationToken,
    authorizeIssuePasswordResetToken: authorizationPolicies.authorizeIssuePasswordResetToken,
    authorizeDeactivateEmployee: authorizationPolicies.authorizeDeactivateEmployee
  });

  return Object.freeze({
    credentialRepository: repository
  });
}
