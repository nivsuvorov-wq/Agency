const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHA256 = /^[a-f0-9]{64}$/;

function invalid(code) {
  return Object.assign(new TypeError(code), { code });
}
function required(value, field, max = 200) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw invalid('registry_persistence_' + field + '_required');
  }
  return value.trim();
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
      typeof batch.fingerprintKeyVersion !== 'string' || !batch.fingerprintKeyVersion.trim() ||
      !batch.batchIdentity.startsWith('tochka:') ||
      !SHA256.test(batch.providerAccountFingerprint) ||
      !SHA256.test(batch.providerStatementFingerprint) ||
      !SHA256.test(batch.archiveContentSha256) ||
      !batch.archiveStorageKey?.startsWith('key-os/private/bank-statements/tochka/')) {
    throw invalid('registry_batch_identity_invalid');
  }
  if (batch.persistenceStatus !== 'not_persisted' || batch.recordVersion !== 1 ||
      !Number.isInteger(batch.lineCount) || batch.lineCount !== draft.lines.length) {
    throw invalid('registry_batch_state_invalid');
  }

  const lineNumbers = new Set();
  const lineRows = draft.lines.map((line, index) => {
    const expectedLine = index + 1;
    if (!line || line.lineNumber !== expectedLine || line.recordVersion !== 1 ||
        line.batchIdentity !== batch.batchIdentity ||
        !SHA256.test(line.providerTransactionFingerprint) ||
        !SHA256.test(line.lineSha256) ||
        !Array.isArray(line.candidateMovementIds) ||
        line.candidateMovementIds.some(id => typeof id !== 'string' || !UUID.test(id))) {
      throw invalid('registry_line_contract_invalid');
    }
    if (lineNumbers.has(line.lineNumber)) throw invalid('registry_duplicate_line_number');
    lineNumbers.add(line.lineNumber);
    if (!Array.isArray(line.candidateMovementIds) ||
        line.candidateMovementIds.some(id => typeof id !== 'string' || !UUID.test(id))) {
      throw invalid('registry_candidate_movement_ids_invalid');
    }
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
      'select_existing_batch_by_provider_account_and_statement_fingerprint_for_share',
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
