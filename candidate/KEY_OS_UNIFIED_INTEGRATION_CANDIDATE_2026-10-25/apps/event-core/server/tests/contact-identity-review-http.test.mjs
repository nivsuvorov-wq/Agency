import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmHttpHandler } from '../src/crm-http.mjs';

const caseId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const contactId = 'd8b0d1e2-1234-4234-9234-123456789abc';
const eventId = 'e8b0d1e2-1234-4234-9234-123456789abc';
const requestId = '018f47a2-7f10-7a11-8b12-9c13d4e5f678';

function runtime(role = 'manager', { allowed = true, csrf = true } = {}) {
  const calls = [];
  const repository = {
    async listOpenCases(principal, options) { calls.push(['list', principal, options]); return [{ caseId, participants: [{ contactId, name: 'Synthetic', phone: '+7 900 000-00-01', email: 'synthetic@example.test' }] }]; },
    async listActiveMerges(principal, options) { calls.push(['merges', principal, options]); return [{ mergeEventId: eventId }]; },
    async mergeReviewCase(principal, command) { calls.push(['merge', principal, command]); return { duplicate: false, ...command, mergeEventIds: [eventId] }; },
    async unmergeContact(principal, command) { calls.push(['unmerge', principal, command]); return { duplicate: false, ...command, unmergeEventId: eventId }; }
  };
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => ({ userId: 'a8b0d1e2-1234-4234-9234-123456789abc', role, active: true, authMethod: 'server-session', sessionIdHash: 'a'.repeat(64) }),
    leadRepository: {}, taskRepository: {}, contactIdentityReviewRepository: repository,
    authorizeAction: async (_principal, action) => allowed && action === 'contact.identity.review.agency',
    verifyMutationRequest: async () => csrf
  });
  return { handler, calls };
}

test('only an authorized manager can enumerate contact collision cases', async () => {
  const manager = runtime();
  const response = await manager.handler({ method: 'GET', url: '/api/crm/contact-identity/reviews?limit=20' });
  assert.equal(response.status, 200);
  assert.equal(response.body.items[0].participants[0].email, 'synthetic@example.test');
  assert.equal(manager.calls.length, 1);

  const agent = runtime('agent');
  assert.equal((await agent.handler({ method: 'GET', url: '/api/crm/contact-identity/reviews' })).status, 403);
  assert.equal(agent.calls.length, 0);

  const unauthorized = runtime('manager', { allowed: false });
  assert.equal((await unauthorized.handler({ method: 'GET', url: '/api/crm/contact-identity/reviews' })).status, 403);
  assert.equal(unauthorized.calls.length, 0);
});

test('only the protected manager route lists active alias relationships for unmerge', async () => {
  const manager = runtime();
  const response = await manager.handler({ method: 'GET', url: '/api/crm/contact-identity/merge-events?limit=10' });
  assert.equal(response.status, 200);
  assert.equal(response.body.items[0].mergeEventId, eventId);
  assert.equal(manager.calls[0][0], 'merges');
  const agent = runtime('agent');
  assert.equal((await agent.handler({ method: 'GET', url: '/api/crm/contact-identity/merge-events' })).status, 403);
  assert.equal(agent.calls.length, 0);
});

test('manager merge endpoint validates CSRF, UUID command fields and exact request shape', async () => {
  const manager = runtime();
  const path = '/api/crm/contact-identity/reviews/' + caseId + '/merge';
  const body = { requestId, survivorContactId: contactId };
  const rejected = runtime('manager', { csrf: false });
  assert.equal((await rejected.handler({ method: 'POST', url: path, body })).status, 403);
  assert.equal(rejected.calls.length, 0);

  const response = await manager.handler({ method: 'POST', url: path, body });
  assert.equal(response.status, 201);
  assert.deepEqual(manager.calls[0][2], { reviewCaseId: caseId, survivorContactId: contactId, requestId });
  assert.equal((await manager.handler({ method: 'POST', url: path, body: { ...body, rawPhone: '+7 900 000-00-01' } })).status, 400);
});

test('manager unmerge endpoint accepts only an opaque request ID', async () => {
  const manager = runtime();
  const path = '/api/crm/contact-identity/merge-events/' + eventId + '/unmerge';
  const response = await manager.handler({ method: 'POST', url: path, body: { requestId } });
  assert.equal(response.status, 201);
  assert.deepEqual(manager.calls[0][2], { mergeEventId: eventId, requestId });
  assert.equal((await manager.handler({ method: 'POST', url: path, body: { requestId, contactEmail: 'private@example.test' } })).status, 400);
});
