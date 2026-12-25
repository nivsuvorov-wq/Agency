import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeCredentialAuthorizationPolicies, createLocalAgentProvisioningPolicies } from '../src/employee-credential-authorization.mjs';

const actor = { id: '00000000-0000-4000-8000-000000000001', role: 'manager' };

test('credential repository policies map to canonical named actions with a trusted server principal', async () => {
  const calls = [];
  const policies = createEmployeeCredentialAuthorizationPolicies({
    authorizeAction: async (principal, action) => {
      calls.push({ principal, action });
      return principal.active === true;
    }
  });
  for (const [name, action] of [
    ['authorizeProvisionEmployee', 'auth.employee.provision'],
    ['authorizeIssueActivationToken', 'auth.employee.activation.issue'],
    ['authorizeIssuePasswordResetToken', 'auth.employee.password_reset.issue'],
    ['authorizeDeactivateEmployee', 'auth.employee.deactivate']
  ]) {
    assert.equal(await policies[name]({ actor }), true);
    assert.equal(calls.at(-1).action, action);
    assert.equal(calls.at(-1).principal.userId, actor.id);
    assert.equal(calls.at(-1).principal.authMethod, 'server-session');
  }
});

test('missing or malformed actor is denied without calling the host authorizer', async () => {
  let calls = 0;
  const policies = createEmployeeCredentialAuthorizationPolicies({
    authorizeAction: async () => { calls += 1; return true; }
  });
  assert.equal(await policies.authorizeIssueActivationToken({ actor: null }), false);
  assert.equal(await policies.authorizeIssueActivationToken({ actor: { id: 'x', role: 'manager' } }), false);
  assert.equal(calls, 0);
});

test('policy construction requires the canonical action authorizer', () => {
  assert.throws(() => createEmployeeCredentialAuthorizationPolicies(), /employee_action_authorizer_required/);
});


test('local agent provisioning and credential lifecycle are admin-only', async () => {
  const policies = createLocalAgentProvisioningPolicies();
  const admin = { id: actor.id, role: 'admin' };
  const manager = { id: actor.id, role: 'manager' };
  const agent = { id: '00000000-0000-4000-8000-000000000002', role: 'agent' };
  const command = { target: agent };
  assert.equal(await policies.authorizeProvisionEmployee({ actor: admin, employee: agent }), true);
  assert.equal(await policies.authorizeIssueActivationToken({ actor: admin, target: agent }), true);
  assert.equal(await policies.authorizeIssuePasswordResetToken({ actor: admin, target: agent }), true);
  assert.equal(await policies.authorizeDeactivateEmployee({ actor: admin, target: agent }), true);
  assert.equal(await policies.authorizeProvisionEmployee({ actor: manager, employee: agent }), false);
  assert.equal(await policies.authorizeIssueActivationToken({ actor: manager, target: agent }), false);
  assert.equal(await policies.authorizeIssuePasswordResetToken({ actor: manager, target: agent }), false);
  assert.equal(await policies.authorizeDeactivateEmployee({ actor: manager, target: agent }), false);
  assert.equal(await policies.authorizeProvisionEmployee({ actor: admin, employee: { ...agent, role: 'manager' } }), false);
});
