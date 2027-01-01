import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDealDocumentRegisterRepository } from '../src/deal-document-register-repository.mjs';

const manager = {
  userId: 'a8b0d1e2-1234-4234-9234-123456789abc',
  role: 'manager',
  active: true
};
const dealId = '11111111-1111-4111-8111-111111111111';
const itemId = '22222222-2222-4222-8222-222222222222';

test('deal document register requires a transaction-capable pool', () => {
  assert.throws(
    () => createDealDocumentRegisterRepository({ query() {} }),
    /transaction_capable_pool_required/
  );
});

test('invalid document due dates are rejected before database access', async () => {
  let connectCalls = 0;
  const repository = createDealDocumentRegisterRepository({
    async query() { throw new Error('database_must_not_be_touched'); },
    async connect() {
      connectCalls += 1;
      throw new Error('database_must_not_be_touched');
    }
  });

  await assert.rejects(
    repository.create(manager, dealId, {
      title: 'Паспорт покупателя',
      isRequired: true,
      dueAt: '2026-02-31T12:00:00.000Z',
      idempotencyKey: 'document-due-date-1'
    }),
    error => error?.status === 422 && error.message === 'invalid_due_at'
  );
  assert.equal(connectCalls, 0);
});

test('valid ISO document due dates pass validation before database access', async () => {
  let connectCalls = 0;
  const repository = createDealDocumentRegisterRepository({
    async query() { throw new Error('database_must_not_be_touched'); },
    async connect() {
      connectCalls += 1;
      throw new Error('database_touched_after_date_validation');
    }
  });

  await assert.rejects(
    repository.create(manager, dealId, {
      title: 'Паспорт покупателя',
      isRequired: true,
      dueAt: '2026-02-28T12:34:56.000Z',
      idempotencyKey: 'document-valid-date-1'
    }),
    /database_touched_after_date_validation/
  );
  assert.equal(connectCalls, 1);
});

test('document item input and transition status are validated before database access', async () => {
  let connectCalls = 0;
  const repository = createDealDocumentRegisterRepository({
    async query() { throw new Error('database_must_not_be_touched'); },
    async connect() {
      connectCalls += 1;
      throw new Error('database_must_not_be_touched');
    }
  });

  await assert.rejects(
    repository.create(manager, dealId, {
      title: '   ',
      isRequired: true,
      idempotencyKey: 'document-title-1'
    }),
    error => error?.status === 422 && error.message === 'invalid_title'
  );
  await assert.rejects(
    repository.transition(manager, dealId, itemId, {
      toStatus: 'approved',
      expectedVersion: 1,
      idempotencyKey: 'document-status-1'
    }),
    error => error?.status === 422 && error.message === 'invalid_status'
  );
  assert.equal(connectCalls, 0);
});

test('document register denies roles outside the first-slice agent and manager scope', async () => {
  let connectCalls = 0;
  const repository = createDealDocumentRegisterRepository({
    async query() { throw new Error('database_must_not_be_touched'); },
    async connect() {
      connectCalls += 1;
      throw new Error('database_must_not_be_touched');
    }
  });

  await assert.rejects(
    repository.list({ ...manager, role: 'admin' }, dealId),
    error => error?.status === 403 && error.message === 'forbidden'
  );
  assert.equal(connectCalls, 0);
});

test('existing document attachment links still reserve their idempotency key', async () => {
  const attachmentId = '33333333-3333-4333-8333-333333333333';
  const otherAttachmentId = '44444444-4444-4444-8444-444444444444';
  const events = [];
  let eventInsertCount = 0;
  const client = {
    async query(sql, values = []) {
      if (/^(BEGIN|COMMIT|ROLLBACK)$/.test(sql.trim())) return { rows: [], rowCount: 0 };
      if (sql.includes('SELECT i.* FROM key_deal_document_items')) {
        return { rows: [{ id: itemId, deal_id: dealId }], rowCount: 1 };
      }
      if (sql.includes('SELECT d.id,d.booking_agent_id,l.responsible_user_id FROM key_deals')) {
        return { rows: [{ id: dealId, booking_agent_id: manager.userId, responsible_user_id: manager.userId }], rowCount: 1 };
      }
      if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
      if (sql.includes('SELECT e.* FROM key_deal_document_item_events')) {
        const prior = events.find(event => event.actor_id === values[0] && event.idempotency_key === values[1]);
        return { rows: prior ? [prior] : [], rowCount: prior ? 1 : 0 };
      }
      if (sql.includes('SELECT id FROM key_crm_attachments')) {
        return { rows: [{ id: values[0] }], rowCount: 1 };
      }
      if (sql.includes('INSERT INTO key_deal_document_item_attachments')) {
        return { rows: [], rowCount: 0 };
      }
      if (sql.includes('SELECT COALESCE(max(sequence_no)')) {
        return { rows: [{ n: 2 }], rowCount: 1 };
      }
      if (sql.includes('INSERT INTO key_deal_document_item_events')) {
        eventInsertCount += 1;
        const event = {
          id: '55555555-5555-4555-8555-555555555555',
          item_id: values[0], actor_id: values[2], event_type: values[3],
          attachment_id: values[7], idempotency_key: values[8]
        };
        events.push(event);
        return { rows: [event], rowCount: 1 };
      }
      if (sql.includes('INSERT INTO key_audit_events')) return { rows: [], rowCount: 1 };
      throw new Error('unexpected_sql: ' + sql);
    },
    release() {}
  };
  const repository = createDealDocumentRegisterRepository({
    async query() { throw new Error('pool_query_not_expected'); },
    async connect() { return client; }
  });

  const first = await repository.linkAttachment(manager, dealId, itemId, attachmentId, 'document-link-key-01');
  assert.equal(first.duplicate, true);
  assert.equal(first.event.attachment_id, attachmentId);

  const retry = await repository.linkAttachment(manager, dealId, itemId, attachmentId, 'document-link-key-01');
  assert.equal(retry.duplicate, true);
  assert.equal(eventInsertCount, 1);

  await assert.rejects(
    repository.linkAttachment(manager, dealId, itemId, otherAttachmentId, 'document-link-key-01'),
    error => error?.status === 409
  );
  assert.equal(eventInsertCount, 1);
});

