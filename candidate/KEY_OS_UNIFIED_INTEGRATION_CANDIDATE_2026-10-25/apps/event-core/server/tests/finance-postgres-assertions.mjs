import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createFinanceReadModel } from '../src/finance-read-model.mjs';

export async function assertFinanceCore(client, dealFixture) {
  const { dealId, actorId, bookingAgentId } = dealFixture;
  const basis = await client.query(
    "INSERT INTO key_finance_commission_bases (deal_id, deal_type, currency, expected_commission, expected_commission_confirmed, evidence_refs, partner_ref, partner_terms_version_ref, created_by, updated_by, idempotency_key, last_request_id) VALUES ($1, 'standard', 'RUB', 500000, false, ARRAY[]::text[], 'partner-ref-test', 'terms-v1-test', $2, $2, 'finance-basis-create-1', 'finance-basis-create-1') RETURNING id",
    [dealId, actorId]
  );
  const basisId = basis.rows[0].id;
  const basisAudit = await client.query(
    "SELECT event_type, actor_id, after_state FROM key_audit_events WHERE entity_type='finance_commission_basis' AND entity_id=$1",
    [basisId]
  );
  assert.equal(basisAudit.rowCount, 1);
  assert.equal(basisAudit.rows[0].event_type, 'finance.commission_basis.recorded');
  assert.equal(basisAudit.rows[0].actor_id, actorId);

  await assert.rejects(
    client.query(
      "INSERT INTO key_finance_commission_bases (deal_id, deal_type, currency, expected_commission, expected_commission_confirmed, evidence_refs, created_by, updated_by, idempotency_key, last_request_id) VALUES ($1, 'standard', 'RUB', 500000, true, ARRAY[]::text[], $2, $2, 'finance-basis-no-evidence', 'finance-basis-no-evidence')",
      [dealId, actorId]
    ),
    error => error?.code === '23514'
  );

  await client.query(
    "UPDATE key_finance_commission_bases SET expected_commission_confirmed=true, evidence_refs=ARRAY['commission-contract-ref'], updated_by=$2, version=2, last_change_reason='Partner terms and booking evidence reviewed', last_request_id='finance-basis-confirm-1' WHERE id=$1",
    [basisId, actorId]
  );
  const confirmedBasis = await client.query(
    "SELECT expected_commission_confirmed, cardinality(evidence_refs)::int AS evidence_count, version FROM key_finance_commission_bases WHERE id=$1",
    [basisId]
  );
  assert.equal(confirmedBasis.rows[0].expected_commission_confirmed, true);
  assert.equal(confirmedBasis.rows[0].evidence_count, 1);
  assert.equal(confirmedBasis.rows[0].version, '2');
  await assert.rejects(
    client.query(
      "UPDATE key_finance_commission_bases SET expected_commission_confirmed=false, updated_by=$2, version=3, last_change_reason='Attempted unconfirm', last_request_id='finance-basis-unconfirm-1' WHERE id=$1",
      [basisId, actorId]
    ),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query(
      "UPDATE key_finance_commission_bases SET expected_commission=400000, updated_by=$2, version=2, last_change_reason='Missing version increment', last_request_id='finance-basis-bad-version' WHERE id=$1",
      [basisId, actorId]
    ),
    error => error?.code === '23514'
  );

  const expense = await client.query(
    "INSERT INTO key_finance_expenses (status, amount, currency, category, incurred_date, cost_type, cost_class, deal_id, evidence_ref, created_by, updated_by, idempotency_key, last_request_id) VALUES ('accrued', 12000, 'RUB', 'deal-marketing', CURRENT_DATE, 'variable', 'direct_deal_cost', $1, 'expense-evidence-ref', $2, $2, 'finance-expense-create-1', 'finance-expense-create-1') RETURNING id",
    [dealId, actorId]
  );
  const expenseId = expense.rows[0].id;
  await assert.rejects(
    client.query(
      "INSERT INTO key_finance_expenses (status, amount, currency, category, planned_date, cost_type, cost_class, created_by, updated_by, idempotency_key, last_request_id) VALUES ('paid', 1000, 'RUB', 'invalid-manual-paid', CURRENT_DATE, 'fixed', 'company_overhead', $1, $1, 'finance-expense-manual-paid', 'finance-expense-manual-paid')",
      [actorId]
    ),
    error => error?.code === '23514'
  );
  await assert.rejects(
    client.query(
      "INSERT INTO key_finance_expenses (status, amount, currency, category, incurred_date, cost_type, cost_class, created_by, updated_by, idempotency_key, last_request_id) VALUES ('accrued', 1000, 'RUB', 'invalid-direct-cost', CURRENT_DATE, 'fixed', 'direct_deal_cost', $1, $1, 'finance-expense-no-deal', 'finance-expense-no-deal')",
      [actorId]
    ),
    error => error?.code === '23514'
  );
  await client.query(
    "UPDATE key_finance_expenses SET status='accrued', updated_by=$2, version=2, last_change_reason='Accrual evidence reviewed', last_request_id='finance-expense-accrued-1' WHERE id=$1",
    [expenseId, actorId]
  );
  const expenseAudit = await client.query(
    "SELECT event_type FROM key_audit_events WHERE entity_type='finance_expense' AND entity_id=$1 ORDER BY id",
    [expenseId]
  );
  assert.deepEqual(expenseAudit.rows.map(row => row.event_type), [
    'finance.expense.recorded', 'finance.expense.updated'
  ]);

  const receipt = await client.query(
    "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, deal_id, counterparty_ref, purpose, account_ref, created_by, idempotency_key) VALUES (CURRENT_DATE, 'commission_receipt', 'inflow', 500000, 'RUB', $1, 'Sensitive Counterparty Name', 'Sensitive purpose text', 'account-ref-test', $2, 'finance-movement-receipt-1') RETURNING id",
    [dealId, actorId]
  );
  const receiptId = receipt.rows[0].id;
  const movementAudit = await client.query(
    "SELECT event_type, after_state FROM key_audit_events WHERE entity_type='finance_movement' AND entity_id=$1",
    [receiptId]
  );
  assert.equal(movementAudit.rowCount, 1);
  assert.equal(movementAudit.rows[0].event_type, 'finance.movement.recorded');
  assert.equal(JSON.stringify(movementAudit.rows[0].after_state).includes('Sensitive Counterparty Name'), false);
  assert.equal(JSON.stringify(movementAudit.rows[0].after_state).includes('Sensitive purpose text'), false);

  await assert.rejects(
    client.query(
      "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, created_by, idempotency_key) VALUES (CURRENT_DATE, 'commission_receipt', 'outflow', 100, 'RUB', $1, 'finance-movement-bad-direction')",
      [actorId]
    ),
    error => error?.code === '23514'
  );
  await assert.rejects(
    client.query(
      "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, created_by, idempotency_key) VALUES (CURRENT_DATE, 'other_inflow', 'inflow', -1, 'RUB', $1, 'finance-movement-negative')",
      [actorId]
    ),
    error => error?.code === '23514'
  );
  await assert.rejects(
    client.query(
      "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, created_by, idempotency_key) VALUES (CURRENT_DATE, 'other_inflow', 'inflow', 10, 'RUB', $1, 'finance-movement-receipt-1')",
      [actorId]
    ),
    error => error?.code === '23505'
  );

  await client.query(
    "UPDATE key_finance_movements SET reconciliation_status='reconciled', evidence_ref='bank-row-ref-1', reconciled_by=$2, reconciled_at=now(), reconciliation_request_id='finance-movement-reconcile-1', version=2 WHERE id=$1",
    [receiptId, actorId]
  );
  const reconciled = await client.query(
    "SELECT reconciliation_status, version, evidence_ref FROM key_finance_movements WHERE id=$1",
    [receiptId]
  );
  assert.equal(reconciled.rows[0].reconciliation_status, 'reconciled');
  assert.equal(reconciled.rows[0].version, '2');
  assert.equal(reconciled.rows[0].evidence_ref, 'bank-row-ref-1');
  await assert.rejects(
    client.query(
      "UPDATE key_finance_movements SET amount=499999, reconciliation_status='reconciled', version=3, reconciled_by=$2, reconciled_at=now(), reconciliation_request_id='finance-movement-amount-change', evidence_ref='bank-row-ref-1' WHERE id=$1",
      [receiptId, actorId]
    ),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query(
      "UPDATE key_finance_movements SET reconciliation_status='unreconciled', version=3 WHERE id=$1",
      [receiptId]
    ),
    error => error?.code === '55000'
  );

  const refundOne = await client.query(
    "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, deal_id, reversal_of_id, created_by, idempotency_key) VALUES (CURRENT_DATE, 'commission_refund', 'outflow', 200000, 'RUB', $1, $2, $3, 'finance-movement-refund-1') RETURNING id",
    [dealId, receiptId, actorId]
  );
  const refundTwo = await client.query(
    "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, deal_id, reversal_of_id, created_by, idempotency_key) VALUES (CURRENT_DATE, 'commission_refund', 'outflow', 300000, 'RUB', $1, $2, $3, 'finance-movement-refund-2') RETURNING id",
    [dealId, receiptId, actorId]
  );
  assert.ok(refundOne.rows[0].id);
  assert.ok(refundTwo.rows[0].id);
  await assert.rejects(
    client.query(
      "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, deal_id, reversal_of_id, created_by, idempotency_key) VALUES (CURRENT_DATE, 'commission_refund', 'outflow', 1, 'RUB', $1, $2, $3, 'finance-movement-refund-excess')",
      [dealId, receiptId, actorId]
    ),
    error => error?.code === '23514'
  );

  const payout = await client.query(
    "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, agent_id, compensation_month, created_by, idempotency_key) VALUES (CURRENT_DATE, 'agent_payout', 'outflow', 150000, 'RUB', $1, DATE '2026-11-01', $2, 'finance-agent-payout-1') RETURNING id",
    [bookingAgentId, actorId]
  );
  assert.ok(payout.rows[0].id);

  const expensePayment = await client.query(
    "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, expense_id, created_by, idempotency_key) VALUES (CURRENT_DATE, 'expense_payment', 'outflow', 12000, 'RUB', $1, $2, 'finance-expense-payment-1') RETURNING id",
    [expenseId, actorId]
  );
  assert.ok(expensePayment.rows[0].id);

  await assert.rejects(
    client.query("DELETE FROM key_finance_movements WHERE id=$1", [receiptId]),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query("TRUNCATE TABLE key_finance_movements"),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query("DELETE FROM key_finance_expenses WHERE id=$1", [expenseId]),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query("DELETE FROM key_finance_commission_bases WHERE id=$1", [basisId]),
    error => error?.code === '55000'
  );

  await client.query(
    "CREATE FUNCTION test_reject_finance_movement_audit() RETURNS trigger LANGUAGE plpgsql AS $finance_test$ BEGIN IF NEW.event_type = 'finance.movement.recorded' THEN RAISE EXCEPTION 'simulated_finance_audit_failure'; END IF; RETURN NEW; END; $finance_test$"
  );
  await client.query(
    "CREATE TRIGGER test_reject_finance_movement_audit BEFORE INSERT ON key_audit_events FOR EACH ROW EXECUTE FUNCTION test_reject_finance_movement_audit()"
  );
  try {
    await assert.rejects(
      client.query(
        "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, created_by, idempotency_key) VALUES (CURRENT_DATE, 'other_inflow', 'inflow', 99, 'RUB', $1, 'finance-movement-audit-failure')",
        [actorId]
      ),
      /simulated_finance_audit_failure/
    );
  } finally {
    await client.query("DROP TRIGGER test_reject_finance_movement_audit ON key_audit_events");
    await client.query("DROP FUNCTION test_reject_finance_movement_audit()");
  }
  const rolledBack = await client.query(
    "SELECT count(*)::int AS n FROM key_finance_movements WHERE created_by=$1 AND idempotency_key='finance-movement-audit-failure'",
    [actorId]
  );
  assert.equal(rolledBack.rows[0].n, 0,
    'movement insert must roll back when the shared audit ledger cannot be appended');

  const sourceAccount = await client.query(
    "INSERT INTO key_finance_accounts (account_ref, display_name, currency, opening_balance, opening_balance_date, opening_balance_evidence_ref, created_by, idempotency_key) VALUES ('it-bank-main', 'Synthetic bank account', 'RUB', 100000, CURRENT_DATE, 'synthetic-opening-statement-1', $1, 'finance-account-open-1') RETURNING id",
    [actorId]
  );
  const destinationAccount = await client.query(
    "INSERT INTO key_finance_accounts (account_ref, display_name, currency, opening_balance, opening_balance_date, opening_balance_evidence_ref, created_by, idempotency_key) VALUES ('it-cash-desk', 'Synthetic cash desk', 'RUB', 0, CURRENT_DATE, 'synthetic-opening-cash-count-1', $1, 'finance-account-open-2') RETURNING id",
    [actorId]
  );
  assert.ok(sourceAccount.rows[0].id);
  assert.ok(destinationAccount.rows[0].id);
  const accountAudit = await client.query(
    "SELECT event_type FROM key_audit_events WHERE entity_type='finance_account' AND entity_id=$1",
    [sourceAccount.rows[0].id]
  );
  assert.equal(accountAudit.rows[0].event_type, 'finance.account.opened');
  await assert.rejects(
    client.query("UPDATE key_finance_accounts SET opening_balance=1 WHERE id=$1", [sourceAccount.rows[0].id]),
    error => error?.code === '55000'
  );

  await client.query('SAVEPOINT account_currency_mismatch');
  await assert.rejects(
    client.query("INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, account_ref, created_by, idempotency_key) VALUES (CURRENT_DATE, 'other_inflow', 'inflow', 10, 'USD', 'it-bank-main', $1, 'finance-wrong-currency-1')", [actorId]),
    error => error?.code === '23514'
  );
  await client.query('ROLLBACK TO SAVEPOINT account_currency_mismatch');
  await client.query('RELEASE SAVEPOINT account_currency_mismatch');

  const transferGroupId = randomUUID();
  await client.query(
    "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, transfer_group_id, counterparty_ref, account_ref, created_by, idempotency_key) VALUES (CURRENT_DATE, 'internal_transfer', 'outflow', 2500, 'RUB', $1, 'it-cash-desk', 'it-bank-main', $2, 'finance-transfer-out-1')",
    [transferGroupId, actorId]
  );
  await client.query(
    "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, transfer_group_id, counterparty_ref, account_ref, created_by, idempotency_key) VALUES (CURRENT_DATE, 'internal_transfer', 'inflow', 2500, 'RUB', $1, 'it-bank-main', 'it-cash-desk', $2, 'finance-transfer-in-1')",
    [transferGroupId, actorId]
  );
  const transferPair = await client.query(
    "SELECT direction, amount::text AS amount, currency, account_ref FROM key_finance_movements WHERE transfer_group_id=$1 ORDER BY direction",
    [transferGroupId]
  );
  assert.equal(transferPair.rowCount, 2);
  assert.deepEqual(transferPair.rows.map(row => row.direction).sort(), ['inflow', 'outflow']);
  assert.equal(transferPair.rows[0].amount, '2500.000000');
  assert.equal(transferPair.rows[1].amount, '2500.000000');
  const transferAudit = await client.query(
    "SELECT after_state FROM key_audit_events WHERE entity_type='finance_movement' AND after_state->>'transferGroupId'=$1",
    [transferGroupId]
  );
  assert.equal(transferAudit.rowCount, 2);
  assert.deepEqual(new Set(transferAudit.rows.map(row => row.after_state.accountRef)),
    new Set(['it-bank-main', 'it-cash-desk']));


  // Exercise the real read model against PostgreSQL: paired transfers affect
  // confirmed balances only after both legs are reconciled. Pending and
  // unallocated movements remain visible but never contaminate confirmed cash.
  await client.query(
    "UPDATE key_finance_movements SET reconciliation_status='reconciled', evidence_ref='transfer-bank-evidence', reconciled_by=$2, reconciled_at=now(), reconciliation_request_id='finance-transfer-bank-reconcile', version=2 WHERE transfer_group_id=$1 AND direction='outflow'",
    [transferGroupId, actorId]
  );
  await client.query(
    "UPDATE key_finance_movements SET reconciliation_status='reconciled', evidence_ref='transfer-cash-evidence', reconciled_by=$2, reconciled_at=now(), reconciliation_request_id='finance-transfer-cash-reconcile', version=2 WHERE transfer_group_id=$1 AND direction='inflow'",
    [transferGroupId, actorId]
  );
  await client.query(
    "INSERT INTO key_finance_accounts (account_ref, display_name, currency, opening_balance, opening_balance_date, opening_balance_evidence_ref, created_by, idempotency_key) VALUES ('it-eur-wallet', 'Synthetic EUR wallet', 'EUR', 20, CURRENT_DATE, 'synthetic-eur-opening', $1, 'finance-account-open-eur')",
    [actorId]
  );
  await client.query(
    "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, account_ref, created_by, idempotency_key) VALUES (CURRENT_DATE, 'other_inflow', 'inflow', 700, 'RUB', 'it-bank-main', $1, 'finance-balance-pending-inflow')",
    [actorId]
  );
  await client.query(
    "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, account_ref, created_by, idempotency_key) VALUES (CURRENT_DATE, 'other_outflow', 'outflow', 100, 'RUB', 'it-cash-desk', $1, 'finance-balance-pending-outflow')",
    [actorId]
  );
  await client.query(
    "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, created_by, idempotency_key) VALUES (CURRENT_DATE, 'other_inflow', 'inflow', 55, 'USD', $1, 'finance-balance-unallocated-usd')",
    [actorId]
  );
  const financeReadModel = createFinanceReadModel({
    async connect() {
      return { query: client.query.bind(client), release() {} };
    }
  }, { authorizeReadFinance: async () => true, authorizeReadDealFinance: async () => true });
  const balances = await financeReadModel.getAccountBalances({ actorId, asOfDate: new Date().toISOString().slice(0, 10) });
  const bankBalance = balances.accounts.find(account => account.accountRef === 'it-bank-main');
  const cashBalance = balances.accounts.find(account => account.accountRef === 'it-cash-desk');
  const eurBalance = balances.accounts.find(account => account.accountRef === 'it-eur-wallet');
  assert.equal(bankBalance.confirmedBalance, '97500.000000');
  assert.equal(bankBalance.pendingInflow, '700.000000');
  assert.equal(bankBalance.pendingOutflow, '0.000000');
  assert.equal(cashBalance.confirmedBalance, '2500.000000');
  assert.equal(cashBalance.pendingInflow, '0.000000');
  assert.equal(cashBalance.pendingOutflow, '100.000000');
  assert.equal(eurBalance.confirmedBalance, '20.000000');
  const unallocatedUsd = balances.unallocated.find(item => item.currency === 'USD');
  assert.equal(unallocatedUsd.reason, 'missing_account');
  assert.equal(unallocatedUsd.pendingInflow, '55.000000');

  const invalidTransferGroupId = randomUUID();
  await client.query('SAVEPOINT incomplete_finance_transfer');
  await client.query(
    "INSERT INTO key_finance_movements (movement_date, movement_type, direction, amount, currency, transfer_group_id, account_ref, created_by, idempotency_key) VALUES (CURRENT_DATE, 'internal_transfer', 'outflow', 10, 'RUB', $1, 'it-bank-main', $2, 'finance-transfer-incomplete')",
    [invalidTransferGroupId, actorId]
  );
  await assert.rejects(
    client.query('SET CONSTRAINTS key_finance_transfer_pair_trigger IMMEDIATE'),
    error => error?.code === '23514'
  );
  await client.query('ROLLBACK TO SAVEPOINT incomplete_finance_transfer');
  await client.query('RELEASE SAVEPOINT incomplete_finance_transfer');
  await client.query('SET CONSTRAINTS key_finance_transfer_pair_trigger DEFERRED');

}
