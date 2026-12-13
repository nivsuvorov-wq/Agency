import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeCredentialIssueHttpHandler } from '../src/employee-credential-issue-http.mjs';

const actorId = '00000000-0000-4000-8000-000000000001';
const userId = '00000000-0000-4000-8000-000000000002';
const token = 'A'.repeat(43);
const principal = { userId: actorId, role: 'manager', active: true };
const base = {
  method: 'POST',
  url: `/api/auth/employees/${userId}/activation-link`,
  headers: { origin: 'https://app.example.test', 'content-type': 'application/json', 'x-csrf-token': 'B'.repeat(43) },
  body: null, bodyBytes: 0, requestId: 'issue-1'
};

function setup(overrides = {}) {
  const calls = [];
  const credentialRepository = {
    async issueActivationToken(command) {
      calls.push(['issue-activation', command]);
      return { token, userId, recipientEmail: 'agent@example.test', purpose: 'activation', expiresAt: new Date(Date.now() + 60 * 60 * 1000) };
    },
    async issuePasswordResetToken(command) {
      calls.push(['issue-reset', command]);
      return { token, userId, recipientEmail: 'agent@example.test', purpose: 'password_reset', expiresAt: new Date(Date.now() + 60 * 60 * 1000) };
    },
    async revokeIssuedOneTimeToken(command) { calls.push(['revoke', command]); return { revoked: true }; }
  };
  const handler = createEmployeeCredentialIssueHttpHandler({
    credentialRepository,
    resolvePrincipal: async () => principal,
    authorizeAction: async () => true,
    verifyMutationRequest: async () => true,
    consumeRateLimit: async () => true,
    deliverCredentialLink: async command => { calls.push(['deliver', command]); },
    tokenTtlSeconds: 1800,
    ...overrides
  });
  return { handler, calls };
}

test('manager issuance delivers token server-side and never returns it to browser', async () => {
  const { handler, calls } = setup();
  const result = await handler(base);
  assert.equal(result.status, 202);
  assert.deepEqual(result.body, { ok: true });
  assert.equal(JSON.stringify(result).includes(token), false);
  assert.equal(calls[0][0], 'issue-activation');
  assert.equal(calls[1][0], 'deliver');
  assert.equal(calls[1][1].token, token);
  assert.equal(calls[1][1].recipientEmail, 'agent@example.test');
});

test('password reset uses its separate action and repository operation', async () => {
  const actions = [];
  const { handler, calls } = setup({ authorizeAction: async (_principal, action) => { actions.push(action); return true; } });
  const result = await handler({ ...base, url: `/api/auth/employees/${userId}/password-reset-link` });
  assert.equal(result.status, 202);
  assert.equal(calls[0][0], 'issue-reset');
  assert.deepEqual(actions, ['auth.employee.password_reset.issue']);
});

test('agents and failed mutation-integrity checks cannot issue links', async () => {
  const { handler, calls } = setup({ resolvePrincipal: async () => ({ ...principal, role: 'agent' }) });
  assert.equal((await handler(base)).status, 403);
  const second = setup({ verifyMutationRequest: async () => false });
  assert.equal((await second.handler(base)).status, 403);
  assert.equal(calls.length, 0);
  assert.equal(second.calls.length, 0);
});

test('rate limit is checked before issuing a token', async () => {
  const { handler, calls } = setup({ consumeRateLimit: async () => false });
  assert.equal((await handler(base)).status, 429);
  assert.equal(calls.length, 0);
});

test('delivery failure revokes the just-issued token and returns a generic response', async () => {
  const { handler, calls } = setup({ deliverCredentialLink: async () => { throw new Error('provider detail'); } });
  const result = await handler(base);
  assert.equal(result.status, 503);
  assert.deepEqual(result.body, { error: 'credential_delivery_unavailable' });
  assert.equal(calls.some(call => call[0] === 'revoke' && call[1].token === token), true);
  assert.equal(JSON.stringify(result).includes(token), false);
});

test('handler refuses to construct without a delivery adapter and bounded token lifetime', () => {
  assert.throws(() => createEmployeeCredentialIssueHttpHandler({ tokenTtlSeconds: 10 }), /employee_credential_repository_required/);
  const { calls } = setup();
  assert.equal(calls.length, 0);
});
