import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
          if (sql.includes('FROM key_finance_movements') && sql.includes("movement_type='internal_transfer'")) return { rows: [{ currency: 'RUB', reconciliation_status: 'reconciled', movement_leg_count: 2, amount_total: '200000.00' }], rowCount: 1 };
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
  assert.equal(result.internalTransfers[0].amount_total, '200000.00');
  assert.equal(result.internalTransfers[0].movement_leg_count, 2);
  const externalMovementQuery = calls.find(x => x.sql.includes('FROM key_finance_movements') && x.sql.includes('movement_type <>'));
  const internalTransferQuery = calls.find(x => x.sql.includes('FROM key_finance_movements') && x.sql.includes("movement_type='internal_transfer'"));
  assert.match(externalMovementQuery.sql, /movement_type <> 'internal_transfer'/);
  assert.match(internalTransferQuery.sql, /movement_type='internal_transfer'/);
  assert.equal(result.expenses[0].amount_total, '25000.00');
  assert.equal(result.commissions[0].expected_total, '500000.00');
  assert.ok(result.limitations.some(x => x.includes('not a cash balance')));
  assert.ok(result.limitations.some(x => x.includes('not statutory P&L')));
  assert.ok(calls.some(x => x.sql === 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'));
  assert.equal(calls.at(-1).sql, 'COMMIT');
});

test('monthly compensation separates historical earnings from evidence-gated payable balance', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql, params) {
          calls.push({ sql, params });
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('WITH earned_per_deal AS')) return { rows: [], rowCount: 0 };
          if (sql.includes('WITH per_deal AS') || sql.includes('WITH calendar AS')) return { rows: [], rowCount: 0 };
          if (['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query: ' + sql);
        },
        release() {}
      };
    }
  };
  const model = createFinanceReadModel(pool, policies);
  const result = await model.listAgentCompensationSummary({
    actorId, fromDate: '2026-11-01', toDate: '2026-11-30'
  });
  const monthlySql = calls.find(x => x.sql.includes('WITH earned_per_deal AS'))?.sql || '';
  const lifetimeSql = calls.find(x => x.sql.includes('WITH per_deal AS'))?.sql || '';
  const balanceSql = calls.find(x => x.sql.includes('WITH calendar AS'))?.sql || '';
  assert.match(monthlySql, /sum\(received\*rate_percent\/100\) AS earned/);
  assert.match(monthlySql, /sum\(CASE WHEN evidence_valid THEN received\*rate_percent\/100 ELSE 0 END\) AS payable_earned/);
  assert.match(monthlySql, /date_trunc\('month',m\.compensation_month\)::date AS month/);
  assert.match(monthlySql, /date_trunc\('month',m\.movement_date\)::date AS month/);
  assert.match(monthlySql, /cash_by_movement_month AS/);
  assert.match(monthlySql, /m\.compensation_month >= date_trunc\('month',\$1::date\)/);
  assert.match(monthlySql, /m\.movement_date >= \$1::date/);
  assert.match(monthlySql, /\(earned-paid_total\)::text AS net_due/);
  assert.match(monthlySql, /GREATEST\(payable_earned-paid_total,0\)::text AS payable_due/);
  assert.match(lifetimeSql, /sum\(p\.net_received\*p\.rate_percent\/100\)::text AS earned/);
  assert.match(lifetimeSql, /CASE WHEN p\.evidence_valid THEN p\.net_received\*p\.rate_percent\/100-p\.paid_total ELSE 0 END/);
  assert.equal(result.asOfDate, '2026-11-30');
  assert.deepEqual(result.balancesByMonth, []);
  assert.match(balanceSql, /generate_series\([\s\S]*?date_trunc\('month',\$1::date\)[\s\S]*?date_trunc\('month',\$2::date\)/);
  assert.match(balanceSql, /LEAST\(\(month_start \+ interval '1 month - 1 day'\)::date,\$2::date\) AS as_of_date/);
  assert.match(balanceSql, /m\.movement_date <= cal\.as_of_date/);
  assert.match(balanceSql, /m\.reconciled_at < cal\.reconciliation_cutoff_exclusive/);
  assert.match(balanceSql, /m\.reconciled_at >= cal\.reconciliation_cutoff_exclusive/);
  assert.match(balanceSql, /AT TIME ZONE 'UTC'/);
  assert.match(balanceSql, /movement_type='commission_receipt'[\s\S]*?\) receipts ON true/);
  assert.match(balanceSql, /movement_type='agent_payout'[\s\S]*?\) payouts ON true/);
  assert.match(balanceSql, /recorded_history_difference/);
  assert.match(balanceSql, /'not_available'::text AS balance_status/);
  assert.match(balanceSql, /NULL::text AS outstanding_as_of/);
  assert.match(balanceSql, /provisional_available_under_current_evidence_state/);
  assert.doesNotMatch(balanceSql, /m\.compensation_month/);
});

