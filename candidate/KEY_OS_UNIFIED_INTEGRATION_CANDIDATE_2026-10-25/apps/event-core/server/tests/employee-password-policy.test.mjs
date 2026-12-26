import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeePasswordPolicy } from '../src/employee-password-policy.mjs';

test('policy requires an explicit common/compromised-password checker', () => {
  assert.throws(() => createEmployeePasswordPolicy(), /common_or_compromised_password_checker_required/);
});

test('all roles require a 12-code-point minimum', async () => {
  const policy = createEmployeePasswordPolicy({ isCommonOrCompromised: async () => false });
  assert.equal(await policy('a'.repeat(11), { role: 'agent', purpose: 'activation' }), false);
  assert.equal(await policy('a'.repeat(12), { role: 'agent', purpose: 'activation' }), true);
  assert.equal(await policy('a'.repeat(11), { role: 'manager', purpose: 'password_reset' }), false);
  assert.equal(await policy('a'.repeat(12), { role: 'manager', purpose: 'password_reset' }), true);
  assert.equal(await policy('a'.repeat(12), { role: 'admin', purpose: 'activation' }), true);
  assert.equal(await policy('a'.repeat(12), { role: 'operations', purpose: 'activation' }), true);
  assert.equal(await policy('a'.repeat(12), { role: 'agent', purpose: 'first_login_change' }), true);
});

test('password length counts Unicode code points, not UTF-16 code units', async () => {
  const policy = createEmployeePasswordPolicy({ isCommonOrCompromised: async () => false });
  assert.equal(await policy('😀'.repeat(11), { role: 'agent', purpose: 'activation' }), false);
  assert.equal(await policy('😀'.repeat(12), { role: 'agent', purpose: 'activation' }), true);
});

test('common or compromised passwords are rejected and checker failures fail closed', async () => {
  const compromised = createEmployeePasswordPolicy({ isCommonOrCompromised: async () => true });
  const unavailable = createEmployeePasswordPolicy({ isCommonOrCompromised: async () => { throw new Error('offline'); } });
  const password = 'a'.repeat(15);
  const context = { role: 'agent', purpose: 'activation' };
  assert.equal(await compromised(password, context), false);
  assert.equal(await unavailable(password, context), false);
});

test('unknown roles and purposes are rejected', async () => {
  const policy = createEmployeePasswordPolicy({ isCommonOrCompromised: async () => false });
  assert.equal(await policy('a'.repeat(20), { role: 'viewer', purpose: 'activation' }), false);
  assert.equal(await policy('a'.repeat(20), { role: 'agent', purpose: 'other' }), false);
});
