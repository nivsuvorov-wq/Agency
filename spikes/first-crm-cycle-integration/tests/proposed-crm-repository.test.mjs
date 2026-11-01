import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmRepository } from '../src/proposed-crm-repository.mjs';

const actorId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const otherAgentId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const command = {
  contactId: 'a8b0d1e2-1234-4234-9234-123456789abc',
  leadId: 'd8b0d1e2-1234-4234-9234-123456789abc',
  actorId,
  idempotencyKey: 'proposed-interaction-1',
  channel: 'phone',
  direction: 'outbound',
  occurredAt: '2026-10-31T10:00:00.000Z',
  nextTask: {
    title: 'Follow up',
    dueAt: '2026-10-31T11:00:00.000Z',
    assignedTo: actorId
  }
};

function mockPool(ownerId) {
  const calls = [];
  const client = {
    async query(sql, values = []) {
      calls.push({ sql: String(sql), values });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: null, rows: [] };
      if (String(sql).includes('pg_advisory_xact_lock')) return { rowCount: 1, rows: [] };
      if (String(sql).includes('FROM key_interactions i')) return { rowCount: 0, rows: [] };
      if (String(sql).includes('FROM key_leads') && String(sql).includes('FOR UPDATE')) {
        return { rowCount: 1, rows: [{ lead_id: command.leadId, responsible_user_id: ownerId }] };
      }
      if (String(sql).includes('FROM key_contacts WHERE id=$1 FOR UPDATE')) {
        return { rowCount: 1, rows: [{ id: command.contactId }] };
      }
      if (String(sql).includes('FROM key_users WHERE id=$1 AND active=true')) {
        return { rowCount: 1, rows: [{ id: actorId }] };
      }
      if (String(sql).includes('INSERT INTO key_interactions')) return { rowCount: 1, rows: [{ id: 'interaction-1' }] };
      if (String(sql).includes('INSERT INTO key_tasks')) return { rowCount: 1, rows: [{ id: 'task-1' }] };
      if (String(sql).includes('INSERT INTO key_audit_events')) return { rowCount: 1, rows: [] };
      throw new Error('unexpected_sql');
    },
    release() {}
  };
  return { calls, async connect() { return client; } };
}

test('proposed interaction command rejects a former owner before any writes', async () => {
  const pool = mockPool(otherAgentId);
  const repository = createCrmRepository(pool);
  await assert.rejects(
    repository.recordInteractionAndCreateTask(command),
    error => error?.code === 'KEY_CRM_PERMISSION_DENIED' && error.status === 403
  );
  const sql = pool.calls.map(call => call.sql);
  const leadLock = sql.findIndex(entry => entry.includes('FROM key_leads') && entry.includes('FOR UPDATE'));
  const contactLock = sql.findIndex(entry => entry.includes('FROM key_contacts') && entry.includes('FOR UPDATE'));
  assert.ok(leadLock > 0);
  assert.equal(contactLock, -1, 'a former owner is rejected before taking the contact lock');
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_interactions')), false);
  assert.equal(sql.some(entry => entry.includes('INSERT INTO key_tasks')), false);
  assert.ok(sql.includes('ROLLBACK'));
});

test('proposed interaction command keeps the owner check inside the transaction', async () => {
  const pool = mockPool(actorId);
  const repository = createCrmRepository(pool);
  const result = await repository.recordInteractionAndCreateTask(command);
  assert.equal(result.duplicate, false);
  const sql = pool.calls.map(call => call.sql);
  const leadLock = sql.findIndex(entry => entry.includes('FROM key_leads') && entry.includes('FOR UPDATE'));
  const contactLock = sql.findIndex(entry => entry.includes('FROM key_contacts') && entry.includes('FOR UPDATE'));
  const insert = sql.findIndex(entry => entry.includes('INSERT INTO key_interactions'));
  assert.ok(leadLock > 0 && contactLock > leadLock && insert > contactLock);
  assert.equal(sql.at(-1), 'COMMIT');
});
