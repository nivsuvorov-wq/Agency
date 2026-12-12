import { randomUUID } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DECIMAL = /^(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,6})?$/;
const CURRENCY = /^[A-Z]{3}$/;
const MOVEMENT_TYPES = new Set([
  'commission_receipt', 'commission_refund', 'agent_payout',
  'expense_payment', 'tax_payment', 'owner_distribution',
  'internal_transfer', 'other_inflow', 'other_outflow'
]);

const invalid = (field) => Object.assign(new Error('invalid_' + field), {
  code: 'KEY_FINANCE_VALIDATION_ERROR'
});
const forbidden = () => Object.assign(new Error('finance_command_forbidden'), {
  code: 'KEY_FINANCE_PERMISSION_DENIED',
  status: 403
});
const conflict = () => Object.assign(new Error('idempotency_key_reused_with_different_payload'), {
  code: 'KEY_FINANCE_IDEMPOTENCY_CONFLICT',
  status: 409
});

function uuid(value, field) {
  if (typeof value !== 'string' || !UUID.test(value)) throw invalid(field);
  return value.toLowerCase();
}
function text(value, field, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw invalid(field);
  return value.trim();
}
function optionalText(value, field, max) {
  if (value == null || value === '') return null;
  return text(value, field, max);
}
function money(value, field = 'amount') {
  const normalized = typeof value === 'number' && Number.isFinite(value)
    ? String(value)
    : value;
  if (typeof normalized !== 'string' || !DECIMAL.test(normalized) ||
      /^0(?:\.0{1,6})?$/.test(normalized)) throw invalid(field);
  return normalized;
}
function nonNegativeMoney(value, field = 'amount') {
  const normalized = typeof value === 'number' && Number.isFinite(value) ? String(value) : value;
  if (typeof normalized !== 'string' || !DECIMAL.test(normalized)) throw invalid(field);
  return normalized;
}
function currency(value) {
  if (typeof value !== 'string' || !CURRENCY.test(value)) throw invalid('currency');
  return value;
}
function date(value, field) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw invalid(field);
  const parsed = new Date(value + 'T00:00:00.000Z');
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw invalid(field);
  return value;
}
function directionFor(type, direction) {
  if (type === 'internal_transfer') {
    if (!['inflow', 'outflow'].includes(direction)) throw invalid('direction');
  } else if (
    (['commission_receipt', 'other_inflow'].includes(type) && direction !== 'inflow') ||
    (!['commission_receipt', 'other_inflow'].includes(type) && direction !== 'outflow')
  ) throw invalid('direction');
  return direction;
}
async function authorize(policy, context) {
  if (typeof policy !== 'function') throw new TypeError('explicit_finance_policy_required');
  let allowed = false;
  try { allowed = (await policy(Object.freeze(context))) === true; } catch { allowed = false; }
  if (!allowed) throw forbidden();
}
async function lockActor(client, actorId) {
  const result = await client.query(
    'SELECT id, role, active FROM key_users WHERE id=$1 FOR SHARE',
    [actorId]
  );
  if (!result.rows[0] || result.rows[0].active !== true) throw forbidden();
  return result.rows[0];
}
async function withTransaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
async function lockCommand(client, actorId, key, namespace) {
  await client.query(
    'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
    [namespace + ':' + actorId + ':' + key]
  );
}
function decimalUnits(value) {
  const normalized = String(value);
  if (!DECIMAL.test(normalized)) throw invalid('amount');
  const [whole, fraction = ''] = normalized.split('.');
  return BigInt(whole) * 1000000n + BigInt(fraction.padEnd(6, '0'));
}
function decimalEqual(left, right) {
  try { return decimalUnits(left) === decimalUnits(right); } catch { return false; }
}
function payloadEqual(actual, expected) {
  return Object.entries(expected).every(([key, value]) => {
    const current = actual[key] ?? null;
    if (['amount', 'opening_balance'].includes(key)) return decimalEqual(current, value);
    if (Array.isArray(current) || Array.isArray(value)) {
      return Array.isArray(current) && Array.isArray(value) &&
        JSON.stringify(current) === JSON.stringify(value);
    }
    return current === value;
  });
}

/**
 * Finance write commands for the canonical Event Core database.
 * actorId must come from the trusted server principal. Policies are mandatory and
 * supplied by the host application; this repository never grants roles itself.
 * No HTTP route is mounted by this module.
 */
