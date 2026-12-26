const ACTIONS = Object.freeze({
  authorizeProvisionEmployee: 'auth.employee.provision',
  authorizeIssueActivationToken: 'auth.employee.activation.issue',
  authorizeIssuePasswordResetToken: 'auth.employee.password_reset.issue',
  authorizeIssueTemporaryPassword: 'auth.employee.temporary_password.issue',
  authorizeDeactivateEmployee: 'auth.employee.deactivate'
});

/** Adapt the canonical session action authorizer to repository-level transaction policies. */
export function createEmployeeCredentialAuthorizationPolicies({ authorizeAction } = {}) {
  if (typeof authorizeAction !== 'function') throw new TypeError('employee_action_authorizer_required');
  return Object.freeze(Object.fromEntries(Object.entries(ACTIONS).map(([policyName, action]) => [
    policyName,
    async context => {
      const actor = context?.actor;
      if (!actor || typeof actor.id !== 'string' ||
          !['agent', 'manager', 'admin', 'operations'].includes(actor.role)) return false;
      if (['authorizeProvisionEmployee', 'authorizeIssueTemporaryPassword'].includes(policyName) && actor.role !== 'admin') return false;
      return await authorizeAction(Object.freeze({
        userId: actor.id,
        role: actor.role,
        active: true,
        authMethod: 'server-session'
      }), action) === true;
    }
  ])));
}
