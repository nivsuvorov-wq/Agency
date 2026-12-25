const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ACTIONS = Object.freeze({
  authorizeProvisionEmployee: 'auth.employee.provision',
  authorizeIssueActivationToken: 'auth.employee.activation.issue',
  authorizeIssuePasswordResetToken: 'auth.employee.password_reset.issue',
  authorizeDeactivateEmployee: 'auth.employee.deactivate'
});

/** Adapt the canonical session action authorizer to repository-level transaction policies. */
export function createEmployeeCredentialAuthorizationPolicies({ authorizeAction } = {}) {
  if (typeof authorizeAction !== 'function') throw new TypeError('employee_action_authorizer_required');
  return Object.freeze(Object.fromEntries(Object.entries(ACTIONS).map(([policyName, action]) => [
    policyName,
    async context => {
      const actor = context?.actor;
      if (!actor || typeof actor.id !== 'string' || !UUID.test(actor.id) ||
          !['agent', 'manager', 'admin', 'operations'].includes(actor.role)) return false;
      return await authorizeAction(Object.freeze({
        userId: actor.id,
        role: actor.role,
        active: true,
        authMethod: 'server-session'
      }), action) === true;
    }
  ])));
}


/**
 * Local operator provisioning is deliberately stricter than general CRM roles:
 * only an active administrator may provision or manage agent credentials.
 * The CLI separately verifies the administrator's current Argon2id password.
 */
export function createLocalAgentProvisioningPolicies() {
  const isAdministrator = actor => actor?.role === 'admin';
  const agentTargetOnly = ({ actor, target }) =>
    isAdministrator(actor) && target?.role === 'agent';
  return Object.freeze({
    authorizeProvisionEmployee: ({ actor, employee }) =>
      isAdministrator(actor) && employee?.role === 'agent',
    authorizeIssueActivationToken: agentTargetOnly,
    authorizeIssuePasswordResetToken: agentTargetOnly,
    authorizeDeactivateEmployee: agentTargetOnly
  });
}