export function createFinanceRepository(pool, {
  authorizeRecordCommissionBasis,
  authorizeRecordAgentAllocation,
  authorizeRecordExpense,
  authorizeRecordMovement,
  authorizeReconcileMovement,
  authorizeRevokeCommissionEvidence,
  authorizeAddCommissionEvidence
} = {}) {
  if (!pool || typeof pool.connect !== 'function') {
    throw new TypeError('transaction_capable_pool_required');
  }
  for (const policy of [
    authorizeRecordCommissionBasis, authorizeRecordAgentAllocation, authorizeRecordExpense,
    authorizeRecordMovement, authorizeReconcileMovement, authorizeRevokeCommissionEvidence,
    authorizeAddCommissionEvidence
  ]) {
    if (typeof policy !== 'function') throw new TypeError('explicit_finance_policy_required');
  }

  return Object.freeze({
    async revokeCommissionBasisEvidence(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const commissionBasisId = uuid(command.commissionBasisId, 'commission_basis_id');
      const attachmentId = uuid(command.attachmentId, 'attachment_id');
      const idempotencyKey = text(command.idempotencyKey, 'idempotency_key', 200);
      const requestId = text(command.requestId, 'request_id', 200);
      const reason = text(command.reason, 'reason', 2000);
      if (reason.length < 10) throw invalid('revocation_reason');
      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, idempotencyKey, 'finance-commission-evidence-revoke');
        const actor = await lockActor(client, actorId);
        const prior = await client.query(
          'SELECT commission_basis_id, attachment_id, reason, request_id FROM key_finance_commission_basis_evidence_revocations WHERE revoked_by=$1 AND idempotency_key=$2',
          [actorId, idempotencyKey]
        );
        if (prior.rowCount) {
          const row = prior.rows[0];
          if (row.commission_basis_id !== commissionBasisId || row.attachment_id !== attachmentId ||
              row.reason !== reason || row.request_id !== requestId) throw conflict();
          return { duplicate: true, commissionBasisId, attachmentId };
        }
        const basisRef = await client.query(
          'SELECT id, deal_id FROM key_finance_commission_bases WHERE id=$1',
          [commissionBasisId]
        );
        if (!basisRef.rowCount) throw invalid('commission_basis_id');
        // Serialize evidence revocation against commission receipts and allocations.
        // Those commands lock the deal before reading the active evidence set.
        const dealLock = await client.query(
          'SELECT id FROM key_deals WHERE id=$1 FOR UPDATE',
          [basisRef.rows[0].deal_id]
        );
        if (!dealLock.rowCount) throw invalid('deal_id');
        const basis = await client.query(
          'SELECT id, deal_id FROM key_finance_commission_bases WHERE id=$1 FOR UPDATE',
          [commissionBasisId]
        );
        if (!basis.rowCount) throw invalid('commission_basis_id');
        const link = await client.query(
          'SELECT 1 FROM key_finance_commission_basis_evidence WHERE commission_basis_id=$1 AND attachment_id=$2 FOR SHARE',
          [commissionBasisId, attachmentId]
        );
        if (!link.rowCount) throw invalid('commission_basis_evidence_link');
        const alreadyRevoked = await client.query(
          'SELECT revoked_by, reason, idempotency_key, request_id FROM key_finance_commission_basis_evidence_revocations WHERE commission_basis_id=$1 AND attachment_id=$2',
          [commissionBasisId, attachmentId]
        );
        if (alreadyRevoked.rowCount) {
          const priorRevocation = alreadyRevoked.rows[0];
          if (priorRevocation.revoked_by === actorId && priorRevocation.reason === reason &&
              priorRevocation.idempotency_key === idempotencyKey && priorRevocation.request_id === requestId) {
            return { duplicate: true, commissionBasisId, attachmentId };
          }
          throw conflict();
        }
        await authorize(authorizeRevokeCommissionEvidence, {
          actor: { id: actor.id, role: actor.role },
          commissionBasis: { id: commissionBasisId, dealId: basis.rows[0].deal_id },
          attachmentId, reason
        });
        await client.query(
          `INSERT INTO key_finance_commission_basis_evidence_revocations
             (commission_basis_id,attachment_id,revoked_by,reason,idempotency_key,request_id)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [commissionBasisId, attachmentId, actorId, reason, idempotencyKey, requestId]
        );
        return { duplicate: false, commissionBasisId, attachmentId };
      });
    },

    async addCommissionBasisEvidence(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const commissionBasisId = uuid(command.commissionBasisId, 'commission_basis_id');
      const attachmentId = uuid(command.attachmentId, 'attachment_id');
      const idempotencyKey = text(command.idempotencyKey, 'idempotency_key', 200);
      const requestId = text(command.requestId, 'request_id', 200);
      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, idempotencyKey, 'finance-commission-evidence-add');
        const actor = await lockActor(client, actorId);
        const prior = await client.query(
          'SELECT commission_basis_id, attachment_id, link_request_id FROM key_finance_commission_basis_evidence WHERE linked_by=$1 AND idempotency_key=$2',
          [actorId, idempotencyKey]
        );
        if (prior.rowCount) {
          const row = prior.rows[0];
          if (row.commission_basis_id !== commissionBasisId || row.attachment_id !== attachmentId ||
              row.link_request_id !== requestId) throw conflict();
          return { duplicate: true, commissionBasisId, attachmentId };
        }
        const basisRef = await client.query(
          'SELECT id, deal_id FROM key_finance_commission_bases WHERE id=$1',
          [commissionBasisId]
        );
        if (!basisRef.rowCount) throw invalid('commission_basis_id');
        const dealLock = await client.query(
          'SELECT id, lead_id, booking_agent_id FROM key_deals WHERE id=$1 FOR UPDATE',
          [basisRef.rows[0].deal_id]
        );
        if (!dealLock.rowCount) throw invalid('deal_id');
        const basis = await client.query(
          'SELECT id, deal_id, expected_commission_confirmed FROM key_finance_commission_bases WHERE id=$1 FOR UPDATE',
          [commissionBasisId]
        );
        if (!basis.rowCount || basis.rows[0].expected_commission_confirmed !== true) {
          throw invalid('commission_basis_not_confirmed');
        }
        await authorize(authorizeAddCommissionEvidence, {
          actor: { id: actor.id, role: actor.role },
          commissionBasis: { id: commissionBasisId, dealId: basis.rows[0].deal_id },
          attachmentId
        });
        const attachment = await client.query(
          `SELECT id FROM key_crm_attachments
           WHERE id=$1 AND parent_type='deal' AND parent_id=$2
             AND state='available' AND scan_result='clean'
             AND sha256_hex IS NOT NULL AND scanned_at IS NOT NULL
           FOR SHARE`,
          [attachmentId, basis.rows[0].deal_id]
        );
        if (!attachment.rowCount) throw invalid('commission_basis_evidence_not_clean_deal_attachment');
        const existing = await client.query(
          'SELECT 1 FROM key_finance_commission_basis_evidence WHERE commission_basis_id=$1 AND attachment_id=$2',
          [commissionBasisId, attachmentId]
        );
        if (existing.rowCount) throw conflict();
        await client.query(
          `INSERT INTO key_finance_commission_basis_evidence
             (commission_basis_id, attachment_id, linked_by, link_request_id, idempotency_key)
           VALUES ($1,$2,$3,$4,$5)`,
          [commissionBasisId, attachmentId, actorId, requestId, idempotencyKey]
        );
        return { duplicate: false, commissionBasisId, attachmentId };
      });
    },

    async recordCommissionBasis(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const dealId = uuid(command.dealId, 'deal_id');
      const idempotencyKey = text(command.idempotencyKey, 'idempotency_key', 200);
      const dealType = command.dealType;
      if (!['standard', 'own_client'].includes(dealType)) throw invalid('deal_type');
      const moneyCurrency = currency(command.currency);
      const expectedCommission = command.expectedCommission == null
        ? null : money(command.expectedCommission, 'expected_commission');
      const confirmed = command.expectedCommissionConfirmed === true;
      const evidenceRefs = command.evidenceRefs ?? [];
      if (!confirmed || !expectedCommission) throw invalid('commission_basis_must_be_confirmed');
      if (!Array.isArray(evidenceRefs) || evidenceRefs.length < 1 || evidenceRefs.length > 20 ||
          evidenceRefs.some(x => typeof x !== 'string' || !UUID.test(x))) {
        throw invalid('commission_basis_evidence_attachment_ids');
      }
      const evidence = [...new Set(evidenceRefs.map(x => x.toLowerCase()))];
      if (evidence.length !== evidenceRefs.length) throw invalid('duplicate_commission_basis_evidence');
      const partnerRef = optionalText(command.partnerRef, 'partner_ref', 200);
      const termsRef = optionalText(command.partnerTermsVersionRef, 'partner_terms_version_ref', 200);
      const dduDate = command.dduDate == null ? null : date(command.dduDate, 'ddu_date');
      const actDate = command.actDate == null ? null : date(command.actDate, 'act_date');

      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, idempotencyKey, 'finance-commission-basis');
        const actor = await lockActor(client, actorId);
        const dealResult = await client.query(
          'SELECT id, lead_id, booking_agent_id FROM key_deals WHERE id=$1 FOR SHARE',
          [dealId]
        );
        const deal = dealResult.rows[0];
        if (!deal) throw invalid('deal_id');
        await authorize(authorizeRecordCommissionBasis, { actor: { id: actor.id, role: actor.role }, deal: { id: deal.id, leadId: deal.lead_id, bookingAgentId: deal.booking_agent_id }, dealType });
        const prior = await client.query(
          'SELECT * FROM key_finance_commission_bases WHERE created_by=$1 AND idempotency_key=$2',
          [actorId, idempotencyKey]
        );
        if (prior.rowCount) {
          const row = prior.rows[0];
          if (!payloadEqual({
            deal_id: row.deal_id, deal_type: row.deal_type, currency: row.currency,
            expected_commission: row.expected_commission == null ? null : String(row.expected_commission),
            expected_commission_confirmed: row.expected_commission_confirmed,
            evidence_refs: row.evidence_refs, partner_ref: row.partner_ref,
            partner_terms_version_ref: row.partner_terms_version_ref,
            ddu_date: row.ddu_date?.toISOString?.().slice(0,10) ?? row.ddu_date,
            act_date: row.act_date?.toISOString?.().slice(0,10) ?? row.act_date
          }, {
            deal_id: dealId, deal_type: dealType, currency: moneyCurrency,
            expected_commission: expectedCommission, expected_commission_confirmed: confirmed,
            evidence_refs: evidence, partner_ref: partnerRef,
            partner_terms_version_ref: termsRef, ddu_date: dduDate, act_date: actDate
          })) throw conflict();
          return { duplicate: true, commissionBasisId: row.id, dealId: row.deal_id };
        }
        const verifiedEvidence = await client.query(
          `SELECT id FROM key_crm_attachments
           WHERE id = ANY($1::uuid[]) AND parent_type='deal' AND parent_id=$2::uuid
             AND state='available' AND scan_result='clean'
             AND sha256_hex IS NOT NULL AND scanned_at IS NOT NULL
           FOR SHARE`,
          [evidence, dealId]
        );
        if (verifiedEvidence.rowCount !== evidence.length) {
          throw invalid('commission_basis_evidence_not_clean_deal_attachment');
        }
        const existingBasis = await client.query(
          'SELECT id FROM key_finance_commission_bases WHERE deal_id=$1',
          [dealId]
        );
        if (existingBasis.rowCount) throw conflict();
        const inserted = await client.query(
          `INSERT INTO key_finance_commission_bases
             (deal_id, deal_type, currency, expected_commission, expected_commission_confirmed,
              evidence_refs, partner_ref, partner_terms_version_ref, ddu_date, act_date,
              created_by, updated_by, idempotency_key, last_request_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,$12,$12)
           RETURNING id, deal_id`,
          [dealId, dealType, moneyCurrency, expectedCommission, confirmed, evidence,
            partnerRef, termsRef, dduDate, actDate, actorId, idempotencyKey]
        );
        await client.query(
          `INSERT INTO key_finance_commission_basis_evidence
             (commission_basis_id, attachment_id, linked_by)
           SELECT $1::uuid, evidence_id, $3::uuid
           FROM unnest($2::uuid[]) AS evidence_id`,
          [inserted.rows[0].id, evidence, actorId]
        );
        return { duplicate: false, commissionBasisId: inserted.rows[0].id, dealId: inserted.rows[0].deal_id };
      });
    },

    async recordAgentCommissionAllocation(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const dealId = uuid(command.dealId, 'deal_id');
      const idempotencyKey = text(command.idempotencyKey, 'idempotency_key', 200);
      const ratePercent = money(command.ratePercent, 'rate_percent');
      if (!/^(?:[0-9]{1,3})(?:\.[0-9]{1,4})?$/.test(ratePercent) || Number(ratePercent) > 100) throw invalid('rate_percent');
      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, idempotencyKey, 'finance-agent-commission-allocation');
        const actor = await lockActor(client, actorId);
        const dealLock = await client.query(
          'SELECT id FROM key_deals WHERE id=$1 FOR UPDATE',
          [dealId]
        );
        if (!dealLock.rowCount) throw invalid('deal_id');
        const dealResult = await client.query(
          `SELECT d.id, d.booking_agent_id, b.currency,
                  EXISTS(
                    SELECT 1
                    FROM key_finance_commission_basis_evidence e
                    JOIN key_crm_attachments a ON a.id=e.attachment_id
                    WHERE e.commission_basis_id=b.id
                        AND NOT EXISTS (
                          SELECT 1 FROM key_finance_commission_basis_evidence_revocations revoked
                          WHERE revoked.commission_basis_id=e.commission_basis_id
                            AND revoked.attachment_id=e.attachment_id
                        )
                      AND a.parent_type='deal' AND a.parent_id=d.id
                      AND a.state='available' AND a.scan_result='clean'
                     
                      AND a.sha256_hex IS NOT NULL AND a.scanned_at IS NOT NULL
                  ) AS has_valid_evidence
           FROM key_deals d
           JOIN key_finance_commission_bases b ON b.deal_id=d.id
           WHERE d.id=$1 AND b.expected_commission_confirmed=true FOR UPDATE OF d, b`,
          [dealId]
        );
        const deal = dealResult.rows[0];
        if (!deal) throw invalid('deal_or_commission_basis_evidence');
        const agentResult = await client.query(
          'SELECT id, role, active FROM key_users WHERE id=$1 FOR SHARE',
          [deal.booking_agent_id]
        );
        const agent = agentResult.rows[0];
        if (!agent || agent.role !== 'agent' || agent.active !== true) throw invalid('booking_agent');
        await authorize(authorizeRecordAgentAllocation, {
          actor: { id: actor.id, role: actor.role },
          deal: { id: deal.id, bookingAgentId: deal.booking_agent_id }
        });
        const prior = await client.query(
          'SELECT * FROM key_finance_agent_commission_allocations WHERE created_by=$1 AND idempotency_key=$2',
          [actorId, idempotencyKey]
        );
        if (prior.rowCount) {
          const row = prior.rows[0];
          if (row.deal_id !== dealId || row.agent_id !== deal.booking_agent_id ||
              row.currency !== deal.currency || String(row.rate_percent) !== ratePercent) throw conflict();
          return { duplicate: true, allocationId: row.id };
        }
        if (deal.has_valid_evidence !== true) throw invalid('deal_or_commission_basis_evidence');
        const inserted = await client.query(
          `INSERT INTO key_finance_agent_commission_allocations
             (deal_id, agent_id, currency, rate_percent, created_by, idempotency_key)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [dealId, deal.booking_agent_id, deal.currency, ratePercent, actorId, idempotencyKey]
        );
        return { duplicate: false, allocationId: inserted.rows[0].id };
      });
    },

    async recordExpense(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const idempotencyKey = text(command.idempotencyKey, 'idempotency_key', 200);
      const status = command.status ?? 'planned';
      if (!['planned', 'accrued', 'cancelled'].includes(status)) throw invalid('status');
      const amount = money(command.amount);
      const moneyCurrency = currency(command.currency);
      const category = text(command.category, 'category', 120);
      const costType = command.costType;
      if (!['fixed', 'variable'].includes(costType)) throw invalid('cost_type');
      const costClass = command.costClass;
      if (!['direct_deal_cost', 'company_overhead'].includes(costClass)) throw invalid('cost_class');
      const dealId = command.dealId == null ? null : uuid(command.dealId, 'deal_id');
      if ((costClass === 'direct_deal_cost') !== Boolean(dealId)) throw invalid('deal_id');
      const plannedDate = command.plannedDate == null ? null : date(command.plannedDate, 'planned_date');
      const incurredDate = command.incurredDate == null ? null : date(command.incurredDate, 'incurred_date');
      const dueDate = command.dueDate == null ? null : date(command.dueDate, 'due_date');
      if ((status === 'planned' && !plannedDate) || (status === 'accrued' && !incurredDate)) throw invalid('expense_dates');
      const counterpartyRef = optionalText(command.counterpartyRef, 'counterparty_ref', 200);
      const description = command.description == null ? '' : (typeof command.description === 'string' && command.description.length <= 2000 ? command.description : (() => { throw invalid('description'); })());
      const evidenceRef = optionalText(command.evidenceRef, 'evidence_ref', 300);

      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, idempotencyKey, 'finance-expense');
        const actor = await lockActor(client, actorId);
        let deal = null;
        if (dealId) {
          const result = await client.query('SELECT id, lead_id FROM key_deals WHERE id=$1 FOR SHARE', [dealId]);
          deal = result.rows[0];
          if (!deal) throw invalid('deal_id');
        }
        await authorize(authorizeRecordExpense, { actor: { id: actor.id, role: actor.role }, deal: deal ? { id: deal.id, leadId: deal.lead_id } : null, costClass, status });
        const prior = await client.query(
          'SELECT * FROM key_finance_expenses WHERE created_by=$1 AND idempotency_key=$2',
          [actorId, idempotencyKey]
        );
        if (prior.rowCount) {
          const row = prior.rows[0];
          const same = payloadEqual({
            amount: String(row.amount), currency: row.currency, category: row.category,
            status: row.status, cost_type: row.cost_type, cost_class: row.cost_class,
            deal_id: row.deal_id, planned_date: row.planned_date?.toISOString?.().slice(0,10) ?? row.planned_date,
            incurred_date: row.incurred_date?.toISOString?.().slice(0,10) ?? row.incurred_date,
            due_date: row.due_date?.toISOString?.().slice(0,10) ?? row.due_date,
            counterparty_ref: row.counterparty_ref, description: row.description, evidence_ref: row.evidence_ref
          }, {
            amount, currency: moneyCurrency, category, status, cost_type: costType, cost_class: costClass,
            deal_id: dealId, planned_date: plannedDate, incurred_date: incurredDate,
            due_date: dueDate, counterparty_ref: counterpartyRef, description, evidence_ref: evidenceRef
          });
          if (!same) throw conflict();
          return { duplicate: true, expenseId: row.id };
        }
        const inserted = await client.query(
          `INSERT INTO key_finance_expenses
             (status, amount, currency, category, incurred_date, planned_date, due_date,
              cost_type, cost_class, deal_id, counterparty_ref, description, evidence_ref,
              created_by, updated_by, idempotency_key, last_request_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$14,$15,$15)
           RETURNING id`,
          [status, amount, moneyCurrency, category, incurredDate, plannedDate, dueDate,
            costType, costClass, dealId, counterpartyRef, description, evidenceRef, actorId, idempotencyKey]
        );
        return { duplicate: false, expenseId: inserted.rows[0].id };
      });
    },

    async createAccount(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const idempotencyKey = text(command.idempotencyKey, 'idempotency_key', 200);
      const accountRef = text(command.accountRef, 'account_ref', 120);
      const displayName = text(command.displayName, 'display_name', 160);
      const moneyCurrency = currency(command.currency);
      const openingBalance = nonNegativeMoney(command.openingBalance, 'opening_balance');
      const openingBalanceDate = date(command.openingBalanceDate, 'opening_balance_date');
      const openingBalanceEvidenceRef = text(command.openingBalanceEvidenceRef, 'opening_balance_evidence_ref', 300);

      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, idempotencyKey, 'finance-account-open');
        const actor = await lockActor(client, actorId);
        await authorize(authorizeRecordMovement, {
          actor: { id: actor.id, role: actor.role },
          purpose: 'account_opening',
          account: { accountRef, currency: moneyCurrency, openingBalance }
        });
        const prior = await client.query(
          'SELECT id, account_ref, display_name, currency, opening_balance::text AS opening_balance, opening_balance_date, opening_balance_evidence_ref FROM key_finance_accounts WHERE created_by=$1 AND idempotency_key=$2',
          [actorId, idempotencyKey]
        );
        if (prior.rowCount) {
          const row = prior.rows[0];
          if (!payloadEqual({
            account_ref: row.account_ref, display_name: row.display_name, currency: row.currency,
            opening_balance: String(row.opening_balance),
            opening_balance_date: row.opening_balance_date?.toISOString?.().slice(0,10) ?? row.opening_balance_date,
            opening_balance_evidence_ref: row.opening_balance_evidence_ref
          }, {
            account_ref: accountRef, display_name: displayName, currency: moneyCurrency,
            opening_balance: openingBalance, opening_balance_date: openingBalanceDate,
            opening_balance_evidence_ref: openingBalanceEvidenceRef
          })) throw conflict();
          return { duplicate: true, accountId: row.id, accountRef };
        }
        const inserted = await client.query(
          `INSERT INTO key_finance_accounts
             (account_ref, display_name, currency, opening_balance, opening_balance_date,
              opening_balance_evidence_ref, created_by, idempotency_key)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
           RETURNING id`,
          [accountRef, displayName, moneyCurrency, openingBalance, openingBalanceDate,
            openingBalanceEvidenceRef, actorId, idempotencyKey]
        );
        return { duplicate: false, accountId: inserted.rows[0].id, accountRef };
      });
    },

    async recordInternalTransfer(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const idempotencyKey = text(command.idempotencyKey, 'idempotency_key', 180);
      const requestedTransferGroupId = command.transferGroupId == null ? null : uuid(command.transferGroupId, 'transfer_group_id');
      const movementDate = date(command.movementDate, 'movement_date');
      const amount = money(command.amount);
      const moneyCurrency = currency(command.currency);
      const sourceAccountRef = text(command.sourceAccountRef, 'source_account_ref', 120);
      const destinationAccountRef = text(command.destinationAccountRef, 'destination_account_ref', 120);
      const purpose = command.purpose == null ? '' :
        (typeof command.purpose === 'string' && command.purpose.length <= 2000 ? command.purpose : (() => { throw invalid('purpose'); })());
      if (sourceAccountRef === destinationAccountRef) throw invalid('transfer_accounts_must_differ');
      const outflowKey = idempotencyKey + ':out';
      const inflowKey = idempotencyKey + ':in';

      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, idempotencyKey, 'finance-internal-transfer');
        const actor = await lockActor(client, actorId);
        const accounts = await client.query(
          `SELECT account_ref, currency
           FROM key_finance_accounts
           WHERE account_ref = ANY($1::text[])
           ORDER BY account_ref
           FOR UPDATE`,
          [[sourceAccountRef, destinationAccountRef]]
        );
        if (accounts.rowCount !== 2) throw invalid('transfer_account');
        if (accounts.rows.some(account => account.currency !== moneyCurrency)) {
          throw invalid('transfer_currency_mismatch');
        }
        await authorize(authorizeRecordMovement, {
          actor: { id: actor.id, role: actor.role },
          purpose: 'internal_transfer',
          transfer: { sourceAccountRef, destinationAccountRef, amount, currency: moneyCurrency }
        });
        const prior = await client.query(
          'SELECT id, movement_date, movement_type, direction, amount::text AS amount, currency, transfer_group_id, account_ref, purpose, idempotency_key FROM key_finance_movements WHERE created_by=$1 AND idempotency_key = ANY($2::text[]) ORDER BY direction',
          [actorId, [outflowKey, inflowKey]]
        );
        if (prior.rowCount) {
          if (prior.rowCount !== 2) throw conflict();
          const byDirection = Object.fromEntries(prior.rows.map(row => [row.direction, row]));
          const out = byDirection.outflow, incoming = byDirection.inflow;
          const same = out && incoming &&
            out.movement_type === 'internal_transfer' && incoming.movement_type === 'internal_transfer' &&
            out.transfer_group_id === incoming.transfer_group_id &&
            (requestedTransferGroupId == null || out.transfer_group_id === requestedTransferGroupId) &&
            decimalEqual(out.amount, amount) && decimalEqual(incoming.amount, amount) &&
            out.currency === moneyCurrency && incoming.currency === moneyCurrency &&
            (out.movement_date?.toISOString?.().slice(0,10) ?? out.movement_date) === movementDate &&
            (incoming.movement_date?.toISOString?.().slice(0,10) ?? incoming.movement_date) === movementDate &&
            out.account_ref === sourceAccountRef && incoming.account_ref === destinationAccountRef &&
            out.idempotency_key === outflowKey && incoming.idempotency_key === inflowKey &&
            out.purpose === purpose && incoming.purpose === purpose;
          if (!same) throw conflict();
          return { duplicate: true, transferGroupId: out.transfer_group_id, outflowMovementId: out.id, inflowMovementId: incoming.id };
        }
        const transferGroupId = requestedTransferGroupId ?? randomUUID();
        const outflow = await client.query(
          `INSERT INTO key_finance_movements
             (movement_date, movement_type, direction, amount, currency, transfer_group_id,
              counterparty_ref, purpose, account_ref, created_by, idempotency_key)
           VALUES ($1,'internal_transfer','outflow',$2,$3,$4,$5,$6,$7,$8,$9)
           RETURNING id`,
          [movementDate, amount, moneyCurrency, transferGroupId, destinationAccountRef,
            purpose, sourceAccountRef, actorId, outflowKey]
        );
        const inflow = await client.query(
          `INSERT INTO key_finance_movements
             (movement_date, movement_type, direction, amount, currency, transfer_group_id,
              counterparty_ref, purpose, account_ref, created_by, idempotency_key)
           VALUES ($1,'internal_transfer','inflow',$2,$3,$4,$5,$6,$7,$8,$9)
           RETURNING id`,
          [movementDate, amount, moneyCurrency, transferGroupId, sourceAccountRef,
            purpose, destinationAccountRef, actorId, inflowKey]
        );
        return {
          duplicate: false, transferGroupId,
          outflowMovementId: outflow.rows[0].id, inflowMovementId: inflow.rows[0].id
        };
      });
    },

    async recordMovement(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const idempotencyKey = text(command.idempotencyKey, 'idempotency_key', 200);
      const movementDate = date(command.movementDate, 'movement_date');
      const movementType = command.movementType;
      if (!MOVEMENT_TYPES.has(movementType)) throw invalid('movement_type');
      if (movementType === 'internal_transfer') throw invalid('internal_transfer_requires_pair_command');
      const direction = directionFor(movementType, command.direction);
      const amount = money(command.amount);
      const moneyCurrency = currency(command.currency);
      const dealId = command.dealId == null ? null : uuid(command.dealId, 'deal_id');
      const expenseId = command.expenseId == null ? null : uuid(command.expenseId, 'expense_id');
      const agentId = command.agentId == null ? null : uuid(command.agentId, 'agent_id');
      const compensationMonth = command.compensationMonth == null ? null : date(command.compensationMonth, 'compensation_month');
      if (movementType === 'agent_payout') {
        if (!agentId || !dealId || !compensationMonth || !compensationMonth.endsWith('-01')) throw invalid('agent_payout_fields');
      } else if (compensationMonth) throw invalid('compensation_month');
      const transferGroupId = command.transferGroupId == null ? null : uuid(command.transferGroupId, 'transfer_group_id');
      if ((movementType === 'internal_transfer') !== Boolean(transferGroupId)) throw invalid('transfer_group_id');
      const reversalOfId = command.reversalOfId == null ? null : uuid(command.reversalOfId, 'reversal_of_id');
      const counterpartyRef = optionalText(command.counterpartyRef, 'counterparty_ref', 200);
      const purpose = command.purpose == null ? '' : (typeof command.purpose === 'string' && command.purpose.length <= 2000 ? command.purpose : (() => { throw invalid('purpose'); })());
      const accountRef = optionalText(command.accountRef, 'account_ref', 200);
      if (movementType === 'expense_payment' && !expenseId) throw invalid('expense_id');
      if (['commission_receipt', 'commission_refund'].includes(movementType) && !dealId) throw invalid('deal_id');

      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, idempotencyKey, 'finance-movement');
        const actor = await lockActor(client, actorId);
        let deal = null, expense = null, agent = null, commissionBasis = null;
        // Reversal reconciliation locks the movement before its deal. Keep the
        // same order here to avoid a movement <-> deal lock cycle.
        let reversalOriginal = null;
        if (reversalOfId) {
          const result = await client.query(
            'SELECT id, movement_type, direction, amount, currency, deal_id, expense_id, agent_id, reconciliation_status FROM key_finance_movements WHERE id=$1 FOR UPDATE',
            [reversalOfId]
          );
          reversalOriginal = result.rows[0];
          if (!reversalOriginal) throw invalid('reversal_of_id');
        }
        if (dealId) {
          const result = await client.query('SELECT id, lead_id, booking_agent_id FROM key_deals WHERE id=$1 FOR ' + (movementType === 'agent_payout' ? 'UPDATE' : 'SHARE'), [dealId]);
          deal = result.rows[0];
          if (!deal) throw invalid('deal_id');
        }
        if (['commission_receipt', 'commission_refund'].includes(movementType) && dealId) {
          const basisResult = await client.query(
            `SELECT b.currency, b.expected_commission, b.expected_commission_confirmed,
                    EXISTS(
                      SELECT 1
                      FROM key_finance_commission_basis_evidence e
                      JOIN key_crm_attachments a ON a.id=e.attachment_id
                      WHERE e.commission_basis_id=b.id
                        AND NOT EXISTS (
                          SELECT 1 FROM key_finance_commission_basis_evidence_revocations revoked
                          WHERE revoked.commission_basis_id=e.commission_basis_id
                            AND revoked.attachment_id=e.attachment_id
                        )
                        AND a.parent_type='deal' AND a.parent_id=b.deal_id
                        AND a.state='available' AND a.scan_result='clean'
                        AND a.sha256_hex IS NOT NULL AND a.scanned_at IS NOT NULL
                    ) AS has_valid_evidence
             FROM key_finance_commission_bases b
             WHERE b.deal_id=$1
             FOR SHARE OF b`,
            [dealId]
          );
          commissionBasis = basisResult.rows[0];
          if (!commissionBasis || commissionBasis.expected_commission_confirmed !== true ||
              !commissionBasis.expected_commission) {
            throw invalid('commission_basis_not_confirmed');
          }
          if (commissionBasis.currency !== moneyCurrency) throw invalid('commission_currency');
        }
        if (expenseId) {
          const result = await client.query('SELECT id, deal_id, currency, amount, status FROM key_finance_expenses WHERE id=$1 FOR UPDATE', [expenseId]);
          expense = result.rows[0];
          if (!expense) throw invalid('expense_id');
          if (expense.currency !== moneyCurrency) throw invalid('expense_currency');
          if (movementType === 'expense_payment' && expense.status !== 'accrued') throw invalid('expense_not_accrued');
          if (dealId && expense.deal_id !== dealId) throw invalid('expense_deal_mismatch');
        }
        if (agentId) {
          const result = await client.query('SELECT id, role, active FROM key_users WHERE id=$1 FOR SHARE', [agentId]);
          agent = result.rows[0];
          if (!agent || agent.active !== true || agent.role !== 'agent') throw invalid('agent_id');
        }
        let agentAllocation = null;
        if (movementType === 'agent_payout') {
          const allocationResult = await client.query(
            `SELECT a.agent_id, a.currency, a.rate_percent,
                    EXISTS(
                      SELECT 1
                      FROM key_finance_commission_bases b
                      JOIN key_finance_commission_basis_evidence e ON e.commission_basis_id=b.id
                      JOIN key_crm_attachments attachment ON attachment.id=e.attachment_id
                      WHERE b.deal_id=a.deal_id
                        AND b.expected_commission_confirmed=true
                        AND NOT EXISTS (
                          SELECT 1 FROM key_finance_commission_basis_evidence_revocations revoked
                          WHERE revoked.commission_basis_id=e.commission_basis_id
                            AND revoked.attachment_id=e.attachment_id
                        )
                        AND attachment.parent_type='deal' AND attachment.parent_id=a.deal_id
                        AND attachment.state='available' AND attachment.scan_result='clean'
                        AND attachment.sha256_hex IS NOT NULL AND attachment.scanned_at IS NOT NULL
                    ) AS evidence_valid
             FROM key_finance_agent_commission_allocations a
             JOIN key_finance_commission_bases basis ON basis.deal_id=a.deal_id
             WHERE a.deal_id=$1 AND basis.expected_commission_confirmed=true
             FOR UPDATE OF a,basis`,
            [dealId]
          );
          agentAllocation = allocationResult.rows[0];
          if (!agentAllocation || agentAllocation.agent_id !== agentId) throw invalid('agent_commission_allocation');
          if (agentAllocation.currency !== moneyCurrency) throw invalid('agent_payout_currency');

        }
        if (reversalOriginal?.movement_type === 'expense_payment') {
          if (reversalOriginal.direction !== 'outflow' ||
              reversalOriginal.reconciliation_status !== 'reconciled' ||
              movementType !== 'other_inflow' || direction !== 'inflow' ||
              !expenseId || expenseId !== reversalOriginal.expense_id ||
              dealId !== reversalOriginal.deal_id ||
              moneyCurrency !== reversalOriginal.currency) {
            throw invalid('expense_payment_reversal_requires_reconciled_original');
          }
          // Reserve the original payment's reversal capacity, including pending
          // reversals. The original movement is locked above to serialize races.
          const reversalCapacity = await client.query(
            `SELECT COALESCE(sum(amount), 0)::numeric + $2::numeric <= $3::numeric AS within_limit
             FROM key_finance_movements
             WHERE reversal_of_id=$1`,
            [reversalOriginal.id, amount, reversalOriginal.amount]
          );
          if (reversalCapacity.rows[0]?.within_limit !== true) {
            throw invalid('expense_payment_reversal_exceeds_remaining');
          }
        }
        if (reversalOriginal?.movement_type === 'agent_payout') {
          if (reversalOriginal.direction !== 'outflow' ||
              reversalOriginal.reconciliation_status !== 'reconciled' ||
              movementType !== 'other_inflow' || direction !== 'inflow' ||
              dealId !== reversalOriginal.deal_id ||
              moneyCurrency !== reversalOriginal.currency) {
            throw invalid('agent_payout_reversal_requires_reconciled_original');
          }
          // Every created partial reversal reserves capacity, including those
          // not yet reconciled. The original row is already locked before the
          // deal row, matching reconcileMovement's lock order.
          const reversalCapacity = await client.query(
            `SELECT COALESCE(sum(amount), 0)::numeric + $2::numeric <= $3::numeric AS within_limit
             FROM key_finance_movements
             WHERE reversal_of_id=$1`,
            [reversalOriginal.id, amount, reversalOriginal.amount]
          );
          if (reversalCapacity.rows[0]?.within_limit !== true) {
            throw invalid('agent_payout_reversal_exceeds_remaining');
          }
        }
        await authorize(authorizeRecordMovement, {
          actor: { id: actor.id, role: actor.role },
          deal: deal ? { id: deal.id, leadId: deal.lead_id } : null,
          expense: expense ? { id: expense.id, dealId: expense.deal_id, currency: expense.currency } : null,
          agent: agent ? { id: agent.id } : null,
          movementType, direction, reversalOfId
        });
        const prior = await client.query(
          'SELECT * FROM key_finance_movements WHERE created_by=$1 AND idempotency_key=$2',
          [actorId, idempotencyKey]
        );
        if (prior.rowCount) {
          const row = prior.rows[0];
          const same = payloadEqual({
            movement_date: row.movement_date?.toISOString?.().slice(0,10) ?? row.movement_date,
            movement_type: row.movement_type, direction: row.direction, amount: String(row.amount),
            currency: row.currency, deal_id: row.deal_id, expense_id: row.expense_id,
            agent_id: row.agent_id,
            compensation_month: row.compensation_month?.toISOString?.().slice(0,10) ?? row.compensation_month,
            transfer_group_id: row.transfer_group_id, reversal_of_id: row.reversal_of_id,
            counterparty_ref: row.counterparty_ref, purpose: row.purpose, account_ref: row.account_ref
          }, {
            movement_date: movementDate, movement_type: movementType, direction, amount,
            currency: moneyCurrency, deal_id: dealId, expense_id: expenseId, agent_id: agentId,
            compensation_month: compensationMonth, transfer_group_id: transferGroupId,
            reversal_of_id: reversalOfId, counterparty_ref: counterpartyRef, purpose, account_ref: accountRef
          });
          if (!same) throw conflict();
          return { duplicate: true, movementId: row.id };
        }
        if (movementType === 'commission_receipt' && commissionBasis?.has_valid_evidence !== true) {
          throw invalid('commission_basis_not_confirmed');
        }
        if (movementType === 'agent_payout' && agentAllocation?.evidence_valid !== true) {
          throw invalid('agent_commission_evidence_not_valid');
        }
        if (movementType === 'expense_payment') {
          const capacity = await client.query(
            `SELECT amount,
                    COALESCE((SELECT sum(CASE
                              WHEN m.movement_type='expense_payment' AND m.direction='outflow' THEN m.amount
                              WHEN m.reversal_of_id IS NOT NULL AND m.reconciliation_status='reconciled'
                                AND EXISTS (SELECT 1 FROM key_finance_movements original
                                            WHERE original.id=m.reversal_of_id
                                              AND original.movement_type='expense_payment')
                                THEN -m.amount
                              ELSE 0 END)
                            FROM key_finance_movements m WHERE m.expense_id=$1), 0)::numeric AS paid_total,
                    COALESCE((SELECT sum(CASE
                              WHEN m.movement_type='expense_payment' AND m.direction='outflow' THEN m.amount
                              WHEN m.reversal_of_id IS NOT NULL AND m.reconciliation_status='reconciled'
                                AND EXISTS (SELECT 1 FROM key_finance_movements original
                                            WHERE original.id=m.reversal_of_id
                                              AND original.movement_type='expense_payment')
                                THEN -m.amount
                              ELSE 0 END)
                            FROM key_finance_movements m WHERE m.expense_id=$1), 0)::numeric + $2::numeric <= amount AS within_limit
             FROM key_finance_expenses WHERE id=$1`,
            [expenseId, amount]
          );
          const row = capacity.rows[0];
          if (!row || row.within_limit !== true) throw invalid('expense_payment_exceeds_outstanding');
        }
        if (movementType === 'agent_payout') {
          const capacity = await client.query(
            `SELECT
               GREATEST(COALESCE(sum(CASE
                 WHEN movement_type='commission_receipt' THEN amount
                 WHEN movement_type='commission_refund' THEN -amount
                 ELSE 0 END) FILTER (WHERE reconciliation_status='reconciled'), 0), 0)
                 * $2::numeric / 100 AS earned,
               COALESCE(sum(CASE
                 WHEN movement_type='agent_payout' THEN amount
                 WHEN reversal_of_id IS NOT NULL AND reconciliation_status='reconciled'
                   AND EXISTS (SELECT 1 FROM key_finance_movements original
                               WHERE original.id=key_finance_movements.reversal_of_id
                                 AND original.movement_type='agent_payout')
                   THEN -amount
                 ELSE 0 END), 0) AS paid,
               (GREATEST(COALESCE(sum(CASE
                 WHEN movement_type='commission_receipt' THEN amount
                 WHEN movement_type='commission_refund' THEN -amount
                 ELSE 0 END) FILTER (WHERE reconciliation_status='reconciled'), 0), 0)
                 * $2::numeric / 100
                 - COALESCE(sum(CASE
                   WHEN movement_type='agent_payout' THEN amount
                   WHEN reversal_of_id IS NOT NULL AND reconciliation_status='reconciled'
                     AND EXISTS (SELECT 1 FROM key_finance_movements original
                                 WHERE original.id=key_finance_movements.reversal_of_id
                                   AND original.movement_type='agent_payout')
                     THEN -amount
                   ELSE 0 END), 0)) >= $4::numeric AS within_limit
             FROM key_finance_movements
             WHERE deal_id=$1 AND currency=$3`,
            [dealId, agentAllocation.rate_percent, moneyCurrency, amount]
          );
          const row = capacity.rows[0];
          if (!row || row.within_limit !== true) throw invalid('agent_payout_exceeds_available');
        }
        const inserted = await client.query(
          `INSERT INTO key_finance_movements
             (movement_date, movement_type, direction, amount, currency, deal_id, expense_id,
              agent_id, compensation_month, transfer_group_id, reversal_of_id, counterparty_ref,
              purpose, account_ref, created_by, idempotency_key)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
           RETURNING id`,
          [movementDate, movementType, direction, amount, moneyCurrency, dealId, expenseId,
            agentId, compensationMonth, transferGroupId, reversalOfId, counterpartyRef,
            purpose, accountRef, actorId, idempotencyKey]
        );
        return { duplicate: false, movementId: inserted.rows[0].id };
      });
    },

    async recordAgentPayoutReversal(command = {}) {
      const originalMovementId = uuid(command.originalMovementId, 'original_movement_id');
      const result = await withTransaction(pool, client => client.query(
        "SELECT id, deal_id, movement_type, direction, currency, account_ref, reconciliation_status FROM key_finance_movements WHERE id=$1",
        [originalMovementId]
      ));
      const original = result.rows[0];
      if (!original || original.movement_type !== 'agent_payout' || original.direction !== 'outflow' ||
          original.reconciliation_status !== 'reconciled' || !original.deal_id) {
        throw invalid('agent_payout_original');
      }
      return this.recordMovement({
        actorId: command.actorId,
        idempotencyKey: command.idempotencyKey,
        movementDate: command.movementDate,
        amount: command.amount,
        currency: original.currency,
        dealId: original.deal_id,
        accountRef: command.accountRef ?? original.account_ref,
        reversalOfId: original.id,
        movementType: 'other_inflow',
        direction: 'inflow',
        counterpartyRef: command.counterpartyRef,
        purpose: command.purpose
      });
    },

    async reconcileMovement(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const movementId = uuid(command.movementId, 'movement_id');
      const evidenceRef = text(command.evidenceRef, 'evidence_ref', 300);
      const requestId = text(command.requestId, 'request_id', 200);

      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, requestId, 'finance-movement-reconcile');
        const actor = await lockActor(client, actorId);
        const priorRequest = await client.query(
          `SELECT id, evidence_ref
           FROM key_finance_movements
           WHERE reconciled_by=$1 AND reconciliation_request_id=$2
           LIMIT 1`,
          [actorId, requestId]
        );
        if (priorRequest.rowCount) {
          const prior = priorRequest.rows[0];
          if (prior.id !== movementId || prior.evidence_ref !== evidenceRef) throw conflict();
          return { duplicate: true, movementId: prior.id };
        }
        const result = await client.query(
          'SELECT * FROM key_finance_movements WHERE id=$1 FOR UPDATE',
          [movementId]
        );
        const movement = result.rows[0];
        if (!movement) throw invalid('movement_id');
        if (['commission_receipt', 'commission_refund'].includes(movement.movement_type) && movement.deal_id) {
          // Serialize commission reconciliation with evidence revoke/replacement.
          // Refunds also need the deal lock because their limits depend on the
          // reconciled receipt and payout totals for this deal.
          const dealLock = await client.query(
            'SELECT id FROM key_deals WHERE id=$1 FOR UPDATE',
            [movement.deal_id]
          );
          if (!dealLock.rowCount) throw invalid('deal_id');
        }
        if (['commission_receipt', 'commission_refund'].includes(movement.movement_type) && movement.deal_id) {
          const allocationResult = await client.query(
            'SELECT agent_id, currency, rate_percent FROM key_finance_agent_commission_allocations WHERE deal_id=$1 FOR UPDATE',
            [movement.deal_id]
          );
          if (movement.movement_type === 'commission_refund' && movement.reconciliation_status !== 'reconciled') {
            const totals = await client.query(
              `SELECT
                 COALESCE(sum(amount) FILTER (WHERE movement_type='commission_receipt' AND reconciliation_status='reconciled'), 0)::numeric AS receipts,
                 COALESCE(sum(amount) FILTER (WHERE movement_type='commission_refund' AND reconciliation_status='reconciled'), 0)::numeric AS refunds,
                 COALESCE(sum(CASE
                   WHEN movement_type='agent_payout' THEN amount
                   WHEN reversal_of_id IS NOT NULL AND reconciliation_status='reconciled'
                     AND EXISTS (SELECT 1 FROM key_finance_movements original
                                 WHERE original.id=key_finance_movements.reversal_of_id
                                   AND original.movement_type='agent_payout')
                     THEN -amount
                   ELSE 0 END), 0)::numeric AS paid,
                 COALESCE(sum(amount) FILTER (WHERE movement_type='commission_receipt' AND reconciliation_status='reconciled'), 0)::numeric
                   - COALESCE(sum(amount) FILTER (WHERE movement_type='commission_refund' AND reconciliation_status='reconciled'), 0)::numeric
                   - $3::numeric AS net_after_refund
               FROM key_finance_movements
               WHERE deal_id=$1 AND currency=$2`,
              [movement.deal_id, movement.currency, movement.amount]
            );
            const allocationRate = allocationResult.rows[0]?.rate_percent ?? '100';
            const guard = await client.query(
              `SELECT $1::numeric >= 0 AS nonnegative,
                      ($1::numeric * $2::numeric / 100) >= $3::numeric AS covers_paid`,
              [totals.rows[0].net_after_refund, allocationRate, totals.rows[0].paid]
            );
            if (!guard.rows[0].nonnegative || !guard.rows[0].covers_paid) {
              throw invalid('commission_refund_exceeds_received_or_agent_earned');
            }
          }
        }
        await authorize(authorizeReconcileMovement, {
          actor: { id: actor.id, role: actor.role },
          movement: { id: movement.id, movementType: movement.movement_type, direction: movement.direction, amount: String(movement.amount), currency: movement.currency, dealId: movement.deal_id, expenseId: movement.expense_id, agentId: movement.agent_id, reconciliationStatus: movement.reconciliation_status }
        });
        if (movement.reconciliation_status === 'reconciled') {
          if (movement.evidence_ref !== evidenceRef) throw conflict();
          return { duplicate: true, movementId: movement.id };
        }
        if (movement.movement_type === 'commission_receipt' && movement.deal_id) {
          const basisResult = await client.query(
            `SELECT b.id, b.expected_commission_confirmed,
                    EXISTS(
                      SELECT 1
                      FROM key_finance_commission_basis_evidence e
                      JOIN key_crm_attachments attachment ON attachment.id=e.attachment_id
                      WHERE e.commission_basis_id=b.id
                        AND NOT EXISTS (
                          SELECT 1 FROM key_finance_commission_basis_evidence_revocations revoked
                          WHERE revoked.commission_basis_id=e.commission_basis_id
                            AND revoked.attachment_id=e.attachment_id
                        )
                        AND attachment.parent_type='deal' AND attachment.parent_id=b.deal_id
                        AND attachment.state='available' AND attachment.scan_result='clean'
                        AND attachment.sha256_hex IS NOT NULL AND attachment.scanned_at IS NOT NULL
                    ) AS has_valid_evidence
             FROM key_finance_commission_bases b
             WHERE b.deal_id=$1
             FOR SHARE OF b`,
            [movement.deal_id]
          );
          const basis = basisResult.rows[0];
          if (!basis || basis.expected_commission_confirmed !== true || basis.has_valid_evidence !== true) {
            throw invalid('commission_basis_evidence_not_valid');
          }
        }
        const updated = await client.query(
          `UPDATE key_finance_movements
           SET reconciliation_status='reconciled', evidence_ref=$2,
               reconciled_by=$3, reconciled_at=now(),
               reconciliation_request_id=$4, version=version+1
           WHERE id=$1 AND reconciliation_status='unreconciled'
           RETURNING id`,
          [movementId, evidenceRef, actorId, requestId]
        );
        if (!updated.rowCount) throw conflict();
        return { duplicate: false, movementId: updated.rows[0].id };
      });
    }
  });
}
