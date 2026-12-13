const MAX_LINES = 50000;
const DECIMAL = /^(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,6})?$/;

function invalid(code) {
  return Object.assign(new TypeError(code), { code });
}
function toMicros(value, field) {
  if (typeof value !== 'string' || !DECIMAL.test(value)) throw invalid('invalid_import_' + field);
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * 1000000n + BigInt((fraction + '000000').slice(0, 6));
}
function fromMicros(value) {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const whole = absolute / 1000000n;
  const fraction = String(absolute % 1000000n).padStart(6, '0').replace(/0+$/, '');
  const formatted = fraction ? String(whole) + '.' + fraction : String(whole);
  return negative ? '-' + formatted : formatted;
}
function requiredMethod(target, method, name) {
  if (!target || typeof target[method] !== 'function') throw invalid(name + '_required');
}
function frozen(value) {
  return Object.freeze(value);
}

/**
 * Read-only orchestration for a single-account Tochka statement.
 *
 * It fetches and normalizes through the injected adapter, archives the original
 * response bytes, then performs exact-identity duplicate lookup and exact
 * movement-candidate lookup. It never writes import rows, creates cash movements,
 * reconciles, edits or reverses anything. A future persistence layer must be
 * separately owner-approved and append-only.
 */
export function createTochkaStatementImportPipeline({
  adapter,
  archiveStorage,
  identityLookup = null,
  movementMatcher = null
} = {}) {
  requiredMethod(adapter, 'getStatus', 'tochka_adapter');
  requiredMethod(adapter, 'fetchStatement', 'tochka_adapter');
  requiredMethod(archiveStorage, 'putStatementArtifact', 'statement_archive_storage');
  const enabled = adapter.getStatus().configured === true && archiveStorage.enabled === true;

  function getStatus() {
    return frozen({
      provider: 'tochka',
      scope: 'single_account',
      enabled,
      mode: 'prepare_and_review_only',
      databasePersistenceEnabled: false,
      cashMovementCreationEnabled: false,
      reconciliationEnabled: false,
      fuzzyMatchingEnabled: false
    });
  }

  async function prepareImport({ from, to } = {}) {
    if (!enabled) {
      throw Object.assign(new Error('tochka_statement_import_pipeline_disabled'), {
        code: 'TOCHKA_IMPORT_PIPELINE_DISABLED',
        status: 503
      });
    }
    const statement = await adapter.fetchStatement({ from, to });
    if (!statement || statement.provider !== 'tochka' || statement.status !== 'Ready' ||
        statement.importStatus !== 'normalized_not_persisted') {
      throw invalid('invalid_normalized_statement');
    }
    if (!Buffer.isBuffer(statement.rawArtifactBytes) && !(statement.rawArtifactBytes instanceof Uint8Array)) {
      throw invalid('original_statement_response_bytes_required');
    }
    if (!Array.isArray(statement.transactions) || statement.transactions.length > MAX_LINES) {
      throw invalid('statement_line_count_out_of_range');
    }

    const sourceIdentities = statement.transactions.map(row => row?.sourceIdentity);
    if (sourceIdentities.some(value => typeof value !== 'string' || !value.startsWith('tochka:' + statement.accountId + ':')) ||
        new Set(sourceIdentities).size !== sourceIdentities.length) {
      throw invalid('invalid_or_duplicate_source_identity');
    }

    let archive;
    try {
      archive = await archiveStorage.putStatementArtifact({
        accountId: statement.accountId,
        statementId: statement.statementId,
        body: statement.rawArtifactBytes,
        contentType: 'application/json'
      });
    } catch (error) {
      if (error?.name === 'PreconditionFailed' || error?.code === 'PreconditionFailed' || error?.$metadata?.httpStatusCode === 412) {
        return frozen({
          provider: 'tochka',
          accountId: statement.accountId,
          statementId: statement.statementId,
          importStatus: 'existing_archive_requires_identity_review',
          archiveStatus: 'conditional_create_conflict',
          duplicateDetectionStatus: 'not_run',
          reconciliationStatus: 'not_started',
          databaseRowsCreated: false,
          cashMovementsCreated: false
        });
      }
      throw error;
    }
    if (!archive || typeof archive.storageKey !== 'string' ||
        typeof archive.contentSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(archive.contentSha256)) {
      throw invalid('statement_archive_receipt_invalid');
    }

    let existingIdentities = [];
    if (identityLookup) {
      requiredMethod(identityLookup, 'findExistingSourceIdentities', 'identity_lookup');
      existingIdentities = await identityLookup.findExistingSourceIdentities({
        provider: 'tochka',
        accountId: statement.accountId,
        sourceIdentities
      });
      if (!Array.isArray(existingIdentities) || existingIdentities.some(value => !sourceIdentities.includes(value))) {
        throw invalid('identity_lookup_response_invalid');
      }
    }
    const existing = new Set(existingIdentities);

    let exactMatches = [];
    if (movementMatcher) {
      requiredMethod(movementMatcher, 'findExactMatches', 'movement_matcher');
      exactMatches = await movementMatcher.findExactMatches({
        provider: 'tochka',
        accountId: statement.accountId,
        transactions: statement.transactions
      });
      if (!Array.isArray(exactMatches)) throw invalid('movement_matcher_response_invalid');
    }
    const matchesByIdentity = new Map();
    for (const match of exactMatches) {
      if (!match || !sourceIdentities.includes(match.sourceIdentity) ||
          !Array.isArray(match.movementIds) ||
          match.movementIds.some(id => typeof id !== 'string' || !id.trim())) {
        throw invalid('movement_matcher_entry_invalid');
      }
      if (matchesByIdentity.has(match.sourceIdentity)) throw invalid('duplicate_movement_matcher_entry');
      matchesByIdentity.set(match.sourceIdentity, [...new Set(match.movementIds)]);
    }

    const lines = statement.transactions.map(transaction => {
      const duplicate = existing.has(transaction.sourceIdentity);
      const movementIds = matchesByIdentity.get(transaction.sourceIdentity) || [];
      let reviewStatus = 'unmatched_review_required';
      if (duplicate) reviewStatus = 'duplicate_source_identity';
      else if (movementIds.length === 1) reviewStatus = 'exact_movement_candidate_review_required';
      else if (movementIds.length > 1) reviewStatus = 'ambiguous_exact_movement_candidates';
      return frozen({
        sourceIdentity: transaction.sourceIdentity,
        sourceTransactionId: transaction.sourceTransactionId,
        bookingDate: transaction.bookingDate,
        valueDate: transaction.valueDate,
        amount: transaction.amount,
        amountNat: transaction.amountNat,
        currency: transaction.currency,
        direction: transaction.direction,
        reviewStatus,
        candidateMovementIds: frozen(movementIds),
        reconciliationPerformed: false,
        cashMovementCreated: false
      });
    });

    const opening = toMicros(statement.openingBalance, 'opening_balance');
    const closing = toMicros(statement.closingBalance, 'closing_balance');
    const net = statement.transactions.reduce((total, row) => {
      const amount = toMicros(row.amount, 'transaction_amount');
      return total + (row.direction === 'inflow' ? amount : -amount);
    }, 0n);
    const calculatedClosing = opening + net;
    const balanceMatches = calculatedClosing === closing;

    return frozen({
      provider: 'tochka',
      accountId: statement.accountId,
      statementId: statement.statementId,
      period: statement.period,
      currency: statement.currency,
      archive: frozen({
        storageKey: archive.storageKey,
        contentSha256: archive.contentSha256,
        contentLength: archive.contentLength ?? null
      }),
      balanceCheck: frozen({
        status: balanceMatches ? 'matched' : 'review_required',
        openingBalance: statement.openingBalance,
        transactionNet: fromMicros(net),
        calculatedClosingBalance: fromMicros(calculatedClosing),
        reportedClosingBalance: statement.closingBalance
      }),
      lines: frozen(lines),
      summary: frozen({
        totalLines: lines.length,
        duplicateSourceIdentities: lines.filter(row => row.reviewStatus === 'duplicate_source_identity').length,
        exactMovementCandidates: lines.filter(row => row.reviewStatus === 'exact_movement_candidate_review_required').length,
        ambiguousMovementCandidates: lines.filter(row => row.reviewStatus === 'ambiguous_exact_movement_candidates').length,
        unmatchedLines: lines.filter(row => row.reviewStatus === 'unmatched_review_required').length
      }),
      importStatus: 'prepared_for_review_not_persisted',
      reconciliationStatus: 'not_started',
      databaseRowsCreated: false,
      cashMovementsCreated: false
    });
  }

  return frozen({ getStatus, prepareImport });
}
