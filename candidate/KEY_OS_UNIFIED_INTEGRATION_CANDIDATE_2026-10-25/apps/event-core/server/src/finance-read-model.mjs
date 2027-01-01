const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const invalid = (field) => Object.assign(new Error('invalid_' + field), {
  code: 'KEY_FINANCE_VALIDATION_ERROR'
});
const forbidden = () => Object.assign(new Error('finance_read_forbidden'), {
  code: 'KEY_FINANCE_PERMISSION_DENIED',
  status: 403
});
function uuid(value, field) {
  if (typeof value !== 'string' || !UUID.test(value)) throw invalid(field);
  return value.toLowerCase();
}
function isoDate(value, field) {
  if (value == null) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw invalid(field);
  const parsed = new Date(value + 'T00:00:00.000Z');
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw invalid(field);
  return value;
}
function page(value, fallback, max) {
  const n = value == null ? fallback : value;
  if (!Number.isSafeInteger(n) || n < 0 || n > max) throw invalid('pagination');
  return n;
}
async function authorize(policy, context) {
  let allowed = false;
  try { allowed = (await policy(Object.freeze(context))) === true; } catch { allowed = false; }
  if (!allowed) throw forbidden();
}
async function withReadSnapshot(pool, work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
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
async function activeActor(client, actorId) {
  const result = await client.query(
    'SELECT id, role, active FROM key_users WHERE id=$1',
    [actorId]
  );
  const actor = result.rows[0];
  if (!actor || actor.active !== true) throw forbidden();
  return actor;
}

/**
 * Read-only Finance queries over the canonical Event Core Finance tables.
 * All access is scoped by an injected host authorization policy; this module
 * does not define role visibility or mount routes.
 */
export function createFinanceReadModel(pool, {
  authorizeReadFinance,
  authorizeReadDealFinance
} = {}) {
  if (!pool || typeof pool.connect !== 'function') {
    throw new TypeError('transaction_capable_pool_required');
  }
  if (typeof authorizeReadFinance !== 'function' ||
      typeof authorizeReadDealFinance !== 'function') {
    throw new TypeError('explicit_finance_read_policies_required');
  }

  return Object.freeze({
    async getOverview(query = {}) {
      const actorId = uuid(query.actorId, 'actor_id');
      const fromDate = isoDate(query.fromDate, 'from_date');
      const toDate = isoDate(query.toDate, 'to_date');
      if (fromDate && toDate && fromDate > toDate) throw invalid('date_range');

      return withReadSnapshot(pool, async client => {
        const actor = await activeActor(client, actorId);
        await authorize(authorizeReadFinance, {
          actor: { id: actor.id, role: actor.role },
          fromDate, toDate
        });
        const movements = await client.query(
          `SELECT currency, direction, reconciliation_status,
                  count(*)::int AS movement_count, COALESCE(sum(amount), 0)::text AS amount_total
           FROM key_finance_movements
           WHERE ($1::date IS NULL OR movement_date >= $1)
             AND ($2::date IS NULL OR movement_date <= $2)
           GROUP BY currency, direction, reconciliation_status
           ORDER BY currency, direction, reconciliation_status`,
          [fromDate, toDate]
        );
        const evidence = commission.rows[0] ? await client.query([
          "SELECT count(*)::integer AS verified_evidence_count",
          "FROM key_finance_commission_basis_evidence e",
          "JOIN key_crm_attachments a ON a.id=e.attachment_id",
          "LEFT JOIN key_finance_commission_basis_evidence_revocations r",
          "  ON r.commission_basis_id=e.commission_basis_id AND r.attachment_id=e.attachment_id",
          "WHERE e.commission_basis_id=$1::uuid AND r.attachment_id IS NULL",
          "  AND a.parent_type='deal' AND a.parent_id=$2::uuid",
          "  AND a.state='available' AND a.scan_result='clean'",
          "  AND a.detected_media_type IS NOT NULL AND a.verified_at IS NOT NULL",
          "  AND a.sha256_hex ~ '^[0-9a-f]{64}
          `SELECT currency, status, cost_class,
                  count(*)::int AS expense_count, COALESCE(sum(amount), 0)::text AS amount_total
           FROM key_finance_expenses
           WHERE ($1::date IS NULL OR COALESCE(incurred_date, planned_date) >= $1)
             AND ($2::date IS NULL OR COALESCE(incurred_date, planned_date) <= $2)
           GROUP BY currency, status, cost_class
           ORDER BY currency, status, cost_class`,
          [fromDate, toDate]
        );
        const commissions = await client.query(
          `SELECT currency, expected_commission_confirmed AS confirmed,
                  count(*)::int AS basis_count,
                  COALESCE(sum(expected_commission), 0)::text AS expected_total
           FROM key_finance_commission_bases
           GROUP BY currency, expected_commission_confirmed
           ORDER BY currency, expected_commission_confirmed`
        );
        return Object.freeze({
          period: Object.freeze({ fromDate, toDate }),
          movements: movements.rows,
          expenses: expenses.rows,
          commissions: commissions.rows,
          limitations: Object.freeze([
            'No opening cash balances are recorded; this response is not a cash balance.',
            'Unreconciled movements are shown separately and must not be treated as verified bank cash.',
            'Expected commission is not cash received.',
            'Commission basis totals are a current all-deals snapshot, not filtered by the movement/expense date period.',
            'This is an operational management view, not statutory P&L, tax or accounting reporting.'
          ])
        });
      });
    },

    async getDealFinance(query = {}) {
      const actorId = uuid(query.actorId, 'actor_id');
      const dealId = uuid(query.dealId, 'deal_id');
      return withReadSnapshot(pool, async client => {
        const actor = await activeActor(client, actorId);
        const dealResult = await client.query(
          'SELECT id, lead_id, contact_id, booking_agent_id, booked_at FROM key_deals WHERE id=$1',
          [dealId]
        );
        const deal = dealResult.rows[0];
        if (!deal) throw invalid('deal_id');
        await authorize(authorizeReadDealFinance, {
          actor: { id: actor.id, role: actor.role },
          deal: { id: deal.id, leadId: deal.lead_id, contactId: deal.contact_id, bookingAgentId: deal.booking_agent_id }
        });
        const commission = await client.query(
          `SELECT id, deal_type, currency, expected_commission,
                  expected_commission_confirmed, evidence_refs, partner_ref,
                  partner_terms_version_ref, ddu_date, act_date, version, updated_at
           FROM key_finance_commission_bases WHERE deal_id=$1`,
          [dealId]
        );
        const expenses = await client.query(
          `SELECT id, status, amount, currency, category, incurred_date, planned_date,
                  due_date, cost_type, cost_class, evidence_ref, version, updated_at
           FROM key_finance_expenses WHERE deal_id=$1
           ORDER BY COALESCE(incurred_date, planned_date) DESC, id DESC`,
          [dealId]
        );
        const movements = await client.query(
          `SELECT id, movement_date, movement_type, direction, amount, currency,
                  expense_id, agent_id, compensation_month, transfer_group_id,
                  reversal_of_id, reconciliation_status, evidence_ref, version, created_at
           FROM key_finance_movements m WHERE m.deal_id=$1 OR m.expense_id IN (SELECT id FROM key_finance_expenses WHERE deal_id=$1)
           ORDER BY movement_date DESC, id DESC`,
          [dealId]
        );
        return Object.freeze({
          deal: Object.freeze({
            id: deal.id, leadId: deal.lead_id, contactId: deal.contact_id,
            bookingAgentId: deal.booking_agent_id, bookedAt: deal.booked_at
          }),
          commissionBasis: commission.rows[0] ? Object.freeze({ ...commission.rows[0], verified_evidence_count: Number(evidence.rows[0]?.verified_evidence_count || 0) }) : null,
          expenses: expenses.rows,
          movements: movements.rows
        });
      });
    },

    async listUnreconciledMovements(query = {}) {
      const actorId = uuid(query.actorId, 'actor_id');
      const limit = page(query.limit, 50, 100);
      const offset = page(query.offset, 0, 100000);
      return withReadSnapshot(pool, async client => {
        const actor = await activeActor(client, actorId);
        await authorize(authorizeReadFinance, {
          actor: { id: actor.id, role: actor.role },
          purpose: 'reconciliation_queue'
        });
        const result = await client.query(
          `SELECT id, movement_date, movement_type, direction, amount, currency,
                  deal_id, expense_id, agent_id, counterparty_ref, purpose, account_ref,
                  created_by, created_at
           FROM key_finance_movements
           WHERE reconciliation_status='unreconciled'
           ORDER BY movement_date ASC, id ASC
           LIMIT $1 OFFSET $2`,
          [limit, offset]
        );
        return Object.freeze({ items: result.rows, limit, offset });
      });
    }
  });
}
 AND a.scanned_at IS NOT NULL",
          "  AND a.review_status='approved' AND a.reviewed_by IS NOT NULL AND a.reviewed_at IS NOT NULL"
        ].join('\n'), [commission.rows[0].id, dealId]) : { rows: [{ verified_evidence_count: 0 }] };
        const expenses = await client.query(
          `SELECT currency, status, cost_class,
                  count(*)::int AS expense_count, COALESCE(sum(amount), 0)::text AS amount_total
           FROM key_finance_expenses
           WHERE ($1::date IS NULL OR COALESCE(incurred_date, planned_date) >= $1)
             AND ($2::date IS NULL OR COALESCE(incurred_date, planned_date) <= $2)
           GROUP BY currency, status, cost_class
           ORDER BY currency, status, cost_class`,
          [fromDate, toDate]
        );
        const commissions = await client.query(
          `SELECT currency, expected_commission_confirmed AS confirmed,
                  count(*)::int AS basis_count,
                  COALESCE(sum(expected_commission), 0)::text AS expected_total
           FROM key_finance_commission_bases
           GROUP BY currency, expected_commission_confirmed
           ORDER BY currency, expected_commission_confirmed`
        );
        return Object.freeze({
          period: Object.freeze({ fromDate, toDate }),
          movements: movements.rows,
          expenses: expenses.rows,
          commissions: commissions.rows,
          limitations: Object.freeze([
            'No opening cash balances are recorded; this response is not a cash balance.',
            'Unreconciled movements are shown separately and must not be treated as verified bank cash.',
            'Expected commission is not cash received.',
            'Commission basis totals are a current all-deals snapshot, not filtered by the movement/expense date period.',
            'This is an operational management view, not statutory P&L, tax or accounting reporting.'
          ])
        });
      });
    },

    async getDealFinance(query = {}) {
      const actorId = uuid(query.actorId, 'actor_id');
      const dealId = uuid(query.dealId, 'deal_id');
      return withReadSnapshot(pool, async client => {
        const actor = await activeActor(client, actorId);
        const dealResult = await client.query(
          'SELECT id, lead_id, contact_id, booking_agent_id, booked_at FROM key_deals WHERE id=$1',
          [dealId]
        );
        const deal = dealResult.rows[0];
        if (!deal) throw invalid('deal_id');
        await authorize(authorizeReadDealFinance, {
          actor: { id: actor.id, role: actor.role },
          deal: { id: deal.id, leadId: deal.lead_id, contactId: deal.contact_id, bookingAgentId: deal.booking_agent_id }
        });
        const commission = await client.query(
          `SELECT id, deal_type, currency, expected_commission,
                  expected_commission_confirmed, evidence_refs, partner_ref,
                  partner_terms_version_ref, ddu_date, act_date, version, updated_at
           FROM key_finance_commission_bases WHERE deal_id=$1`,
          [dealId]
        );
        const expenses = await client.query(
          `SELECT id, status, amount, currency, category, incurred_date, planned_date,
                  due_date, cost_type, cost_class, evidence_ref, version, updated_at
           FROM key_finance_expenses WHERE deal_id=$1
           ORDER BY COALESCE(incurred_date, planned_date) DESC, id DESC`,
          [dealId]
        );
        const movements = await client.query(
          `SELECT id, movement_date, movement_type, direction, amount, currency,
                  expense_id, agent_id, compensation_month, transfer_group_id,
                  reversal_of_id, reconciliation_status, evidence_ref, version, created_at
           FROM key_finance_movements m WHERE m.deal_id=$1 OR m.expense_id IN (SELECT id FROM key_finance_expenses WHERE deal_id=$1)
           ORDER BY movement_date DESC, id DESC`,
          [dealId]
        );
        return Object.freeze({
          deal: Object.freeze({
            id: deal.id, leadId: deal.lead_id, contactId: deal.contact_id,
            bookingAgentId: deal.booking_agent_id, bookedAt: deal.booked_at
          }),
          commissionBasis: commission.rows[0] ? Object.freeze({ ...commission.rows[0], verified_evidence_count: 0 }) : null,
          expenses: expenses.rows,
          movements: movements.rows
        });
      });
    },

    async listUnreconciledMovements(query = {}) {
      const actorId = uuid(query.actorId, 'actor_id');
      const limit = page(query.limit, 50, 100);
      const offset = page(query.offset, 0, 100000);
      return withReadSnapshot(pool, async client => {
        const actor = await activeActor(client, actorId);
        await authorize(authorizeReadFinance, {
          actor: { id: actor.id, role: actor.role },
          purpose: 'reconciliation_queue'
        });
        const result = await client.query(
          `SELECT id, movement_date, movement_type, direction, amount, currency,
                  deal_id, expense_id, agent_id, counterparty_ref, purpose, account_ref,
                  created_by, created_at
           FROM key_finance_movements
           WHERE reconciliation_status='unreconciled'
           ORDER BY movement_date ASC, id ASC
           LIMIT $1 OFFSET $2`,
          [limit, offset]
        );
        return Object.freeze({ items: result.rows, limit, offset });
      });
    }
  });
}
