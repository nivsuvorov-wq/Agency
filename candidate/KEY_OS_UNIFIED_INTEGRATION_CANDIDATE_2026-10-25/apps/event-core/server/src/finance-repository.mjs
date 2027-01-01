const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DECIMAL = /^(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,6})?$/;
const CURRENCY = /^[A-Z]{3}$/;
const SAFE_FINANCE_REFERENCE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;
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
  // Monetary values must cross the API boundary as decimal strings.
  // Accepting JS Number here can persist an already-rounded IEEE-754 value.
  if (typeof value !== 'string' || !DECIMAL.test(value) ||
      /^0(?:\.0{1,6})?$/.test(value)) throw invalid(field);
  return value;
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
function payloadEqual(actual, expected) {
  return Object.entries(expected).every(([key, value]) => {
    const current = actual[key] ?? null;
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
  // key_deals is immutable under the runtime role; do not require UPDATE privilege just to read it.
export function createFinanceRepository(pool, {
  authorizeRecordCommissionBasis,
  verifyCommissionBasisEvidence,
  authorizeRecordExpense,
  authorizeRecordMovement,
  authorizeReconcileMovement
} = {}) {
  if (!pool || typeof pool.connect !== 'function') {
    throw new TypeError('transaction_capable_pool_required');
  }
  for (const policy of [
    authorizeRecordCommissionBasis, verifyCommissionBasisEvidence,
    authorizeRecordExpense, authorizeRecordMovement, authorizeReconcileMovement
  ]) {
    if (typeof policy !== 'function') throw new TypeError('explicit_finance_policy_required');
  }

  return Object.freeze({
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
      if (!Array.isArray(evidenceRefs) || evidenceRefs.length > 20 ||
          evidenceRefs.some(x => typeof x !== 'string' || !x.trim() || x.trim().length > 300)) {
        throw invalid('evidence_refs');
      }
      const evidence = [...new Set(evidenceRefs.map(x => x.trim()))];
      if (confirmed) throw Object.assign(new Error('commission_basis_requires_clean_attachment'), {
        code: 'KEY_FINANCE_COMMISSION_BASIS_EVIDENCE_ATTACHMENT_REQUIRED', status: 409
      });
      const partnerRef = optionalText(command.partnerRef, 'partner_ref', 200);
      const termsRef = optionalText(command.partnerTermsVersionRef, 'partner_terms_version_ref', 80);
      if (termsRef && !SAFE_FINANCE_REFERENCE.test(termsRef)) throw invalid('partner_terms_version_ref');
      const dduDate = command.dduDate == null ? null : date(command.dduDate, 'ddu_date');
      const actDate = command.actDate == null ? null : date(command.actDate, 'act_date');

      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, idempotencyKey, 'finance-commission-basis');
        const actor = await lockActor(client, actorId);
        const dealResult = await client.query(
          'SELECT id, lead_id, booking_agent_id FROM key_deals WHERE id=$1',
          [dealId]
        );
        const deal = dealResult.rows[0];
        if (!deal) throw invalid('deal_id');
        const signedContract = await client.query(
          `SELECT signed.actor_role, signed.signed_at, current.to_status AS current_status
           FROM (
             SELECT actor.role AS actor_role, lifecycle.signed_at
             FROM key_deal_lifecycle_events lifecycle
             JOIN key_users actor ON actor.id = lifecycle.actor_id
             WHERE lifecycle.deal_id=$1 AND lifecycle.to_status='contract_signed'
             ORDER BY lifecycle.sequence_no DESC LIMIT 1
           ) signed
           CROSS JOIN LATERAL (
             SELECT to_status FROM key_deal_lifecycle_events
             WHERE deal_id=$1 ORDER BY sequence_no DESC LIMIT 1
           ) current`,
          [dealId]
        );
        if (!signedContract.rows[0] || signedContract.rows[0].actor_role !== 'manager' ||
            signedContract.rows[0].signed_at == null || signedContract.rows[0].current_status === 'cancelled') {
          throw Object.assign(new Error('signed_contract_required'), {
            code: 'KEY_FINANCE_DEAL_NOT_SIGNED', status: 409
          });
        }
        await authorize(authorizeRecordCommissionBasis, { actor: { id: actor.id, role: actor.role }, deal: { id: deal.id, leadId: deal.lead_id, bookingAgentId: deal.booking_agent_id }, dealType });
        const prior = await client.query(
          `SELECT id, deal_id, deal_type, currency, expected_commission, expected_commission_confirmed,\n                  evidence_refs, partner_ref, partner_terms_version_ref, ddu_date, act_date\n           FROM key_finance_commission_bases WHERE created_by=$1 AND idempotency_key=$2`,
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
        return { duplicate: false, commissionBasisId: inserted.rows[0].id, dealId: inserted.rows[0].deal_id };
      });
    },

    async confirmCommissionBasis(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const dealId = uuid(command.dealId, 'deal_id');
      const commissionBasisId = uuid(command.commissionBasisId, 'commission_basis_id');
      const attachmentId = uuid(command.attachmentId, 'attachment_id');
      const idempotencyKey = text(command.idempotencyKey, 'idempotency_key', 200);
      const evidenceRef = 'attachment:' + attachmentId;

      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, idempotencyKey, 'finance-commission-basis-confirm');
        const actor = await lockActor(client, actorId);
        const dealResult = await client.query(
          'SELECT id, lead_id, booking_agent_id FROM key_deals WHERE id=$1',
          [dealId]
        );
        const deal = dealResult.rows[0];
        if (!deal) throw invalid('deal_id');
        await authorize(authorizeRecordCommissionBasis, {
          actor: { id: actor.id, role: actor.role },
          deal: { id: deal.id, leadId: deal.lead_id, bookingAgentId: deal.booking_agent_id },
          dealType: null
        });
        const basisResult = await client.query(
          `SELECT id, deal_id, expected_commission, expected_commission_confirmed,
                  evidence_refs, partner_terms_version_ref, version, last_request_id
           FROM key_finance_commission_bases
           WHERE id=$1 AND deal_id=$2 FOR UPDATE`,
          [commissionBasisId, dealId]
        );
        const basis = basisResult.rows[0];
        if (!basis) throw invalid('commission_basis_id');
        if (basis.expected_commission == null || !SAFE_FINANCE_REFERENCE.test(basis.partner_terms_version_ref || '')) {
          throw Object.assign(new Error('commission_basis_terms_and_amount_required'), {
            code: 'KEY_FINANCE_COMMISSION_BASIS_TERMS_REQUIRED', status: 409
          });
        }
        const candidateBasis = {
          ...basis,
          expected_commission_confirmed: true,
          evidence_refs: [evidenceRef]
        };
        let evidenceVerified = false;
        try {
          evidenceVerified = (await verifyCommissionBasisEvidence({
            client, basis: candidateBasis,
            deal: { id: deal.id, leadId: deal.lead_id, bookingAgentId: deal.booking_agent_id }
          })) === true;
        } catch { evidenceVerified = false; }
        if (!evidenceVerified) {
          throw Object.assign(new Error('commission_basis_evidence_attachment_required'), {
            code: 'KEY_FINANCE_COMMISSION_BASIS_EVIDENCE_ATTACHMENT_REQUIRED', status: 409
          });
        }
        const alreadySame = basis.expected_commission_confirmed === true &&
          Array.isArray(basis.evidence_refs) && basis.evidence_refs.length === 1 &&
          basis.evidence_refs[0] === evidenceRef;
        if (alreadySame) return { duplicate: true, commissionBasisId, dealId };
        if (basis.last_request_id === idempotencyKey) throw conflict();
        const updated = await client.query(
          `UPDATE key_finance_commission_bases
           SET expected_commission_confirmed=true, evidence_refs=$2::text[],
               updated_by=$3, version=version+1,
               last_change_reason='manager_attachment_evidence_confirmed',
               last_request_id=$4
           WHERE id=$1 AND deal_id=$5 AND version=$6
           RETURNING id, deal_id, version, evidence_refs`,
          [commissionBasisId, [evidenceRef], actorId, idempotencyKey, dealId, basis.version]
        );
        if (!updated.rowCount) throw conflict();
        return { duplicate: false, commissionBasisId: updated.rows[0].id, dealId: updated.rows[0].deal_id };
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
          const result = await client.query('SELECT id, lead_id FROM key_deals WHERE id=$1', [dealId]);
          deal = result.rows[0];
          if (!deal) throw invalid('deal_id');
        }
        await authorize(authorizeRecordExpense, { actor: { id: actor.id, role: actor.role }, deal: deal ? { id: deal.id, leadId: deal.lead_id } : null, costClass, status });
        const prior = await client.query(
          'SELECT id,amount,currency,category,status,cost_type,cost_class,deal_id,planned_date,incurred_date,due_date,counterparty_ref,description,evidence_ref FROM key_finance_expenses WHERE created_by=$1 AND idempotency_key=$2',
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

    async recordMovement(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const idempotencyKey = text(command.idempotencyKey, 'idempotency_key', 200);
      const movementDate = date(command.movementDate, 'movement_date');
      const movementType = command.movementType;
      if (!MOVEMENT_TYPES.has(movementType)) throw invalid('movement_type');
      const direction = directionFor(movementType, command.direction);
      const amount = money(command.amount);
      const moneyCurrency = currency(command.currency);
      const dealId = command.dealId == null ? null : uuid(command.dealId, 'deal_id');
      const expenseId = command.expenseId == null ? null : uuid(command.expenseId, 'expense_id');
      const agentId = command.agentId == null ? null : uuid(command.agentId, 'agent_id');
      const compensationMonth = command.compensationMonth == null ? null : date(command.compensationMonth, 'compensation_month');
      if (movementType === 'agent_payout') {
        if (!agentId || !compensationMonth || !compensationMonth.endsWith('-01')) throw invalid('agent_payout_fields');
      } else if (compensationMonth) throw invalid('compensation_month');
      const transferGroupId = command.transferGroupId == null ? null : uuid(command.transferGroupId, 'transfer_group_id');
      if ((movementType === 'internal_transfer') !== Boolean(transferGroupId)) throw invalid('transfer_group_id');
      const reversalOfId = command.reversalOfId == null ? null : uuid(command.reversalOfId, 'reversal_of_id');
      const counterpartyRef = optionalText(command.counterpartyRef, 'counterparty_ref', 200);
      const purpose = command.purpose == null ? '' : (typeof command.purpose === 'string' && command.purpose.length <= 2000 ? command.purpose : (() => { throw invalid('purpose'); })());
      const accountRef = optionalText(command.accountRef, 'account_ref', 200);
      if (movementType === 'expense_payment' && !expenseId) throw invalid('expense_id');
      if (movementType === 'commission_receipt' && !dealId) throw invalid('deal_id');

      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, idempotencyKey, 'finance-movement');
        const actor = await lockActor(client, actorId);
        let deal = null, expense = null, agent = null;
        if (dealId) {
          const result = await client.query('SELECT id, lead_id, booking_agent_id FROM key_deals WHERE id=$1', [dealId]);
          deal = result.rows[0];
          if (!deal) throw invalid('deal_id');
        }
        if (movementType === 'commission_receipt') {
          const basisResult = await client.query(
            `SELECT id, expected_commission_confirmed, evidence_refs, partner_terms_version_ref
             FROM key_finance_commission_bases WHERE deal_id=$1 FOR SHARE`,
            [dealId]
          );
          const basis = basisResult.rows[0];
          if (!basis || basis.expected_commission_confirmed !== true ||
              !Array.isArray(basis.evidence_refs) ||
              !basis.evidence_refs.some(ref => typeof ref === 'string' && SAFE_FINANCE_REFERENCE.test(ref)) ||
              !SAFE_FINANCE_REFERENCE.test(basis.partner_terms_version_ref || '')) {
            throw Object.assign(new Error('commission_basis_not_confirmed'), {
              code: 'KEY_FINANCE_COMMISSION_BASIS_NOT_CONFIRMED', status: 409
            });
          }
          let evidenceVerified = false;
          try {
            evidenceVerified = (await verifyCommissionBasisEvidence({
              client, basis,
              deal: { id: deal.id, leadId: deal.lead_id, bookingAgentId: deal.booking_agent_id }
            })) === true;
          } catch { evidenceVerified = false; }
          if (!evidenceVerified) {
            throw Object.assign(new Error('commission_basis_evidence_attachment_required'), {
              code: 'KEY_FINANCE_COMMISSION_BASIS_EVIDENCE_ATTACHMENT_REQUIRED', status: 409
            });
          }
        }
        if (expenseId) {
          const result = await client.query('SELECT id, deal_id, currency, amount FROM key_finance_expenses WHERE id=$1', [expenseId]);
          expense = result.rows[0];
          if (!expense) throw invalid('expense_id');
          if (expense.currency !== moneyCurrency) throw invalid('expense_currency');
          if (dealId && expense.deal_id !== dealId) throw invalid('expense_deal_mismatch');
        }
        if (agentId) {
          const result = await client.query('SELECT id, role, active FROM key_users WHERE id=$1 FOR SHARE', [agentId]);
          agent = result.rows[0];
          if (!agent || agent.active !== true || agent.role !== 'agent') throw invalid('agent_id');
        }
        if (reversalOfId) {
          const result = await client.query('SELECT id, movement_type, direction, amount, currency, deal_id, expense_id FROM key_finance_movements WHERE id=$1', [reversalOfId]);
          if (!result.rows[0]) throw invalid('reversal_of_id');
        }
        await authorize(authorizeRecordMovement, {
          actor: { id: actor.id, role: actor.role },
          deal: deal ? { id: deal.id, leadId: deal.lead_id } : null,
          expense: expense ? { id: expense.id, dealId: expense.deal_id, currency: expense.currency } : null,
          agent: agent ? { id: agent.id } : null,
          movementType, direction
        });
        const prior = await client.query(
          'SELECT id,movement_date,movement_type,direction,amount,currency,deal_id,expense_id,agent_id,compensation_month,transfer_group_id,reversal_of_id,counterparty_ref,purpose,account_ref FROM key_finance_movements WHERE created_by=$1 AND idempotency_key=$2',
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

    async reconcileMovement(command = {}) {
      const actorId = uuid(command.actorId, 'actor_id');
      const movementId = uuid(command.movementId, 'movement_id');
      const expectedDealId = command.dealId == null ? null : uuid(command.dealId, 'deal_id');
      const evidenceRef = text(command.evidenceRef, 'evidence_ref', 300);
      const requestId = text(command.requestId, 'request_id', 200);

      return withTransaction(pool, async client => {
        await lockCommand(client, actorId, requestId, 'finance-movement-reconcile');
        const actor = await lockActor(client, actorId);
        const result = await client.query(
          'SELECT id,movement_type,direction,amount,currency,deal_id,expense_id,agent_id,reconciliation_status,evidence_ref,version FROM key_finance_movements WHERE id=$1 FOR UPDATE',
          [movementId]
        );
        const movement = result.rows[0];
        if (!movement || (expectedDealId && movement.deal_id !== expectedDealId)) throw invalid('movement_id');
        await authorize(authorizeReconcileMovement, {
          actor: { id: actor.id, role: actor.role },
          movement: { id: movement.id, movementType: movement.movement_type, direction: movement.direction, amount: String(movement.amount), currency: movement.currency, dealId: movement.deal_id, expenseId: movement.expense_id, agentId: movement.agent_id, reconciliationStatus: movement.reconciliation_status }
        });
        if (movement.reconciliation_status === 'reconciled') {
          if (movement.evidence_ref !== evidenceRef) throw conflict();
          return { duplicate: true, movementId: movement.id };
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