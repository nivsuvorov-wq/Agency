import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFinanceRepository } from '../src/finance-repository.mjs';

const actorId = '00000000-0000-4000-8000-000000000001';
const dealId = '00000000-0000-4000-8000-000000000002';
const expenseId = '00000000-0000-4000-8000-000000000003';
const movementId = '00000000-0000-4000-8000-000000000004';

const allow = () => true;
const policies = {
  authorizeRecordCommissionBasis: allow,
  authorizeRecordAgentAllocation: allow,
  authorizeRecordExpense: allow,
  authorizeRecordMovement: allow,
  authorizeReconcileMovement: allow,
  authorizeRevokeCommissionEvidence: allow,
  authorizeAddCommissionEvidence: allow
};
function repository(pool = { async connect() { throw new Error('db_should_not_be_touched'); } }, options = policies) {
  return createFinanceRepository(pool, options);
}

test('finance repository requires a transaction-capable pool and all explicit policies', () => {
  assert.throws(() => createFinanceRepository({ query() {} }, policies), /transaction_capable_pool_required/);
  assert.throws(() => createFinanceRepository({ connect() {} }), /explicit_finance_policy_required/);
  assert.throws(() => createFinanceRepository({ connect() {} }, {
    ...policies, authorizeRecordMovement: undefined
  }), /explicit_finance_policy_required/);
  assert.throws(() => createFinanceRepository({ connect() {} }, {
    ...policies, authorizeRevokeCommissionEvidence: undefined
  }), /explicit_finance_policy_required/);
  assert.throws(() => createFinanceRepository({ connect() {} }, {
    ...policies, authorizeAddCommissionEvidence: undefined
  }), /explicit_finance_policy_required/);
});

