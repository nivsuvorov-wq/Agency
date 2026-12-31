import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmHttpHandler } from '../src/crm-http.mjs';

const dealId = '11111111-1111-4111-8111-111111111111';
const actorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const principal = Object.freeze({ userId: actorId, role: 'manager', active: true });

function handler({ allowed = true, mutationAllowed = true } = {}) {
  const calls = [];
  const event = {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    deal_id: dealId,
    sequence_no: 2,
    from_status: 'booking_confirmed',
    to_status: 'documents_requested',
    note: 'Документы запрошены у застройщика',
    actor_id: actorId
  };
  const instance = createCrmHttpHandler({
    resolvePrincipal: async () => principal,
    leadRepository: {},
    taskRepository: {},
    dealScopeRepository: { async getDealById() { return { id: dealId }; } },
    dealLifecycleRepository: {
      async list(...args) { calls.push(['list', ...args]); return [event]; },
      async transition(...args) { calls.push(['transition', ...args]); return { duplicate: false, event }; }
    },
    authorizeAction: async (_principal, action, resource) => {
      calls.push(['authorize', action, resource]);
      return allowed;
    },
    verifyMutationRequest: async () => mutationAllowed
  });
  return { instance, calls, event };
}

test('deal lifecycle GET is scoped, authorized and returns append-only events', async () => {
  const h = handler();
  const response = await h.instance({ method: 'GET', url: '/api/crm/deals/' + dealId + '/lifecycle' });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.items, [h.event]);
  assert.deepEqual(h.calls, [
    ['authorize', 'deal.read', { resourceType: 'deal', resourceId: dealId }],
    ['list', principal, dealId, { limit: 200 }]
  ]);
});

test('deal lifecycle POST requires CSRF and named lifecycle permission', async () => {
  const h = handler();
  const response = await h.instance({
    method: 'POST',
    url: '/api/crm/deals/' + dealId + '/lifecycle',
    requestId: 'deal-lifecycle-request-1',
    body: { toStatus: 'documents_requested', note: 'Документы запрошены', idempotencyKey: 'deal-lifecycle-1' }
  });
  assert.equal(response.status, 201);
  assert.deepEqual(h.calls, [
    ['authorize', 'deal.lifecycle.update', { resourceType: 'deal', resourceId: dealId }],
    ['transition', principal, dealId, {
      toStatus: 'documents_requested', note: 'Документы запрошены', idempotencyKey: 'deal-lifecycle-1'
    }]
  ]);

  const noCsrf = handler({ mutationAllowed: false });
  const denied = await noCsrf.instance({
    method: 'POST',
    url: '/api/crm/deals/' + dealId + '/lifecycle',
    requestId: 'deal-lifecycle-request-2',
    body: { toStatus: 'documents_requested', idempotencyKey: 'deal-lifecycle-2' }
  });
  assert.equal(denied.status, 403);
  assert.equal(noCsrf.calls.some(call => call[0] === 'transition'), false);

  const noPermission = handler({ allowed: false });
  const forbidden = await noPermission.instance({
    method: 'POST',
    url: '/api/crm/deals/' + dealId + '/lifecycle',
    requestId: 'deal-lifecycle-request-3',
    body: { toStatus: 'documents_requested', idempotencyKey: 'deal-lifecycle-3' }
  });
  assert.equal(forbidden.status, 403);
  assert.equal(noPermission.calls.some(call => call[0] === 'transition'), false);
});

test('deal lifecycle route rejects unknown fields, query strings and unsupported methods', async () => {
  const h = handler();
  const base = { toStatus: 'documents_requested', idempotencyKey: 'deal-lifecycle-4' };
  assert.equal((await h.instance({
    method: 'POST', url: '/api/crm/deals/' + dealId + '/lifecycle?unexpected=1',
    requestId: 'query', body: base
  })).status, 400);
  assert.equal((await h.instance({
    method: 'POST', url: '/api/crm/deals/' + dealId + '/lifecycle',
    requestId: 'spoof', body: { ...base, actorId }
  })).status, 400);
  assert.equal((await h.instance({
    method: 'PATCH', url: '/api/crm/deals/' + dealId + '/lifecycle',
    requestId: 'method', body: base
  })).status, 405);
  assert.equal(h.calls.some(call => call[0] === 'transition'), false);
});
