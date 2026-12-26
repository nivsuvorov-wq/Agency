import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createEmployeeProvisionHttpHandler, employeeProvisionRateLimitSubject } from '../src/employee-provision-http.mjs';

const actorId = randomUUID();
const employeeId = randomUUID();
const idempotencyKey = randomUUID();
const requestId = randomUUID();
const temporaryPassword = 'T'.repeat(43);
const expiresAt = new Date(Date.now() + 86400000);
const body = {
  displayName: 'Новый агент',
  email: 'agent@example.test',
  username: 'new.agent',
  role: 'agent',
  idempotencyKey
};

function dependencies(overrides = {}) {
  const calls = [];
  const credentialRepository = {
    provisionEmployeeWithTemporaryPassword: async command => {
      calls.push(['provision', command]);
      return { duplicate: false, userId: employeeId, username: body.username, temporaryPassword, expiresAt };
    },
    issueTemporaryPassword: async command => {
      calls.push(['reissue', command]);
      return { duplicate: false, userId: employeeId, username: body.username, temporaryPassword, expiresAt };
    }
  };
  const handler = createEmployeeProvisionHttpHandler({
    credentialRepository,
    resolvePrincipal: async () => ({ userId: actorId, role: 'admin', active: true }),
    authorizeAction: async (_principal, action) => {
      calls.push(['authorize', action]);
      return action === 'auth.employee.provision' || action === 'auth.employee.temporary_password.issue';
    },
    verifyMutationRequest: async () => true,
    consumeRateLimit: async (_request, _principal, purpose) => {
      calls.push(['rate', purpose]);
      return true;
    },
    ...overrides
  });
  return { handler, calls, credentialRepository };
}
function request(overrides = {}) {
  return {
    method: 'POST',
    url: '/api/auth/employees',
    headers: { origin: 'https://crm.local', cookie: '__Host-key_os_session=opaque', 'x-csrf-token': 'C'.repeat(43) },
    body,
    bodyBytes: Buffer.byteLength(JSON.stringify(body)),
    requestId,
    remoteAddress: '127.0.0.1',
    ...overrides
  };
}

test('builds bounded rate-limit subjects accepted by the shared login limiter', () => {
  const provision = employeeProvisionRateLimitSubject('provision', actorId);
  const reissue = employeeProvisionRateLimitSubject('temporary_password_reissue', actorId);
  assert.match(provision, /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/);
  assert.match(reissue, /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/);
  assert.ok(provision.length <= 64);
  assert.ok(reissue.length <= 64);
  assert.notEqual(provision, reissue);
  assert.throws(() => employeeProvisionRateLimitSubject('unknown', actorId), /invalid_employee_provision_rate_limit_subject/);
});

test('creates an agent and returns a one-time temporary password with no-store headers', async () => {
  const { handler, calls } = dependencies();
  const result = await handler(request());
  assert.equal(result.status, 201);
  assert.deepEqual(result.body, {
    ok: true, employeeId, username: body.username, temporaryPassword, expiresAt: expiresAt.toISOString()
  });
  assert.equal(result.headers['cache-control'], 'no-store');
  assert.equal(result.headers['referrer-policy'], 'no-referrer');
  assert.equal(calls.find(call => call[0] === 'provision')[1].actorId, actorId);
  assert.equal(calls.some(call => call[0] === 'authorize' && call[1] === 'auth.employee.provision'), true);
  assert.equal(JSON.stringify(result).includes('permanentPassword'), false);
});

test('rejects manager provisioning before repository access', async () => {
  const { handler, calls } = dependencies({
    resolvePrincipal: async () => ({ userId: actorId, role: 'manager', active: true })
  });
  const result = await handler(request());
  assert.equal(result.status, 403);
  assert.equal(calls.some(call => call[0] === 'provision'), false);
});

test('rejects non-agent role and extra fields before provisioning', async () => {
  const { handler, calls } = dependencies();
  const invalidBody = { ...body, role: 'admin', extra: true };
  const result = await handler(request({ body: invalidBody, bodyBytes: Buffer.byteLength(JSON.stringify(invalidBody)) }));
  assert.equal(result.status, 400);
  assert.equal(calls.some(call => call[0] === 'provision'), false);
});

test('does not disclose a temporary password on idempotent duplicate provisioning', async () => {
  const { handler } = dependencies({
    credentialRepository: {
      provisionEmployeeWithTemporaryPassword: async () => ({ duplicate: true, userId: employeeId, username: body.username }),
      issueTemporaryPassword: async () => { throw new Error('must not reissue automatically'); }
    }
  });
  const result = await handler(request());
  assert.equal(result.status, 409);
  assert.deepEqual(result.body, { error: 'employee_already_provisioned', employeeId });
  assert.equal(JSON.stringify(result).includes(temporaryPassword), false);
});

test('reissues a temporary password only through the separate admin action', async () => {
  const { handler, calls } = dependencies();
  const reissue = request({
    url: '/api/auth/employees/new.agent/temporary-password',
    body: {},
    bodyBytes: 2
  });
  const result = await handler(reissue);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, {
    ok: true, employeeId, username: body.username, temporaryPassword, expiresAt: expiresAt.toISOString()
  });
  assert.equal(calls.some(call => call[0] === 'authorize' && call[1] === 'auth.employee.temporary_password.issue'), true);
  assert.equal(calls.some(call => call[0] === 'reissue'), true);
});

test('rejects reissue for non-admin principals and rate-limits administrator issuance', async () => {
  const nonAdmin = dependencies({
    resolvePrincipal: async () => ({ userId: actorId, role: 'manager', active: true })
  });
  const reissue = request({ url: '/api/auth/employees/new.agent/temporary-password', body: {}, bodyBytes: 2 });
  assert.equal((await nonAdmin.handler(reissue)).status, 403);
  assert.equal(nonAdmin.calls.some(call => call[0] === 'reissue'), false);

  const limited = dependencies({ consumeRateLimit: async () => false });
  assert.equal((await limited.handler(request())).status, 429);
  assert.equal(limited.calls.some(call => call[0] === 'provision'), false);
});

test('requires a valid idempotency key and exact request shape', async () => {
  const { handler, calls } = dependencies();
  const invalidBody = { ...body, idempotencyKey: 'not-a-uuid', extra: true };
  const result = await handler(request({ body: invalidBody, bodyBytes: Buffer.byteLength(JSON.stringify(invalidBody)) }));
  assert.equal(result.status, 400);
  assert.equal(calls.some(call => call[0] === 'provision'), false);
});
