const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DECIMAL = /^(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,6})?$/;
const CURRENCY = /^[A-Z]{3}$/;

function invalid(field) {
  return Object.assign(new TypeError('invalid_tochka_statement_' + field), {
    code: 'TOCHKA_STATEMENT_VALIDATION_ERROR'
  });
}
function requiredText(value, field, max = 200) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw invalid(field);
  return value.trim();
}
function isoDate(value, field) {
  if (typeof value !== 'string' || !DATE.test(value)) throw invalid(field);
  const parsed = new Date(value + 'T00:00:00.000Z');
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw invalid(field);
  return value;
}
function decimal(value, field) {
  const normalized = typeof value === 'number' && Number.isFinite(value) ? String(value) : value;
  if (typeof normalized !== 'string' || !DECIMAL.test(normalized)) throw invalid(field);
  return normalized;
}
function currency(value) {
  if (typeof value !== 'string' || !CURRENCY.test(value)) throw invalid('currency');
  return value;
}
function direction(value) {
  if (value !== 'inflow' && value !== 'outflow') throw invalid('direction');
  return value;
}

/**
 * Read-only Tochka statement adapter boundary.
 *
 * The injected transport is the only future API/auth seam. It must implement:
 *   initStatement({ accountId, from, to }) -> { statementId }
 *   getStatement({ statementId }) -> normalized provider envelope documented below.
 * No HTTP client, token handling, persistence, file storage, payment command or
 * finance-movement mutation is included in this preparation slice.
 *
 * Transport envelope:
 * { statementId, accountId, status, currency, openingBalance, closingBalance,
 *   transactions: [{ transactionId, status, bookingDate, valueDate, amount,
 *     amountNat?, currency, direction, counterparty?, purpose?, reference? }] }
 * The later API transport is responsible for mapping the exact live Tochka JSON
 * schema to this strict envelope; raw provider schema assumptions stay isolated there.
 */
export function createTochkaBankStatementAdapter({
  accountId = null,
  transport = null
} = {}) {
  const configuredAccountId = accountId == null ? null : requiredText(accountId, 'account_id', 128);
  const configured = Boolean(configuredAccountId && transport &&
    typeof transport.initStatement === 'function' &&
    typeof transport.getStatement === 'function');

  function getStatus() {
    return Object.freeze({
      provider: 'tochka',
      mode: 'statement_read_only',
      scope: 'single_account',
      configured,
      status: configured ? 'transport_configured_not_live_verified' : 'awaiting_account_and_api_transport',
      requiredPermission: 'ReadStatements',
      paymentCapabilities: false,
      persistenceEnabled: false,
      movementMutationEnabled: false
    });
  }

  async function fetchStatement({ from, to } = {}) {
    if (!configured) {
      throw Object.assign(new Error('tochka_statement_transport_not_configured'), {
        code: 'TOCHKA_ADAPTER_NOT_CONFIGURED',
        status: 503
      });
    }
    const fromDate = isoDate(from, 'from_date');
    const toDate = isoDate(to, 'to_date');
    if (fromDate > toDate) throw invalid('date_range');

    const initialized = await transport.initStatement({
      accountId: configuredAccountId,
      from: fromDate,
      to: toDate
    });
    const statementId = requiredText(initialized?.statementId, 'statement_id', 200);
    const fetched = await transport.getStatement({ statementId });
    if (!fetched || typeof fetched !== 'object' || Array.isArray(fetched)) throw invalid('envelope');
    // The future provider transport may return the original response bytes alongside
    // its normalized envelope. Bytes are preserved for evidence archiving; they are
    // never reconstructed from normalized rows or logged by this adapter.
    const rawArtifactBytes = fetched.rawBody ?? fetched.rawBytes ?? null;
    if (rawArtifactBytes != null && !(Buffer.isBuffer(rawArtifactBytes) || rawArtifactBytes instanceof Uint8Array)) {
      throw invalid('raw_artifact_bytes');
    }
    const raw = fetched.envelope ?? fetched;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw invalid('envelope');
    if (requiredText(raw.statementId, 'statement_id', 200) !== statementId) throw invalid('statement_id_mismatch');
    if (requiredText(raw.accountId, 'account_id', 128) !== configuredAccountId) throw invalid('account_id_mismatch');
    if (raw.status !== 'Ready') {
      throw Object.assign(new Error('tochka_statement_not_ready'), {
        code: 'TOCHKA_STATEMENT_NOT_READY',
        status: 409
      });
    }
    const statementCurrency = currency(raw.currency);
    const openingBalance = decimal(raw.openingBalance, 'opening_balance');
    const closingBalance = decimal(raw.closingBalance, 'closing_balance');
    if (!Array.isArray(raw.transactions)) throw invalid('transactions');

    const seen = new Set();
    const transactions = raw.transactions.map((row, index) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) throw invalid('transaction_' + index);
      const transactionId = requiredText(row.transactionId, 'transaction_id', 200);
      if (seen.has(transactionId)) throw invalid('duplicate_transaction_id');
      seen.add(transactionId);
      if (row.status !== 'Ready') throw invalid('non_final_transaction');
      const rowCurrency = currency(row.currency);
      if (rowCurrency !== statementCurrency) throw invalid('transaction_currency_mismatch');
      const bookingDate = isoDate(row.bookingDate, 'booking_date');
      const valueDate = isoDate(row.valueDate, 'value_date');
      if (bookingDate < fromDate || bookingDate > toDate) throw invalid('booking_date_outside_period');
      const amount = decimal(row.amount, 'amount');
      if (Number(amount) <= 0) throw invalid('amount');
      const amountNat = row.amountNat == null ? null : decimal(row.amountNat, 'amount_nat');
      return Object.freeze({
        source: 'tochka',
        sourceAccountId: configuredAccountId,
        sourceStatementId: statementId,
        sourceTransactionId: transactionId,
        sourceIdentity: 'tochka:' + configuredAccountId + ':' + transactionId,
        bookingDate,
        valueDate,
        amount,
        amountNat,
        currency: rowCurrency,
        direction: direction(row.direction),
        counterparty: row.counterparty == null ? null : requiredText(row.counterparty, 'counterparty', 500),
        purpose: row.purpose == null ? null : requiredText(row.purpose, 'purpose', 2000),
        reference: row.reference == null ? null : requiredText(row.reference, 'reference', 500),
        evidenceStatus: 'import_candidate_not_reconciled',
        cashMovementCreated: false
      });
    });

    return Object.freeze({
      provider: 'tochka',
      accountId: configuredAccountId,
      statementId,
      status: 'Ready',
      period: Object.freeze({ from: fromDate, to: toDate }),
      currency: statementCurrency,
      openingBalance,
      closingBalance,
      transactions: Object.freeze(transactions),
      rawArtifactBytes: rawArtifactBytes == null ? null : Buffer.from(rawArtifactBytes),
      importStatus: 'normalized_not_persisted',
      reconciliationStatus: 'not_started',
      cashMovementCreated: false,
      amountNatBasis: 'source_reference_only_fx_policy_required'
    });
  }

  return Object.freeze({
    getStatus,
    fetchStatement
  });
}
