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
           WHERE movement_type <> 'internal_transfer'
             AND ($1::date IS NULL OR movement_date >= $1)
             AND ($2::date IS NULL OR movement_date <= $2)
           GROUP BY currency, direction, reconciliation_status
           ORDER BY currency, direction, reconciliation_status`,
          [fromDate, toDate]
        );
        const internalTransfers = await client.query(
          `SELECT currency, reconciliation_status,
                  count(*)::int AS movement_leg_count,
                  COALESCE(sum(amount), 0)::text AS amount_total
           FROM key_finance_movements
           WHERE movement_type='internal_transfer'
             AND ($1::date IS NULL OR movement_date >= $1)
             AND ($2::date IS NULL OR movement_date <= $2)
           GROUP BY currency, reconciliation_status
           ORDER BY currency, reconciliation_status`,
          [fromDate, toDate]
        );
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
          `SELECT currency,
                  expected_commission_confirmed AS recorded_confirmed,
                  evidence_valid,
                  (expected_commission_confirmed AND evidence_valid) AS confirmed,
                  count(*)::int AS basis_count,
                  COALESCE(sum(expected_commission), 0)::text AS expected_total
           FROM (
             SELECT b.currency,b.expected_commission,b.expected_commission_confirmed,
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
                    ) AS evidence_valid
             FROM key_finance_commission_bases b
           ) basis
           GROUP BY currency, expected_commission_confirmed, evidence_valid
           ORDER BY currency, expected_commission_confirmed, evidence_valid`
        );
        return Object.freeze({
          period: Object.freeze({ fromDate, toDate }),
          movements: movements.rows,
          internalTransfers: internalTransfers.rows,
          expenses: expenses.rows,
          commissions: commissions.rows,
          limitations: Object.freeze([
            'No opening cash balances are recorded; this response is not a cash balance.',
            'Unreconciled movements are shown separately and must not be treated as verified bank cash.',
            'Internal transfers are reported separately and excluded from external inflow/outflow totals.',
            'Account attribution is shown in the separate account-balance view; overview movement totals are not per-account balances.',
            'Expected commission is not cash received.',
            'Commission basis totals are a current all-deals snapshot, not filtered by the movement/expense date period.',
            'This is an operational management view, not statutory P&L, tax or accounting reporting.'
          ])
        });
      });
    },

    async getCfoSnapshot(query = {}) {
      const actorId = uuid(query.actorId, 'actor_id');
      const fromDate = isoDate(query.fromDate, 'from_date');
      const toDate = isoDate(query.toDate, 'to_date');
      const asOfDate = isoDate(query.asOfDate, 'as_of_date');
      const currency = query.currency;
      if (!fromDate || !toDate || !asOfDate || fromDate > toDate || asOfDate < toDate) throw invalid('date_range');
      if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) throw invalid('currency');
      const maxRows = 20000;
      return withReadSnapshot(pool, async client => {
        const actor = await activeActor(client, actorId);
        await authorize(authorizeReadFinance, { actor: { id: actor.id, role: actor.role }, purpose: 'cfo_register_snapshot', fromDate, toDate, asOfDate, currency });
        const generated = await client.query(`SELECT to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS generated_at`);
        const agents = await client.query(
          `SELECT u.id AS agent_id, u.display_name, u.active, u.role AS current_role
           FROM key_users u
           WHERE u.role='agent'
              OR EXISTS (SELECT 1 FROM key_finance_agent_commission_allocations a WHERE a.agent_id=u.id)
              OR EXISTS (SELECT 1 FROM key_finance_movements m WHERE m.agent_id=u.id AND m.movement_type='agent_payout')
              OR EXISTS (SELECT 1 FROM key_deals d JOIN key_finance_commission_bases b ON b.deal_id=d.id WHERE d.booking_agent_id=u.id)
           ORDER BY u.display_name NULLS LAST, u.id LIMIT $1`, [maxRows + 1]);
        const deals = await client.query(
          `SELECT d.id AS deal_id, COALESCE(a.agent_id,d.booking_agent_id) AS agent_id,
                  b.deal_type, b.currency, b.expected_commission::float8 AS expected_commission,
                  (b.expected_commission_confirmed AND COALESCE(ev.evidence_valid,false)) AS expected_commission_confirmed,
                  COALESCE(b.evidence_refs, ARRAY[]::text[]) AS evidence_refs,
                  d.booked_at::date AS booking_date, b.ddu_date, b.act_date
           FROM key_deals d
           LEFT JOIN key_finance_commission_bases b ON b.deal_id=d.id
           LEFT JOIN key_finance_agent_commission_allocations a ON a.deal_id=d.id
           LEFT JOIN LATERAL (
             SELECT EXISTS(
               SELECT 1 FROM key_finance_commission_basis_evidence e
               JOIN key_crm_attachments attachment ON attachment.id=e.attachment_id
               WHERE e.commission_basis_id=b.id
                 AND NOT EXISTS (SELECT 1 FROM key_finance_commission_basis_evidence_revocations revoked
                   WHERE revoked.commission_basis_id=e.commission_basis_id AND revoked.attachment_id=e.attachment_id)
                 AND attachment.parent_type='deal' AND attachment.parent_id=d.id
                 AND attachment.state='available' AND attachment.scan_result='clean'
                 AND attachment.sha256_hex IS NOT NULL AND attachment.scanned_at IS NOT NULL
             ) AS evidence_valid
           ) ev ON true
           ORDER BY d.booked_at, d.id LIMIT $1`, [maxRows + 1]);
        const movements = await client.query(
          `SELECT id AS movement_id, movement_date AS date, movement_type AS type, amount::float8 AS amount,
                  currency, deal_id, expense_id, agent_id,
                  CASE WHEN compensation_month IS NULL THEN NULL ELSE to_char(compensation_month,'YYYY-MM') END AS compensation_month,
                  counterparty_ref AS counterparty, purpose, account_ref, evidence_ref, reconciliation_status, reconciled_by
           FROM key_finance_movements ORDER BY movement_date, id LIMIT $1`, [maxRows + 1]);
        const expenses = await client.query(
          `SELECT id AS expense_id, status, amount::float8 AS amount, currency, category, incurred_date, planned_date,
                  due_date, cost_type, cost_class, deal_id, counterparty_ref AS counterparty,
                  description, approved_by, evidence_ref
           FROM key_finance_expenses ORDER BY COALESCE(incurred_date,planned_date), id LIMIT $1`, [maxRows + 1]);
        if ([agents.rows,deals.rows,movements.rows,expenses.rows].some(rows => rows.length > maxRows)) return Object.freeze({ tooLarge: true, maxRows });
        return Object.freeze({ tooLarge: false, snapshot: Object.freeze({
          schema_version: 1, generated_at: generated.rows[0].generated_at, from: fromDate, to: toDate,
          as_of: asOfDate, currency, opening_balance: null,
          registers: Object.freeze({ agents: agents.rows, deals: deals.rows, movements: movements.rows, expenses: expenses.rows })
        }) });
      });
    },

    async listAgents(query = {}) {
      const actorId = uuid(query.actorId, 'actor_id');
      const limit = page(query.limit, 100, 200);
      const offset = page(query.offset, 0, 100000);
      return withReadSnapshot(pool, async client => {
        const actor = await activeActor(client, actorId);
        await authorize(authorizeReadFinance, {
          actor: { id: actor.id, role: actor.role },
          purpose: 'finance_agent_directory'
        });
        // Keep historical payees visible even after their current role changes:
        // the canonical identity remains key_users.id and historical finance
        // references are retained through allocations and payout movements.
        const result = await client.query(
          `SELECT u.id AS agent_id, u.display_name, u.active,
                  u.role AS current_role
           FROM key_users u
           WHERE u.role='agent'
              OR EXISTS (
                SELECT 1 FROM key_finance_agent_commission_allocations a
                WHERE a.agent_id=u.id
              )
              OR EXISTS (
                SELECT 1 FROM key_finance_movements m
                WHERE m.agent_id=u.id AND m.movement_type='agent_payout'
              )
              OR EXISTS (SELECT 1 FROM key_deals d JOIN key_finance_commission_bases b ON b.deal_id=d.id WHERE d.booking_agent_id=u.id)
           ORDER BY u.display_name NULLS LAST, u.id
           LIMIT $1 OFFSET $2`,
          [limit + 1, offset]
        );
        return Object.freeze({
          items: result.rows.slice(0, limit),
          limit, offset, hasMore: result.rows.length > limit
        });
      });
    },

    async listDeals(query = {}) {
      const actorId = uuid(query.actorId, 'actor_id');
      const limit = page(query.limit, 100, 200);
      const offset = page(query.offset, 0, 100000);
      return withReadSnapshot(pool, async client => {
        const actor = await activeActor(client, actorId);
        await authorize(authorizeReadFinance, {
          actor: { id: actor.id, role: actor.role },
          purpose: 'finance_deal_picker'
        });
        const result = await client.query(
          `SELECT d.id AS deal_id, d.lead_id, d.booked_at, d.booking_agent_id,
                  c.name AS contact_name, u.display_name AS booking_agent_name,
                  (b.id IS NOT NULL) AS has_commission_basis,
                  b.currency AS commission_currency,
                  b.expected_commission AS expected_commission,
                  b.expected_commission_confirmed AS commission_recorded_confirmed,
                  (b.expected_commission_confirmed AND EXISTS(
                    SELECT 1 FROM key_finance_commission_basis_evidence e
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
                  )) AS commission_confirmed,
                  EXISTS(
                    SELECT 1 FROM key_finance_commission_basis_evidence e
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
                  ) AS commission_evidence_valid
           FROM key_deals d
           JOIN key_leads l ON l.lead_id=d.lead_id
           JOIN key_contacts c ON c.id=d.contact_id
           JOIN key_users u ON u.id=d.booking_agent_id
           LEFT JOIN key_finance_commission_bases b ON b.deal_id=d.id
           ORDER BY d.booked_at DESC, d.id DESC
           LIMIT $1 OFFSET $2`,
          [limit + 1, offset]
        );
        return Object.freeze({ items: result.rows.slice(0, limit), limit, offset, hasMore: result.rows.length > limit });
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
          `SELECT b.id, b.deal_type, b.currency, b.expected_commission,
                  b.expected_commission_confirmed,
                  (b.expected_commission_confirmed AND EXISTS(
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
                  )) AS commission_confirmed,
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
                  ) AS evidence_valid,
                  b.evidence_refs, b.partner_ref, b.partner_terms_version_ref,
                  b.ddu_date, b.act_date, b.version, b.updated_at
           FROM key_finance_commission_bases b WHERE b.deal_id=$1`,
          [dealId]
        );
        const commissionEvidence = await client.query(
          `SELECT a.id AS attachment_id,a.original_filename,a.state,a.scan_result,
                  a.sha256_hex IS NOT NULL AS has_checksum,a.scanned_at,e.linked_by,e.created_at AS linked_at,
                  r.revoked_at,r.revoked_by,r.reason AS revocation_reason
           FROM key_finance_commission_basis_evidence e
           JOIN key_crm_attachments a ON a.id=e.attachment_id
           JOIN key_finance_commission_bases b ON b.id=e.commission_basis_id
           LEFT JOIN key_finance_commission_basis_evidence_revocations r
             ON r.commission_basis_id=e.commission_basis_id AND r.attachment_id=e.attachment_id
           WHERE b.deal_id=$1
           ORDER BY e.created_at,a.id`,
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
          commissionBasis: commission.rows[0] ?? null,
          commissionEvidence: commissionEvidence.rows,
          expenses: expenses.rows,
          movements: movements.rows
        });
      });
    },

    async listAgentCompensation(query = {}) {
      const actorId = uuid(query.actorId, 'actor_id');
      const limit = page(query.limit, 100, 200);
      const offset = page(query.offset, 0, 100000);
      return withReadSnapshot(pool, async client => {
        const actor = await activeActor(client, actorId);
        await authorize(authorizeReadFinance, {
          actor: { id: actor.id, role: actor.role },
          purpose: 'agent_compensation_register'
        });
        const result = await client.query(
          `SELECT d.id AS deal_id, d.booked_at, COALESCE(a.agent_id,d.booking_agent_id) AS agent_id,
                  u.display_name AS agent_name, c.name AS contact_name,
                  b.deal_type, b.currency AS commission_currency,
                  b.expected_commission, b.expected_commission_confirmed,
                  COALESCE(ev.evidence_valid,false) AS commission_evidence_valid,
                  a.id AS allocation_id, a.rate_percent::text AS rate_percent,
                  COALESCE(m.net_received, 0)::text AS net_received,
                  CASE WHEN a.id IS NULL THEN '0'
                    ELSE (COALESCE(m.net_received, 0) * a.rate_percent / 100)::text END AS earned,
                  COALESCE(m.paid_total, 0)::text AS paid_total,
                  CASE WHEN a.id IS NULL THEN '0'
                    ELSE GREATEST(COALESCE(m.paid_total, 0) -
                      (COALESCE(m.net_received, 0) * a.rate_percent / 100), 0)::text
                  END AS advance_amount,
                  CASE WHEN a.id IS NULL OR NOT COALESCE(ev.evidence_valid,false) THEN '0'
                    ELSE GREATEST(COALESCE(m.net_received, 0) * a.rate_percent / 100 - COALESCE(m.paid_total, 0), 0)::text END AS available
           FROM key_deals d
           LEFT JOIN key_finance_agent_commission_allocations a ON a.deal_id=d.id
           JOIN key_users u ON u.id=COALESCE(a.agent_id,d.booking_agent_id)
           JOIN key_contacts c ON c.id=d.contact_id
           LEFT JOIN key_finance_commission_bases b ON b.deal_id=d.id
           LEFT JOIN LATERAL (
             SELECT EXISTS(
               SELECT 1
               FROM key_finance_commission_basis_evidence e
               JOIN key_crm_attachments attachment ON attachment.id=e.attachment_id
               JOIN key_finance_commission_bases basis ON basis.id=e.commission_basis_id
               WHERE basis.deal_id=d.id AND basis.expected_commission_confirmed=true
                 AND NOT EXISTS (
                   SELECT 1 FROM key_finance_commission_basis_evidence_revocations revoked
                   WHERE revoked.commission_basis_id=e.commission_basis_id
                     AND revoked.attachment_id=e.attachment_id
                 )
                 AND attachment.parent_type='deal' AND attachment.parent_id=d.id
                 AND attachment.state='available' AND attachment.scan_result='clean'
                 AND attachment.sha256_hex IS NOT NULL AND attachment.scanned_at IS NOT NULL
             ) AS evidence_valid
           ) ev ON true
           LEFT JOIN LATERAL (
             SELECT
               COALESCE(sum(amount) FILTER (
                 WHERE movement_type='commission_receipt' AND reconciliation_status='reconciled'
               ), 0) AS net_received,
               COALESCE(sum(amount) FILTER (WHERE movement_type='agent_payout'), 0) AS paid_total
             FROM key_finance_movements
             WHERE deal_id=d.id AND currency=COALESCE(a.currency,b.currency)
           ) m ON true
           ORDER BY d.booked_at DESC, d.id DESC
           LIMIT $1 OFFSET $2`,
          [limit + 1, offset]
        );
        const payouts = await client.query(
          `SELECT m.id, m.deal_id, m.agent_id,
                  u.display_name AS agent_name, c.name AS contact_name,
                  m.movement_date, m.compensation_month,
                  m.movement_type, m.amount::text AS amount, m.currency,
                  m.counterparty_ref, m.reconciliation_status, m.evidence_ref
           FROM key_finance_movements m
           JOIN key_users u ON u.id=m.agent_id
           JOIN key_deals d ON d.id=m.deal_id
           JOIN key_contacts c ON c.id=d.contact_id
           WHERE m.movement_type='agent_payout'
           ORDER BY m.movement_date DESC, m.id DESC
           LIMIT $1 OFFSET $2`, [limit + 1, offset]);
        return Object.freeze({ items: result.rows.slice(0, limit), payouts: payouts.rows.slice(0, limit), limit, offset, hasMore: result.rows.length > limit, payoutsHasMore: payouts.rows.length > limit });
      });
    },

    async listAgentCompensationSummary(query = {}) {
      const actorId = uuid(query.actorId, 'actor_id');
      const fromDate = isoDate(query.fromDate, 'from_date');
      const toDate = isoDate(query.toDate, 'to_date');
      if (!fromDate || !toDate || fromDate > toDate ||
          new Date(toDate + 'T00:00:00Z') - new Date(fromDate + 'T00:00:00Z') > 366 * 86400000) {
        throw invalid('date_range');
      }
      return withReadSnapshot(pool, async client => {
        const actor = await activeActor(client, actorId);
        await authorize(authorizeReadFinance, {
          actor: { id: actor.id, role: actor.role },
          purpose: 'agent_compensation_monthly_summary',
          fromDate, toDate
        });
        const result = await client.query(
          `WITH earned_per_deal AS (
             SELECT a.agent_id, u.display_name AS agent_name, a.currency,
                    date_trunc('month',m.movement_date)::date AS month,
                    a.deal_id, a.rate_percent,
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
                        AND attachment.parent_type='deal' AND attachment.parent_id=d.id
                        AND attachment.state='available' AND attachment.scan_result='clean'
                        AND attachment.sha256_hex IS NOT NULL AND attachment.scanned_at IS NOT NULL
                    ) AS evidence_valid,
                    sum(m.amount) AS received
             FROM key_finance_movements m
             JOIN key_finance_agent_commission_allocations a ON a.deal_id=m.deal_id
             JOIN key_deals d ON d.id=m.deal_id
             JOIN key_users u ON u.id=a.agent_id
             JOIN key_finance_commission_bases b ON b.deal_id=d.id AND b.expected_commission_confirmed=true
             WHERE m.movement_type='commission_receipt'
               AND m.reconciliation_status='reconciled'
               AND m.currency=a.currency
               AND m.movement_date >= $1::date
               AND m.movement_date < ($2::date + interval '1 day')
             GROUP BY a.agent_id,u.display_name,a.currency,date_trunc('month',m.movement_date),a.deal_id,a.rate_percent,b.id,d.id
           ), earned AS (
             SELECT agent_id,agent_name,currency,month,
                    sum(received*rate_percent/100) AS earned,
                    sum(CASE WHEN evidence_valid THEN received*rate_percent/100 ELSE 0 END) AS payable_earned
             FROM earned_per_deal
             GROUP BY agent_id,agent_name,currency,month
           ), paid AS (
             SELECT m.agent_id, u.display_name AS agent_name, m.currency,
                    date_trunc('month',m.compensation_month)::date AS month,
                    sum(m.amount) AS paid_total,
                    sum(m.amount) FILTER (WHERE m.reconciliation_status='reconciled') AS reconciled_paid,
                    sum(m.amount) FILTER (WHERE m.reconciliation_status='unreconciled') AS pending_paid
             FROM key_finance_movements m
             JOIN key_users u ON u.id=m.agent_id
             WHERE m.movement_type='agent_payout'
               AND m.compensation_month >= date_trunc('month',$1::date)
               AND m.compensation_month < date_trunc('month',$2::date) + interval '1 month'
             GROUP BY m.agent_id,u.display_name,m.currency,date_trunc('month',m.compensation_month)
           ), combined AS (
             SELECT COALESCE(e.agent_id,p.agent_id) AS agent_id,
                    COALESCE(e.agent_name,p.agent_name) AS agent_name,
                    COALESCE(e.currency,p.currency) AS currency,
                    COALESCE(e.month,p.month) AS month,
                    COALESCE(e.earned,0)::numeric AS earned,
                    COALESCE(e.payable_earned,0)::numeric AS payable_earned,
                    COALESCE(p.paid_total,0)::numeric AS paid_total,
                    COALESCE(p.reconciled_paid,0)::numeric AS reconciled_paid,
                    COALESCE(p.pending_paid,0)::numeric AS pending_paid
             FROM earned e FULL OUTER JOIN paid p
               ON p.agent_id=e.agent_id AND p.currency=e.currency AND p.month=e.month
           ), cash_by_movement_month AS (
             SELECT m.agent_id, u.display_name AS agent_name, m.currency,
                    date_trunc('month',m.movement_date)::date AS month,
                    COALESCE(sum(m.amount) FILTER (
                      WHERE m.direction='outflow' AND m.reconciliation_status='reconciled'),0) AS cash_paid_out,
                    COALESCE(sum(m.amount) FILTER (
                      WHERE m.direction='outflow' AND m.reconciliation_status='unreconciled'),0) AS pending_cash_out
             FROM key_finance_movements m
             JOIN key_users u ON u.id=m.agent_id
             WHERE m.movement_type='agent_payout'
               AND m.movement_date >= $1::date
               AND m.movement_date < ($2::date + interval '1 day')
             GROUP BY m.agent_id,u.display_name,m.currency,date_trunc('month',m.movement_date)
           ), monthly AS (
             SELECT COALESCE(c.agent_id,cm.agent_id) AS agent_id,
                    COALESCE(c.agent_name,cm.agent_name) AS agent_name,
                    COALESCE(c.currency,cm.currency) AS currency,
                    COALESCE(c.month,cm.month) AS month,
                    COALESCE(c.earned,0)::numeric AS earned,
                    COALESCE(c.payable_earned,0)::numeric AS payable_earned,
                    COALESCE(c.paid_total,0)::numeric AS paid_total,
                    COALESCE(c.reconciled_paid,0)::numeric AS reconciled_paid,
                    COALESCE(c.pending_paid,0)::numeric AS pending_paid,
                    COALESCE(cm.cash_paid_out,0)::numeric AS cash_paid_out,
                    COALESCE(cm.pending_cash_out,0)::numeric AS pending_cash_out
             FROM combined c FULL OUTER JOIN cash_by_movement_month cm
               ON cm.agent_id=c.agent_id AND cm.currency=c.currency AND cm.month=c.month
           )
           SELECT agent_id,agent_name,currency,month,
                  earned::text AS earned,paid_total::text AS paid_total,
                  reconciled_paid::text AS reconciled_paid,pending_paid::text AS pending_paid,
                  cash_paid_out::text AS cash_paid_out,
                  pending_cash_out::text AS pending_cash_out,
                  (earned-paid_total)::text AS net_due,
                  GREATEST(payable_earned-paid_total,0)::text AS payable_due
           FROM monthly
           WHERE month >= date_trunc('month',$1::date)
             AND month < date_trunc('month',$2::date) + interval '1 month'
           ORDER BY month DESC,agent_name,currency`,
          [fromDate, toDate]
        );
        const totals = await client.query(
          `WITH per_deal AS (
             SELECT a.agent_id, a.currency, a.rate_percent,
                    EXISTS(
                      SELECT 1
                      FROM key_finance_commission_bases basis
                      JOIN key_finance_commission_basis_evidence e ON e.commission_basis_id=basis.id
                      JOIN key_crm_attachments attachment ON attachment.id=e.attachment_id
                      WHERE basis.deal_id=a.deal_id
                        AND basis.expected_commission_confirmed=true
                        AND NOT EXISTS (
                          SELECT 1 FROM key_finance_commission_basis_evidence_revocations revoked
                          WHERE revoked.commission_basis_id=e.commission_basis_id
                            AND revoked.attachment_id=e.attachment_id
                        )
                        AND attachment.parent_type='deal' AND attachment.parent_id=a.deal_id
                        AND attachment.state='available' AND attachment.scan_result='clean'
                        AND attachment.sha256_hex IS NOT NULL AND attachment.scanned_at IS NOT NULL
                    ) AS evidence_valid,
                    COALESCE(receipts.net_received,0) AS net_received,
                    COALESCE(payouts.paid_total,0) AS paid_total,
                    COALESCE(payouts.reconciled_paid,0) AS reconciled_paid,
                    COALESCE(payouts.pending_paid,0) AS pending_paid
             FROM key_finance_agent_commission_allocations a
             JOIN key_users u ON u.id=a.agent_id
             LEFT JOIN LATERAL (
               SELECT COALESCE(sum(m.amount),0) AS net_received
               FROM key_finance_movements m
               WHERE m.deal_id=a.deal_id AND m.currency=a.currency
                 AND m.movement_type='commission_receipt'
                 AND m.reconciliation_status='reconciled'
             ) receipts ON true
             LEFT JOIN LATERAL (
               SELECT COALESCE(sum(m.amount),0) AS paid_total,
                      COALESCE(sum(m.amount) FILTER (WHERE m.reconciliation_status='reconciled'),0) AS reconciled_paid,
                      COALESCE(sum(m.amount) FILTER (WHERE m.reconciliation_status='unreconciled'),0) AS pending_paid
               FROM key_finance_movements m
               WHERE m.deal_id=a.deal_id AND m.currency=a.currency
                 AND m.movement_type='agent_payout'
             ) payouts ON true
           )
           SELECT p.agent_id,u.display_name AS agent_name,p.currency,
                  sum(p.net_received*p.rate_percent/100)::text AS earned,
                  sum(p.paid_total)::text AS paid_total,
                  sum(p.reconciled_paid)::text AS reconciled_paid,
                  sum(p.pending_paid)::text AS pending_paid,
                  sum(CASE WHEN p.evidence_valid THEN p.net_received*p.rate_percent/100-p.paid_total ELSE 0 END)::text AS outstanding,
                  sum(CASE WHEN p.evidence_valid THEN GREATEST(p.net_received*p.rate_percent/100-p.paid_total,0) ELSE 0 END)::text AS payable_outstanding
           FROM per_deal p JOIN key_users u ON u.id=p.agent_id
           GROUP BY p.agent_id,u.display_name,p.currency
           ORDER BY u.display_name,p.currency`
        );
        const balancesByMonth = await client.query(
          `WITH calendar AS (
             SELECT month_start::date AS month,
                    LEAST((month_start + interval '1 month - 1 day')::date,$2::date) AS as_of_date,
                    ((LEAST((month_start + interval '1 month - 1 day')::date,$2::date) + 1)::timestamp AT TIME ZONE 'UTC') AS reconciliation_cutoff_exclusive
             FROM generate_series(
               date_trunc('month',$1::date),
               date_trunc('month',$2::date),
               interval '1 month'
             ) AS months(month_start)
           ), per_deal_month AS (
             SELECT a.agent_id,a.currency,a.rate_percent,cal.month,cal.as_of_date,
                    EXISTS(
                      SELECT 1
                      FROM key_finance_commission_bases basis
                      JOIN key_finance_commission_basis_evidence e ON e.commission_basis_id=basis.id
                      JOIN key_crm_attachments attachment ON attachment.id=e.attachment_id
                      WHERE basis.deal_id=a.deal_id
                        AND basis.expected_commission_confirmed=true
                        AND NOT EXISTS (
                          SELECT 1 FROM key_finance_commission_basis_evidence_revocations revoked
                          WHERE revoked.commission_basis_id=e.commission_basis_id
                            AND revoked.attachment_id=e.attachment_id
                        )
                        AND attachment.parent_type='deal' AND attachment.parent_id=a.deal_id
                        AND attachment.state='available' AND attachment.scan_result='clean'
                        AND attachment.sha256_hex IS NOT NULL AND attachment.scanned_at IS NOT NULL
                    ) AS evidence_valid,
                    COALESCE(receipts.net_received,0) AS net_received,
                    COALESCE(payouts.paid_total,0) AS paid_total,
                    COALESCE(payouts.reconciled_paid,0) AS reconciled_paid,
                    COALESCE(payouts.pending_paid,0) AS pending_paid
             FROM key_finance_agent_commission_allocations a
             JOIN key_users u ON u.id=a.agent_id
             CROSS JOIN calendar cal
             LEFT JOIN LATERAL (
               SELECT COALESCE(sum(m.amount),0) AS net_received
               FROM key_finance_movements m
               WHERE m.deal_id=a.deal_id AND m.currency=a.currency
                 AND m.movement_type='commission_receipt'
                 AND m.reconciliation_status='reconciled'
                 AND m.reconciled_at < cal.reconciliation_cutoff_exclusive
                 AND m.movement_date <= cal.as_of_date
             ) receipts ON true
             LEFT JOIN LATERAL (
               SELECT COALESCE(sum(m.amount),0) AS paid_total,
                      COALESCE(sum(m.amount) FILTER (WHERE m.reconciliation_status='reconciled' AND m.reconciled_at < cal.reconciliation_cutoff_exclusive),0) AS reconciled_paid,
                      COALESCE(sum(m.amount) FILTER (WHERE m.reconciliation_status='unreconciled' OR (m.reconciliation_status='reconciled' AND (m.reconciled_at IS NULL OR m.reconciled_at >= cal.reconciliation_cutoff_exclusive))),0) AS pending_paid
               FROM key_finance_movements m
               WHERE m.deal_id=a.deal_id AND m.currency=a.currency
                 AND m.movement_type='agent_payout'
                 AND m.movement_date <= cal.as_of_date
             ) payouts ON true
           )
           SELECT p.agent_id,u.display_name AS agent_name,p.currency,p.month,p.as_of_date,
                  sum(p.net_received*p.rate_percent/100)::text AS earned_to_date,
                  sum(CASE WHEN p.evidence_valid THEN p.net_received*p.rate_percent/100 ELSE 0 END)::text AS evidence_eligible_under_current_evidence_state,
                  sum(p.paid_total)::text AS registered_payouts_to_date,
                  sum(p.reconciled_paid)::text AS reconciled_payouts_to_date,
                  sum(p.pending_paid)::text AS pending_reconciliation_payouts_to_date,
                  (sum(p.net_received*p.rate_percent/100)-sum(p.reconciled_paid))::text AS recorded_history_difference,
                  GREATEST(sum(CASE WHEN p.evidence_valid THEN p.net_received*p.rate_percent/100 ELSE 0 END)-sum(p.paid_total),0)::text AS provisional_available_under_current_evidence_state,
                  'not_available'::text AS balance_status,
                  NULL::text AS outstanding_as_of
           FROM per_deal_month p JOIN key_users u ON u.id=p.agent_id
           GROUP BY p.agent_id,u.display_name,p.currency,p.month,p.as_of_date
           ORDER BY p.month DESC,u.display_name,p.currency`,
          [fromDate,toDate]
        );
        return Object.freeze({ items: result.rows, totals: totals.rows, balancesByMonth: balancesByMonth.rows, asOfDate: toDate, from: fromDate, to: toDate });
      });
    },

    async listExpenses(query = {}) {
      const actorId = uuid(query.actorId, 'actor_id');
      const limit = page(query.limit, 100, 200);
      const offset = page(query.offset, 0, 100000);
      const status = query.status == null ? null : query.status;
      if (status != null && !['planned', 'accrued', 'cancelled'].includes(status)) throw invalid('status');
      return withReadSnapshot(pool, async client => {
        const actor = await activeActor(client, actorId);
        await authorize(authorizeReadFinance, {
          actor: { id: actor.id, role: actor.role },
          purpose: 'expense_register'
        });
        const result = await client.query(
          `SELECT e.id, e.status, e.amount::text AS amount, e.currency, e.category,
                  e.incurred_date, e.planned_date, e.due_date, e.cost_type, e.cost_class,
                  e.deal_id, e.counterparty_ref, e.description, e.evidence_ref,
                  e.created_at, e.updated_at,
                  COALESCE(p.registered_paid_total, 0)::text AS paid_total,
                  COALESCE(p.confirmed_paid_total, 0)::text AS reconciled_paid_total,
                  GREATEST(COALESCE(p.registered_paid_total, 0) - COALESCE(p.confirmed_paid_total, 0), 0)::text AS pending_payment_total,
                  GREATEST(e.amount - COALESCE(p.registered_paid_total, 0), 0)::text AS outstanding
           FROM key_finance_expenses e
           LEFT JOIN LATERAL (
             SELECT COALESCE(sum(m.amount),0) AS registered_paid_total,
                    COALESCE(sum(m.amount) FILTER (WHERE m.reconciliation_status='reconciled'),0) AS confirmed_paid_total
             FROM key_finance_movements m
             WHERE m.expense_id=e.id AND m.movement_type='expense_payment' AND m.direction='outflow'
           ) p ON true
           WHERE ($1::text IS NULL OR e.status=$1)
           ORDER BY COALESCE(e.due_date, e.incurred_date, e.planned_date) DESC, e.created_at DESC
           LIMIT $2 OFFSET $3`,
          [status, limit + 1, offset]
        );
        return Object.freeze({ items: result.rows.slice(0, limit), limit, offset, hasMore: result.rows.length > limit });
      });
    },

    async getAccountBalances(query = {}) {
      const actorId = uuid(query.actorId, 'actor_id');
      const asOfDate = isoDate(query.asOfDate, 'as_of_date') ?? new Date().toISOString().slice(0, 10);
      return withReadSnapshot(pool, async client => {
        const actor = await activeActor(client, actorId);
        await authorize(authorizeReadFinance, { actor: { id: actor.id, role: actor.role }, purpose: 'account_balances', asOfDate });
        const accounts = await client.query(
          `SELECT a.id, a.account_ref, a.display_name, a.currency,
                  a.opening_balance::text AS opening_balance, a.opening_balance_date,
                  a.opening_balance_evidence_ref,
                  COALESCE(sum(CASE WHEN m.reconciliation_status='reconciled'
                    AND (m.movement_type <> 'internal_transfer' OR COALESCE(t.reconciled_count,0)=2)
                    THEN CASE WHEN m.direction='inflow' THEN m.amount ELSE -m.amount END ELSE 0 END),0)::text AS reconciled_net_movement,
                  (a.opening_balance + COALESCE(sum(CASE WHEN m.reconciliation_status='reconciled'
                    AND (m.movement_type <> 'internal_transfer' OR COALESCE(t.reconciled_count,0)=2)
                    THEN CASE WHEN m.direction='inflow' THEN m.amount ELSE -m.amount END ELSE 0 END),0))::text AS confirmed_balance,
                  COALESCE(sum(CASE WHEN m.direction='inflow' AND (
                    (m.movement_type='internal_transfer' AND COALESCE(t.reconciled_count,0)<2) OR
                    (m.movement_type<>'internal_transfer' AND m.reconciliation_status='unreconciled')
                  ) THEN m.amount ELSE 0 END),0)::text AS pending_inflow,
                  COALESCE(sum(CASE WHEN m.direction='outflow' AND (
                    (m.movement_type='internal_transfer' AND COALESCE(t.reconciled_count,0)<2) OR
                    (m.movement_type<>'internal_transfer' AND m.reconciliation_status='unreconciled')
                  ) THEN m.amount ELSE 0 END),0)::text AS pending_outflow,
                  count(m.id)::int AS movement_count
           FROM key_finance_accounts a
           LEFT JOIN key_finance_movements m ON m.account_ref=a.account_ref AND m.currency=a.currency
             AND m.movement_date >= a.opening_balance_date
             AND ($1::date IS NULL OR m.movement_date <= $1)
           LEFT JOIN (
             SELECT transfer_group_id, count(*) FILTER (WHERE reconciliation_status='reconciled')::int AS reconciled_count
             FROM key_finance_movements WHERE movement_type='internal_transfer'
             GROUP BY transfer_group_id
           ) t ON t.transfer_group_id=m.transfer_group_id
           WHERE ($1::date IS NULL OR a.opening_balance_date <= $1)
           GROUP BY a.id ORDER BY a.currency, a.account_ref`,
          [asOfDate]
        );
        const unallocated = await client.query(
          `SELECT m.currency, m.account_ref,
                  CASE WHEN m.account_ref IS NULL THEN 'missing_account'
                       WHEN NOT EXISTS (SELECT 1 FROM key_finance_accounts a WHERE a.account_ref=m.account_ref) THEN 'unknown_account'
                       WHEN EXISTS (SELECT 1 FROM key_finance_accounts a WHERE a.account_ref=m.account_ref AND a.currency<>m.currency) THEN 'currency_mismatch'
                       ELSE 'before_opening_balance' END AS reason,
                  COALESCE(sum(CASE WHEN m.reconciliation_status='reconciled'
                    AND (m.movement_type <> 'internal_transfer' OR COALESCE(t.reconciled_count,0)=2)
                    THEN CASE WHEN m.direction='inflow' THEN m.amount ELSE -m.amount END ELSE 0 END),0)::text AS reconciled_net_movement,
                  COALESCE(sum(CASE WHEN m.direction='inflow' AND (
                    (m.movement_type='internal_transfer' AND COALESCE(t.reconciled_count,0)<2) OR
                    (m.movement_type<>'internal_transfer' AND m.reconciliation_status='unreconciled')
                  ) THEN m.amount ELSE 0 END),0)::text AS pending_inflow,
                  COALESCE(sum(CASE WHEN m.direction='outflow' AND (
                    (m.movement_type='internal_transfer' AND COALESCE(t.reconciled_count,0)<2) OR
                    (m.movement_type<>'internal_transfer' AND m.reconciliation_status='unreconciled')
                  ) THEN m.amount ELSE 0 END),0)::text AS pending_outflow,
                  count(*)::int AS movement_count
           FROM key_finance_movements m
           LEFT JOIN (
             SELECT transfer_group_id, count(*) FILTER (WHERE reconciliation_status='reconciled')::int AS reconciled_count
             FROM key_finance_movements WHERE movement_type='internal_transfer'
             GROUP BY transfer_group_id
           ) t ON t.transfer_group_id=m.transfer_group_id
           WHERE (m.account_ref IS NULL
             OR NOT EXISTS (SELECT 1 FROM key_finance_accounts a WHERE a.account_ref=m.account_ref)
             OR EXISTS (SELECT 1 FROM key_finance_accounts a WHERE a.account_ref=m.account_ref AND (m.movement_date < a.opening_balance_date OR a.currency<>m.currency)))
             AND ($1::date IS NULL OR m.movement_date <= $1)
           GROUP BY m.currency, m.account_ref, reason ORDER BY m.currency, m.account_ref`,
          [asOfDate]
        );
        return { asOfDate, accounts: accounts.rows.map(row => ({
          id: row.id, accountRef: row.account_ref, displayName: row.display_name, currency: row.currency,
          openingBalance: row.opening_balance, openingBalanceDate: row.opening_balance_date,
          openingBalanceEvidenceRef: row.opening_balance_evidence_ref,
          reconciledNetMovement: row.reconciled_net_movement,
          confirmedBalance: row.confirmed_balance,
          pendingInflow: row.pending_inflow, pendingOutflow: row.pending_outflow, movementCount: row.movement_count
        })), unallocated: unallocated.rows.map(row => ({ currency: row.currency, accountRef: row.account_ref, reason: row.reason,
          reconciledNetMovement: row.reconciled_net_movement, pendingInflow: row.pending_inflow,
          pendingOutflow: row.pending_outflow, movementCount: row.movement_count
        })) };
      });
    },
    async listJournal(query = {}) {
      const actorId = uuid(query.actorId, 'actor_id');
      const fromDate = isoDate(query.fromDate, 'from_date');
      const toDate = isoDate(query.toDate, 'to_date');
      if (fromDate && toDate && fromDate > toDate) throw invalid('date_range');
      const currency = query.currency == null ? null : query.currency;
      const layer = query.layer == null ? null : query.layer;
      const entityType = query.entityType == null ? null : query.entityType;
      const entityId = query.entityId == null ? null : uuid(query.entityId, 'entity_id');
      if (currency != null && !/^[A-Z]{3}$/.test(currency)) throw invalid('currency');
      const layers = new Set(['cash', 'accrual', 'commitment', 'contractual_basis', 'operational', 'control']);
      if (layer != null && !layers.has(layer)) throw invalid('layer');
      const entityTypes = new Set(['deal', 'expense', 'agent', 'campaign']);
      if (entityType != null && !entityTypes.has(entityType)) throw invalid('entity_type');
      if ((entityType == null) !== (entityId == null)) throw invalid('entity_filter');
      const limit = page(query.limit, 100, 200);
      const offset = page(query.offset, 0, 100000);

      return withReadSnapshot(pool, async client => {
        const actor = await activeActor(client, actorId);
        await authorize(authorizeReadFinance, {
          actor: { id: actor.id, role: actor.role },
          purpose: 'unified_financial_journal',
          fromDate, toDate, currency, layer, entityType, entityId
        });
        const result = await client.query(
          `WITH journal_items AS (
             SELECT
               'movement:' || m.id::text AS item_id, 'movement'::text AS source_type,
               m.id::text AS source_record_id, m.movement_type::text AS event_type,
               CASE WHEN m.reconciliation_status='reconciled' THEN 'cash' ELSE 'control' END::text AS layer, m.movement_date AS effective_date,
               m.created_at AS recorded_at, m.amount::text AS amount, m.currency::text AS currency,
               m.direction::text AS direction, m.reconciliation_status::text AS basis,
               m.deal_id, m.expense_id, m.agent_id, NULL::uuid AS campaign_id,
               jsonb_strip_nulls(jsonb_build_object(
                 'dealId',m.deal_id,'expenseId',m.expense_id,'agentId',m.agent_id,'accountRef',m.account_ref
               )) AS entities,
               CASE WHEN m.evidence_ref IS NULL THEN '[]'::jsonb
                    ELSE jsonb_build_array(jsonb_build_object('type','movement_evidence','ref',m.evidence_ref)) END AS evidence,
               m.reconciliation_status::text AS quality_status,
               CASE WHEN m.reconciliation_status='reconciled' THEN '[]'::jsonb
                    ELSE jsonb_build_array('movement_not_reconciled') END AS quality_reasons
             FROM key_finance_movements m
             UNION ALL
             SELECT
               'expense:' || e.id::text, 'expense'::text,
               e.id::text, CASE WHEN e.status='accrued' THEN 'expense_accrued'
                                WHEN e.status='cancelled' THEN 'expense_cancelled'
                                ELSE 'expense_planned' END,
               CASE WHEN e.status='accrued' THEN 'accrual' WHEN e.status='cancelled' THEN 'control' ELSE 'commitment' END,
               COALESCE(e.incurred_date,e.planned_date,e.created_at::date),
               e.created_at, e.amount::text, e.currency::text, NULL::text, e.status::text,
               e.deal_id, e.id, NULL::uuid, NULL::uuid,
               jsonb_strip_nulls(jsonb_build_object('dealId',e.deal_id,'expenseId',e.id)),
               CASE WHEN e.evidence_ref IS NULL THEN '[]'::jsonb
                    ELSE jsonb_build_array(jsonb_build_object('type','expense_evidence','ref',e.evidence_ref)) END,
               e.status::text, CASE WHEN e.status='accrued' AND e.evidence_ref IS NULL
                    THEN jsonb_build_array('accrued_expense_missing_evidence') ELSE '[]'::jsonb END
             FROM key_finance_expenses e
             UNION ALL
             SELECT
               'commission_basis:' || b.id::text, 'commission_basis'::text,
               b.id::text, 'commission_basis_recorded'::text, 'contractual_basis'::text,
               b.created_at::date, b.created_at, b.expected_commission::text, b.currency::text,
               NULL::text, CASE WHEN b.expected_commission_confirmed THEN 'confirmed' ELSE 'unconfirmed' END,
               b.deal_id, NULL::uuid, NULL::uuid, NULL::uuid,
               jsonb_build_object('dealId',b.deal_id),
               to_jsonb(b.evidence_refs),
               CASE WHEN b.expected_commission_confirmed THEN 'confirmed' ELSE 'unconfirmed' END,
               CASE WHEN b.expected_commission_confirmed THEN jsonb_build_array('commission_basis_date_is_recorded_date_not_contract_effective_date')
                    ELSE jsonb_build_array('commission_basis_not_confirmed','commission_basis_date_is_recorded_date_not_contract_effective_date') END
             FROM key_finance_commission_bases b
             UNION ALL
             SELECT
               'marketing_spend:' || s.id::text, 'marketing_spend'::text,
               s.id::text, 'marketing_spend_recorded'::text, 'operational'::text,
               s.spend_date, s.created_at, s.amount::text, s.currency::text,
               NULL::text, 'recorded_not_reconciled_cash'::text,
               NULL::uuid, NULL::uuid, NULL::uuid, s.campaign_id,
               jsonb_strip_nulls(jsonb_build_object('campaignId',s.campaign_id)),
               '[]'::jsonb, 'recorded'::text,
               jsonb_build_array('marketing_spend_is_not_payment_evidence')
             FROM key_marketing_spend_entries s
           )
           SELECT item_id, source_type, source_record_id, event_type, layer,
                  effective_date, recorded_at, amount, currency, direction, basis,
                  entities, evidence, quality_status, quality_reasons
           FROM journal_items
           WHERE ($1::date IS NULL OR effective_date >= $1)
             AND ($2::date IS NULL OR effective_date <= $2)
             AND ($3::text IS NULL OR currency=$3)
             AND ($4::text IS NULL OR layer=$4)
             AND ($5::text IS NULL OR
               ($5='deal' AND deal_id=$6::uuid) OR
               ($5='expense' AND (expense_id=$6::uuid OR source_type='expense' AND source_record_id=$6::text)) OR
               ($5='agent' AND agent_id=$6::uuid) OR
               ($5='campaign' AND campaign_id=$6::uuid))
           ORDER BY effective_date DESC, source_type ASC, source_record_id DESC
           LIMIT $7 OFFSET $8`,
          [fromDate, toDate, currency, layer, entityType, entityId, limit + 1, offset]
        );
        const bankTraceability = await client.query(
          `SELECT
             m.account_ref,
             m.currency,
             CASE
               WHEN m.account_ref IS NULL THEN 'missing_account_ref'
               WHEN EXISTS (
                 SELECT 1 FROM key_finance_accounts mismatch
                 WHERE mismatch.account_ref=m.account_ref AND mismatch.currency<>m.currency
               ) THEN 'currency_mismatch'
               WHEN a.id IS NULL THEN 'unknown_account_ref'
               ELSE 'linked_account'
             END AS account_link_status,
             count(*)::int AS movement_count,
             count(*) FILTER (WHERE m.reconciliation_status='reconciled')::int AS reconciled_count,
             count(*) FILTER (WHERE m.reconciliation_status='unreconciled')::int AS unreconciled_count,
             count(*) FILTER (WHERE m.evidence_ref IS NOT NULL)::int AS evidence_ref_count,
             count(*) FILTER (WHERE m.evidence_ref IS NULL)::int AS missing_evidence_ref_count,
             COALESCE(sum(m.amount) FILTER (WHERE m.reconciliation_status='reconciled' AND m.direction='inflow'),0)::text AS reconciled_inflows,
             COALESCE(sum(m.amount) FILTER (WHERE m.reconciliation_status='reconciled' AND m.direction='outflow'),0)::text AS reconciled_outflows,
             COALESCE(sum(m.amount) FILTER (WHERE m.reconciliation_status='unreconciled' AND m.direction='inflow'),0)::text AS unreconciled_inflows,
             COALESCE(sum(m.amount) FILTER (WHERE m.reconciliation_status='unreconciled' AND m.direction='outflow'),0)::text AS unreconciled_outflows
           FROM key_finance_movements m
           LEFT JOIN key_finance_accounts a
             ON a.account_ref=m.account_ref AND a.currency=m.currency
           WHERE ($1::date IS NULL OR m.movement_date >= $1)
             AND ($2::date IS NULL OR m.movement_date <= $2)
             AND ($3::text IS NULL OR m.currency=$3)
           GROUP BY m.account_ref,m.currency,a.id
           ORDER BY m.currency,m.account_ref NULLS LAST
           LIMIT 201`,
          [fromDate, toDate, currency]
        );
        const hasMore = result.rows.length > limit;
        return Object.freeze({
          schema_version: 1,
          range: Object.freeze({ from: fromDate, to: toDate }),
          items: result.rows.slice(0, limit),
          page: Object.freeze({ limit, offset, hasMore }),
          bank_movement_traceability: Object.freeze({
            status: 'movement_account_traceability_only',
            scope: Object.freeze({ from: fromDate, to: toDate, currency }),
            groups: bankTraceability.rows.slice(0, 200),
            groups_page: Object.freeze({ limit: 200, has_more: bankTraceability.rows.length > 200 }),
            statement_provenance_status: 'not_available',
            note: 'This summarizes existing KEY OS movements and account references only. It does not prove that a bank statement was imported or matched to a movement.'
          }),
          completeness: Object.freeze({
            status: 'partial',
            missing_sources: [
              'bank_statement_lines_and_import_provenance',
              'agent_month_close_and_compensation_obligations',
              'obligation_settlement_allocations',
              'approved_attribution_events',
              'approved_management_recognition_events',
              'budgets_and_forecasts'
            ],
            warnings: [
              'recorded marketing spend is not bank payment evidence',
              'commission basis is not earned revenue or cash receipt',
              'expense accrual/commitment is not cash payment',
              'movement reconciliation status is current state, not historical as-of state',
              'pagination uses bounded offset; cursor pagination is not yet implemented'
            ]
          })
        });
      });
    },

    async listMovements(query = {}) {
      const actorId = uuid(query.actorId, 'actor_id');
      const fromDate = isoDate(query.fromDate, 'from_date');
      const toDate = isoDate(query.toDate, 'to_date');
      if (fromDate && toDate && fromDate > toDate) throw invalid('date_range');
      const limit = page(query.limit, 100, 200);
      const offset = page(query.offset, 0, 100000);
      const movementType = query.movementType == null ? null : query.movementType;
      const direction = query.direction == null ? null : query.direction;
      const currency = query.currency == null ? null : query.currency;
      const reconciliationStatus = query.reconciliationStatus == null ? null : query.reconciliationStatus;
      const dealId = query.dealId == null ? null : uuid(query.dealId, 'deal_id');
      if (movementType != null && !MOVEMENT_TYPES.has(movementType)) throw invalid('movement_type');
      if (direction != null && !['inflow', 'outflow'].includes(direction)) throw invalid('direction');
      if (currency != null && !/^[A-Z]{3}$/.test(currency)) throw invalid('currency');
      if (reconciliationStatus != null && !['unreconciled', 'reconciled'].includes(reconciliationStatus)) throw invalid('reconciliation_status');

      return withReadSnapshot(pool, async client => {
        const actor = await activeActor(client, actorId);
        await authorize(authorizeReadFinance, {
          actor: { id: actor.id, role: actor.role },
          purpose: 'movement_register',
          fromDate, toDate, movementType, direction, currency, reconciliationStatus, dealId
        });
        const result = await client.query(
          `SELECT m.id, m.movement_date, m.movement_type, m.direction,
                  m.amount::text AS amount, m.currency, m.deal_id, m.expense_id,
                  m.agent_id, agent.display_name AS agent_name,
                  m.reversal_of_id, m.counterparty_ref, m.purpose, m.account_ref,
                  m.reconciliation_status, m.evidence_ref, m.reconciled_by,
                  m.reconciled_at, m.version, m.created_by, m.created_at
           FROM key_finance_movements m
           LEFT JOIN key_users agent ON agent.id=m.agent_id
           WHERE ($1::date IS NULL OR m.movement_date >= $1)
             AND ($2::date IS NULL OR m.movement_date <= $2)
             AND ($3::text IS NULL OR m.movement_type=$3)
             AND ($4::text IS NULL OR m.direction=$4)
             AND ($5::text IS NULL OR m.currency=$5)
             AND ($6::text IS NULL OR m.reconciliation_status=$6)
             AND ($7::uuid IS NULL OR m.deal_id=$7)
           ORDER BY m.movement_date DESC, m.id DESC
           LIMIT $8 OFFSET $9`,
          [fromDate, toDate, movementType, direction, currency, reconciliationStatus, dealId, limit + 1, offset]
        );
        return Object.freeze({ items: result.rows.slice(0, limit), limit, offset, hasMore: result.rows.length > limit });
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
                  deal_id, expense_id, agent_id, reversal_of_id, counterparty_ref, purpose, account_ref,
                  created_by, created_at
           FROM key_finance_movements
           WHERE reconciliation_status='unreconciled'
           ORDER BY movement_date ASC, id ASC
           LIMIT $1 OFFSET $2`,
          [limit + 1, offset]
        );
        return Object.freeze({ items: result.rows.slice(0, limit), limit, offset, hasMore: result.rows.length > limit });
      });
    }
  });
}