test('commission evidence revocation validates identifiers, idempotency and reason before DB access', async () => {
  const repo = repository();
  const valid = {
    actorId, commissionBasisId: dealId, attachmentId: expenseId,
    idempotencyKey: 'revoke-1', requestId: 'request-1',
    reason: 'Документ загружен ошибочно'
  };
  await assert.rejects(
    repo.revokeCommissionBasisEvidence({ ...valid, commissionBasisId: 'bad' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
  );
  await assert.rejects(
    repo.revokeCommissionBasisEvidence({ ...valid, reason: 'ошибка' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
  );
});

test('replacement commission evidence validates identifiers and idempotency before DB access', async () => {
  const repo = repository();
  const valid = {
    actorId, commissionBasisId: dealId, attachmentId: expenseId,
    idempotencyKey: 'evidence-add-1', requestId: 'evidence-request-1'
  };
  await assert.rejects(
    repo.addCommissionBasisEvidence({ ...valid, attachmentId: 'bad' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
  );
  await assert.rejects(
    repo.addCommissionBasisEvidence({ ...valid, idempotencyKey: ' ' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
  );
  await assert.rejects(
    repo.addCommissionBasisEvidence({ ...valid, requestId: '' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
  );
});

test('commission basis validates money, currency, classification and evidence before DB access', async () => {
  const repo = repository();
  const valid = {
    actorId, dealId, idempotencyKey: 'commission-1',
    dealType: 'standard', currency: 'RUB', expectedCommission: '450000.00'
  };
  for (const patch of [
    { actorId: 'not-a-uuid' },
    { dealType: 'unknown' },
    { currency: 'rub' },
    { expectedCommission: '-1' },
    { expectedCommission: '1e6' },
    { expectedCommission: '0' },
    { expectedCommission: '1.1234567' },
    { expectedCommissionConfirmed: true, evidenceRefs: [] },
    { evidenceRefs: [''] },
    { evidenceRefs: Array(21).fill('evidence') }
  ]) {
    await assert.rejects(
      repo.recordCommissionBasis({ ...valid, ...patch }),
      error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
    );
  }
});

test('expense command rejects manually paid status and inconsistent dates/classification', async () => {
  const repo = repository();
  const valid = {
    actorId, idempotencyKey: 'expense-1', status: 'planned',
    amount: '10000.00', currency: 'RUB', category: 'rent',
    costType: 'fixed', costClass: 'company_overhead',
    plannedDate: '2026-11-15'
  };
  for (const patch of [
    { status: 'paid' },
    { status: 'planned', plannedDate: null },
    { status: 'accrued', incurredDate: null },
    { costClass: 'direct_deal_cost', dealId: null },
    { costClass: 'company_overhead', dealId },
    { amount: 'NaN' },
    { amount: '0' },
    { amount: '1000000000000000000' },
    { currency: 'RU' },
    { category: '   ' }
  ]) {
    await assert.rejects(
      repo.recordExpense({ ...valid, ...patch }),
      error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
    );
  }
});

test('movement command rejects invalid direction, transfer, payout, date and linkage inputs before DB access', async () => {
  const repo = repository();
  const valid = {
    actorId, idempotencyKey: 'movement-1', movementDate: '2026-11-01',
    movementType: 'commission_receipt', direction: 'inflow',
    amount: '500000.00', currency: 'RUB', dealId
  };
  for (const patch of [
    { movementDate: '2026-02-30' },
    { movementType: 'commission_receipt', direction: 'outflow' },
    { movementType: 'agent_payout', direction: 'outflow', dealId: null },
    { movementType: 'agent_payout', direction: 'outflow', agentId: null, compensationMonth: '2026-11-01' },
    { movementType: 'agent_payout', direction: 'outflow', agentId: actorId, compensationMonth: '2026-11-02' },
    { movementType: 'internal_transfer', direction: 'inflow', transferGroupId: null },
    { movementType: 'expense_payment', direction: 'outflow', expenseId: null },
    { movementType: 'other_inflow', direction: 'inflow', amount: '-10' },
    { movementType: 'other_inflow', direction: 'inflow', amount: '10.0000001' },
    { movementType: 'other_inflow', direction: 'inflow', currency: 'руб' }
  ]) {
    await assert.rejects(
      repo.recordMovement({ ...valid, ...patch }),
      error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
    );
  }
});

test('agent payout requires active evidence but preserves idempotent retries after revocation', async () => {
  const agentId = '00000000-0000-4000-8000-000000000009';
  const payout = {
    actorId, idempotencyKey: 'payout-evidence-guard', movementDate: '2026-12-01',
    movementType: 'agent_payout', direction: 'outflow', amount: '100.00',
    currency: 'RUB', dealId, agentId, compensationMonth: '2026-12-01',
    purpose: 'December commission'
  };
  const makePool = ({ prior }) => ({
    async connect() {
      return {
        async query(sql, params) {
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) {
            return { rows: [params?.[0] === actorId
              ? { id: actorId, role: 'manager', active: true }
              : { id: agentId, role: 'agent', active: true }], rowCount: 1 };
          }
          if (sql.includes('FROM key_deals')) {
            return { rows: [{ id: dealId, lead_id: 'lead', booking_agent_id: agentId }], rowCount: 1 };
          }
          if (sql.includes('FROM key_finance_agent_commission_allocations')) {
            return { rows: [{ agent_id: agentId, currency: 'RUB', rate_percent: '40.0000', evidence_valid: false }], rowCount: 1 };
          }
          if (sql.includes('FROM key_finance_movements WHERE created_by=$1 AND idempotency_key=$2')) {
            return { rows: prior ? [{
              id: movementId, movement_date: '2026-12-01', movement_type: 'agent_payout',
              direction: 'outflow', amount: '100.00', currency: 'RUB', deal_id: dealId,
              expense_id: null, agent_id: agentId, compensation_month: '2026-12-01',
              transfer_group_id: null, reversal_of_id: null, counterparty_ref: null,
              purpose: 'December commission', account_ref: null
            }] : [], rowCount: prior ? 1 : 0 };
          }
          throw new Error('unexpected_query: ' + sql);
        },
        release() {}
      };
    }
  });
  const retryRepo = repository(makePool({ prior: true }));
  const retry = await retryRepo.recordMovement(payout);
  assert.deepEqual(retry, { duplicate: true, movementId });
  const newRepo = repository(makePool({ prior: false }));
  await assert.rejects(
    newRepo.recordMovement({ ...payout, idempotencyKey: 'new-payout-after-revocation' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR' &&
      error.message === 'invalid_agent_commission_evidence_not_valid'
  );
});

test('commission receipt requires an existing confirmed commission basis with evidence', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_deals')) return { rows: [{ id: dealId, lead_id: 'lead', booking_agent_id: actorId }], rowCount: 1 };
          if (sql.includes('FROM key_finance_commission_bases')) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const repo = repository(pool);
  await assert.rejects(
    repo.recordMovement({
      actorId, idempotencyKey: 'receipt-without-basis', movementDate: '2026-11-01',
      movementType: 'commission_receipt', direction: 'inflow',
      amount: '500000', currency: 'RUB', dealId
    }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR' &&
      error.message === 'invalid_commission_basis_not_confirmed'
  );
  assert.ok(calls.includes('ROLLBACK'));
  assert.equal(calls.some(sql => sql.includes('INSERT INTO key_finance_movements')), false);
});

test('reconciliation command validates identity and documentary reference before DB access', async () => {
  const repo = repository();
  await assert.rejects(
    repo.reconcileMovement({ actorId, movementId: 'bad', evidenceRef: 'bank-row-1', requestId: 'reconcile-1' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
  );
  await assert.rejects(
    repo.reconcileMovement({ actorId, movementId, evidenceRef: ' ', requestId: 'reconcile-1' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
  );
});

test('commission receipt reconciliation waits for active evidence after a revocation', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_finance_movements') && sql.includes('reconciled_by=$1')) return { rows: [], rowCount: 0 };
          if (sql.includes('FROM key_finance_movements WHERE id=$1 FOR UPDATE')) {
            return { rows: [{
              id: movementId, movement_type: 'commission_receipt', direction: 'inflow',
              amount: '500000.00', currency: 'RUB', deal_id: dealId,
              expense_id: null, agent_id: null, reconciliation_status: 'unreconciled',
              evidence_ref: null
            }], rowCount: 1 };
          }
          if (sql.includes('FROM key_deals WHERE id=$1 FOR UPDATE')) return { rows: [{ id: dealId }], rowCount: 1 };
          if (sql.includes('FROM key_finance_agent_commission_allocations')) return { rows: [], rowCount: 0 };
          if (sql.includes('FROM key_finance_commission_bases')) {
            return { rows: [{ id: expenseId, expected_commission_confirmed: true, has_valid_evidence: false }], rowCount: 1 };
          }
          throw new Error('unexpected_query: ' + sql);
        },
        release() {}
      };
    }
  };
  const repo = repository(pool);
  await assert.rejects(
    repo.reconcileMovement({
      actorId, movementId, evidenceRef: 'bank-statement-row-42',
      requestId: 'receipt-reconcile-after-revocation'
    }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR' &&
      error.message === 'invalid_commission_basis_evidence_not_valid'
  );
  assert.ok(calls.some(sql => sql.includes('FROM key_deals WHERE id=$1 FOR UPDATE')));
  assert.equal(calls.some(sql => sql.includes('UPDATE key_finance_movements')), false);
  assert.ok(calls.includes('ROLLBACK'));
});

test('policy callback failures fail closed without leaking policy exceptions', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
          if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_deals')) return { rows: [{ id: dealId, lead_id: 'lead', booking_agent_id: actorId }], rowCount: 1 };
          if (sql.includes('FROM key_finance_commission_bases')) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const repo = repository(pool, {
    ...policies,
    authorizeRecordCommissionBasis: () => { throw new Error('policy_secret'); }
  });
  await assert.rejects(
    repo.recordCommissionBasis({
      actorId, dealId, idempotencyKey: 'policy-deny',
      dealType: 'standard', currency: 'RUB', expectedCommission: '100000'
    }),
    error => error?.code === 'KEY_FINANCE_PERMISSION_DENIED' && !error.message.includes('policy_secret')
  );
  assert.ok(calls.includes('ROLLBACK'));
});

test('commission basis idempotent replay compares documentary reference arrays by value', async () => {
  const calls = [];
  const existingId = '00000000-0000-4000-8000-000000000099';
  const pool = {
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_deals')) return { rows: [{ id: dealId, lead_id: 'lead', booking_agent_id: actorId }], rowCount: 1 };
          if (sql.includes('FROM key_finance_commission_bases')) return {
            rowCount: 1,
            rows: [{
              id: existingId, deal_id: dealId, deal_type: 'standard', currency: 'RUB',
              expected_commission: '450000.00', expected_commission_confirmed: true,
              evidence_refs: ['signed-commission-agreement', 'booking-document'],
              partner_ref: null, partner_terms_version_ref: null, ddu_date: null, act_date: null
            }]
          };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const repo = repository(pool);
  const result = await repo.recordCommissionBasis({
    actorId, dealId, idempotencyKey: 'commission-replay',
    dealType: 'standard', currency: 'RUB', expectedCommission: '450000.00',
    expectedCommissionConfirmed: true,
    evidenceRefs: ['signed-commission-agreement', 'booking-document']
  });
  assert.deepEqual(result, { duplicate: true, commissionBasisId: existingId, dealId });
  assert.ok(calls.includes('COMMIT'));
  assert.equal(calls.some(sql => sql.includes('INSERT INTO key_finance_commission_bases')), false);
});

test('payout reversal locks original movement before deal to match reconciliation order', async () => {
  const originalId = '00000000-0000-4000-8000-000000000010';
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql, params) {
          calls.push({ sql, params });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return {
            rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1
          };
          if (sql.includes('FROM key_finance_movements WHERE id=$1 FOR UPDATE')) return {
            rows: [{
              id: originalId, movement_type: 'agent_payout', direction: 'outflow',
              amount: '100.00', currency: 'RUB', deal_id: dealId,
              reconciliation_status: 'reconciled'
            }], rowCount: 1
          };
          if (sql.includes('FROM key_deals WHERE id=$1 FOR SHARE')) return {
            rows: [{ id: dealId, lead_id: 'lead', booking_agent_id: actorId }], rowCount: 1
          };
          if (sql.includes('WHERE reversal_of_id=$1')) return {
            rows: [{ within_limit: true }], rowCount: 1
          };
          if (sql.includes('FROM key_finance_movements WHERE created_by=$1 AND idempotency_key=$2')) {
            return { rows: [], rowCount: 0 };
          }
          if (sql.includes('INSERT INTO key_finance_movements')) {
            return { rows: [{ id: movementId }], rowCount: 1 };
          }
          throw new Error('unexpected_query: ' + sql);
        },
        release() {}
      };
    }
  };
  const repo = repository(pool);
  const result = await repo.recordMovement({
    actorId, idempotencyKey: 'payout-reversal-lock-order',
    movementDate: '2026-12-12', movementType: 'other_inflow',
    direction: 'inflow', amount: '25.00', currency: 'RUB',
    dealId, reversalOfId: originalId, purpose: 'Payout correction'
  });
  assert.deepEqual(result, { duplicate: false, movementId });
  const originalLock = calls.findIndex(x => x.sql.includes('FROM key_finance_movements WHERE id=$1 FOR UPDATE'));
  const dealLock = calls.findIndex(x => x.sql.includes('FROM key_deals WHERE id=$1 FOR SHARE'));
  assert.ok(originalLock >= 0 && dealLock > originalLock);
});


test('commission evidence replacement and revocation serialize on the deal and preserve idempotent receipt gates', () => {
  const source = readFileSync(new URL('../src/finance-repository.mjs', import.meta.url), 'utf8');
  const revokeStart = source.indexOf('async revokeCommissionBasisEvidence');
  const addStart = source.indexOf('async addCommissionBasisEvidence');
  const movementStart = source.indexOf('async recordMovement');
  const reconcileStart = source.indexOf('async reconcileMovement');
  assert.ok(revokeStart >= 0 && addStart > revokeStart && movementStart > addStart && reconcileStart > movementStart);

  const revoke = source.slice(revokeStart, addStart);
  const add = source.slice(addStart, source.indexOf('async recordCommissionBasis', addStart));
  const movement = source.slice(movementStart, reconcileStart);
  assert.ok(revoke.indexOf('FROM key_deals WHERE id=$1 FOR UPDATE') < revoke.indexOf('FROM key_finance_commission_bases WHERE id=$1 FOR UPDATE'));
  assert.ok(add.indexOf('FROM key_deals WHERE id=$1 FOR UPDATE') < add.indexOf('FROM key_finance_commission_bases WHERE id=$1 FOR UPDATE'));
  assert.match(add, /INSERT INTO key_finance_commission_basis_evidence/);
  assert.ok(movement.indexOf('FROM key_deals WHERE id=$1 FOR ') < movement.indexOf('FROM key_finance_commission_bases b'));
  assert.ok(movement.indexOf('if \(prior\.rowCount\)') < movement.indexOf("movementType === 'commission_receipt' && commissionBasis\?\.has_valid_evidence !== true"));
  assert.match(movement, /movementType === 'commission_receipt' && commissionBasis\?\.has_valid_evidence !== true/);
});


test('commission refunds reserve all pending refunds but are not blocked by prior agent payouts', () => {
  const source = readFileSync(new URL('../src/finance-repository.mjs', import.meta.url), 'utf8');
  const reconcileStart = source.indexOf('async reconcileMovement');
  const reconcile = source.slice(reconcileStart);
  assert.match(reconcile, /movement_type='commission_receipt' AND reconciliation_status='reconciled'/);
  assert.match(reconcile, /movement_type='commission_refund'/);
  assert.match(reconcile, /AS net_after_refunds/);
  assert.match(reconcile, /commission_refunds_exceed_received/);
  assert.match(reconcile, /SELECT id FROM key_deals WHERE id=\$1 FOR UPDATE/);
  assert.match(reconcile, /SELECT id FROM key_finance_agent_commission_allocations WHERE deal_id=\$1 FOR UPDATE/);
  assert.doesNotMatch(reconcile, /covers_paid|commission_refund_exceeds_received_or_agent_earned/);
  assert.doesNotMatch(reconcile, /AS paid/);
});
test('partial payout reversals are serialized on the original movement and reserve unreconciled reversal capacity', () => {
  const repository = readFileSync(new URL('../src/finance-repository.mjs', import.meta.url), 'utf8');
  const schema = readFileSync(new URL('../sql/012_finance_core.sql', import.meta.url), 'utf8');
  const movement = repository.slice(repository.indexOf('async recordMovement'), repository.indexOf('async recordAgentPayoutReversal'));
  assert.match(movement, /SELECT id, movement_type, direction, amount, currency, deal_id, expense_id, agent_id, reconciliation_status FROM key_finance_movements WHERE id=\$1 FOR UPDATE/);
  const reversal = repository.slice(repository.indexOf('async recordAgentPayoutReversal'), repository.indexOf('async reconcileMovement'));
  assert.match(reversal, /SELECT id, deal_id, movement_type, direction, currency, account_ref, reconciliation_status FROM key_finance_movements WHERE id=\$1/);
  assert.match(reversal, /accountRef: command\.accountRef \?\? original\.account_ref/);
  assert.match(movement, /FROM key_finance_movements\s+WHERE reversal_of_id=\$1/);
  assert.match(movement, /agent_payout_reversal_exceeds_remaining/);
  assert.match(schema, /FROM key_finance_movements\s+WHERE id = NEW\.reversal_of_id\s+FOR UPDATE/);
  assert.match(schema, /SELECT COALESCE\(sum\(amount\), 0\)[\s\S]*?WHERE reversal_of_id = original\.id/);
});



test('expense payment reversals require a reconciled original and reserve partial reversal capacity', () => {
  const repository = readFileSync(new URL('../src/finance-repository.mjs', import.meta.url), 'utf8');
  const schema = readFileSync(new URL('../sql/075_expense_payment_reversal_guard.sql', import.meta.url), 'utf8');
  const movement = repository.slice(repository.indexOf('async recordMovement'), repository.indexOf('async recordAgentPayoutReversal'));
  assert.match(movement, /reversalOriginal\?\.movement_type === 'expense_payment'/);
  assert.match(movement, /reversalOriginal\.reconciliation_status !== 'reconciled'/);
  assert.match(movement, /movementType !== 'other_inflow'/);
  assert.match(movement, /expenseId !== reversalOriginal\.expense_id/);
  assert.match(movement, /expense_payment_reversal_exceeds_remaining/);
  assert.match(movement, /FROM key_finance_movements\s+WHERE reversal_of_id=\$1/);
  assert.match(schema, /original\.reconciliation_status <> 'reconciled'/);
  assert.match(schema, /NEW\.movement_type <> 'other_inflow'/);
  assert.match(schema, /SELECT COALESCE\(sum\(amount\), 0\)[\s\S]*?WHERE reversal_of_id = original\.id/);
});

test('account opening validates non-negative baseline and evidence before DB access', async () => {
  const repo = repository();
  const valid = {
    actorId, idempotencyKey: 'account-open-1', accountRef: 'bank-main',
    displayName: 'Основной расчётный счёт', currency: 'RUB',
    openingBalance: '0.00', openingBalanceDate: '2026-12-01',
    openingBalanceEvidenceRef: 'statement-2026-12-01'
  };
  for (const patch of [
    { openingBalance: '-1' },
    { openingBalance: '1.0000001' },
    { openingBalanceDate: '2026-02-30' },
    { openingBalanceEvidenceRef: ' ' },
    { currency: 'руб' }
  ]) {
    await assert.rejects(repo.createAccount({ ...valid, ...patch }),
      error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR');
  }
});

test('account opening is audited, policy-gated and idempotent', async () => {
  const inserted = [];
  let prior = null;
  const pool = {
    async connect() {
      return {
        async query(sql, params) {
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_finance_accounts WHERE created_by=$1')) {
            return { rows: prior ? [prior] : [], rowCount: prior ? 1 : 0 };
          }
          if (sql.includes('INSERT INTO key_finance_accounts')) {
            prior = {
              id: movementId, account_ref: params[0], display_name: params[1],
              currency: params[2], opening_balance: '0.000000',
              opening_balance_date: params[4], opening_balance_evidence_ref: params[5]
            };
            inserted.push(params);
            return { rows: [{ id: movementId }], rowCount: 1 };
          }
          throw new Error('unexpected_query: ' + sql);
        },
        release() {}
      };
    }
  };
  const repo = repository(pool);
  const command = {
    actorId, idempotencyKey: 'account-open-1', accountRef: 'bank-main',
    displayName: 'Основной расчётный счёт', currency: 'RUB',
    openingBalance: '0.00', openingBalanceDate: '2026-12-01',
    openingBalanceEvidenceRef: 'statement-2026-12-01'
  };
  assert.deepEqual(await repo.createAccount(command),
    { duplicate: false, accountId: movementId, accountRef: 'bank-main' });
  assert.deepEqual(await repo.createAccount(command),
    { duplicate: true, accountId: movementId, accountRef: 'bank-main' });
  assert.equal(inserted.length, 1);
});

test('internal transfer rejects single-row movement command', async () => {
  const repo = repository();
  await assert.rejects(repo.recordMovement({
    actorId, idempotencyKey: 'single-transfer', movementDate: '2026-12-01',
    movementType: 'internal_transfer', direction: 'outflow',
    amount: '100.00', currency: 'RUB', transferGroupId: movementId
  }), error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR' &&
    error.message === 'invalid_internal_transfer_requires_pair_command');
});

test('internal transfer records an exact pair atomically and returns an idempotent retry', async () => {
  const sourceAccountRef = 'bank-main', destinationAccountRef = 'cash-desk';
  const rows = [];
  const queries = [];
  const pool = {
    async connect() {
      return {
        async query(sql, params) {
          queries.push({ sql, params });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_finance_accounts')) return {
            rows: [{ account_ref: 'bank-main', currency: 'RUB' }, { account_ref: 'cash-desk', currency: 'RUB' }],
            rowCount: 2
          };
          if (sql.includes('FROM key_finance_movements WHERE created_by=$1')) {
            const found = rows.filter(row => params[1].includes(row.idempotency_key));
            return { rows: found, rowCount: found.length };
          }
          if (sql.includes('INSERT INTO key_finance_movements')) {
            const direction = sql.includes("'outflow'") ? 'outflow' : 'inflow';
            const row = {
              id: direction === 'outflow' ? movementId : dealId,
              movement_date: params[0], movement_type: 'internal_transfer',
              direction, amount: '100.000000', currency: params[2],
              transfer_group_id: params[3],
              account_ref: direction === 'outflow' ? params[6] : params[6],
              purpose: params[5], idempotency_key: params[8]
            };
            // The account_ref position is parameter 6 for both paired inserts.
            rows.push(row);
            return { rows: [{ id: row.id }], rowCount: 1 };
          }
          throw new Error('unexpected_query: ' + sql);
        },
        release() {}
      };
    }
  };
  const repo = repository(pool);
  const command = {
    actorId, idempotencyKey: 'cash-transfer-1',
    movementDate: '2026-12-01', amount: '100.00', currency: 'RUB',
    sourceAccountRef, destinationAccountRef, purpose: 'Перемещение между счетами'
  };
  const result = await repo.recordInternalTransfer(command);
  assert.equal(result.duplicate, false);
  assert.equal(rows.length, 2);
  assert.ok(queries.some(item => item.sql === 'COMMIT'));
  assert.equal(rows.filter(row => row.direction === 'outflow').length, 1);
  assert.equal(rows.filter(row => row.direction === 'inflow').length, 1);
  assert.equal(rows[0].transfer_group_id, result.transferGroupId);
  assert.equal(rows[1].transfer_group_id, result.transferGroupId);
  const retry = await repo.recordInternalTransfer(command);
  assert.equal(retry.duplicate, true);
  assert.equal(retry.transferGroupId, result.transferGroupId);
  assert.equal(rows.length, 2);
});


test('agent payout capacity reserves unreconciled developer commission refunds', () => {
 const source = readFileSync(new URL('../src/finance-repository.mjs', import.meta.url), 'utf8');
 const start = source.indexOf("if (movementType === 'agent_payout')");
 const end = source.indexOf('const inserted = await client.query', start);
 const payout = source.slice(start, end);
 assert.match(payout, /movement_type='commission_refund' AND reconciliation_status='unreconciled'/);
 assert.match(payout, /pending_refund_reserve/);
 assert.match(source, /const serializesAgentPayout = \['agent_payout', 'commission_refund'\]\.includes\(movementType\)/);
});
