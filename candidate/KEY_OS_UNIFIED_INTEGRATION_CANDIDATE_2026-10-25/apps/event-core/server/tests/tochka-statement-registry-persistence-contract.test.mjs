import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildTochkaStatementRegistryDraft } from '../src/tochka-statement-registry-contract.mjs';
import { buildTochkaStatementRegistryPersistencePlan } from '../src/tochka-statement-registry-persistence-contract.mjs';

const fingerprintIdentity = ({ namespace, value, keyVersion }) =>
  createHash('sha256').update(keyVersion + ':' + namespace + ':' + value, 'utf8').digest('hex');

function draft(overrides = {}) {
  const preparedImport = {
    provider: 'tochka',
    accountId: 'private-account',
    statementId: 'private-statement',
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
      sourceIdentity: 'tochka:private-account:tx-1',
      sourceTransactionId: 'tx-1',
      bookingDate: '2026-12-10',
      valueDate: '2026-12-10',
      amount: '50.00',
      amountNat: '50.00',
      currency: 'RUB',
      direction: 'inflow',
      reviewStatus: 'exact_movement_candidate_review_required',
      candidateMovementIds: ['00000000-0000-4000-8000-000000000001']
    }],
    importStatus: 'prepared_for_review_not_persisted',
    databaseRowsCreated: false,
    cashMovementsCreated: false,
    reconciliationStatus: 'not_started'
  };
  return buildTochkaStatementRegistryDraft({
    preparedImport,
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
function plan(value = draft()) {
  return buildTochkaStatementRegistryPersistencePlan({
    draft: value,
    requestId: 'request-001',
    actorRef: 'system:bank-import'
  });
}

test('builds a non-executable transaction contract with deterministic lock order', () => {
  const value = plan();
  assert.equal(value.persistenceEnabled, false);
  assert.equal(value.transactionRequired, true);
  assert.equal(value.batch.fingerprintKeyVersion, 'hmac-v1');
  assert.equal(value.lines.length, 1);
  assert.deepEqual(value.lockKeys, [...value.lockKeys].sort());
  assert.equal(value.transactionSteps[0], 'begin_transaction');
  assert.equal(value.transactionSteps.at(-1), 'commit_transaction');
  assert.equal(value.provenanceCandidateCount, 1);
  assert.equal(value.candidateProvenanceEvents.length, 1);
  assert.equal(value.candidateProvenanceEvents[0].decision, 'candidate');
  assert.equal(value.candidateProvenanceEvents[0].movementId, '00000000-0000-4000-8000-000000000001');
  assert.equal(value.failurePolicy.createCashMovement, false);
  assert.equal(value.failurePolicy.reconcileMovement, false);
  assert.equal(value.failurePolicy.mutateExistingMovement, false);
});

test('same identity and same digest is a read-only replay; changed digest is a hard conflict', () => {
  const value = plan();
  assert.equal(value.existingBatchPolicy.sameIdentitySameDigest, 'return_existing_batch_and_lines_without_writes');
  assert.equal(value.existingBatchPolicy.sameIdentityDifferentDigest, 'raise_identity_conflict_without_update_or_overwrite');
  assert.equal(value.existingBatchPolicy.unverifiableExistingDigest, 'raise_identity_conflict_without_update_or_overwrite');
});

test('rejects malformed draft, unversioned identity and non-UUID movement candidates', () => {
  assert.throws(() => plan({ ...draft(), persistenceStatus: 'persisted' }), /registry_draft_not_persistable/);
  assert.throws(() => buildTochkaStatementRegistryPersistencePlan({ draft: draft(), requestId: 'request-001', actorRef: 'different-actor' }), /registry_persistence_actor_mismatch/);
  const baseUnversioned = draft();
  const unversioned = { ...baseUnversioned, batch: { ...baseUnversioned.batch } };
  delete unversioned.batch.fingerprintKeyVersion;
  assert.throws(() => plan(unversioned), /registry_batch_identity_invalid/);
  const baseCandidate = draft();
  const badCandidate = { ...baseCandidate, lines: [{ ...baseCandidate.lines[0], candidateMovementIds: ['not-a-uuid'] }] };
  assert.throws(() => plan(badCandidate), /registry_line_contract_invalid/);
  const baseDigest = draft();
  const badDigest = { ...baseDigest, lines: [{ ...baseDigest.lines[0], lineSha256: 'd'.repeat(64) }] };
  assert.throws(() => plan(badDigest), /registry_line_contract_invalid/);
});

test('rejects line count mismatch and any pre-confirmed provenance links', () => {
  const baseCount = draft();
  const wrongCount = { ...baseCount, batch: { ...baseCount.batch, lineCount: 2 } };
  assert.throws(() => plan(wrongCount), /registry_batch_state_invalid/);
  const baseConfirmed = draft();
  const confirmed = { ...baseConfirmed, provenanceLinks: [{ decision: 'confirmed' }] };
  assert.throws(() => plan(confirmed), /registry_draft_not_persistable/);
});
