import test from 'node:test';
import assert from 'node:assert/strict';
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
