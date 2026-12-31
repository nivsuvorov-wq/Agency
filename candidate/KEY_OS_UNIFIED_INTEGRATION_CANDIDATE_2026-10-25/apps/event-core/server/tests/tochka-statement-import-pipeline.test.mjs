import test from 'node:test';
import assert from 'node:assert/strict';
import { createTochkaStatementImportPipeline } from '../src/tochka-statement-import-pipeline.mjs';

const rawBytes = Buffer.from('{"statementId":"s-1","transactions":[]}');
const statement = overrides => ({
  provider: 'tochka',
  accountId: 'account-001',
  statementId: 'statement-001',
  status: 'Ready',
  period: { from: '2026-12-01', to: '2026-12-31' },
  currency: 'RUB',
  openingBalance: '100.00',
  closingBalance: '130.00',
  transactions: [
    { sourceIdentity: 'tochka:account-001:tx-1', sourceTransactionId: 'tx-1', bookingDate: '2026-12-10', valueDate: '2026-12-10', amount: '50.00', amountNat: '50.00', currency: 'RUB', direction: 'inflow' },
    { sourceIdentity: 'tochka:account-001:tx-2', sourceTransactionId: 'tx-2', bookingDate: '2026-12-11', valueDate: '2026-12-11', amount: '20.00', amountNat: '20.00', currency: 'RUB', direction: 'outflow' }
  ],
  rawArtifactBytes: rawBytes,
  importStatus: 'normalized_not_persisted',
  ...overrides
});
function fixture({ result = statement(), existing = [], matches = [], archiveAlreadyExists = false } = {}) {
  const calls = [];
  const adapter = {
    getStatus: () => ({ configured: true }),
    async fetchStatement(args) { calls.push(['fetch', args]); return result; }
  };
  const archiveStorage = {
    enabled: true,
    async putStatementArtifact(args) {
      calls.push(['archive', args]);
      return { storageKey: 'key-os/private/bank-statements/tochka/' + 'a'.repeat(64) + '/' + 'b'.repeat(64) + '.json', contentSha256: 'c'.repeat(64), contentLength: rawBytes.length, alreadyExists: archiveAlreadyExists };
    }
  };
  const identityLookup = {
    async findExistingSourceIdentities(args) { calls.push(['identityLookup', args]); return existing; }
  };
  const movementMatcher = {
    async findExactMatches(args) { calls.push(['movementMatcher', args]); return matches; }
  };
  return {
    calls,
    pipeline: createTochkaStatementImportPipeline({ adapter, archiveStorage, identityLookup, movementMatcher })
  };
}

test('pipeline is disabled unless both read-only adapter and private archive are enabled', async () => {
  const pipeline = createTochkaStatementImportPipeline({
    adapter: { getStatus: () => ({ configured: true }), fetchStatement: async () => statement() },
    archiveStorage: { enabled: false, putStatementArtifact: async () => ({}) }
  });
  assert.equal(pipeline.getStatus().enabled, false);
  assert.equal(pipeline.getStatus().databasePersistenceEnabled, false);
  await assert.rejects(pipeline.prepareImport({ from: '2026-12-01', to: '2026-12-31' }),
    error => error.code === 'TOCHKA_IMPORT_PIPELINE_DISABLED');
  const noLookups = createTochkaStatementImportPipeline({
    adapter: { getStatus: () => ({ configured: true }), fetchStatement: async () => statement() },
    archiveStorage: { enabled: true, putStatementArtifact: async () => ({}) }
  });
  assert.equal(noLookups.getStatus().enabled, false);
  assert.equal(noLookups.getStatus().identityLookupConfigured, false);
  assert.equal(noLookups.getStatus().movementMatcherConfigured, false);
});

