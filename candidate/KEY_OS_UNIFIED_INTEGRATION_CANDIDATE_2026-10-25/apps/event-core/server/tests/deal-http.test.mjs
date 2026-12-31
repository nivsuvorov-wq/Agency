import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmHttpHandler } from '../src/crm-http.mjs';

const managerId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const agentId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const dealId = 'd8b0d1e2-1234-4234-9234-123456789abc';
const propertyId = 'e8b0d1e2-1234-4234-9234-123456789abc';
const bookedAt = '2026-12-31T12:00:00.000Z';

function harness({ principal = { userId: managerId, role: 'manager', active: true }, deal = null } = {}) {
  const createCalls = [], scopeCalls = [];
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => principal,
    leadRepository: {
      async listAssignedLeads() { return []; },
      async listAllLeadsForManager() { return []; }
    },
    taskRepository: { async listAssignedTasks() { return []; } },
    dealRepository: {
      async createDeal(command) {
        createCalls.push(command);
        return { duplicate: false, dealId, leadId, contactId: 'contact-1', bookingAgentId: agentId, propertyId, bookedAt };
      }
    },
    dealScopeRepository: {
      async listDeals(p, options) { scopeCalls.push(['list', p.userId, options]); return [{ id: dealId }]; },
      async listDealsForLead(p, id) { scopeCalls.push(['lead-list', p.userId, id]); return [{ id: dealId }]; },
      async getDealById(p, id) { scopeCalls.push(['get', p.userId, id]); return deal === false ? null : { id: dealId }; }
    },
    authorizeAction: async (p, action) => action === 'deal.read' || (action === 'deal.booking.confirm' && p.role === 'manager'),
    verifyMutationRequest: async () => true
  });
  return { handler, createCalls, scopeCalls };
}

test('manager can record only an explicitly developer-confirmed booking using trusted actor identity', async () => {
  const f = harness();
  const response = await f.handler({
    method: 'POST',
    url: '/api/crm/leads/' + leadId + '/deals',
    body: {
      bookingAgentId: agentId,
      propertyId,
      bookedAt,
      idempotencyKey: 'booking-command-1',
      developerConfirmed: true
    }
  });
  assert.equal(response.status, 201);
  assert.equal(f.createCalls.length, 1);
  assert.deepEqual(f.createCalls[0], {
    actorId: managerId,
    leadId,
    bookingAgentId: agentId,
    propertyId,
    bookedAt,
    idempotencyKey: 'booking-command-1'
  });
  assert.equal(response.body.item.dealId, dealId);
});

test('agent cannot create a developer-confirmed booking and no repository write occurs', async () => {
  const f = harness({ principal: { userId: agentId, role: 'agent', active: true } });
  const response = await f.handler({
    method: 'POST',
    url: '/api/crm/leads/' + leadId + '/deals',
    body: { bookingAgentId: agentId, propertyId, bookedAt, idempotencyKey: 'agent-booking', developerConfirmed: true }
  });
  assert.equal(response.status, 403);
  assert.equal(f.createCalls.length, 0);
});

test('booking route rejects missing developer confirmation and untrusted identity fields', async () => {
  const f = harness();
  for (const body of [
    { bookingAgentId: agentId, propertyId, bookedAt, idempotencyKey: 'not-confirmed', developerConfirmed: false },
    { actorId: agentId, bookingAgentId: agentId, propertyId, bookedAt, idempotencyKey: 'forged-actor', developerConfirmed: true }
  ]) {
    const response = await f.handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/deals', body });
    assert.equal(response.status, 400);
  }
  assert.equal(f.createCalls.length, 0);
});

test('deal inbox, lead booking list and direct deal read use repository-enforced scope', async () => {
  const f = harness({ principal: { userId: agentId, role: 'agent', active: true } });
  const list = await f.handler({ method: 'GET', url: '/api/crm/deals?limit=25' });
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.items, [{ id: dealId }]);
  assert.deepEqual(f.scopeCalls[0], ['list', agentId, { limit: 25 }]);

  const leadList = await f.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/deals' });
  assert.equal(leadList.status, 200);
  assert.deepEqual(f.scopeCalls[1], ['lead-list', agentId, leadId]);

  const detail = await f.handler({ method: 'GET', url: '/api/crm/deals/' + dealId });
  assert.equal(detail.status, 200);
  assert.deepEqual(f.scopeCalls[2], ['get', agentId, dealId]);

  const denied = harness({ principal: { userId: agentId, role: 'agent', active: true }, deal: false });
  assert.equal((await denied.handler({ method: 'GET', url: '/api/crm/deals/' + dealId })).status, 404);
});
