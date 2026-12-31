import { createHash } from 'node:crypto';

const MAX_LINES = 50000;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const MONEY = /^(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,6})?$/;
const SIGNED_MONEY = /^-?(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,6})?$/;
const SHA256 = /^[a-f0-9]{64}$/;
const CURRENCY = /^[A-Z]{3}$/;
const PRIVATE_ARCHIVE_PREFIX = 'key-os/private/bank-statements/tochka/';

function invalid(code) {
  return Object.assign(new TypeError(code), { code });
}
function date(value, field) {
  if (typeof value !== 'string' || !DATE.test(value)) throw invalid('invalid_registry_' + field);
  const parsed = new Date(value + 'T00:00:00.000Z');
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw invalid('invalid_registry_' + field);
  }
  return value;
}
function requiredText(value, field, max = 200) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw invalid('invalid_registry_' + field);
  }
  return value.trim();
}
function fingerprint(fn, namespace, value, fingerprintVersion) {
  const result = fn(Object.freeze({ namespace, value, keyVersion: fingerprintVersion }));
  if (typeof result !== 'string' || !SHA256.test(result)) throw invalid('invalid_registry_fingerprint');
  return result;
}
function digestLine(line) {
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
 * Builds metadata-only, append-only-shaped records for a future persistence layer.
 * It deliberately does not write to a database or create movement/provenance links.
 * Provider identifiers must be fingerprinted with a deployment-managed HMAC key.
 */
export function buildTochkaStatementRegistryDraft({
  preparedImport,
  canonicalAccountRef,
  importedAt,
  parserVersion,
  adapterVersion,
  actorRef = null,
  fingerprintIdentity,
  fingerprintKeyVersion
} = {}) {
  if (!preparedImport || preparedImport.provider !== 'tochka' ||
      preparedImport.importStatus !== 'prepared_for_review_not_persisted' ||
      preparedImport.databaseRowsCreated !== false ||
      preparedImport.cashMovementsCreated !== false ||
      preparedImport.reconciliationStatus !== 'not_started') {
    throw invalid('registry_requires_unpersisted_prepared_import');
  }
  if (typeof fingerprintIdentity !== 'function') throw invalid('registry_fingerprint_provider_required');
  const fingerprintVersion = requiredText(fingerprintKeyVersion, 'fingerprint_key_version', 40);

  const accountRef = requiredText(canonicalAccountRef, 'canonical_account_ref', 120);
  const importedAtValue = requiredText(importedAt, 'imported_at', 40);
  if (!TIMESTAMP.test(importedAtValue) || Number.isNaN(Date.parse(importedAtValue))) {
    throw invalid('invalid_registry_imported_at');
  }
  const parser = requiredText(parserVersion, 'parser_version', 80);
  const adapter = requiredText(adapterVersion, 'adapter_version', 80);
  const actor = requiredText(actorRef, 'actor_ref', 120);

  const accountFingerprint = fingerprint(fingerprintIdentity, 'tochka.account', requiredText(preparedImport.accountId, 'provider_account_id', 256), fingerprintVersion);
  const statementFingerprint = fingerprint(fingerprintIdentity, 'tochka.statement', requiredText(preparedImport.statementId, 'provider_statement_id', 256), fingerprintVersion);
  const archive = preparedImport.archive;
  if (!archive || typeof archive.storageKey !== 'string' ||
      !archive.storageKey.startsWith(PRIVATE_ARCHIVE_PREFIX) ||
      !SHA256.test(archive.contentSha256)) {
    throw invalid('registry_archive_reference_invalid');
  }
  const period = preparedImport.period;
  if (!period) throw invalid('registry_period_required');
  const periodFrom = date(period.from, 'period_from');
  const periodTo = date(period.to, 'period_to');
  if (periodFrom > periodTo) throw invalid('registry_period_range');
  if (typeof preparedImport.currency !== 'string' || !CURRENCY.test(preparedImport.currency)) {
    throw invalid('registry_currency_invalid');
  }
  if (!preparedImport.balanceCheck || !['matched', 'review_required'].includes(preparedImport.balanceCheck.status)) {
    throw invalid('registry_balance_check_required');
  }
  if (!Array.isArray(preparedImport.lines) || preparedImport.lines.length > MAX_LINES) {
    throw invalid('registry_line_count_out_of_range');
  }

  for (const [field, value] of Object.entries({
    opening_balance: preparedImport.balanceCheck.openingBalance,
    reported_closing_balance: preparedImport.balanceCheck.reportedClosingBalance,
    calculated_closing_balance: preparedImport.balanceCheck.calculatedClosingBalance
  })) {
    if (typeof value !== 'string' || !SIGNED_MONEY.test(value)) throw invalid('registry_' + field + '_invalid');
  }

  const batchIdentity = 'tochka:' + accountFingerprint + ':' + statementFingerprint;
  const seen = new Set();
  const lines = preparedImport.lines.map((line, index) => {
    if (!line || typeof line.sourceTransactionId !== 'string' || !line.sourceTransactionId.trim()) {
      throw invalid('registry_transaction_id_required');
    }
    const transactionFingerprint = fingerprint(
      fingerprintIdentity, 'tochka.transaction', line.sourceTransactionId, fingerprintVersion
    );
    if (seen.has(transactionFingerprint)) throw invalid('registry_duplicate_transaction_identity');
    seen.add(transactionFingerprint);
    if (typeof line.sourceIdentity !== 'string' ||
        line.sourceIdentity !== 'tochka:' + preparedImport.accountId + ':' + line.sourceTransactionId) {
      throw invalid('registry_source_identity_mismatch');
    }
    const bookingDate = date(line.bookingDate, 'booking_date');
    const valueDate = date(line.valueDate, 'value_date');
    if (bookingDate < periodFrom || bookingDate > periodTo) throw invalid('registry_booking_date_outside_period');
    if (typeof line.amount !== 'string' || !MONEY.test(line.amount) || /^0(?:\.0{1,6})?$/.test(line.amount)) {
      throw invalid('registry_amount_invalid');
    }
    if (line.amountNat != null && (typeof line.amountNat !== 'string' || !MONEY.test(line.amountNat) || /^0(?:\.0{1,6})?$/.test(line.amountNat))) {
      throw invalid('registry_amount_nat_invalid');
    }
    if (line.currency !== preparedImport.currency || !CURRENCY.test(line.currency) ||
        !['inflow', 'outflow'].includes(line.direction)) {
      throw invalid('registry_line_currency_or_direction_invalid');
    }
    const candidateMovementIds = line.candidateMovementIds ?? [];
    if (!Array.isArray(candidateMovementIds) || candidateMovementIds.length > 100 ||
        candidateMovementIds.some(id => typeof id !== 'string' || !id.trim() || id.trim().length > 120) ||
        new Set(candidateMovementIds).size !== candidateMovementIds.length) {
      throw invalid('registry_candidate_movement_ids_invalid');
    }
    const metadata = Object.freeze({
      lineIdentity: batchIdentity + ':' + transactionFingerprint,
      batchIdentity,
      provider: 'tochka',
      fingerprintKeyVersion: fingerprintVersion,
      canonicalAccountRef: accountRef,
      providerAccountFingerprint: accountFingerprint,
      providerStatementFingerprint: statementFingerprint,
      providerTransactionFingerprint: transactionFingerprint,
      lineNumber: index + 1,
      bookingDate,
      valueDate,
      amount: line.amount,
      amountNat: line.amountNat ?? null,
      currency: line.currency,
      direction: line.direction,
      reviewStatus: requiredText(line.reviewStatus, 'review_status', 80),
      candidateMovementIds: Object.freeze(candidateMovementIds.map(id => id.trim())),
      lineSha256: null,
      recordVersion: 1,
      importedAt: importedAtValue,
      actorRef: actor
    });
    return Object.freeze({ ...metadata, lineSha256: digestLine(metadata) });
  });

  const batch = Object.freeze({
    batchIdentity,
    provider: 'tochka',
    fingerprintKeyVersion: fingerprintVersion,
    canonicalAccountRef: accountRef,
    providerAccountFingerprint: accountFingerprint,
    providerStatementFingerprint: statementFingerprint,
    periodFrom,
    periodTo,
    currency: preparedImport.currency,
    openingBalance: requiredText(preparedImport.balanceCheck.openingBalance, 'opening_balance', 40),
    reportedClosingBalance: requiredText(preparedImport.balanceCheck.reportedClosingBalance, 'closing_balance', 40),
    calculatedClosingBalance: requiredText(preparedImport.balanceCheck.calculatedClosingBalance, 'calculated_closing_balance', 40),
    balanceCheckStatus: preparedImport.balanceCheck.status,
    archiveStorageKey: archive.storageKey,
    archiveContentSha256: archive.contentSha256,
    parserVersion: parser,
    adapterVersion: adapter,
    importedAt: importedAtValue,
    actorRef: actor,
    recordVersion: 1,
    lineCount: lines.length,
    persistenceStatus: 'not_persisted'
  });

  return Object.freeze({
    schemaVersion: 1,
    persistenceStatus: 'not_persisted',
    appendOnly: true,
    batch,
    lines: Object.freeze(lines),
    provenanceLinks: Object.freeze([]),
    cashMovementsCreated: false,
    reconciliationPerformed: false
  });
}