test('pipeline archives original bytes, performs exact-only duplicate and movement lookups, and returns review candidates', async () => {
  const { pipeline, calls } = fixture({
    existing: ['tochka:account-001:tx-1'],
    matches: [{ sourceIdentity: 'tochka:account-001:tx-2', movementIds: ['movement-22'] }]
  });
  const result = await pipeline.prepareImport({ from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(calls.map(call => call[0]), ['fetch', 'archive', 'identityLookup', 'movementMatcher']);
  assert.deepEqual(calls[1][1].body, rawBytes);
  assert.equal(result.balanceCheck.status, 'matched');
  assert.equal(result.balanceCheck.calculatedClosingBalance, '130');
  assert.equal(result.lines[0].reviewStatus, 'duplicate_source_identity');
  assert.equal(result.lines[1].reviewStatus, 'exact_movement_candidate_review_required');
  assert.deepEqual(result.lines[1].candidateMovementIds, ['movement-22']);
  assert.equal(result.importStatus, 'prepared_for_review_not_persisted');
  assert.equal(result.databaseRowsCreated, false);
  assert.equal(result.cashMovementsCreated, false);
  assert.equal(result.reconciliationStatus, 'not_started');
});

test('pipeline flags balance mismatch and multiple exact candidates without reconciling', async () => {
  const { pipeline } = fixture({
    result: statement({ closingBalance: '131.00' }),
    matches: [{ sourceIdentity: 'tochka:account-001:tx-1', movementIds: ['m-1', 'm-2'] }]
  });
  const result = await pipeline.prepareImport({ from: '2026-12-01', to: '2026-12-31' });
  assert.equal(result.balanceCheck.status, 'review_required');
  assert.equal(result.lines[0].reviewStatus, 'ambiguous_exact_movement_candidates');
  assert.equal(result.summary.ambiguousMovementCandidates, 1);
});

test('pipeline refuses normalized data without original provider response bytes', async () => {
  const { pipeline } = fixture({ result: statement({ rawArtifactBytes: null }) });
  await assert.rejects(pipeline.prepareImport({ from: '2026-12-01', to: '2026-12-31' }),
    /original_statement_response_bytes_required/);
});

test('pipeline rejects duplicate identities and invalid matcher references', async () => {
  const duplicate = statement({
    transactions: [
      { sourceIdentity: 'tochka:account-001:tx-1', sourceTransactionId: 'tx-1', amount: '10', direction: 'inflow' },
      { sourceIdentity: 'tochka:account-001:tx-1', sourceTransactionId: 'tx-1', amount: '10', direction: 'inflow' }
    ]
  });
  const first = fixture({ result: duplicate });
  await assert.rejects(first.pipeline.prepareImport({ from: '2026-12-01', to: '2026-12-31' }),
    /invalid_or_duplicate_source_identity/);
  const second = fixture({ matches: [{ sourceIdentity: 'unknown', movementIds: ['m-1'] }] });
  await assert.rejects(second.pipeline.prepareImport({ from: '2026-12-01', to: '2026-12-31' }),
    /movement_matcher_entry_invalid/);
});


test('pipeline does not overwrite an existing archived statement and stops for identity review', async () => {
  const { pipeline, calls } = fixture();
  const blockedArchive = {
    enabled: true,
    async putStatementArtifact() {
      const error = new Error('precondition failed');
      error.name = 'PreconditionFailed';
      throw error;
    }
  };
  const guarded = createTochkaStatementImportPipeline({
    adapter: { getStatus: () => ({ configured: true }), async fetchStatement() { calls.push(['fetch']); return statement(); } },
    archiveStorage: blockedArchive,
    identityLookup: { async findExistingSourceIdentities() { calls.push(['identityLookup']); return []; } },
    movementMatcher: { async findExactMatches() { calls.push(['movementMatcher']); return []; } }
  });
  const result = await guarded.prepareImport({ from: '2026-12-01', to: '2026-12-31' });
  assert.equal(result.archiveStatus, 'conditional_create_conflict');
  assert.equal(result.importStatus, 'existing_archive_requires_identity_review');
  assert.equal(result.databaseRowsCreated, false);
  assert.equal(result.cashMovementsCreated, false);
  assert.equal(calls.some(call => call[0] === 'identityLookup'), false);
});


test('pipeline supports negative opening and closing account balances exactly', async () => {
  const result = statement({
    openingBalance: '-10.25',
    closingBalance: '-5.00',
    transactions: [{
      sourceIdentity: 'tochka:account-001:tx-in', sourceTransactionId: 'tx-in',
      bookingDate: '2026-12-10', valueDate: '2026-12-10', amount: '5.25', amountNat: null,
      currency: 'RUB', direction: 'inflow'
    }]
  });
  const { pipeline } = fixture({ result });
  const prepared = await pipeline.prepareImport({ from: '2026-12-01', to: '2026-12-31' });
  assert.equal(prepared.balanceCheck.calculatedClosingBalance, '-5');
  assert.equal(prepared.balanceCheck.reportedClosingBalance, '-5.00');
  assert.equal(prepared.balanceCheck.status, 'matched');
});

test('pipeline formats negative fractional cash movement net without floating-point arithmetic', async () => {
  const result = statement({
    openingBalance: '100.00',
    closingBalance: '99.50',
    transactions: [{
      sourceIdentity: 'tochka:account-001:tx-out', sourceTransactionId: 'tx-out',
      bookingDate: '2026-12-10', valueDate: '2026-12-10', amount: '0.50', amountNat: null,
      currency: 'RUB', direction: 'outflow'
    }]
  });
  const { pipeline } = fixture({ result });
  const prepared = await pipeline.prepareImport({ from: '2026-12-01', to: '2026-12-31' });
  assert.equal(prepared.balanceCheck.transactionNet, '-0.5');
  assert.equal(prepared.balanceCheck.calculatedClosingBalance, '99.5');
  assert.equal(prepared.balanceCheck.status, 'matched');
});


test('pipeline rejects malformed period and normalized transaction semantics before archiving', async () => {
  const cases = [
    { override: { bookingDate: '2026-02-30' }, expected: /invalid_import_booking_date/ },
    { override: { direction: 'sideways' }, expected: /invalid_statement_line_identity_currency_or_direction/ },
    { override: { currency: 'USD' }, expected: /invalid_statement_line_identity_currency_or_direction/ },
    { override: { sourceIdentity: 'tochka:account-001:another-id' }, expected: /invalid_statement_line_identity_currency_or_direction/ },
    { override: { amount: '0' }, expected: /invalid_import_transaction_amount/ },
    { override: { amountNat: '0' }, expected: /invalid_import_transaction_amount_nat/ }
  ];
  for (const item of cases) {
    const original = statement();
    const row = { ...original.transactions[0], ...item.override };
    const { pipeline, calls } = fixture({ result: statement({ transactions: [row] }) });
    await assert.rejects(pipeline.prepareImport({ from: '2026-12-01', to: '2026-12-31' }), item.expected);
    assert.equal(calls.some(call => call[0] === 'archive'), false);
  }
  const { pipeline } = fixture();
  await assert.rejects(pipeline.prepareImport({ from: '2026-02-30', to: '2026-12-31' }), /invalid_import_from_date/);
  await assert.rejects(pipeline.prepareImport({ from: '2026-12-31', to: '2026-12-01' }), /date_range/);
});

test('pipeline continues after an identical archive retry but routes conflicting artifact content to review', async () => {
  const { pipeline } = fixture({ archiveAlreadyExists: true });
  const sameContent = await pipeline.prepareImport({ from: '2026-12-01', to: '2026-12-31' });
  assert.equal(sameContent.importStatus, 'prepared_for_review_not_persisted');

  const conflictingArchive = {
    enabled: true,
    async putStatementArtifact() {
      throw Object.assign(new Error('archive identity collision'), {
        code: 'TOCHKA_STATEMENT_ARCHIVE_IDENTITY_CONFLICT'
      });
    }
  };
  const guarded = createTochkaStatementImportPipeline({
    adapter: { getStatus: () => ({ configured: true }), async fetchStatement() { return statement(); } },
    archiveStorage: conflictingArchive,
    identityLookup: { async findExistingSourceIdentities() { return []; } },
    movementMatcher: { async findExactMatches() { return []; } }
  });
  const result = await guarded.prepareImport({ from: '2026-12-01', to: '2026-12-31' });
  assert.equal(result.archiveStatus, 'conditional_create_conflict');
  assert.equal(result.importStatus, 'existing_archive_requires_identity_review');
  assert.equal(result.databaseRowsCreated, false);
});


test('pipeline validates signed balance fields before writing the immutable archive', async () => {
  const { pipeline, calls } = fixture({ result: statement({ openingBalance: 'not-a-balance' }) });
  await assert.rejects(pipeline.prepareImport({ from: '2026-12-01', to: '2026-12-31' }), /invalid_import_opening_balance/);
  assert.equal(calls.some(call => call[0] === 'archive'), false);
});