test('agent compensation register and monthly earned summary use the immutable allocation owner', () => {
  const source = readFileSync(new URL('../src/finance-read-model.mjs', import.meta.url), 'utf8');
  const detailStart = source.indexOf('async listAgentCompensation');
  const detailEnd = source.indexOf('async listAgentCompensationSummary', detailStart);
  const detail = source.slice(detailStart, detailEnd);
  const summaryStart = detailEnd;
  const summaryEnd = source.indexOf('async listExpenses', summaryStart);
  const summary = source.slice(summaryStart, summaryEnd);

  assert.match(detail, /COALESCE\(a\.agent_id,d\.booking_agent_id\) AS agent_id/);
  assert.match(detail, /JOIN key_users u ON u\.id=COALESCE\(a\.agent_id,d\.booking_agent_id\)/);
  assert.match(summary, /SELECT a\.agent_id AS agent_id/);
  assert.match(summary, /JOIN key_users u ON u\.id=a\.agent_id/);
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
          if (sql.includes('FROM key_finance_commission_bases')) return { rows: [], rowCount: 0 };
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
  assert.deepEqual(captured.params, [26, 50]);
});


test('finance deal picker uses stable offset pagination and explicit hasMore lookahead', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql, params) {
          calls.push({ sql, params });
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_deals d')) return { rows: [{ deal_id: 'a' }, { deal_id: 'b' }, { deal_id: 'c' }], rowCount: 3 };
          if (['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const model = createFinanceReadModel(pool, policies);
  const result = await model.listDeals({ actorId, limit: 2, offset: 10 });
  assert.deepEqual(result.items, [{ deal_id: 'a' }, { deal_id: 'b' }]);
  assert.equal(result.hasMore, true);
  assert.equal(result.offset, 10);
  assert.deepEqual(calls.find(x => x.sql.includes('FROM key_deals d')).params, [3, 10]);
});

test('finance expense and reconciliation pages expose hasMore without leaking lookahead rows', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql, params) {
          calls.push({ sql, params });
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_finance_expenses e')) return { rows: [{ id: 'e1' }, { id: 'e2' }, { id: 'e3' }], rowCount: 3 };
          if (sql.includes("WHERE reconciliation_status='unreconciled'")) return { rows: [{ id: 'm1' }, { id: 'm2' }, { id: 'm3' }], rowCount: 3 };
          if (['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const model = createFinanceReadModel(pool, policies);
  const expenses = await model.listExpenses({ actorId, limit: 2, offset: 4 });
  const queue = await model.listUnreconciledMovements({ actorId, limit: 2, offset: 6 });
  assert.deepEqual(expenses.items, [{ id: 'e1' }, { id: 'e2' }]);
  assert.equal(expenses.hasMore, true);
  assert.deepEqual(queue.items, [{ id: 'm1' }, { id: 'm2' }]);
  assert.equal(queue.hasMore, true);
  assert.deepEqual(calls.find(x => x.sql.includes('FROM key_finance_expenses e')).params, [null, 3, 4]);
  assert.deepEqual(calls.find(x => x.sql.includes("WHERE reconciliation_status='unreconciled'")).params, [3, 6]);
});

test('agent compensation and payout registers paginate independently with lookahead rows', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql, params) {
          calls.push({ sql, params });
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_deals d')) return { rows: [{ deal_id: 'd1' }, { deal_id: 'd2' }, { deal_id: 'd3' }], rowCount: 3 };
          if (sql.includes("WHERE m.movement_type='agent_payout'")) return { rows: [{ id: 'p1' }], rowCount: 1 };
          if (['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const model = createFinanceReadModel(pool, policies);
  const result = await model.listAgentCompensation({ actorId, limit: 2, offset: 8 });
  assert.deepEqual(result.items, [{ deal_id: 'd1' }, { deal_id: 'd2' }]);
  assert.equal(result.hasMore, true);
  assert.deepEqual(result.payouts, [{ id: 'p1' }]);
  assert.equal(result.payoutsHasMore, false);
  assert.deepEqual(calls.filter(x => x.sql.includes('LIMIT $1 OFFSET $2')).map(x => x.params), [[3, 8], [3, 8]]);
});


test('commission history remains visible while payable earnings require active evidence', () => {
  const source = readFileSync(new URL('../src/finance-read-model.mjs', import.meta.url), 'utf8');
  assert.match(source, /sum\(net_received\*rate_percent\/100\) AS earned/);
  assert.match(source, /sum\(CASE WHEN evidence_valid THEN net_received\*rate_percent\/100 ELSE 0 END\) AS payable_earned/);
  assert.match(source, /LEFT JOIN key_finance_commission_basis_evidence_revocations/);
  assert.match(source, /r\.revoked_at,r\.revoked_by,r\.reason AS revocation_reason/);
  assert.match(source, /ORDER BY e\.created_at,a\.id/);
});


test('compensation and expense projections never net later movements against recorded payments', () => {
  const source = readFileSync(new URL('../src/finance-read-model.mjs', import.meta.url), 'utf8');
  const registerStart = source.indexOf('async listAgentCompensation(');
  const summaryStart = source.indexOf('async listAgentCompensationSummary(');
  const expenseStart = source.indexOf('async listExpenses(');
  const register = source.slice(registerStart, summaryStart);
  const summary = source.slice(summaryStart, expenseStart);
  const expenses = source.slice(expenseStart, source.indexOf('async getAccountBalances', expenseStart));
  assert.doesNotMatch(register, /commission_refund|pending_refund_total|reversal_of_id|reversible_amount/);
  assert.match(register, /sum\(amount\) FILTER \(WHERE movement_type='commission_receipt' AND reconciliation_status='reconciled'\)/);
  assert.match(register, /sum\(amount\) FILTER \(WHERE movement_type='agent_payout'\)/);
  assert.doesNotMatch(summary, /commission_refund|pending_refund|reversal_of_id|cash_returned|pending_cash_return/);
  assert.match(summary, /sum\(m\.amount\) AS paid_total/);
  assert.match(summary, /GREATEST\(payable_earned-paid_total,0\)::text AS payable_due/);
  assert.doesNotMatch(expenses, /reversal_of_id|net_amount/);
  assert.match(expenses, /sum\(m\.amount\) AS registered_paid_total/);
});

test('movement register validates filters before access and returns stable bounded pagination', async () => {
  const calls = [];
  let connects = 0;
  const pool = {
    async connect() {
      connects += 1;
      return {
        async query(sql, params) {
          calls.push({ sql, params });
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_finance_movements m')) return { rows: [{ id: 'm1' }, { id: 'm2' }, { id: 'm3' }], rowCount: 3 };
          if (['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const model = createFinanceReadModel(pool, policies);
  await assert.rejects(model.listMovements({ actorId, fromDate: '2026-02-30' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR');
  await assert.rejects(model.listMovements({ actorId, direction: 'sideways' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR');
  await assert.rejects(model.listMovements({ actorId, currency: 'usd' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR');
  assert.equal(connects, 0);
  const result = await model.listMovements({
    actorId, fromDate: '2026-11-01', toDate: '2026-11-30',
    movementType: 'commission_refund', direction: 'outflow',
    currency: 'RUB', reconciliationStatus: 'reconciled', limit: 2, offset: 4
  });
  assert.deepEqual(result.items, [{ id: 'm1' }, { id: 'm2' }]);
  assert.equal(result.hasMore, true);
  assert.deepEqual(calls.find(x => x.sql.includes('FROM key_finance_movements m')).params,
    ['2026-11-01', '2026-11-30', 'commission_refund', 'outflow', 'RUB', 'reconciled', null, 3, 4]);
  assert.match(calls.find(x => x.sql.includes('FROM key_finance_movements m')).sql, /ORDER BY m\.movement_date DESC, m\.id DESC/);
});


test('unified journal uses independent canonical source projections and exposes incomplete provenance', async () => {
  const calls = [];
  let connects = 0;
  const policyCalls = [];
  const pool = {
    async connect() {
      connects += 1;
      return {
        async query(sql, params) {
          calls.push({ sql, params });
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('WITH journal_items AS')) return {
            rows: [{ item_id: 'movement:m1', source_type: 'movement' }, { item_id: 'expense:e1', source_type: 'expense' }],
            rowCount: 2
          };
          if (sql.includes('AS account_link_status')) return {
            rows: [{ account_ref: 'bank-main', currency: 'RUB', account_link_status: 'linked_account', movement_count: 4, reconciled_count: 3, unreconciled_count: 1, evidence_ref_count: 3, missing_evidence_ref_count: 1, reconciled_inflows: '1000.00', reconciled_outflows: '250.00', unreconciled_inflows: '0.00', unreconciled_outflows: '50.00' }],
            rowCount: 1
          };
          if (['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const model = createFinanceReadModel(pool, {
    authorizeReadFinance: async context => { policyCalls.push(context); return true; },
    authorizeReadDealFinance: allow
  });
  await assert.rejects(model.listJournal({ actorId, entityType: 'deal' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR');
  await assert.rejects(model.listJournal({ actorId, layer: 'profit' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR');
  await assert.rejects(model.listJournal({ actorId, currency: 'rub' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR');
  assert.equal(connects, 0);

  const result = await model.listJournal({
    actorId, fromDate: '2026-11-01', toDate: '2026-11-30',
    currency: 'RUB', layer: 'cash', entityType: 'deal', entityId: dealId,
    limit: 1, offset: 5
  });
  assert.equal(result.schema_version, 1);
  assert.deepEqual(result.range, { from: '2026-11-01', to: '2026-11-30' });
  assert.equal(result.items.length, 1);
  assert.deepEqual(result.page, { limit: 1, offset: 5, hasMore: true });
  assert.equal(result.completeness.status, 'partial');
  assert.equal(result.bank_movement_traceability.status, 'movement_account_traceability_only');
  assert.equal(result.bank_movement_traceability.statement_provenance_status, 'not_available');
  assert.deepEqual(result.bank_movement_traceability.groups_page, { limit: 200, has_more: false });
  assert.equal(result.bank_movement_traceability.groups[0].reconciled_inflows, '1000.00');
  assert.equal(result.bank_movement_traceability.groups[0].unreconciled_outflows, '50.00');
  assert.match(result.bank_movement_traceability.note, /does not prove that a bank statement was imported/);
  assert.ok(result.completeness.missing_sources.includes('bank_statement_lines_and_import_provenance'));
  assert.ok(result.completeness.warnings.includes('recorded marketing spend is not bank payment evidence'));
  assert.equal(policyCalls[0].purpose, 'unified_financial_journal');
  assert.equal(policyCalls[0].entityType, 'deal');
  const query = calls.find(x => x.sql.includes('WITH journal_items AS'));
  assert.deepEqual(query.params, ['2026-11-01', '2026-11-30', 'RUB', 'cash', 'deal', dealId, 2, 5]);
  assert.equal((query.sql.match(/UNION ALL/g) || []).length, 3);
  assert.match(query.sql, /FROM key_finance_movements/);
  assert.match(query.sql, /FROM key_finance_expenses/);
  assert.match(query.sql, /FROM key_finance_commission_bases/);
  assert.match(query.sql, /FROM key_marketing_spend_entries/);
  assert.match(query.sql, /ORDER BY effective_date DESC, source_type ASC, source_record_id DESC/);
  assert.match(query.sql, /THEN 'cash' ELSE 'control' END/);
  assert.match(query.sql, /commission_basis_date_is_recorded_date_not_contract_effective_date/);
  assert.doesNotMatch(query.sql, /JOIN key_finance_agent_commission_allocations/);
  const trace = calls.find(x => x.sql.includes('AS account_link_status'));
  assert.deepEqual(trace.params, ['2026-11-01', '2026-11-30', 'RUB']);
  assert.match(trace.sql, /FROM key_finance_movements m/);
  assert.match(trace.sql, /LEFT JOIN key_finance_accounts a/);
  assert.match(trace.sql, /missing_evidence_ref_count/);
  assert.match(trace.sql, /currency_mismatch/);
  assert.match(trace.sql, /LIMIT 201/);
});


test('account balances keep confirmed and pending movements separate by account and currency', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql, params) {
          calls.push({ sql, params });
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_finance_accounts a')) return { rows: [{
            id: 'account-1', account_ref: 'bank-main', display_name: 'Main bank', currency: 'RUB',
            opening_balance: '1000.000000', opening_balance_date: '2026-12-01',
            opening_balance_evidence_ref: 'statement-1', reconciled_net_movement: '250.000000',
            confirmed_balance: '1250.000000', pending_inflow: '500.000000',
            pending_outflow: '100.000000', movement_count: 4
          }], rowCount: 1 };
          if (sql.includes('FROM key_finance_movements m')) return { rows: [{
            currency: 'EUR', reconciled_net_movement: '75.000000',
            pending_inflow: '20.000000', pending_outflow: '0.000000', movement_count: 2
          }], rowCount: 1 };
          if (['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query: ' + sql);
        },
        release() {}
      };
    }
  };
  const model = createFinanceReadModel(pool, policies);
  const result = await model.getAccountBalances({ actorId, asOfDate: '2026-12-12' });
  assert.equal(result.accounts[0].confirmedBalance, '1250.000000');
  assert.equal(result.accounts[0].pendingInflow, '500.000000');
  assert.equal(result.accounts[0].pendingOutflow, '100.000000');
  assert.equal(result.unallocated[0].currency, 'EUR');
  assert.equal(result.unallocated[0].reconciledNetMovement, '75.000000');
  assert.deepEqual(calls.filter(call => call.sql.includes('FROM key_finance_accounts a') || call.sql.includes('FROM key_finance_movements m')).map(call => call.params), [['2026-12-12'], ['2026-12-12']]);
  assert.match(calls.find(call => call.sql.includes('FROM key_finance_accounts a')).sql, /m\.movement_date >= a\.opening_balance_date/);
  assert.match(calls.find(call => call.sql.includes('FROM key_finance_accounts a')).sql, /confirmed_balance/);
  const accountSql = calls.find(call => call.sql.includes('FROM key_finance_accounts a')).sql;
  const unallocatedSql = calls.find(call => call.sql.includes('FROM key_finance_movements m')).sql;
  assert.match(accountSql, /m\.movement_type <> 'internal_transfer' OR COALESCE\(t\.reconciled_count,0\)=2/);
  assert.match(accountSql, /count\(\*\) FILTER \(WHERE reconciliation_status='reconciled'\)/);
  assert.match(accountSql, /m\.movement_type='internal_transfer' AND COALESCE\(t\.reconciled_count,0\)<2/);
  assert.match(unallocatedSql, /m\.movement_type='internal_transfer' AND COALESCE\(t\.reconciled_count,0\)<2/);
  assert.match(unallocatedSql, /before_opening_balance/);

  assert.match(calls.find(call => call.sql.includes('FROM key_finance_movements m')).sql, /before_opening_balance/);
  assert.match(calls.find(call => call.sql.includes('FROM key_finance_movements m')).sql, /currency_mismatch/);
});

test('account balance read rejects invalid as-of dates before opening a database connection', async () => {
  let connects = 0;
  const pool = { async connect() { connects += 1; throw new Error('must_not_connect'); } };
  const model = createFinanceReadModel(pool, policies);
  await assert.rejects(model.getAccountBalances({ actorId, asOfDate: '2026-02-30' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR');
  assert.equal(connects, 0);
});


test('expense register separates registered payments from reconciled cash outflow', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql, params) {
          calls.push({ sql, params });
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_finance_expenses e')) return { rows: [{
            id: 'expense-1', amount: '1000.00', paid_total: '400.00',
            reconciled_paid_total: '250.00', pending_payment_total: '150.00', outstanding: '600.00'
          }], rowCount: 1 };
          if (['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query: ' + sql);
        },
        release() {}
      };
    }
  };
  const model = createFinanceReadModel(pool, policies);
  const result = await model.listExpenses({ actorId });
  assert.equal(result.items[0].paid_total, '400.00');
  assert.equal(result.items[0].reconciled_paid_total, '250.00');
  assert.equal(result.items[0].pending_payment_total, '150.00');
  assert.equal(result.items[0].outstanding, '600.00');
  const sql = calls.find(call => call.sql.includes('FROM key_finance_expenses e')).sql;
  assert.match(sql, /registered_paid_total/);
  assert.match(sql, /confirmed_paid_total/);
  assert.match(sql, /FILTER \(WHERE payment\.reconciliation_status='reconciled'\)/);
});

test('agent compensation exposes overpayment separately from payable availability', () => {
  const source = readFileSync(new URL('../src/finance-read-model.mjs', import.meta.url), 'utf8');
  const start = source.indexOf('async listAgentCompensation');
  const end = source.indexOf('async listAgentCompensationSummary', start);
  const register = source.slice(start, end);
  assert.match(register, /GREATEST\(COALESCE\(m\.paid_total, 0\) -\s*\(COALESCE\(m\.net_received, 0\) \* a\.rate_percent \/ 100\), 0\)::text\s*END AS advance_amount/);
  assert.match(register, /GREATEST\(COALESCE\(m\.net_received, 0\) \* a\.rate_percent \/ 100 - COALESCE\(m\.paid_total, 0\), 0\)::text END AS available/);
  assert.doesNotMatch(register, /pending_refund_total|commission_refund|reversal_of_id/);
});

test('monthly agent earnings group by immutable commission allocation owner', () => {
  const source = readFileSync(new URL('../src/finance-read-model.mjs', import.meta.url), 'utf8');
  const start = source.indexOf('async listAgentCompensationSummary');
  const end = source.indexOf('async listExpenses', start);
  const monthly = source.slice(start, end);
  assert.match(monthly, /SELECT a\.agent_id AS agent_id/);
  assert.match(monthly, /GROUP BY a\.agent_id,u\.display_name,a\.currency,date_trunc\('month',m\.movement_date\),a\.deal_id,a\.rate_percent,b\.id,d\.id/);
  assert.doesNotMatch(monthly, /GROUP BY d\.booking_agent_id,u\.display_name,a\.currency/);
});


test('lifetime agent compensation totals distinguish historical outstanding from payout availability', () => {
  const source = readFileSync(new URL('../src/finance-read-model.mjs', import.meta.url), 'utf8');
  const start = source.indexOf('async listAgentCompensationSummary');
  const end = source.indexOf('\n    async ', start + 10);
  const summary = source.slice(start, end);
  assert.doesNotMatch(summary, /pending_refund|commission_refund|reversal_of_id/);
  assert.match(summary, /AS outstanding/);
  assert.match(summary, /AS payable_outstanding/);
});


test('agent directory reads canonical key_users identities and retains historical payees', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql, params) {
          calls.push({ sql, params });
          if (sql.includes('FROM key_users u')) return { rows: [{ agent_id: dealId, display_name: 'Agent', active: false, current_role: 'manager' }], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const model = createFinanceReadModel(pool, policies);
  const result = await model.listAgents({ actorId, limit: 50, offset: 0 });
  assert.equal(result.items[0].agent_id, dealId);
  assert.equal(result.items[0].active, false);
  const query = calls.find(call => call.sql.includes('FROM key_users u'))?.sql || '';
  assert.match(query, /u\.role='agent'/);
  assert.match(query, /key_finance_agent_commission_allocations/);
  assert.match(query, /movement_type='agent_payout'/);
  assert.equal(calls.at(-1).sql, 'COMMIT');
});


test('CFO snapshot read model is bounded, cumulative and uses one read-only transaction', () => {
  const source = readFileSync(new URL('../src/finance-read-model.mjs', import.meta.url), 'utf8');
  const start = source.indexOf('async getCfoSnapshot');
  const end = source.indexOf('\n    async listAgents', start);
  const snapshot = source.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(snapshot, /purpose: 'cfo_register_snapshot'/);
  assert.match(snapshot, /key_users/);
  assert.match(snapshot, /key_deals/);
  assert.match(snapshot, /key_finance_movements/);
  assert.match(snapshot, /key_finance_expenses/);
  assert.match(snapshot, /maxRows = 20000/);
  assert.match(snapshot, /tooLarge: true/);
});


test('CFO snapshot agent directory retains historical booking agents with commission bases', () => {
  const source = readFileSync(new URL('../src/finance-read-model.mjs', import.meta.url), 'utf8');
  const start = source.indexOf('async getCfoSnapshot');
  const end = source.indexOf('\n    async listAgents', start);
  const snapshot = source.slice(start, end);
  assert.match(snapshot, /JOIN key_finance_commission_bases b ON b\.deal_id=d\.id/);
  assert.match(snapshot, /d\.booking_agent_id=u\.id/);
});


test('lifetime agent totals aggregate commission receipts and payouts independently to avoid join multiplication', () => {
  const source = readFileSync(new URL('../src/finance-read-model.mjs', import.meta.url), 'utf8');
  const summaryStart = source.indexOf('async listAgentCompensationSummary');
  const expensesStart = source.indexOf('async listExpenses', summaryStart);
  const summary = source.slice(summaryStart, expensesStart);
  const totalsStart = summary.indexOf('WITH per_deal AS');
  const totalsEnd = summary.indexOf('SELECT p.agent_id', totalsStart);
  const totals = summary.slice(totalsStart, totalsEnd);
  assert.match(totals, /LEFT JOIN LATERAL \([\s\S]*?movement_type='commission_receipt'[\s\S]*?\) receipts ON true/);
  assert.match(totals, /LEFT JOIN LATERAL \([\s\S]*?movement_type='agent_payout'[\s\S]*?\) payouts ON true/);
  assert.match(totals, /COALESCE\(receipts\.net_received,0\) AS net_received/);
  assert.match(totals, /COALESCE\(payouts\.paid_total,0\) AS paid_total/);
  assert.doesNotMatch(totals, /LEFT JOIN key_finance_movements m[\s\S]*?movement_type IN \('commission_receipt','agent_payout'\)/);
});
