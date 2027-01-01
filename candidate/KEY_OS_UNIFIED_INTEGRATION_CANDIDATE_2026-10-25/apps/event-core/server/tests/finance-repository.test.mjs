import test from 'node:test';
import assert from 'node:assert/strict';
import { createFinanceRepository } from '../src/finance-repository.mjs';

const actorId = '00000000-0000-4000-8000-000000000001';
const dealId = '00000000-0000-4000-8000-000000000002';
const expenseId = '00000000-0000-4000-8000-000000000003';
const movementId = '00000000-0000-4000-8000-000000000004';

const allow = () => true;
const policies = {
  authorizeRecordCommissionBasis: allow,
  authorizeConfirmCommissionBasis: allow,
  authorizeRecordExpense: allow,
  authorizeRecordMovement: allow,
  authorizeReconcileMovement: allow
};
function repository(pool = { async connect() { throw new Error('db_should_not_be_touched'); } }, options = policies) {
  return createFinanceRepository(pool, options);
}

test('finance repository requires a transaction-capable pool and all explicit policies', () => {
  assert.throws(() => createFinanceRepository({ query() {} }, policies), /transaction_capable_pool_required/);
  assert.throws(() => createFinanceRepository({ connect() {} }), /explicit_finance_policy_required/);
  assert.throws(() => createFinanceRepository({ connect() {} }, {
    ...policies, authorizeRecordMovement: undefined
  }), /explicit_finance_policy_required/);
});

test('commission basis validates money, currency, classification and evidence before DB access', async () => {
  const repo = repository();
  const valid = {
    actorId, dealId, idempotencyKey: 'commission-1',
    dealType: 'standard', currency: 'RUB', expectedCommission: '450000.00'
  };
  for (const patch of [
    { actorId: 'not-a-uuid' },
    { dealType: 'unknown' },
    { currency: 'rub' },
    { expectedCommission: '-1' },
    { expectedCommission: 450000 },
    { expectedCommission: '1e6' },
    { expectedCommission: '0' },
    { expectedCommission: '1.1234567' },
    { expectedCommissionConfirmed: true, evidenceRefs: [] },
    { evidenceRefs: [''] },
    { evidenceRefs: Array(21).fill('evidence') }
  ]) {
    await assert.rejects(
      repo.recordCommissionBasis({ ...valid, ...patch }),
      error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
    );
  }
});

test('expense command rejects manually paid status and inconsistent dates/classification', async () => {
  const repo = repository();
  const valid = {
    actorId, idempotencyKey: 'expense-1', status: 'planned',
    amount: '10000.00', currency: 'RUB', category: 'rent',
    costType: 'fixed', costClass: 'company_overhead',
    plannedDate: '2026-11-15'
  };
  for (const patch of [
    { status: 'paid' },
    { status: 'planned', plannedDate: null },
    { status: 'accrued', incurredDate: null },
    { costClass: 'direct_deal_cost', dealId: null },
    { costClass: 'company_overhead', dealId },
    { amount: 'NaN' },
    { amount: 10000 },
    { amount: '0' },
    { amount: '1000000000000000000' },
    { currency: 'RU' },
    { category: '   ' }
  ]) {
    await assert.rejects(
      repo.recordExpense({ ...valid, ...patch }),
      error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
    );
  }
});

test('movement command rejects invalid direction, transfer, payout, date and linkage inputs before DB access', async () => {
  const repo = repository();
  const valid = {
    actorId, idempotencyKey: 'movement-1', movementDate: '2026-11-01',
    movementType: 'commission_receipt', direction: 'inflow',
    amount: '500000.00', currency: 'RUB', dealId
  };
  for (const patch of [
    { movementDate: '2026-02-30' },
    { movementType: 'commission_receipt', direction: 'outflow' },
    { movementType: 'agent_payout', direction: 'outflow', dealId: null },
    { movementType: 'agent_payout', direction: 'outflow', agentId: null, compensationMonth: '2026-11-01' },
    { movementType: 'agent_payout', direction: 'outflow', agentId: actorId, compensationMonth: '2026-11-02' },
    { movementType: 'internal_transfer', direction: 'inflow', transferGroupId: null },
    { movementType: 'expense_payment', direction: 'outflow', expenseId: null },
    { movementType: 'other_inflow', direction: 'inflow', amount: '-10' },
    { movementType: 'other_inflow', direction: 'inflow', amount: 10 },
    { movementType: 'other_inflow', direction: 'inflow', amount: '10.0000001' },
    { movementType: 'other_inflow', direction: 'inflow', currency: 'руб' }
  ]) {
    await assert.rejects(
      repo.recordMovement({ ...valid, ...patch }),
      error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
    );
  }
});

