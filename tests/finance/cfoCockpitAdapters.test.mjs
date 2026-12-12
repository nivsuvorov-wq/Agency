import test from "node:test";
import assert from "node:assert/strict";
import {
  mapAgentRecord,
  mapDealRecord,
  mapMovementRecord,
  mapExpenseRecord,
  mapFinanceRegisters
} from "../../src/finance/cfoCockpitAdapters.mjs";
import { calculateExpenseLedger } from "../../src/finance/cfoCockpitKernel.mjs";

test("deal adapter maps canonical snake_case fields without inventing confirmation", () => {
  const r = mapDealRecord({
    deal_id: "d1", agent_id: "a1", deal_type: "own_client", currency: "RUB",
    expected_commission: 500000, evidence_refs: ["doc-1"], ddu_date: "2026-11-01"
  });
  assert.equal(r.dealId, "d1");
  assert.equal(r.agentId, "a1");
  assert.equal(r.dealType, "own_client");
  assert.equal(r.expectedCommission, 500000);
  assert.equal(r.expectedCommissionConfirmed, false);
  assert.deepEqual(r.evidenceRefs, ["doc-1"]);
  assert.equal(r.dduDate, "2026-11-01");
});

test("deal adapter rejects missing ID and unsupported deal type", () => {
  assert.throws(() => mapDealRecord({ deal_type: "standard", currency: "RUB" }), /deal_id is required/);
  assert.throws(() => mapDealRecord({ deal_id: "d1", deal_type: "maybe", currency: "RUB" }), /unsupported deal_type/);
});

test("movement adapter maps links and defaults missing reconciliation to unreconciled", () => {
  const r = mapMovementRecord({
    movement_id: "m1", date: "2026-11-02", type: "commission_receipt",
    amount: 1000, currency: "RUB", deal_id: "d1", evidence_ref: "bank-row-1"
  });
  assert.equal(r.movementId, "m1");
  assert.equal(r.dealId, "d1");
  assert.equal(r.reconciliationStatus, "unreconciled");
  assert.equal(r.evidenceRef, "bank-row-1");
});

test("movement adapter rejects unsupported types and invalid reconciliation states", () => {
  assert.throws(() => mapMovementRecord({
    movement_id: "m1", date: "2026-11-02", type: "maybe", amount: 1000, currency: "RUB"
  }), /unsupported movement type/);
  assert.throws(() => mapMovementRecord({
    movement_id: "m1", date: "2026-11-02", type: "commission_receipt", amount: 1000,
    currency: "RUB", reconciliation_status: "probably"
  }), /unsupported reconciliation_status/);
});

test("expense adapter maps canonical obligation fields", () => {
  const r = mapExpenseRecord({
    expense_id: "e1", status: "accrued", amount: 20000, currency: "RUB",
    category: "rent", incurred_date: "2026-11-01", due_date: "2026-11-10",
    cost_type: "fixed", cost_class: "company_overhead", evidence_ref: "invoice-1"
  });
  assert.equal(r.expenseId, "e1");
  assert.equal(r.incurredDate, "2026-11-01");
  assert.equal(r.costType, "fixed");
  assert.equal(r.costClass, "company_overhead");
  assert.equal(r.evidenceRef, "invoice-1");
});

test("expense adapter rejects unsupported status and cost classification", () => {
  const base = {
    expense_id: "e1", status: "accrued", amount: 100, currency: "RUB", category: "rent",
    incurred_date: "2026-11-01", cost_type: "fixed", cost_class: "company_overhead"
  };
  assert.throws(() => mapExpenseRecord({ ...base, status: "maybe" }), /unsupported expense status/);
  assert.throws(() => mapExpenseRecord({ ...base, cost_class: "other" }), /unsupported cost_class/);
});

test("register adapter maps all three canonical registers", () => {
  const r = mapFinanceRegisters({
    deals: [{ deal_id: "d1", deal_type: "standard", currency: "RUB" }],
    movements: [{ movement_id: "m1", date: "2026-11-02", type: "commission_receipt", amount: 100, currency: "RUB" }],
    expenses: [{
      expense_id: "e1", status: "accrued", amount: 1000, currency: "RUB", category: "rent",
      incurred_date: "2026-11-01", cost_type: "fixed", cost_class: "company_overhead", evidence_ref: "invoice-1"
    }]
  });
  assert.equal(r.deals.length, 1);
  assert.equal(r.movements.length, 1);
  assert.equal(r.expenses.length, 1);
});

test("mapped expenses feed the calculation kernel without field guessing", () => {
  const { expenses, movements } = mapFinanceRegisters({
    expenses: [{
      expense_id: "e1", status: "accrued", amount: 1000, currency: "RUB", category: "rent",
      incurred_date: "2026-11-01", cost_type: "fixed", cost_class: "company_overhead", evidence_ref: "invoice-1"
    }],
    movements: [{
      movement_id: "m1", date: "2026-11-08", type: "expense_payment", amount: 250,
      currency: "RUB", expense_id: "e1", reconciliation_status: "reconciled"
    }]
  });
  const r = calculateExpenseLedger({ expenses, movements, asOf: "2026-11-30" });
  assert.equal(r.accruedInPeriod, 1000);
  assert.equal(r.paidInPeriod, 250);
  assert.equal(r.outstandingAsOf, 750);
});


