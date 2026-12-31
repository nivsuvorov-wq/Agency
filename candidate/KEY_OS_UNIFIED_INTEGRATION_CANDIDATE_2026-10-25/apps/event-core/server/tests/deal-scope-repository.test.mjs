import test from 'node:test';
test('agent deal inbox includes current leads and immutable bookings but never unrelated agents', async () => {
  const calls = [];
  const pool = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      return { rows: [{ id: dealId, booking_agent_id: previousAgent }] };
    }
  };
  const repository = createDealScopeRepository(pool);
  const items = await repository.listDeals(
    { userId: previousAgent, role: 'agent', active: true },
    { limit: 25 }
  );
  assert.equal(items.length, 1);
  assert.deepEqual(calls[0].values, [previousAgent, 25]);
  assert.match(calls[0].sql, /l\\.responsible_user_id = \\$1::uuid OR d\\.booking_agent_id = \\$1::uuid/);
  assert.match(calls[0].sql, /LIMIT \\$2/);
});


import assert from 'node:assert/strict';
import { createDealScopeRepository } from '../src/deal-scope-repository.mjs';

const dealId = '11111111-1111-4111-8111-111111111111';
const previousAgent = 'f4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const currentAgent = 'e4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const unrelatedAgent = 'a4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';

function fixture(allowedAgentIds = [previousAgent, currentAgent]) {
  const calls = [];
  const pool = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      const agentAllowed = !values[1] || allowedAgentIds.includes(values[1]);
      return {
        rows: agentAllowed ? [{ id: dealId, booking_agent_id: previousAgent, lead_id: '33333333-3333-4333-8333-333333333333' }] : [],
        rowCount: agentAllowed ? 1 : 0
      };
    }
  };
  return { repository: createDealScopeRepository(pool), calls };
}

test('former booking agent can read only the deal they booked after lead reassignment', async () => {
  const f = fixture();
  const result = await f.repository.getDealById({ userId: previousAgent, role: 'agent', active: true }, dealId);
  assert.equal(result.id, dealId);
  const query = f.calls[0];
  assert.deepEqual(query.values, [dealId, previousAgent]);
  assert.match(query.sql, /l\.responsible_user_id = \$2::uuid OR d\.booking_agent_id = \$2::uuid/);

  const unrelated = fixture([currentAgent]);
  assert.equal(await unrelated.repository.getDealById({ userId: unrelatedAgent, role: 'agent', active: true }, dealId), null);
});

test('current lead owner and manager retain deal read access', async () => {
  const current = fixture([currentAgent]);
  assert.equal((await current.repository.getDealById({ userId: currentAgent, role: 'agent', active: true }, dealId)).id, dealId);

  const manager = fixture([]);
  assert.equal((await manager.repository.getDealById({ userId: unrelatedAgent, role: 'manager', active: true }, dealId)).id, dealId);
  assert.equal(manager.calls[0].values.length, 1);
  assert.doesNotMatch(manager.calls[0].sql, /booking_agent_id = \$2::uuid/);
});

test('lead relationship deal listing remains limited to the current lead owner', async () => {
  const f = fixture([currentAgent]);
  await f.repository.listDealsForLead({ userId: previousAgent, role: 'agent', active: true }, '33333333-3333-4333-8333-333333333333');
  assert.match(f.calls[0].sql, /l\.responsible_user_id = \$2::uuid/);
  assert.doesNotMatch(f.calls[0].sql, /booking_agent_id = \$2::uuid/);
});
