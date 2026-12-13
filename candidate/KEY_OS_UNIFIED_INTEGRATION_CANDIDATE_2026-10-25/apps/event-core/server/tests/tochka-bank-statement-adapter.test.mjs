import test from 'node:test';
import assert from 'node:assert/strict';
import { createTochkaBankStatementAdapter } from '../src/tochka-bank-statement-adapter.mjs';

const validEnvelope = overrides => ({
  statementId: 'statement-001',
  accountId: 'account-001',
  status: 'Ready',
  currency: 'RUB',
  openingBalance: '100000.00',
  closingBalance: '125000.00',
  transactions: [{
    transactionId: 'bank-tx-001',
    status: 'Ready',
    bookingDate: '2026-12-10',
    valueDate: '2026-12-10',
    amount: '25000.00',
    amountNat: '25000.00',
    currency: 'RUB',
    direction: 'inflow',
    counterparty: 'Counterparty',
    purpose: 'Payment'
  }],
  ...overrides
});

test('Tochka adapter is safely disabled until account and transport are configured', async () => {
  const adapter = createTochkaBankStatementAdapter();
  assert.deepEqual(adapter.getStatus(), {
    provider: 'tochka',
    mode: 'statement_read_only',
    scope: 'single_account',
    configured: false,
    status: 'awaiting_account_and_api_transport',
    requiredPermission: 'ReadStatements',
    paymentCapabilities: false,
    persistenceEnabled: false,
    movementMutationEnabled: false
  });
  await assert.rejects(adapter.fetchStatement({ from: '2026-12-01', to: '2026-12-31' }),
    error => error.code === 'TOCHKA_ADAPTER_NOT_CONFIGURED');
});

test('adapter requests one fixed account, retrieves the async statement and normalizes read-only candidates', async () => {
  const calls = [];
  const adapter = createTochkaBankStatementAdapter({
    accountId: 'account-001',
    transport: {
      async initStatement(args) { calls.push(['init', args]); return { statementId: 'statement-001' }; },
      async getStatement(args) { calls.push(['get', args]); return validEnvelope(); }
    }
  });
  const result = await adapter.fetchStatement({ from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(calls, [
    ['init', { accountId: 'account-001', from: '2026-12-01', to: '2026-12-31' }],
    ['get', { statementId: 'statement-001' }]
  ]);
  assert.equal(result.transactions[0].sourceIdentity, 'tochka:account-001:bank-tx-001');
  assert.equal(result.transactions[0].amount, '25000.00');
  assert.equal(result.transactions[0].amountNat, '25000.00');
  assert.equal(result.transactions[0].cashMovementCreated, false);
  assert.equal(result.cashMovementCreated, false);
  assert.equal(result.reconciliationStatus, 'not_started');
  assert.equal(result.amountNatBasis, 'source_reference_only_fx_policy_required');
});

test('adapter rejects wrong account, non-final statement, duplicate IDs and invalid currency/date', async () => {
  const make = envelope => createTochkaBankStatementAdapter({
    accountId: 'account-001',
    transport: {
      async initStatement() { return { statementId: 'statement-001' }; },
      async getStatement() { return envelope; }
    }
  });
  await assert.rejects(make(validEnvelope({ accountId: 'other' })).fetchStatement({ from: '2026-12-01', to: '2026-12-31' }),
    error => error.code === 'TOCHKA_STATEMENT_VALIDATION_ERROR');
  await assert.rejects(make(validEnvelope({ status: 'Pending' })).fetchStatement({ from: '2026-12-01', to: '2026-12-31' }),
    error => error.code === 'TOCHKA_STATEMENT_NOT_READY');
  const duplicate = validEnvelope();
  duplicate.transactions.push({ ...duplicate.transactions[0] });
  await assert.rejects(make(duplicate).fetchStatement({ from: '2026-12-01', to: '2026-12-31' }),
    error => error.code === 'TOCHKA_STATEMENT_VALIDATION_ERROR');
  await assert.rejects(make(validEnvelope({ currency: 'RU' })).fetchStatement({ from: '2026-12-01', to: '2026-12-31' }),
    error => error.code === 'TOCHKA_STATEMENT_VALIDATION_ERROR');
  await assert.rejects(make(validEnvelope()).fetchStatement({ from: '2026-02-30', to: '2026-12-31' }),
    error => error.code === 'TOCHKA_STATEMENT_VALIDATION_ERROR');
});

test('adapter rejects invalid period, transaction date and amount without creating cash movements', async () => {
  const make = envelope => createTochkaBankStatementAdapter({
    accountId: 'account-001',
    transport: {
      async initStatement() { return { statementId: 'statement-001' }; },
      async getStatement() { return envelope; }
    }
  });
  await assert.rejects(make(validEnvelope()).fetchStatement({ from: '2026-12-31', to: '2026-12-01' }),
    error => error.code === 'TOCHKA_STATEMENT_VALIDATION_ERROR');
  const outsidePeriod = validEnvelope();
  outsidePeriod.transactions[0].bookingDate = '2026-11-30';
  await assert.rejects(make(outsidePeriod).fetchStatement({ from: '2026-12-01', to: '2026-12-31' }),
    error => error.code === 'TOCHKA_STATEMENT_VALIDATION_ERROR');
  const badAmount = validEnvelope();
  badAmount.transactions[0].amount = '-250';
  await assert.rejects(make(badAmount).fetchStatement({ from: '2026-12-01', to: '2026-12-31' }),
    error => error.code === 'TOCHKA_STATEMENT_VALIDATION_ERROR');
});


test('adapter preserves original provider response bytes alongside the normalized envelope', async () => {
  const rawBody = Buffer.from('{"provider":"tochka","rows":[]}');
  const adapter = createTochkaBankStatementAdapter({
    accountId: 'account-001',
    transport: {
      async initStatement() { return { statementId: 'statement-001' }; },
      async getStatement() { return { envelope: validEnvelope(), rawBody }; }
    }
  });
  const result = await adapter.fetchStatement({ from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(result.rawArtifactBytes, rawBody);
  assert.notEqual(result.rawArtifactBytes, rawBody);
  assert.equal(result.transactions.length, 1);
  assert.equal(result.cashMovementCreated, false);
});