test("adapter rejects malformed dates, months and non-boolean confirmation", () => {
  assert.throws(() => mapMovementRecord({
    movement_id: "m1", date: "2026-02-30", type: "commission_receipt", amount: 100, currency: "RUB"
  }), /valid YYYY-MM-DD/);
  assert.throws(() => mapMovementRecord({
    movement_id: "m2", date: "2026-11-02", type: "agent_payout", amount: 100, currency: "RUB",
    compensation_month: "2026-13"
  }), /YYYY-MM/);
  assert.throws(() => mapDealRecord({
    deal_id: "d1", deal_type: "standard", currency: "RUB", expected_commission_confirmed: "true"
  }), /must be boolean/);
});

test("adapter enforces evidence and links required by financial event type", () => {
  assert.throws(() => mapDealRecord({
    deal_id: "d1", deal_type: "standard", currency: "RUB",
    expected_commission: 100000, expected_commission_confirmed: true
  }), /requires evidence_refs/);
  assert.throws(() => mapMovementRecord({
    movement_id: "m1", date: "2026-11-02", type: "agent_payout", amount: 1000, currency: "RUB"
  }), /requires agent_id and compensation_month/);
  assert.throws(() => mapMovementRecord({
    movement_id: "m2", date: "2026-11-02", type: "expense_payment", amount: 1000, currency: "RUB"
  }), /requires expense_id/);
  assert.throws(() => mapExpenseRecord({
    expense_id: "e1", status: "accrued", amount: 100, currency: "RUB", category: "rent",
    cost_type: "fixed", cost_class: "company_overhead"
  }), /requires incurred_date and evidence_ref/);
  assert.throws(() => mapExpenseRecord({
    expense_id: "e2", status: "planned", amount: 100, currency: "RUB", category: "rent",
    cost_type: "fixed", cost_class: "company_overhead"
  }), /requires valid planned_date/);
  assert.throws(() => mapExpenseRecord({
    expense_id: "e3", status: "accrued", amount: 100, currency: "RUB", category: "repair",
    incurred_date: "2026-11-01", evidence_ref: "invoice-3", cost_type: "variable", cost_class: "direct_deal_cost"
  }), /requires deal_id/);
});


test("confirmed commission requires both a positive amount and evidence", () => {
  assert.throws(() => mapDealRecord({
    deal_id: "d1", deal_type: "standard", currency: "RUB",
    expected_commission_confirmed: true, evidence_refs: ["contract-1"]
  }), /requires a positive amount/);
});

test("register adapter rejects duplicate IDs in every register", () => {
  const deal = { deal_id: "d1", deal_type: "standard", currency: "RUB" };
  const movement = { movement_id: "m1", date: "2026-11-02", type: "other_inflow", amount: 10, currency: "RUB" };
  const expense = {
    expense_id: "e1", status: "planned", amount: 10, currency: "RUB", category: "rent",
    planned_date: "2026-11-10", cost_type: "fixed", cost_class: "company_overhead"
  };
  assert.throws(() => mapFinanceRegisters({ deals: [deal, deal] }), /duplicate deal_id/);
  assert.throws(() => mapFinanceRegisters({ movements: [movement, movement] }), /duplicate movement_id/);
  assert.throws(() => mapFinanceRegisters({ expenses: [expense, expense] }), /duplicate expense_id/);
});

test("register adapter rejects broken links but permits explicitly unallocated commission movements", () => {
  assert.throws(() => mapFinanceRegisters({
    deals: [{ deal_id: "d1", deal_type: "standard", currency: "RUB" }],
    movements: [{
      movement_id: "m1", date: "2026-11-02", type: "commission_receipt",
      amount: 100, currency: "RUB", deal_id: "missing-deal"
    }]
  }), /references unknown deal_id/);
  assert.throws(() => mapFinanceRegisters({
    expenses: [{
      expense_id: "e1", status: "planned", amount: 10, currency: "RUB", category: "rent",
      planned_date: "2026-11-10", cost_type: "fixed", cost_class: "company_overhead"
    }],
    movements: [{
      movement_id: "m1", date: "2026-11-02", type: "expense_payment",
      amount: 10, currency: "RUB", expense_id: "missing-expense"
    }]
  }), /references unknown expense_id/);
  assert.throws(() => mapFinanceRegisters({
    deals: [{ deal_id: "d1", deal_type: "standard", currency: "RUB" }],
    expenses: [{
      expense_id: "e1", status: "accrued", amount: 10, currency: "RUB", category: "fee",
      incurred_date: "2026-11-01", evidence_ref: "invoice-1", cost_type: "variable",
      cost_class: "direct_deal_cost", deal_id: "missing-deal"
    }]
  }), /references unknown deal_id/);
  const valid = mapFinanceRegisters({
    movements: [{
      movement_id: "m-unallocated", date: "2026-11-02", type: "commission_receipt",
      amount: 100, currency: "RUB"
    }]
  });
  assert.equal(valid.movements[0].dealId, null);
});


test("agent adapter maps the canonical agent identity and compensation settings", () => {
  assert.deepEqual(mapAgentRecord({
    agent_id: "a1", display_name: "Agent One", currency: "RUB", guarantee_eligible: true
  }), {
    agentId: "a1", displayName: "Agent One", currency: "RUB", guaranteeEligible: true
  });
  assert.throws(() => mapAgentRecord({ agent_id: "a1", guarantee_eligible: "yes" }), /must be boolean/);
  const mapped = mapFinanceRegisters({ agents: [{ agent_id: "a1" }] });
  assert.equal(mapped.agents[0].currency, "RUB");
});
