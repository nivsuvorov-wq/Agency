import test from 'node:test';
import assert from 'node:assert/strict';
import { createFinanceReadModel } from '../src/finance-read-model.mjs';

const actorId = '00000000-0000-4000-8000-000000000001';
const dealId = '00000000-0000-4000-8000-000000000002';
const allow = () => true;
const policies = { authorizeReadFinance: allow, authorizeReadDealFinance: allow };

test('finance read model requires transaction support and explicit read policies', () => {
  assert.throws(() => createFinanceReadModel({ query() {} }, policies), /transaction_capable_pool_required/);
  assert.throws(() => createFinanceReadModel({ connect() {} }), /explicit_finance_read_policies_required/);
});

test('overview validates dates and pagination before database access', async () => {
  let connects = 0;
  const model = createFinanceReadModel({
    async connect() { connects += 1; throw new Error('database_should_not_be_touched'); }
  }, policies);
  await assert.rejects(model.getOverview({ actorId, fromDate: '2026-02-30' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR');
  await assert.rejects(model.getOverview({ actorId, fromDate: '2026-11-10', toDate: '2026-11-01' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR');
  await assert.rejects(model.listUnreconciledMovements({ actorId, limit: 101 }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR');
  assert.equal(connects, 0);
});

test('overview is a consistent read-only snapshot and explicitly avoids claiming cash balance or P&L', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql, params) {
          calls.push({ sql, params });
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_finance_movements')) return { rows: [{ currency: 'RUB', direction: 'inflow', reconciliation_status: 'reconciled', movement_count: 2, amount_total: '500000.00' }], rowCount: 1 };
          if (sql.includes('FROM key_finance_expenses')) return { rows: [{ currency: 'RUB', status: 'accrued', cost_class: 'company_overhead', expense_count: 1, amount_total: '25000.00' }], rowCount: 1 };
          if (sql.includes('FROM key_finance_commission_bases')) return { rows: [{ currency: 'RUB', confirmed: true, basis_count: 1, expected_total: '500000.00' }], rowCount: 1 };
          if (['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const model = createFinanceReadModel(pool, policies);
  const result = await model.getOverview({ actorId, fromDate: '2026-11-01', toDate: '2026-11-30' });
  assert.equal(result.movements[0].amount_total, '500000.00');
  assert.equal(result.expenses[0].amount_total, '25000.00');
  assert.equal(result.commissions[0].expected_total, '500000.00');
  assert.ok(result.limitations.some(x => x.includes('not a cash balance')));
  assert.ok(result.limitations.some(x => x.includes('not statutory P&L')));
  assert.ok(calls.some(x => x.sql === 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'));
  assert.equal(calls.at(-1).sql, 'COMMIT');
});

test('finance read policy failures deny access and roll back the read transaction', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'agent', active: true }], rowCount: 1 };
          if (['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          throw new Error('data_query_must_not_run');
        },
        release() {}
      };
    }
  };
  const model = createFinanceReadModel(pool, {
    ...policies,
    authorizeReadFinance: () => { throw new Error('policy_internal_detail'); }
  });
  await assert.rejects(model.getOverview({ actorId }),
    error => error?.code === 'KEY_FINANCE_PERMISSION_DENIED' && !error.message.includes('policy_internal_detail'));
  assert.ok(calls.includes('ROLLBACK'));
  assert.equal(calls.some(x => x.includes('FROM key_finance_movements')), false);
});

test('deal finance view includes expense-linked cash movements and applies deal read policy', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_deals')) return { rows: [{ id: dealId, lead_id: 'lead', contact_id: 'contact', booking_agent_id: 'agent', booked_at: new Date('2026-11-01T10:00:00Z') }], rowCount: 1 };
          if (sql.includes('FROM key_finance_commission_bases')) return { rows: [{ id: 'basis', expected_commission_confirmed: true, evidence_refs: ['text-reference-only'] }], rowCount: 1 };
          if (sql.includes('FROM key_finance_commission_basis_evidence')) return { rows: [{ verified_evidence_count: 0 }], rowCount: 1 };
          if (sql.includes('FROM key_finance_expenses')) return { rows: [], rowCount: 0 };
          if (sql.includes('FROM key_finance_movements')) return { rows: [], rowCount: 0 };
          if (['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const model = createFinanceReadModel(pool, policies);
  const result = await model.getDealFinance({ actorId, dealId });
  assert.equal(result.deal.id, dealId);
  assert.equal(result.commissionBasis.verified_evidence_count, 0, 'text references never count as verified clean attachments');
  assert.ok(calls.some(sql => sql.includes('m.expense_id IN (SELECT id FROM key_finance_expenses WHERE deal_id=$1)')));
});

test('unreconciled queue returns bounded pagination and only unreconciled facts', async () => {
  let captured;
  const pool = {
    async connect() {
      return {
        async query(sql, params) {
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes("WHERE reconciliation_status='unreconciled'")) {
            captured = { sql, params };
            return { rows: [{ id: 'movement', amount: '10.00' }], rowCount: 1 };
          }
          if (['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const model = createFinanceReadModel(pool, policies);
  const result = await model.listUnreconciledMovements({ actorId, limit: 25, offset: 50 });
  assert.equal(result.items.length, 1);
  assert.deepEqual(captured.params, [25, 50]);
});

test('deal finance read model counts only active same-deal clean scanned and manager-approved attachments', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql, params) {
          calls.push({ sql, params });
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_deals')) return { rows: [{ id: dealId, lead_id: 'lead', contact_id: 'contact', booking_agent_id: 'agent', booked_at: new Date('2026-11-01T10:00:00Z') }], rowCount: 1 };
          if (sql.includes('FROM key_finance_commission_bases')) return { rows: [{ id: 'basis', expected_commission_confirmed: false, evidence_refs: [] }], rowCount: 1 };
          if (sql.includes('FROM key_finance_commission_basis_evidence')) return { rows: [{ verified_evidence_count: 1 }], rowCount: 1 };
          if (sql.includes('FROM key_finance_expenses')) return { rows: [], rowCount: 0 };
          if (sql.includes('FROM key_finance_movements')) return { rows: [], rowCount: 0 };
          if (['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const model = createFinanceReadModel(pool, policies);
  const result = await model.getDealFinance({ actorId, dealId });
  assert.equal(result.commissionBasis.verified_evidence_count, 1);
  const query = calls.find(call => call.sql.includes('FROM key_finance_commission_basis_evidence'));
  assert.deepEqual(query.params, ['basis', dealId]);
  for (const predicate of ["a.parent_id=$2::uuid", "a.verified_at IS NOT NULL", "a.review_status='approved'", "r.attachment_id IS NULL"]) {
    assert.ok(query.sql.includes(predicate), 'missing evidence predicate: ' + predicate);
  }
});
