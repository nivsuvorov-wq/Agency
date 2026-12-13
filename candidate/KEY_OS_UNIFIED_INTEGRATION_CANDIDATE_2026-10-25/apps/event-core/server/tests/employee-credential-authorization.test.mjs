import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeCredentialAuthorizationPolicies } from '../src/employee-credential-authorization.mjs';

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
