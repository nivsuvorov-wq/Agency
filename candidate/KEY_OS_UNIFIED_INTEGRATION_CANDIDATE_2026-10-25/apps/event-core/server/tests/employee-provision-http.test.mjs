import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createEmployeeProvisionHttpHandler } from '../src/employee-provision-http.mjs';

const actorId = randomUUID();
const employeeId = randomUUID();
const idempotencyKey = randomUUID();
const requestId = randomUUID();
const token = 'A'.repeat(43);
const expiresAt = new Date(Date.now() + 3600000);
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
    provisionEmployee: async command => { calls.push(['provision', command]); return { duplicate: false, userId: employeeId }; },
    issueActivationToken: async command => { calls.push(['issue', command]); return { token, purpose: 'activation', userId: employeeId, recipientEmail: body.email, expiresAt }; },
    revokeIssuedOneTimeToken: async command => { calls.push(['revoke', command]); return { revoked: true }; }
  };
  const handler = createEmployeeProvisionHttpHandler({
    credentialRepository,
    resolvePrincipal: async () => ({ userId: actorId, role: 'admin', active: true }),
    authorizeAction: async (_principal, action) => action === 'auth.employee.provision',
    verifyMutationRequest: async () => true,
    consumeRateLimit: async () => true,
    deliverCredentialLink: async message => { calls.push(['deliver', message]); },
    tokenTtlSeconds: 3600,
    ...overrides
  });
  return { handler, calls, credentialRepository };
}
function request(overrides = {}) {
  return {
    method: 'POST',
    url: '/api/auth/employees',
    body,
    bodyBytes: Buffer.byteLength(JSON.stringify(body)),
    requestId,
    remoteAddress: '127.0.0.1',
    ...overrides
  };
}

test('creates an agent and sends a one-time activation invitation without returning the token', async () => {
  const { handler, calls } = dependencies();
  const result = await handler(request());
  assert.equal(result.status, 202);
  assert.deepEqual(result.body, { ok: true, employeeId, invitationSent: true });
  assert.equal(calls[0][0], 'provision');
  assert.equal(calls[1][0], 'issue');
  assert.equal(calls[2][0], 'deliver');
  assert.equal(calls[2][1].token, token);
  assert.equal(JSON.stringify(result).includes(token), false);
});

test('rejects manager requests with a non-agent role before provisioning', async () => {
  const { handler, calls } = dependencies();
  const invalidBody = { ...body, role: 'admin' };
  const result = await handler(request({ body: invalidBody, bodyBytes: Buffer.byteLength(JSON.stringify(invalidBody)) }));
  assert.equal(result.status, 400);
  assert.equal(calls.length, 0);
});

test('allows an active manager to provision an agent and issue its activation invitation', async () => {
  const { handler, calls } = dependencies({ resolvePrincipal: async () => ({ userId: actorId, role: 'manager', active: true }) });
  const result = await handler(request());
  assert.equal(result.status, 202);
  assert.equal(result.body.invitationSent, true);
  assert.equal(calls[0][0], 'provision');
  assert.equal(calls[2][0], 'deliver');
});

test('retries invitation delivery for an idempotently provisioned employee without creating a second account', async () => {
  const calls = [];
  const { handler } = dependencies({
    credentialRepository: {
      provisionEmployee: async command => {
        calls.push(['provision', command]);
        return { duplicate: true, userId: employeeId };
      },
      issueActivationToken: async command => {
        calls.push(['issue', command]);
        return { token, purpose: 'activation', userId: employeeId, recipientEmail: body.email, expiresAt };
      },
      revokeIssuedOneTimeToken: async command => {
        calls.push(['revoke', command]);
        return { revoked: true };
      }
    },
    deliverCredentialLink: async message => { calls.push(['deliver', message]); }
  });
  const result = await handler(request());
  assert.equal(result.status, 202);
  assert.equal(result.body.employeeId, employeeId);
  assert.equal(calls.filter(call => call[0] === 'provision').length, 1);
  assert.equal(calls.filter(call => call[0] === 'issue').length, 1);
  assert.equal(calls.filter(call => call[0] === 'deliver').length, 1);
});

test('revokes an issued activation token when email delivery fails', async () => {
  const { handler, calls } = dependencies({ deliverCredentialLink: async () => { throw new Error('relay unavailable'); } });
  const result = await handler(request());
  assert.equal(result.status, 503);
  assert.equal(result.body.error, 'employee_invitation_unavailable');
  assert.equal(calls.at(-1)[0], 'revoke');
  assert.equal(calls.at(-1)[1].token, token);
});

test('requires a valid idempotency key and exact request shape', async () => {
  const { handler, calls } = dependencies();
  const invalidBody = { ...body, idempotencyKey: 'not-a-uuid', extra: true };
  const result = await handler(request({ body: invalidBody, bodyBytes: Buffer.byteLength(JSON.stringify(invalidBody)) }));
  assert.equal(result.status, 400);
  assert.equal(calls.length, 0);
});
