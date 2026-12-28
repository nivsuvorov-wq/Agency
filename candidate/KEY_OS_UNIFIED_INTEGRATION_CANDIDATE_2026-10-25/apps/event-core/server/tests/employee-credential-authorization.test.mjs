import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeCredentialAuthorizationPolicies } from '../src/employee-credential-authorization.mjs';

const admin = { id: '00000000-0000-4000-8000-000000000001', role: 'admin' };
const manager = { id: '00000000-0000-4000-8000-000000000002', role: 'manager' };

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
    ['authorizeIssueTemporaryPassword', 'auth.employee.temporary_password.issue']
  ]) {
    assert.equal(await policies[name]({ actor: admin }), true);
    assert.equal(calls.at(-1).action, action);
    assert.equal(calls.at(-1).principal.userId, admin.id);
    assert.equal(calls.at(-1).principal.authMethod, 'server-session');
  }
  for (const [name, action] of [
    ['authorizeIssueActivationToken', 'auth.employee.activation.issue'],
    ['authorizeIssuePasswordResetToken', 'auth.employee.password_reset.issue'],
    ['authorizeDeactivateEmployee', 'auth.employee.deactivate']
  ]) {
    assert.equal(await policies[name]({ actor: admin }), true);
    assert.equal(calls.at(-1).action, action);
  }
});

test('temporary password provisioning and reissue are denied to managers before host authorization', async () => {
  const calls = [];
  const policies = createEmployeeCredentialAuthorizationPolicies({
    authorizeAction: async (_principal, action) => { calls.push(action); return true; }
  });
  assert.equal(await policies.authorizeProvisionEmployee({ actor: manager }), false);
  assert.equal(await policies.authorizeIssueTemporaryPassword({ actor: manager }), false);
  assert.deepEqual(calls, []);
});

test('missing or malformed actor is denied without calling the host authorizer', async () => {
  let calls = 0;
  const policies = createEmployeeCredentialAuthorizationPolicies({
    authorizeAction: async () => { calls += 1; return true; }
  });
  assert.equal(await policies.authorizeIssueActivationToken({ actor: null }), false);
  assert.equal(await policies.authorizeIssueActivationToken({ actor: { id: 'x', role: 'manager' } }), false);
  assert.equal(await policies.authorizeIssueActivationToken({
    actor: { id: '00000000-0000-0000-0000-000000000001', role: 'manager' }
  }), false, 'UUID-shaped identifiers with an invalid version/variant are rejected');
  assert.equal(calls, 0);
});

test('policy construction requires the canonical action authorizer', () => {
  assert.throws(() => createEmployeeCredentialAuthorizationPolicies(), /employee_action_authorizer_required/);
});


test('employee deactivation repository policy is admin-only and rejects other roles before host authorization', async () => {
  const calls = [];
  const policies = createEmployeeCredentialAuthorizationPolicies({
    authorizeAction: async (_principal, action) => { calls.push(action); return true; }
  });
  assert.equal(await policies.authorizeDeactivateEmployee({ actor: admin }), true);
  assert.equal(calls, ['auth.employee.deactivate'].join(',') === calls.join(',') ? calls.length === 1 : false);
  for (const actor of [agent, manager, operations]) {
    assert.equal(await policies.authorizeDeactivateEmployee({ actor }), false);
  }
  assert.equal(calls.length, 1);
});


test('employee deactivation repository policy is admin-only and rejects other roles before host authorization', async () => {
  const calls = [];
  const policies = createEmployeeCredentialAuthorizationPolicies({
    authorizeAction: async (_principal, action) => { calls.push(action); return true; }
  });
  assert.equal(await policies.authorizeDeactivateEmployee({ actor: admin }), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0], 'auth.employee.deactivate');
  for (const actor of [agent, manager, operations]) {
    assert.equal(await policies.authorizeDeactivateEmployee({ actor }), false);
  }
  assert.equal(calls.length, 1);
});
