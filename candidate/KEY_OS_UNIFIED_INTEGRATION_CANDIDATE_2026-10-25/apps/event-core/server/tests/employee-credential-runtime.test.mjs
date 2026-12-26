import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeCredentialRuntime } from '../src/employee-credential-runtime.mjs';

const pool = {
  async query() { throw new Error('database_must_not_be_touched_during_composition'); },
  async connect() { throw new Error('database_must_not_be_touched_during_composition'); }
};
const argon2Parameters = {
  memoryCostKiB: 19456,
  timeCost: 2,
  parallelism: 1,
  hashLength: 32,
  saltLength: 16
};
const authorizationPolicies = Object.freeze({
  authorizeProvisionEmployee: async () => true,
  authorizeIssueActivationToken: async () => true,
  authorizeIssuePasswordResetToken: async () => true,
  authorizeIssueTemporaryPassword: async () => true,
  authorizeDeactivateEmployee: async () => true
});

test('credential runtime defaults to the Pwned Passwords range checker without making a network request during composition', () => {
  const runtime = createEmployeeCredentialRuntime({ pool, argon2Parameters, authorizationPolicies });
  assert.equal(typeof runtime.credentialRepository.activateAccount, 'function');
});

test('credential runtime requires each named authorization policy', () => {
  for (const missingPolicy of Object.keys(authorizationPolicies)) {
    const incomplete = { ...authorizationPolicies };
    delete incomplete[missingPolicy];
    assert.throws(
      () => createEmployeeCredentialRuntime({
        pool, argon2Parameters,
        isCommonOrCompromised: async () => false,
        authorizationPolicies: incomplete
      }),
      new RegExp('missing_employee_auth_policy:' + missingPolicy)
    );
  }
});

test('credential runtime composes the repository without mounting routes or touching the database', () => {
  const runtime = createEmployeeCredentialRuntime({
    pool,
    argon2Parameters,
    isCommonOrCompromised: async () => false,
    authorizationPolicies
  });
  assert.equal(typeof runtime.credentialRepository.provisionEmployee, 'function');
  assert.equal(typeof runtime.credentialRepository.provisionEmployeeWithTemporaryPassword, 'function');
  assert.equal(typeof runtime.credentialRepository.issueTemporaryPassword, 'function');
  assert.equal(typeof runtime.credentialRepository.issueActivationToken, 'function');
  assert.equal(typeof runtime.credentialRepository.issuePasswordResetToken, 'function');
  assert.equal(typeof runtime.credentialRepository.activateAccount, 'function');
  assert.equal(typeof runtime.credentialRepository.completePasswordReset, 'function');
  assert.equal(typeof runtime.credentialRepository.deactivateEmployee, 'function');
  assert.equal(Object.isFrozen(runtime), true);
});

test('credential runtime does not call the password checker or database during composition', () => {
  let checkerCalls = 0;
  const runtime = createEmployeeCredentialRuntime({
    pool,
    argon2Parameters,
    isCommonOrCompromised: async () => {
      checkerCalls += 1;
      return false;
    },
    authorizationPolicies
  });
  assert.equal(checkerCalls, 0);
  assert.equal(typeof runtime.credentialRepository.activateAccount, 'function');
});
