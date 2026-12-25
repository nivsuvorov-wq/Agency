import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmRepository } from '../src/crm-repository.mjs';

const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'b8b0d1e2-1234-4234-9234-123456789abd';

test('interaction history query is scoped to the current assigned agent and returns a minimal projection', async () => {
  const calls = [];
  const pool = {
    async query(sql, values) {
      calls.push({ sql: String(sql), values });
      return { rows: [{ id: 'interaction-1', channel: 'phone', direction: 'outbound',
        occurred_at: new Date('2026-12-25T10:00:00.000Z'), actor_name: 'Agent' }] };
    }
  };
  const repository = createCrmRepository(pool);
  const items = await repository.listInteractionsForAssignedLead(
    { userId: agentId, role: 'agent' }, leadId, { limit: 25 }
  );
  assert.equal(items.length, 1);
  assert.deepEqual(calls[0].values, [leadId, agentId, 25]);
  assert.match(calls[0].sql, /l\.responsible_user_id=\$2/);
  assert.match(calls[0].sql, /ORDER BY i\.occurred_at DESC, i\.id DESC/);
  assert.match(calls[0].sql, /LIMIT \$3/);
  assert.doesNotMatch(calls[0].sql, /i\.notes|i\.outcome/);
});

test('interaction history rejects manager access and invalid limits before database access', async () => {
  let queries = 0;
  const repository = createCrmRepository({ async query() { queries++; return { rows: [] }; } });
  await assert.rejects(
    repository.listInteractionsForAssignedLead({ userId: agentId, role: 'manager' }, leadId),
    error => error?.code === 'KEY_CRM_PERMISSION_DENIED'
  );
  await assert.rejects(
    repository.listInteractionsForAssignedLead({ userId: agentId, role: 'agent' }, leadId, { limit: 101 }),
    error => error?.code === 'KEY_CRM_VALIDATION_ERROR'
  );
  assert.equal(queries, 0);
});