test('reconciliation command validates identity and documentary reference before DB access', async () => {
  const repo = repository();
  await assert.rejects(
    repo.reconcileMovement({ actorId, movementId: 'bad', evidenceRef: 'bank-row-1', requestId: 'reconcile-1' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
  );
  await assert.rejects(
    repo.reconcileMovement({ actorId, movementId, evidenceRef: ' ', requestId: 'reconcile-1' }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
  );
});

test('commission basis requires a manager-confirmed signed-contract event before database writes', async () => {
  for (const [label, signedEvents] of [
    ['missing', []],
    ['agent-confirmed', [{ actor_role: 'agent', signed_at: new Date('2026-12-31T12:00:00.000Z') }]]
  ]) {
    const calls = [];
    let inserted = false;
    const pool = {
      async connect() {
        return {
          async query(sql) {
            calls.push(sql);
            if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
            if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
            if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
            if (sql.includes('FROM key_deal_lifecycle_events')) return { rows: signedEvents.map(event => ({ ...event, current_status: 'contract_signed' })), rowCount: signedEvents.length };
            if (sql.includes('FROM key_deals')) return { rows: [{ id: dealId, lead_id: 'lead', booking_agent_id: actorId }], rowCount: 1 };
            if (sql.includes('FROM key_finance_commission_bases')) return { rows: [], rowCount: 0 };
            if (sql.includes('INSERT INTO key_finance_commission_bases')) {
              inserted = true;
              return { rows: [{ id: '00000000-0000-4000-8000-000000000099', deal_id: dealId }], rowCount: 1 };
            }
            throw new Error('unexpected_query');
          },
          release() {}
        };
      }
    };
    const repo = repository(pool);
    await assert.rejects(
      repo.recordCommissionBasis({
        actorId, dealId, idempotencyKey: 'commission-before-signed-' + label,
        dealType: 'standard', currency: 'RUB', expectedCommission: '250000.00'
      }),
      error => error?.code === 'KEY_FINANCE_DEAL_NOT_SIGNED' && error?.status === 409
    );
    assert.ok(calls.some(sql => sql.includes('FROM key_deal_lifecycle_events')));
    assert.equal(inserted, false);
  }
});

test('policy callback failures fail closed without leaking policy exceptions', async () => {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
          if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_deal_lifecycle_events')) return { rows: [{ actor_role: 'manager', signed_at: new Date('2026-12-31T12:00:00.000Z'), current_status: 'contract_signed' }], rowCount: 1 };
          if (sql.includes('FROM key_deals')) return { rows: [{ id: dealId, lead_id: 'lead', booking_agent_id: actorId }], rowCount: 1 };
          if (sql.includes('FROM key_deal_lifecycle_events')) return { rows: [{ actor_role: 'manager', signed_at: new Date('2027-01-01T10:00:00Z'), current_status: 'contract_signed' }], rowCount: 1 };
          if (sql.includes('FROM key_finance_commission_bases')) return { rows: [], rowCount: 0 };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const repo = repository(pool, {
    ...policies,
    authorizeRecordCommissionBasis: () => { throw new Error('policy_secret'); }
  });
  await assert.rejects(
    repo.recordCommissionBasis({
      actorId, dealId, idempotencyKey: 'policy-deny',
      dealType: 'standard', currency: 'RUB', expectedCommission: '100000'
    }),
    error => error?.code === 'KEY_FINANCE_PERMISSION_DENIED' && !error.message.includes('policy_secret')
  );
  assert.ok(calls.includes('ROLLBACK'));
});

test('commission basis idempotent replay compares documentary reference arrays by value', async () => {
  const calls = [];
  const existingId = '00000000-0000-4000-8000-000000000099';
  const pool = {
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_deals')) return { rows: [{ id: dealId, lead_id: 'lead', booking_agent_id: actorId }], rowCount: 1 };
          if (sql.includes('FROM key_deal_lifecycle_events')) return { rows: [{ actor_role: 'manager', signed_at: new Date('2026-12-31T12:00:00.000Z') }], rowCount: 1 };
          if (sql.includes('FROM key_finance_commission_bases')) return {
            rowCount: 1,
            rows: [{
              id: existingId, deal_id: dealId, deal_type: 'standard', currency: 'RUB',
              expected_commission: '450000.00', expected_commission_confirmed: true,
              evidence_refs: ['signed-commission-agreement', 'booking-document'],
              partner_ref: null, partner_terms_version_ref: null, ddu_date: null, act_date: null
            }]
          };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const repo = repository(pool);
  const result = await repo.recordCommissionBasis({
    actorId, dealId, idempotencyKey: 'commission-replay',
    dealType: 'standard', currency: 'RUB', expectedCommission: '450000.00',
    expectedCommissionConfirmed: true,
    evidenceRefs: ['signed-commission-agreement', 'booking-document']
  });
  assert.deepEqual(result, { duplicate: true, commissionBasisId: existingId, dealId });
  assert.ok(calls.includes('COMMIT'));
  assert.equal(calls.some(sql => sql.includes('INSERT INTO key_finance_commission_bases')), false);
});


test('commission basis rejects a deal whose latest lifecycle state is cancelled after contract signing', async () => {
  let inserted = false;
  const pool = {
    async connect() {
      return {
        async query(sql) {
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_deal_lifecycle_events')) return { rows: [{ actor_role: 'manager', signed_at: new Date('2026-12-31T12:00:00.000Z'), current_status: 'cancelled' }], rowCount: 1 };
          if (sql.includes('FROM key_deals')) return { rows: [{ id: dealId, lead_id: 'lead', booking_agent_id: actorId }], rowCount: 1 };
          if (sql.includes('FROM key_finance_commission_bases')) return { rows: [], rowCount: 0 };
          if (sql.includes('INSERT INTO key_finance_commission_bases')) { inserted = true; return { rows: [{ id: '00000000-0000-4000-8000-000000000099', deal_id: dealId }], rowCount: 1 }; }
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  await assert.rejects(
    repository(pool).recordCommissionBasis({
      actorId, dealId, idempotencyKey: 'commission-after-cancel',
      dealType: 'standard', currency: 'RUB', expectedCommission: '250000.00'
    }),
    error => error?.code === 'KEY_FINANCE_DEAL_NOT_SIGNED' && error?.status === 409
  );
  assert.equal(inserted, false);
});

test('reconciliation rejects a movement outside the requested deal before authorization or update', async () => {
  const calls = [];
  let policyCalls = 0;
  const pool = {
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('SELECT * FROM key_finance_movements')) return { rows: [{
            id: movementId, movement_type: 'commission_receipt', direction: 'inflow',
            amount: '100000.00', currency: 'RUB', deal_id: dealId, reconciliation_status: 'unreconciled'
          }], rowCount: 1 };
          if (sql.includes('UPDATE key_finance_movements')) return { rows: [{ id: movementId }], rowCount: 1 };
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const repo = repository(pool, {
    ...policies,
    authorizeReconcileMovement: async () => { policyCalls++; return true; }
  });
  await assert.rejects(
    repo.reconcileMovement({
      actorId, movementId, dealId: expenseId,
      evidenceRef: 'synthetic-row-1', requestId: 'receipt-reconcile-wrong-deal'
    }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
  );
  assert.equal(policyCalls, 0, 'cross-deal movement IDs must be rejected before the policy callback');
  assert.equal(calls.some(sql => sql.includes('UPDATE key_finance_movements')), false);
});


test('commission basis confirmation requires manager documentary attestation and records an audited versioned update', async () => {
  const basisId = '00000000-0000-4000-8000-000000000099';
  const calls = [];
  const basis = {
    id: basisId, deal_id: dealId, expected_commission: '250000.00',
    expected_commission_confirmed: false, evidence_refs: [],
    partner_terms_version_ref: 'terms-v3', version: 1,
    last_request_id: 'commission-basis-create'
  };
  let policyCalls = 0;
  const pool = {
    async connect() {
      return {
        async query(sql, params = []) {
          calls.push({ sql, params });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_deals')) return { rows: [{ id: dealId, lead_id: 'lead', booking_agent_id: actorId }], rowCount: 1 };
          if (sql.includes('FROM key_deal_lifecycle_events')) return { rows: [{ actor_role: 'manager', signed_at: '2027-01-01T00:00:00.000Z', current_status: 'contract_signed' }], rowCount: 1 };
          if (sql.includes('FROM key_finance_commission_bases')) return { rows: [{ ...basis, evidence_refs: [...basis.evidence_refs] }], rowCount: 1 };
          if (sql.includes('UPDATE key_finance_commission_bases')) {
            basis.expected_commission_confirmed = true;
            basis.evidence_refs = params[2];
            basis.partner_terms_version_ref = params[3];
            basis.version += 1;
            basis.last_request_id = params[5];
            return { rows: [{ id: basisId, deal_id: dealId, version: basis.version }], rowCount: 1 };
          }
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const repo = repository(pool, {
    ...policies,
    authorizeConfirmCommissionBasis: async context => {
      policyCalls += 1;
      assert.deepEqual(context.actor, { id: actorId, role: 'manager' });
      assert.deepEqual(context.deal, { id: dealId, leadId: 'lead', bookingAgentId: actorId });
      return true;
    }
  });
  const command = {
    actorId, dealId, idempotencyKey: 'commission-basis-confirm-1',
    evidenceRef: 'developer-agreement-document-2027-01',
    partnerTermsVersionRef: 'terms-v3', managerAttestation: true
  };
  const result = await repo.confirmCommissionBasis(command);
  assert.deepEqual(result, { duplicate: false, commissionBasisId: basisId, dealId, version: 2 });
  assert.equal(policyCalls, 1);
  assert.ok(calls.some(call => call.sql.includes('FOR UPDATE')), 'confirmation must lock the basis row');
  const update = calls.find(call => call.sql.includes('UPDATE key_finance_commission_bases'));
  assert.ok(update, 'confirmation must persist the state transition');
  assert.match(update.sql, /expected_commission_confirmed\s*=\s*true/);
  assert.match(update.sql, /version\s*=\s*version\s*\+\s*1/);
  assert.match(update.sql, /evidence_refs=\$3/);
  assert.equal(update.params[4], 'manager_confirmed_documentary_basis');
  assert.equal(basis.expected_commission_confirmed, true);
  assert.deepEqual(basis.evidence_refs, ['developer-agreement-document-2027-01']);
});

test('commission receipts are rejected before authorization or insert unless the deal has a confirmed evidence-backed commission basis', async () => {
  const calls = [];
  let policyCalls = 0, inserted = false;
  const pool = {
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_deals')) return { rows: [{ id: dealId, lead_id: 'lead', booking_agent_id: actorId }], rowCount: 1 };
          if (sql.includes('FROM key_finance_commission_bases')) return {
            rows: [{ expected_commission_confirmed: false, evidence_refs: [] }], rowCount: 1
          };
          if (sql.includes('FROM key_finance_movements')) return { rows: [], rowCount: 0 };
          if (sql.includes('INSERT INTO key_finance_movements')) {
            inserted = true;
            return { rows: [{ id: movementId }], rowCount: 1 };
          }
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const repo = repository(pool, {
    ...policies,
    authorizeRecordMovement: async () => { policyCalls += 1; return true; }
  });
  await assert.rejects(
    repo.recordMovement({
      actorId, dealId, idempotencyKey: 'receipt-before-confirmed-basis',
      movementDate: '2027-01-01', movementType: 'commission_receipt', direction: 'inflow',
      amount: '100000.00', currency: 'RUB'
    }),
    error => error?.code === 'KEY_FINANCE_COMMISSION_BASIS_NOT_CONFIRMED' && error?.status === 409
  );
  assert.equal(policyCalls, 0, 'unconfirmed basis must fail before movement authorization');
  assert.equal(inserted, false, 'no cash movement may be inserted without confirmed documentary basis');
  assert.ok(calls.some(sql => sql.includes('FOR SHARE')), 'receipt creation must lock the confirmed basis row');
});

test('commission receipt accepts a confirmed documentary basis and then applies normal movement policy', async () => {
  const calls = [];
  let policyCalls = 0, inserted = false;
  const pool = {
    async connect() {
      return {
        async query(sql) {
          calls.push(sql);
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_deals')) return { rows: [{ id: dealId, lead_id: 'lead', booking_agent_id: actorId }], rowCount: 1 };
          if (sql.includes('FROM key_finance_commission_bases')) return {
            rows: [{ expected_commission_confirmed: true, evidence_refs: ['developer-agreement-document-2027-01'] }], rowCount: 1
          };
          if (sql.includes('FROM key_finance_movements')) return { rows: [], rowCount: 0 };
          if (sql.includes('INSERT INTO key_finance_movements')) {
            inserted = true;
            return { rows: [{ id: movementId }], rowCount: 1 };
          }
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const repo = repository(pool, {
    ...policies,
    authorizeRecordMovement: async () => { policyCalls += 1; return true; }
  });
  const result = await repo.recordMovement({
    actorId, dealId, idempotencyKey: 'receipt-after-confirmed-basis',
    movementDate: '2027-01-01', movementType: 'commission_receipt', direction: 'inflow',
    amount: '100000.00', currency: 'RUB'
  });
  assert.deepEqual(result, { duplicate: false, movementId });
  assert.equal(policyCalls, 1);
  assert.equal(inserted, true);
});


test('commission basis confirmation requires explicit manager attestation before opening a transaction', async () => {
  let connections = 0;
  const repo = repository({ async connect() { connections += 1; throw new Error('transaction_must_not_start'); } }, policies);
  await assert.rejects(
    repo.confirmCommissionBasis({
      actorId, dealId, idempotencyKey: 'commission-basis-no-attestation',
      evidenceRef: 'developer-agreement-document-2027-01',
      partnerTermsVersionRef: 'terms-v3', managerAttestation: false
    }),
    error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
  );
  assert.equal(connections, 0);
});


test('commission basis confirmation rejects unsafe document references before DB access', async () => {
  const repo = repository();
  const base = {
    actorId, dealId, managerAttestation: true,
    evidenceRef: 'developer-agreement-document-2027-01',
    partnerTermsVersionRef: 'terms-v3'
  };
  const invalidReferences = [
    { evidenceRef: 'https://example.test/contract.pdf' },
    { partnerTermsVersionRef: 'terms version 3' }
  ];
  for (const [index, patch] of invalidReferences.entries()) {
    await assert.rejects(
      repo.confirmCommissionBasis({
        ...base,
        idempotencyKey: `commission-basis-unsafe-reference-${index}`,
        ...patch
      }),
      error => error?.code === 'KEY_FINANCE_VALIDATION_ERROR'
    );
  }
});

test('commission basis confirmation rejects a cancelled deal before policy or basis update', async () => {
  let policyCalls = 0, basisReads = 0, updates = 0;
  const pool = {
    async connect() {
      return {
        async query(sql) {
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
          if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 };
          if (sql.includes('FROM key_users')) return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
          if (sql.includes('FROM key_deals')) return { rows: [{ id: dealId, lead_id: 'lead', booking_agent_id: actorId }], rowCount: 1 };
          if (sql.includes('FROM key_deal_lifecycle_events')) return {
            rows: [{ actor_role: 'manager', signed_at: new Date('2027-01-01T10:00:00Z'), current_status: 'cancelled' }], rowCount: 1
          };
          if (sql.includes('FROM key_finance_commission_bases')) { basisReads += 1; return { rows: [], rowCount: 0 }; }
          if (sql.includes('UPDATE key_finance_commission_bases')) { updates += 1; return { rows: [], rowCount: 0 }; }
          throw new Error('unexpected_query');
        },
        release() {}
      };
    }
  };
  const repo = repository(pool, {
    ...policies,
    authorizeConfirmCommissionBasis: async () => { policyCalls += 1; return true; }
  });
  await assert.rejects(
    repo.confirmCommissionBasis({
      actorId, dealId, idempotencyKey: 'commission-basis-cancelled-deal',
      evidenceRef: 'developer-agreement-document-2027-01',
      partnerTermsVersionRef: 'terms-v3', managerAttestation: true
    }),
    error => error?.code === 'KEY_FINANCE_DEAL_NOT_SIGNED' && error?.status === 409
  );
  assert.equal(policyCalls, 0);
  assert.equal(basisReads, 0);
  assert.equal(updates, 0);
});
