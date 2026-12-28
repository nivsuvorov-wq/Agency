import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeDeactivationHttpHandler } from '../src/employee-deactivation-http.mjs';

const adminId = '123e4567-e89b-42d3-a456-426614174000';
const employeeId = '223e4567-e89b-42d3-a456-426614174000';
const requestId = '323e4567-e89b-42d3-a456-426614174000';

function harness(overrides = {}) {
  const calls = [];
  const repositoryCalls = [];
  const dependencies = {
    credentialRepository: {
      async deactivateEmployee(command) {
        repositoryCalls.push(command);
        return {
          deactivated: true,
          revokedSessions: 2,
          revokedTokens: 1,
          revokedFirstLoginChallenges: 1
        };
      }
    },
    async resolvePrincipal() { return { userId: adminId, role: 'admin', active: true }; },
    async authorizeAction(principal, action) { calls.push(['authorize', principal.userId, action]); return true; },
    async verifyMutationRequest() { calls.push(['integrity']); return true; },
    async consumeRateLimit(_request, principal, purpose) { calls.push(['rate', principal.userId, purpose]); return true; },
    ...overrides
  };
  return {
    handler: createEmployeeDeactivationHttpHandler(dependencies),
    calls,
    repositoryCalls
  };
}

function request(overrides = {}) {
  return {
    method: 'POST',
    url: '/api/auth/employees/' + employeeId + '/deactivate',
    body: {},
    bodyBytes: 2,
    requestId,
    headers: { origin: 'https://crm.example.test', 'x-csrf-token': 'C'.repeat(43) },
    ...overrides
  };
}

test('admin deactivation passes session, mutation integrity and named action before atomic repository offboarding', async () => {
  const h = harness();
  const result = await h.handler(request());
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, {
    ok: true,
    deactivated: true,
    revokedSessions: 2,
    revokedTokens: 1,
    revokedFirstLoginChallenges: 1
  });
  assert.deepEqual(h.repositoryCalls, [{
    actorId: adminId,
    userId: employeeId,
    requestId
  }]);
  assert.deepEqual(h.calls, [
    ['integrity'],
    ['authorize', adminId, 'auth.employee.deactivate'],
    ['rate', adminId, 'deactivation']
  ]);
});

test('only an active admin can deactivate; other roles are denied before integrity, action, rate limit or database access', async () => {
  for (const role of ['agent', 'manager', 'operations']) {
    const h = harness({
      async resolvePrincipal() { return { userId: adminId, role, active: true }; }
    });
    const result = await h.handler(request());
    assert.equal(result.status, 403, role);
    assert.deepEqual(h.calls, [], role);
    assert.deepEqual(h.repositoryCalls, [], role);
  }
  const inactive = harness({
    async resolvePrincipal() { return { userId: adminId, role: 'admin', active: false }; }
  });
  assert.equal((await inactive.handler(request())).status, 403);
  assert.deepEqual(inactive.repositoryCalls, []);
});

test('deactivation rejects malformed target, method, query, body and request identity before dependencies', async () => {
  const h = harness();
  for (const candidate of [
    request({ url: '/api/auth/employees/not-a-uuid/deactivate' }),
    request({ method: 'GET' }),
    request({ url: request().url + '?force=true' }),
    request({ body: { force: true }, bodyBytes: 14 }),
    request({ body: [], bodyBytes: 2 }),
    request({ body: null, bodyBytes: 4 }),
    request({ body: 'empty object is not a JSON object', bodyBytes: 34 }),
    request({ body: 7, bodyBytes: 1 }),
    request({ bodyBytes: 0 }),
    request({ requestId: 'not-a-uuid' })
  ]) {
    const result = await h.handler(candidate);
    assert.ok([400, 404, 405].includes(result.status));
  }
  assert.deepEqual(h.calls, []);
  assert.deepEqual(h.repositoryCalls, []);
});

test('deactivation fails closed on authentication, integrity, authorization and rate-limit failures', async () => {
  const cases = [
    [{ async resolvePrincipal() { throw Object.assign(new Error('down'), { status: 503 }); } }, 503],
    [{ async resolvePrincipal() { throw Object.assign(new Error('bad session'), { status: 401 }); } }, 401],
    [{ async verifyMutationRequest() { return false; } }, 403],
    [{ async authorizeAction() { return false; } }, 403],
    [{ async authorizeAction() { throw new Error('private'); } }, 503],
    [{ async consumeRateLimit() { return false; } }, 429],
    [{ async consumeRateLimit() { throw new Error('private'); } }, 503]
  ];
  for (const [overrides, status] of cases) {
    const h = harness(overrides);
    const result = await h.handler(request());
    assert.equal(result.status, status);
    assert.deepEqual(h.repositoryCalls, []);
  }
});

test('repository authorization denials stay 403 and repository failures are generic 503', async () => {
  const denied = harness({
    credentialRepository: {
      async deactivateEmployee() { throw Object.assign(new Error('forbidden'), { status: 403 }); }
    }
  });
  assert.equal((await denied.handler(request())).status, 403);
  const failed = harness({
    credentialRepository: {
      async deactivateEmployee() { throw new Error('private database details'); }
    }
  });
  const result = await failed.handler(request());
  assert.equal(result.status, 503);
  assert.deepEqual(result.body, { error: 'employee_deactivation_unavailable' });
});
