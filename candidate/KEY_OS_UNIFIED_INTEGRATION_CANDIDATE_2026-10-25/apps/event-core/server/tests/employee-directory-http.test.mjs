import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeDirectoryHttpHandler } from '../src/employee-directory-http.mjs';

const admin = { userId: '123e4567-e89b-42d3-a456-426614174000', role: 'admin', active: true };
const employees = [{
  id: '223e4567-e89b-42d3-a456-426614174000',
  username: 'agent.one',
  displayName: 'Agent One',
  active: true,
  activatedAt: '2026-12-01T10:00:00.000Z'
}];

function harness(overrides = {}) {
  const calls = [];
  const dependencies = {
    employeeDirectoryRepository: {
      async listAdminEmployeeDirectory(principal, options) {
        calls.push(['list', principal.userId, options.limit]);
        return employees;
      }
    },
    async resolvePrincipal() { return admin; },
    async authorizeAction(principal, action) {
      calls.push(['authorize', principal.userId, action]);
      return true;
    },
    ...overrides
  };
  return { handler: createEmployeeDirectoryHttpHandler(dependencies), calls };
}

test('admin directory returns only the bounded employee allowlist through the named read capability', async () => {
  const h = harness();
  const result = await h.handler({ method: 'GET', url: '/api/auth/employees' });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { employees });
  assert.deepEqual(h.calls, [
    ['authorize', admin.userId, 'auth.employee.directory.read'],
    ['list', admin.userId, 100]
  ]);
  assert.equal(result.headers['cache-control'], 'no-store');
});

test('employee directory rejects non-admin, unauthenticated, malformed and unavailable authorization paths', async () => {
  const cases = [
    [{ async resolvePrincipal() { throw Object.assign(new Error('bad session'), { status: 401 }); } }, 401],
    [{ async resolvePrincipal() { throw Object.assign(new Error('db down'), { status: 503 }); } }, 503],
    [{ async resolvePrincipal() { return { ...admin, role: 'manager' }; } }, 403],
    [{ async authorizeAction() { return false; } }, 403],
    [{ async authorizeAction() { throw new Error('private'); } }, 503]
  ];
  for (const [overrides, status] of cases) {
    const h = harness(overrides);
    const result = await h.handler({ method: 'GET', url: '/api/auth/employees' });
    assert.equal(result.status, status);
    assert.deepEqual(h.calls.filter(call => call[0] === 'list'), []);
  }
});

test('employee directory accepts only GET and a single bounded limit query', async () => {
  const h = harness();
  for (const request of [
    { method: 'POST', url: '/api/auth/employees' },
    { method: 'GET', url: '/api/auth/employees?role=admin' },
    { method: 'GET', url: '/api/auth/employees?limit=101' },
    { method: 'GET', url: '/api/auth/employees?limit=0' },
    { method: 'GET', url: '/api/auth/employees?limit=10&limit=20' }
  ]) {
    const result = await h.handler(request);
    assert.ok([400, 405].includes(result.status));
  }
  assert.equal(h.calls.length, 0);
});

test('employee directory fails closed on malformed repository output', async () => {
  const h = harness({
    employeeDirectoryRepository: {
      async listAdminEmployeeDirectory() {
        return [{ ...employees[0], email: 'must-not-be-returned', active: 'yes' }];
      }
    }
  });
  const result = await h.handler({ method: 'GET', url: '/api/auth/employees' });
  assert.equal(result.status, 503);
  assert.deepEqual(result.body, { error: 'employee_directory_unavailable' });
});
