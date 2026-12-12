import test from "node:test";
import assert from "node:assert/strict";
import { calculateCfoCockpitViewModel } from "../../apps/cfo-cockpit/src/financeViewModel.mjs";

const deal = (deal_id, extra = {}) => ({
  deal_id, deal_type: "standard", agent_id: "a1", currency: "RUB",
  expected_commission: 100000, expected_commission_confirmed: true,
  evidence_refs: ["secure-doc-ref"], ddu_date: "2026-11-05", ...extra
});
const movement = (movement_id, date, type, amount, extra = {}) => ({
  movement_id, date, type, amount, currency: "RUB",
  reconciliation_status: "reconciled", evidence_ref: "bank-line-ref", ...extra
});
const expense = (expense_id, extra = {}) => ({
  expense_id, status: "accrued", amount: 20000, currency: "RUB",
  category: "rent", incurred_date: "2026-11-03", due_date: "2026-11-30",
  cost_type: "fixed", cost_class: "company_overhead",
  evidence_ref: "invoice-ref", ...extra
});

test("view model keeps cash, deal accrual, and expense obligations separate", () => {
  const vm = calculateCfoCockpitViewModel({
    registers: {
      deals: [deal("d1")],
      movements: [
        movement("m1", "2026-11-10", "commission_receipt", 40000, { deal_id: "d1" }),
        movement("m2", "2026-11-12", "expense_payment", 5000, { expense_id: "e1" })
      ],
      expenses: [expense("e1")]
    },
    from: "2026-11-01", to: "2026-11-30", openingBalance: 10000
  });
  assert.equal(vm.cash.grossCommissionReceipts, 40000);
  assert.equal(vm.cash.netCashMovement, 35000);
  assert.equal(vm.cash.closingBalance, 45000);
  assert.equal(vm.deals.confirmedExpectedCommission, 100000);
  assert.equal(vm.deals.commissionReceivedToDate, 40000);
  assert.equal(vm.deals.receivableTotal, 60000);
  assert.equal(vm.expenses.accruedInPeriod, 20000);
  assert.equal(vm.expenses.paidInPeriod, 5000);
  assert.equal(vm.expenses.outstandingAsOf, 15000);
  assert.equal(vm.profitability.status, "not_calculated");
  assert.equal(vm.profitability.value, null);
});

test("view model does not count unreconciled receipt as cash or commission received", () => {
  const vm = calculateCfoCockpitViewModel({
    registers: {
      deals: [deal("d1")],
      movements: [movement("m1", "2026-11-10", "commission_receipt", 40000, {
        deal_id: "d1", reconciliation_status: "unreconciled"
      })],
      expenses: []
    },
    from: "2026-11-01", to: "2026-11-30"
  });
  assert.equal(vm.cash.grossCommissionReceipts, 0);
  assert.equal(vm.cash.hasConfirmedData, false);
  assert.equal(vm.deals.commissionReceivedToDate, null);
  assert.equal(vm.deals.receivableTotal, 100000);
  assert.equal(vm.dataQuality.unreconciledMovementCount, 1);
});

test("view model surfaces missing commission basis instead of inventing receivable", () => {
  const vm = calculateCfoCockpitViewModel({
    registers: {
      deals: [deal("d1", { expected_commission_confirmed: false, evidence_refs: [] })],
      movements: [],
      expenses: []
    },
    from: "2026-11-01", to: "2026-11-30"
  });
  assert.equal(vm.deals.confirmedExpectedCommission, null);
  assert.equal(vm.deals.receivableTotal, null);
  assert.equal(vm.deals.basisUnconfirmedCount, 1);
});

test("view model rejects missing or invalid register collections", () => {
  assert.throws(() => calculateCfoCockpitViewModel({ from: "2026-11-01", to: "2026-11-30" }), /registers are required/);
  assert.throws(() => calculateCfoCockpitViewModel({
    registers: { deals: {}, movements: [], expenses: [] },
    from: "2026-11-01", to: "2026-11-30"
  }), /must be arrays/);
});

test("view model refuses to aggregate deal and expense totals across currencies", () => {
  const vm = calculateCfoCockpitViewModel({
    registers: {
      deals: [deal("d1"), deal("d2", { deal_id: "d2", currency: "USD", expected_commission: 1000 })],
      movements: [],
      expenses: [expense("e1"), expense("e2", { expense_id: "e2", currency: "USD", amount: 100 })]
    },
    from: "2026-11-01", to: "2026-11-30"
  });
  assert.equal(vm.deals.confirmedExpectedCommission, null);
  assert.equal(vm.deals.receivableTotal, null);
  assert.equal(vm.expenses.accruedInPeriod, null);
  assert.equal(vm.expenses.outstandingAsOf, null);
  assert.equal(vm.dataQuality.currencyMismatchDealCount, 1);
  assert.equal(vm.dataQuality.currencyMismatchExpenseCount, 1);
});


test("view model distinguishes empty registers from confirmed zero activity", () => {
  const vm = calculateCfoCockpitViewModel({
    registers: { deals: [], movements: [], expenses: [] },
    from: "2026-11-01", to: "2026-11-30"
  });
  assert.equal(vm.cash.hasConfirmedData, false);
  assert.equal(vm.deals.recordCount, 0);
  assert.equal(vm.deals.confirmedExpectedCommission, null);
  assert.equal(vm.deals.receivableTotal, null);
  assert.equal(vm.expenses.recordCount, 0);
  assert.equal(vm.expenses.periodRecordCount, 0);
  assert.equal(vm.expenses.accruedInPeriod, null);
  assert.equal(vm.expenses.plannedInPeriod, null);
  assert.equal(vm.expenses.paidInPeriod, null);
  assert.equal(vm.expenses.outstandingAsOf, null);
});

