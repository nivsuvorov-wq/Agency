const MINIMUM_CODE_POINTS = Object.freeze({
  agent: 12,
  manager: 12,
  admin: 12,
  operations: 12
});

/**
 * Role-aware first-slice password policy.
 *
 * The compromised-password checker is deliberately injected: callers must
 * choose and operate the actual local/provider-backed check. A missing,
 * failing, or malformed checker fails closed. No password is logged here.
 */
export function createEmployeePasswordPolicy({ isCommonOrCompromised } = {}) {
  if (typeof isCommonOrCompromised !== 'function') {
    throw new TypeError('common_or_compromised_password_checker_required');
  }

  return async function employeePasswordPolicy(password, context = {}) {
    if (typeof password !== 'string') return false;
    const minimum = MINIMUM_CODE_POINTS[context.role];
    if (!minimum || !['activation', 'password_reset', 'temporary_password', 'first_login_change'].includes(context.purpose)) return false;
    if ([...password].length < minimum) return false;

    try {
      const compromised = await isCommonOrCompromised(password);
      return compromised === false;
    } catch {
      return false;
    }
  };
}