test('document mutations acquire deal and lead locks before item locks', () => {
  const source = readFileSync(new URL('../src/deal-document-register-repository.mjs', import.meta.url), 'utf8');
  const start = source.indexOf('async function assertItemScope');
  const end = source.indexOf('async function appendEvent', start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const scope = source.slice(start, end);
  assert.ok(scope.indexOf('await assertDealScope(client,principal,dealId,{lock,write:true})') <
    scope.indexOf('SELECT i.* FROM key_deal_document_items'));
});

test('former booking agent can read deal document history but cannot change document items', async () => {
  const previousAgent = 'f4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
  const currentAgent = 'e4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
  const client = {
    async query(sql) {
      if (sql.includes('SELECT d.id,d.booking_agent_id,l.responsible_user_id FROM key_deals')) {
        return { rows: [{ id: dealId, booking_agent_id: previousAgent, responsible_user_id: currentAgent }], rowCount: 1 };
      }
      if (sql.includes('SELECT i.* FROM key_deal_document_items')) {
        return { rows: [{ id: itemId, deal_id: dealId, title: 'Паспорт покупателя' }], rowCount: 1 };
      }
      if (sql.includes('FROM key_deal_document_items i') && sql.includes('WHERE i.deal_id')) {
        return { rows: [{ id: itemId, deal_id: dealId, title: 'Паспорт покупателя' }], rowCount: 1 };
      }
      if (sql.includes('FROM key_deal_document_items i') && sql.includes('WHERE i.id')) {
        return { rows: [{ id: itemId, deal_id: dealId, title: 'Паспорт покупателя' }], rowCount: 1 };
      }
      if (sql.includes('SELECT e.*,u.display_name AS actor_name')) return { rows: [], rowCount: 0 };
      if (sql.includes('FROM key_deal_document_item_attachments')) return { rows: [], rowCount: 0 };
      if (sql.includes('pg_advisory_xact_lock') || /^(BEGIN|COMMIT|ROLLBACK)$/.test(sql.trim())) return { rows: [], rowCount: 0 };
      if (sql.includes('FROM key_deal_document_item_events e')) return { rows: [], rowCount: 0 };
      throw new Error('unexpected_sql:' + sql);
    },
    release() {}
  };
  const repository = createDealDocumentRegisterRepository({
    async query() { throw new Error('pool_query_not_expected'); },
    async connect() { return client; }
  });
  const former = { userId: previousAgent, role: 'agent', active: true };
  const visibleItems = await repository.list(former, dealId);
  assert.equal(visibleItems.length, 1, 'former booking agent retains read-only access to the deal document register');
  assert.equal(visibleItems[0].id, itemId);
  const detail = await repository.detail(former, dealId, itemId);
  assert.equal(detail.item.id, itemId);
  assert.deepEqual(detail.events, []);
  assert.deepEqual(detail.attachments, []);
  await assert.rejects(
    repository.create(former, dealId, { title: 'Forbidden', isRequired: false, idempotencyKey: 'former-agent-create-1' }),
    error => error?.status === 403
  );
  await assert.rejects(
    repository.transition(former, dealId, itemId, { toStatus: 'requested', expectedVersion: 1, idempotencyKey: 'former-agent-transition-1' }),
    error => error?.status === 403
  );
  await assert.rejects(
    repository.linkAttachment(former, dealId, itemId, '33333333-3333-4333-8333-333333333333', 'former-agent-link-1'),
    error => error?.status === 403
  );
  const currentAgentItems = await repository.list({ userId: currentAgent, role: 'agent', active: true }, dealId);
  assert.equal(currentAgentItems.length, 1, 'current lead owner retains read access after reassignment');
  assert.equal(currentAgentItems[0].id, itemId);
});