test("view model does not present a partial receivable sum as a complete total when a deal needs review", () => {
  const vm = calculateCfoCockpitViewModel({
    registers: {
      deals: [deal("d1"), deal("d2", { deal_id: "d2" })],
      movements: [
        movement("m1", "2026-11-10", "commission_receipt", 1000, { deal_id: "d2", currency: "USD" })
      ],
      expenses: []
    },
    from: "2026-11-01", to: "2026-11-30"
  });
  assert.equal(vm.deals.confirmedBasisCount, 2);
  assert.equal(vm.deals.reviewCount, 1);
  assert.equal(vm.deals.receivableTotal, null);
});


test("view model exposes legacy refund rows as historical cash outflows, not unallocated commission", () => {
  const vm = calculateCfoCockpitViewModel({
    registers: {
      deals: [deal("d1")],
      movements: [
        movement("m1", "2026-11-10", "commission_receipt", 100000, { deal_id: "d1" }),
        movement("m2", "2026-11-20", "commission_refund", 25000, { deal_id: "d1" })
      ],
      expenses: []
    },
    from: "2026-11-01", to: "2026-11-30", openingBalance: 1000
  });
  assert.equal(vm.cash.grossCommissionReceipts, 100000);
  assert.equal(vm.cash.legacyCommissionRefunds, 25000);
  assert.equal(vm.cash.legacyCommissionRefundCount, 1);
  assert.equal(vm.deals.commissionReceivedToDate, 100000);
  assert.equal(vm.deals.receivableTotal, 0);
  assert.equal(vm.dataQuality.unallocatedCommissionMovementCount, 0);
  assert.equal(vm.dataQuality.legacyCommissionRefundCount, 1);
});


test("view model exposes the complete reconciled cash-flow breakdown", () => {
  const vm = calculateCfoCockpitViewModel({
    registers: {
      deals: [],
      movements: [
        movement("m1", "2026-11-02", "commission_receipt", 500),
        movement("m2", "2026-11-03", "other_inflow", 70),
        movement("m3", "2026-11-04", "agent_payout", 50, { agent_id: "a1", compensation_month: "2026-11" }),
        movement("m4", "2026-11-05", "expense_payment", 100, { expense_id: "e1" }),
        movement("m5", "2026-11-06", "tax_payment", 20),
        movement("m6", "2026-11-07", "owner_distribution", 30),
        movement("m7", "2026-11-08", "other_outflow", 40),
        movement("m8", "2026-11-09", "internal_transfer", 200, { direction: "outflow" })
      ],
      expenses: [expense("e1")]
    },
    from: "2026-11-01", to: "2026-11-30", openingBalance: 1000
  });
  assert.equal(vm.cash.grossCommissionReceipts, 500);
  assert.equal(vm.cash.otherInflows, 70);
  assert.equal(vm.cash.agentPayouts, 50);
  assert.equal(vm.cash.paidExpenses, 100);
  assert.equal(vm.cash.taxPayments, 20);
  assert.equal(vm.cash.ownerDistributions, 30);
  assert.equal(vm.cash.otherOutflows, 40);
  assert.equal(vm.cash.internalTransfersExcluded, 200);
  assert.equal(vm.cash.openingBalance, 1000);
  assert.equal(vm.cash.netCashMovement, 330);
  assert.equal(vm.cash.closingBalance, 1330);
});


test("view model exposes cumulative agent accruals and later actual payouts", () => {
  const vm = calculateCfoCockpitViewModel({
    registers: {
      agents: [{ agent_id: "a1", display_name: "Agent One", currency: "RUB" }],
      deals: [deal("d1")],
      movements: [
        movement("receipt-nov", "2026-11-10", "commission_receipt", 100000, { deal_id: "d1" }),
        movement("payout-dec", "2026-12-15", "agent_payout", 10000, {
          agent_id: "a1", compensation_month: "2026-11"
        })
      ],
      expenses: []
    },
    from: "2026-12-01", to: "2026-12-20", asOf: "2026-12-20"
  });
  assert.equal(vm.agentCompensation.status, "calculated");
  assert.equal(vm.agentCompensation.fromMonth, "2026-11");
  assert.equal(vm.agentCompensation.throughMonth, "2026-12");
  assert.equal(vm.agentCompensation.totalAccrued, 30000);
  assert.equal(vm.agentCompensation.totalPaid, 10000);
  assert.equal(vm.agentCompensation.outstanding, 20000);
  assert.equal(vm.agentCompensation.agents[0].months[0].accrued, 30000);
  assert.equal(vm.agentCompensation.agents[0].months[0].paid, 10000);
});

test("view model does not show a fabricated cumulative total without an agent register", () => {
  const vm = calculateCfoCockpitViewModel({
    registers: { deals: [deal("d1")], movements: [], expenses: [] },
    from: "2026-11-01", to: "2026-11-30", asOf: "2026-11-30"
  });
  assert.equal(vm.agentCompensation.status, "not_available");
  assert.equal(vm.agentCompensation.outstanding, null);
});


test("view model never sums agent balances across different currencies", () => {
  const vm = calculateCfoCockpitViewModel({
    registers: {
      agents: [
        { agent_id: "a1", currency: "RUB" },
        { agent_id: "a2", currency: "USD" }
      ],
      deals: [],
      movements: [],
      expenses: []
    },
    from: "2026-11-01", to: "2026-11-30", asOf: "2026-11-30", currency: "RUB"
  });
  assert.equal(vm.agentCompensation.status, "review_required");
  assert.equal(vm.agentCompensation.totalAccrued, null);
  assert.equal(vm.agentCompensation.totalPaid, null);
  assert.equal(vm.agentCompensation.outstanding, null);
  assert.equal(vm.agentCompensation.currencyMismatchCount, 1);
});
