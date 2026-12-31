import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildTochkaStatementRegistryDraft } from '../src/tochka-statement-registry-contract.mjs';

const fingerprintIdentity = ({ namespace, value, keyVersion }) =>
  createHash('sha256').update(keyVersion + ':' + namespace + ':' + value, 'utf8').digest('hex');

function prepared(overrides = {}) {
  return {
    provider: 'tochka',
    accountId: 'private-provider-account-id',
    statementId: 'private-provider-statement-id',
    period: { from: '2026-12-01', to: '2026-12-31' },
    currency: 'RUB',
    archive: {
      storageKey: 'key-os/private/bank-statements/tochka/' + 'a'.repeat(64) + '/' + 'b'.repeat(64) + '.json',
      contentSha256: 'c'.repeat(64)
    },
    balanceCheck: {
      status: 'matched',
      openingBalance: '100.00',
      reportedClosingBalance: '130.00',
      calculatedClosingBalance: '130.00'
    },
    lines: [{
      sourceIdentity: 'tochka:private-provider-account-id:tx-private-1',
      sourceTransactionId: 'tx-private-1',
      bookingDate: '2026-12-10',
      valueDate: '2026-12-10',
      amount: '50.00',
      amountNat: '50.00',
      currency: 'RUB',
      direction: 'inflow',
      reviewStatus: 'exact_movement_candidate_review_required',
      candidateMovementIds: ['00000000-0000-4000-8000-000000000001']
    }, {
      sourceIdentity: 'tochka:private-provider-account-id:tx-private-2',
      sourceTransactionId: 'tx-private-2',
      bookingDate: '2026-12-11',
      valueDate: '2026-12-11',
      amount: '20.00',
      amountNat: null,
      currency: 'RUB',
      direction: 'outflow',
      reviewStatus: 'unmatched_review_required',
      candidateMovementIds: []
    }],
    importStatus: 'prepared_for_review_not_persisted',
    databaseRowsCreated: false,
    cashMovementsCreated: false,
    reconciliationStatus: 'not_started',
    ...overrides
  };
}
function build(value = prepared(), overrides = {}) {
  return buildTochkaStatementRegistryDraft({
    preparedImport: value,
    canonicalAccountRef: 'tochka-settlement-rub',
    importedAt: '2026-12-13T10:00:00.000Z',
    parserVersion: 'tochka-json-v1',
    adapterVersion: 'tochka-adapter-v1',
    actorRef: 'system:bank-import',
    fingerprintIdentity,
    fingerprintKeyVersion: 'hmac-v1',
    ...overrides
  });
}

test('builds metadata-only append-only batch and statement line records', () => {
  const draft = build();
  assert.equal(draft.persistenceStatus, 'not_persisted');
  assert.equal(draft.appendOnly, true);
  assert.equal(draft.batch.provider, 'tochka');
  assert.equal(draft.batch.canonicalAccountRef, 'tochka-settlement-rub');
  assert.equal(draft.batch.lineCount, 2);
  assert.equal(draft.lines.length, 2);
  assert.equal(draft.lines[0].direction, 'inflow');
  assert.equal(draft.lines[1].amountNat, null);
  assert.equal(draft.lines[0].recordVersion, 1);
  assert.equal(draft.lines[0].lineSha256.length, 64);
  assert.equal(draft.provenanceLinks.length, 0);
  assert.equal(draft.cashMovementsCreated, false);
  assert.equal(draft.reconciliationPerformed, false);
  assert.equal(JSON.stringify(draft).includes('private-provider-account-id'), false);
  assert.equal(JSON.stringify(draft).includes('private-provider-statement-id'), false);
  assert.equal(JSON.stringify(draft).includes('tx-private-1'), false);
});

test('normalized line digest changes when provider transaction identity changes', () => {
  const first = build();
  const changed = prepared();
  changed.lines[0].sourceTransactionId = 'tx-private-different';
  changed.lines[0].sourceIdentity = 'tochka:private-provider-account-id:tx-private-different';
  const second = build(changed);
  assert.notEqual(first.lines[0].lineSha256, second.lines[0].lineSha256);
});

test('same provider identity and same transaction produce stable pseudonymous keys', () => {
  const first = build();
  const second = build();
  assert.equal(first.batch.batchIdentity, second.batch.batchIdentity);
  assert.equal(first.lines[0].lineIdentity, second.lines[0].lineIdentity);
  assert.equal(first.lines[0].lineSha256, second.lines[0].lineSha256);
});

test('rejects invalid import status, missing keyed fingerprint, and non-private archive reference', () => {
  assert.throws(() => build(prepared({ importStatus: 'persisted' })), /registry_requires_unpersisted_prepared_import/);
  assert.throws(() => build(prepared(), { fingerprintIdentity: null }), /registry_fingerprint_provider_required/);
  assert.throws(() => build(prepared({ archive: { storageKey: 'public/file.json', contentSha256: 'c'.repeat(64) } })), /registry_archive_reference_invalid/);
});

test('rejects duplicate transaction identity within one statement', () => {
  const value = prepared();
  value.lines[1].sourceTransactionId = value.lines[0].sourceTransactionId;
  value.lines[1].sourceIdentity = value.lines[0].sourceIdentity;
  assert.throws(() => build(value), /registry_duplicate_transaction_identity/);
});

test('rejects line identity, period, amount, direction and currency mismatches', () => {
  const cases = [
    { line: { sourceIdentity: 'tochka:wrong:tx-private-1' }, code: /registry_source_identity_mismatch/ },
    { line: { bookingDate: '2027-01-01' }, code: /registry_booking_date_outside_period/ },
    { line: { amount: '0' }, code: /registry_amount_invalid/ },
    { line: { direction: 'sideways' }, code: /registry_line_currency_or_direction_invalid/ },
    { line: { currency: 'USD' }, code: /registry_line_currency_or_direction_invalid/ }
  ];
  for (const item of cases) {
    const value = prepared();
    value.lines[0] = { ...value.lines[0], ...item.line };
    assert.throws(() => build(value), item.code);
  }
});

test('rejects invalid timestamp, balance diagnostics and invalid candidate list', () => {
  assert.throws(() => build(prepared(), { importedAt: '2026-12-13T10:00:00' }), /invalid_registry_imported_at/);
  assert.throws(() => build(prepared(), { actorRef: null }), /invalid_registry_actor_ref/);
  assert.throws(() => build(prepared({ balanceCheck: null })), /registry_balance_check_required/);
  assert.throws(() => build(prepared({ balanceCheck: { ...prepared().balanceCheck, openingBalance: 'NaN' } })), /registry_opening_balance_invalid/);
  const value = prepared();
  value.lines[0].candidateMovementIds = [null];
  assert.throws(() => build(value), /registry_candidate_movement_ids_invalid/);
});


test('rejects statement line counts above the import pipeline safety bound', () => {
  const value = prepared({ lines: Array.from({ length: 50001 }, () => null) });
  assert.throws(() => build(value), /registry_line_count_out_of_range/);
});
