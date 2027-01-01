import { createHash } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHA256 = /^[a-f0-9]{64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONEY = /^(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,6})?$/;
const SIGNED_MONEY = /^-?(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,6})?$/;
const MAX_LINES = 50000;

function invalid(code) {
  return Object.assign(new TypeError(code), { code });
}
function required(value, field, max = 200) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw invalid('registry_persistence_' + field + '_required');
  }
  return value.trim();
}
function validDate(value) {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00.000Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function expectedLineDigest(line) {
  const canonical = JSON.stringify({
    sourceTransactionFingerprint: line.providerTransactionFingerprint,
    bookingDate: line.bookingDate,
    valueDate: line.valueDate,
    amount: line.amount,
    amountNat: line.amountNat,
    currency: line.currency,
    direction: line.direction
  });
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

/**
 * Produces a deterministic transaction plan for a future repository writer.
 * This module intentionally has no pool/client dependency and cannot persist.
 */
export function buildTochkaStatementRegistryPersistencePlan({
  draft,
  requestId,
  actorRef
} = {}) {
  if (!draft || draft.schemaVersion !== 1 || draft.persistenceStatus !== 'not_persisted' ||
      draft.appendOnly !== true || draft.cashMovementsCreated !== false ||
      draft.reconciliationPerformed !== false || !draft.batch || !Array.isArray(draft.lines) ||
      !Array.isArray(draft.provenanceLinks) || draft.provenanceLinks.length !== 0) {
    throw invalid('registry_draft_not_persistable');
  }
  const request = required(requestId, 'request_id', 200);
  const actor = required(actorRef, 'actor_ref', 120);
  const batch = draft.batch;
  if (batch.actorRef !== actor) throw invalid('registry_persistence_actor_mismatch');

  if (batch.provider !== 'tochka' || typeof batch.batchIdentity !== 'string' ||
      !batch.batchIdentity.startsWith('tochka:') ||
      typeof batch.fingerprintKeyVersion !== 'string' || !batch.fingerprintKeyVersion.trim() ||
      typeof batch.canonicalAccountRef !== 'string' || !batch.canonicalAccountRef.trim() ||
      !SHA256.test(batch.providerAccountFingerprint) ||
      !SHA256.test(batch.providerStatementFingerprint) ||
      !SHA256.test(batch.archiveContentSha256) ||
      typeof batch.archiveStorageKey !== 'string' ||
      !/^key-os\/private\/bank-statements\/tochka\/[a-f0-9]{64}\/[a-f0-9]{64}\.json$/.test(batch.archiveStorageKey) ||
      !validDate(batch.periodFrom) || !validDate(batch.periodTo) || batch.periodFrom > batch.periodTo ||
      typeof batch.currency !== 'string' || !/^[A-Z]{3}$/.test(batch.currency) ||
      typeof batch.openingBalance !== 'string' || !SIGNED_MONEY.test(batch.openingBalance) ||
      typeof batch.reportedClosingBalance !== 'string' || !SIGNED_MONEY.test(batch.reportedClosingBalance) ||
      typeof batch.calculatedClosingBalance !== 'string' || !SIGNED_MONEY.test(batch.calculatedClosingBalance) ||
      !['matched', 'review_required'].includes(batch.balanceCheckStatus)) {
    throw invalid('registry_batch_identity_invalid');
  }
  if (batch.persistenceStatus !== 'not_persisted' || batch.recordVersion !== 1 ||
      !Number.isInteger(batch.lineCount) || batch.lineCount < 0 ||
      batch.lineCount > 50000 || batch.lineCount !== draft.lines.length) {
    throw invalid('registry_batch_state_invalid');
  }

  const lineNumbers = new Set();
  const lineRows = draft.lines.map((line, index) => {
    const expectedLine = index + 1;
    if (!line || line.lineNumber !== expectedLine || line.recordVersion !== 1 ||
        line.batchIdentity !== batch.batchIdentity ||
        line.provider !== batch.provider ||
        line.fingerprintKeyVersion !== batch.fingerprintKeyVersion ||
        line.canonicalAccountRef !== batch.canonicalAccountRef ||
        line.providerAccountFingerprint !== batch.providerAccountFingerprint ||
        line.providerStatementFingerprint !== batch.providerStatementFingerprint ||
        !SHA256.test(line.providerTransactionFingerprint) ||
        line.lineIdentity !== batch.batchIdentity + ':' + line.providerTransactionFingerprint ||
        !validDate(line.bookingDate) || !validDate(line.valueDate) ||
        line.bookingDate < batch.periodFrom || line.bookingDate > batch.periodTo ||
        typeof line.amount !== 'string' || !MONEY.test(line.amount) || /^0(?:\.0{1,6})?$/.test(line.amount) ||
        (line.amountNat != null && (typeof line.amountNat !== 'string' || !MONEY.test(line.amountNat) || /^0(?:\.0{1,6})?$/.test(line.amountNat))) ||
        line.currency !== batch.currency || !['inflow', 'outflow'].includes(line.direction) ||
        typeof line.reviewStatus !== 'string' || !line.reviewStatus.trim() ||
        !SHA256.test(line.lineSha256) || expectedLineDigest(line) !== line.lineSha256 ||
        !Array.isArray(line.candidateMovementIds) ||
        line.candidateMovementIds.some(id => typeof id !== 'string' || !UUID.test(id)) ||
        new Set(line.candidateMovementIds).size !== line.candidateMovementIds.length) {
      throw invalid('registry_line_contract_invalid');
    }
    if (lineNumbers.has(line.lineNumber)) throw invalid('registry_duplicate_line_number');
    lineNumbers.add(line.lineNumber);
    return Object.freeze({
      lineNumber: line.lineNumber,
      providerTransactionFingerprint: line.providerTransactionFingerprint,
      bookingDate: line.bookingDate,
      valueDate: line.valueDate,
      amount: line.amount,
      amountNat: line.amountNat,
      currency: line.currency,
      direction: line.direction,
      lineSha256: line.lineSha256,
      reviewStatus: line.reviewStatus,
      candidateMovementIds: Object.freeze([...line.candidateMovementIds])
    });
  });

  const lockKeys = Object.freeze([
    'tochka-statement-account:' + batch.providerAccountFingerprint,
    'tochka-statement-batch:' + batch.batchIdentity
  ].sort());

  return Object.freeze({
    schemaVersion: 1,
    persistenceEnabled: false,
    transactionRequired: true,
    transactionIsolation: 'READ COMMITTED with explicit advisory locks and unique constraints',
    requestId: request,
    actorRef: actor,
    batch: Object.freeze({
      batchIdentity: batch.batchIdentity,
      provider: batch.provider,
      fingerprintKeyVersion: batch.fingerprintKeyVersion,
      canonicalAccountRef: batch.canonicalAccountRef,
      providerAccountFingerprint: batch.providerAccountFingerprint,
      providerStatementFingerprint: batch.providerStatementFingerprint,
      periodFrom: batch.periodFrom,
      periodTo: batch.periodTo,
      currency: batch.currency,
      openingBalance: batch.openingBalance,
      reportedClosingBalance: batch.reportedClosingBalance,
      calculatedClosingBalance: batch.calculatedClosingBalance,
      balanceCheckStatus: batch.balanceCheckStatus,
      archiveStorageKey: batch.archiveStorageKey,
      archiveContentSha256: batch.archiveContentSha256,
      parserVersion: batch.parserVersion,
      adapterVersion: batch.adapterVersion,
      importedAt: batch.importedAt,
      recordVersion: 1,
      lineCount: batch.lineCount
    }),
    lines: Object.freeze(lineRows),
    candidateProvenanceEvents: Object.freeze(lineRows.flatMap(line =>
      line.candidateMovementIds.map(movementId => Object.freeze({
        lineNumber: line.lineNumber,
        movementId,
        decision: 'candidate',
        matchBasis: line.reviewStatus,
        actorRef: actor,
        requestId: request
      }))
    )),
    lockKeys,
    existingBatchPolicy: Object.freeze({
      sameIdentitySameDigest: 'return_existing_batch_and_lines_without_writes',
      sameIdentityDifferentDigest: 'raise_identity_conflict_without_update_or_overwrite',
      unverifiableExistingDigest: 'raise_identity_conflict_without_update_or_overwrite'
    }),
    transactionSteps: Object.freeze([
      'begin_transaction',
      'acquire_sorted_account_and_batch_advisory_xact_locks',
      'select_existing_batch_by_provider_account_key_version_and_statement_fingerprint_for_share',
      'if_existing_same_digest_return_existing_batch_and_lines',
      'if_existing_digest_differs_or_is_unverifiable_raise_identity_conflict',
      'insert_immutable_batch_record',
      'insert_all_statement_line_occurrences',
      'insert_account_scoped_transaction_observation_rows',
      'insert_candidate_provenance_events_without_confirmation',
      'commit_transaction'
    ]),
    failurePolicy: Object.freeze({
      rollbackAllDatabaseWrites: true,
      preserveArchivedOriginal: true,
      retryWithSameIdentityAndDigest: 'idempotent',
      retryWithDifferentDigest: 'manual_review',
      createCashMovement: false,
      reconcileMovement: false,
      mutateExistingMovement: false
    }),
    provenanceCandidateCount: lineRows.reduce((count, line) => count + line.candidateMovementIds.length, 0)
  });
}
