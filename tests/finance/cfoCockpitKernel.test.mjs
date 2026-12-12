import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateCashSummary,
  calculateDealLedger,
  calculateAgentMonthlyCompensation,
  calculateAgentCompensationBalance,
  calculateExpenseLedger
} from "../../src/finance/cfoCockpitKernel.mjs";

const movement = (movementId, date, type, amount, extra = {}) => ({
  movementId, date, type, amount, currency: "RUB", reconciliationStatus: "reconciled", ...extra
});
const deal = (dealId, agentId = "a1", extra = {}) => ({
  dealId, agentId, dealType: "standard", currency: "RUB", expectedCommission: 1000,
  expectedCommissionConfirmed: true, evidenceRefs: ["evidence-" + dealId], ...extra
});

test("cash summary treats each inflow and outflow independently and excludes internal transfers", () => {
  const r = calculateCashSummary({
    openingBalance: 1000, from: "2026-11-01", to: "2026-11-30",
    movements: [
      movement("m1", "2026-11-02", "commission_receipt", 500),
      movement("m2", "2026-11-03", "other_outflow", 100),
      movement("m3", "2026-11-04", "agent_payout", 50),
      movement("m4", "2026-11-05", "expense_payment", 150),
      movement("m5", "2026-11-06", "tax_payment", 20),
      movement("m6", "2026-11-07", "internal_transfer", 300)
    ]
  });
  assert.equal(r.grossCommissionReceipts, 500);
  assert.equal(r.internalTransfersExcluded, 300);
  assert.equal(r.netCashMovement, 180);
  assert.equal(r.closingBalance, 1180);
});

test("mixed currencies are rejected rather than summed", () => {
  assert.throws(() => calculateCashSummary({ movements: [
    movement("m1", "2026-11-02", "commission_receipt", 500),
    movement("m2", "2026-11-03", "commission_receipt", 100, { currency: "USD" })
  ] }), /mixed currencies/);
});

test("unreconciled operations are visible but excluded from confirmed cash", () => {
  const r = calculateCashSummary({ movements: [
    movement("m1", "2026-11-02", "commission_receipt", 500, { reconciliationStatus: "unreconciled" })
  ] });
  assert.equal(r.grossCommissionReceipts, 0);
  assert.equal(r.unreconciledMovementCount, 1);
  assert.equal(r.unreconciledAmount, 500);
  assert.equal(r.hasConfirmedData, false);
});

test("empty cash period without opening balance is not confirmed zero", () => {
  const r = calculateCashSummary();
  assert.equal(r.hasConfirmedData, false);
  assert.equal(r.closingBalance, null);
});

test("deal ledger carries receivable across months and requires evidence", () => {
  const r = calculateDealLedger({
    deals: [
      deal("d1", "a1", { dduDate: "2026-10-03" }),
      deal("d2", "a1", { expectedCommissionConfirmed: false, evidenceRefs: [] })
    ],
    movements: [movement("m1", "2026-11-01", "commission_receipt", 400, { dealId: "d1" })],
    asOf: "2026-11-30"
  });
  assert.equal(r.rows[0].receivable, 600);
  assert.equal(r.rows[0].status, "awaiting_receipt");
  assert.equal(r.rows[1].receivable, null);
  assert.equal(r.receivableTotal, 600);
});

test("deal ledger surfaces unreconciled movements separately", () => {
  const r = calculateDealLedger({
    deals: [deal("d1")],
    movements: [movement("m1", "2026-11-01", "commission_receipt", 1000, { dealId: "d1", reconciliationStatus: "unreconciled" })]
  });
  assert.equal(r.unreconciledMovements.length, 1);
  assert.equal(r.rows[0].grossReceipts, 0);
});

test("deal ledger blocks receivable on currency mismatch", () => {
  const r = calculateDealLedger({
    deals: [deal("d1")],
    movements: [movement("m1", "2026-11-01", "commission_receipt", 1000, { dealId: "d1", currency: "USD" })]
  });
  assert.equal(r.rows[0].status, "currency_review");
  assert.equal(r.rows[0].receivable, null);
});

test("deal ledger does not net independent outflows against recorded commission receipts", () => {
  const r = calculateDealLedger({
    deals: [deal("d1")],
    movements: [
      movement("m1", "2026-11-01", "commission_receipt", 1000, { dealId: "d1" }),
      movement("m2", "2026-11-02", "other_outflow", 100, { dealId: "d1" })
    ]
  });
  assert.equal(r.rows[0].status, "settled");
  assert.equal(r.rows[0].grossReceipts, 1000);
  assert.equal(r.rows[0].netReceived, 1000);
  assert.equal(r.rows[0].receivable, 0);
});

test("one fully paid standard deal uses 30 percent and pays on the 15th next month", () => {
  const r = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals: [deal("d1")],
    movements: [movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" })],
    month: "2026-11"
  });
  assert.equal(r.status, "calculated");
  assert.equal(r.paidDealCount, 1);
  assert.equal(r.standardRate, 0.3);
  assert.equal(r.payable, 300);
  assert.equal(r.payoutDueDate, "2026-12-15");
});

test("invalid confirmed commission amount is rejected", () => {
  assert.throws(() => calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals: [deal("d1", "a1", { expectedCommission: NaN })],
    movements: [movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" })],
    month: "2026-11"
  }), /confirmed expected commission/);
});

test("two standard deals use 35 percent on both", () => {
  const ds = [deal("d1"), deal("d2")];
  const ms = ds.map((d, i) => movement("m" + i, "2026-11-10", "commission_receipt", 1000, { dealId: d.dealId }));
  const r = calculateAgentMonthlyCompensation({ agent: { agentId: "a1" }, deals: ds, movements: ms, month: "2026-11" });
  assert.equal(r.paidDealCount, 2);
  assert.deepEqual(r.breakdown.map((x) => x.rate), [0.35, 0.35]);
  assert.equal(r.payable, 700);
});

test("own-client deal counts toward tier but retains 45 percent", () => {
  const ds = [deal("d1"), deal("d2"), deal("d3", "a1", { dealType: "own_client" })];
  const ms = ds.map((d, i) => movement("m" + i, "2026-11-10", "commission_receipt", 1000, { dealId: d.dealId }));
  const r = calculateAgentMonthlyCompensation({ agent: { agentId: "a1" }, deals: ds, movements: ms, month: "2026-11" });
  assert.equal(r.paidDealCount, 3);
  assert.equal(r.standardRate, 0.4);
  assert.deepEqual(r.breakdown.map((x) => x.rate), [0.4, 0.4, 0.45]);
  assert.equal(r.payable, 1250);
});

test("guarantee is a floor and is not added to variable compensation", () => {
  const r = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1", guaranteeEligible: true }, deals: [deal("d1")],
    movements: [movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" })],
    month: "2026-11"
  });
  assert.equal(r.variableCompensation, 300);
  assert.equal(r.payable, 30000);
});

test("partial receipt blocks automatic agent payout", () => {
  const r = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals: [deal("d1")],
    movements: [movement("m1", "2026-11-10", "commission_receipt", 400, { dealId: "d1" })],
    month: "2026-11"
  });
  assert.equal(r.status, "review_required");
  assert.equal(r.payable, null);
  assert.match(r.reviewReasons.join(" "), /partial/);
});

test("unreconciled receipt blocks automatic payout instead of disappearing", () => {
  const r = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals: [deal("d1")],
    movements: [movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1", reconciliationStatus: "unreconciled" })],
    month: "2026-11"
  });
  assert.equal(r.status, "review_required");
  assert.equal(r.payable, null);
});

test("agent payout with an unknown agent is blocked for review", () => {
  const r = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals: [deal("d1")],
    movements: [
      movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" }),
      movement("m2", "2026-12-15", "agent_payout", 100, { compensationMonth: "2026-11" })
    ], month: "2026-11"
  });
  assert.equal(r.status, "review_required");
  assert.equal(r.payable, null);
});

test("independent later outflow does not reduce agent compensation from a recorded receipt", () => {
  const r = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals: [deal("d1")],
    movements: [
      movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" }),
      movement("m2", "2026-11-20", "other_outflow", 100, { dealId: "d1" })
    ],
    month: "2026-11"
  });
  assert.equal(r.status, "calculated");
  assert.equal(r.payable, 300);
});

test("only approved, evidenced direct deductions reduce agent base", () => {
  const r = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" },
    deals: [deal("d1", "a1", { directDeductions: [{ amount: 200, approvalStatus: "approved", evidenceRef: "doc-1" }] })],
    movements: [movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" })],
    month: "2026-11"
  });
  assert.equal(r.breakdown[0].base, 800);
  assert.equal(r.payable, 240);
});

test("unapproved direct deduction blocks calculation", () => {
  const r = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" },
    deals: [deal("d1", "a1", { directDeductions: [{ amount: 200, approvalStatus: "pending" }] })],
    movements: [movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" })],
    month: "2026-11"
  });
  assert.equal(r.status, "review_required");
  assert.equal(r.payable, null);
});

test("agent payout in another currency blocks automatic calculation", () => {
  const r = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals: [deal("d1")],
    movements: [
      movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" }),
      movement("m2", "2026-12-15", "agent_payout", 100, { agentId: "a1", compensationMonth: "2026-11", currency: "USD" })
    ], month: "2026-11"
  });
  assert.equal(r.status, "review_required");
  assert.equal(r.payable, null);
});

test("recorded agent payout reduces remaining payable for its compensation month", () => {
  const r = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals: [deal("d1")],
    movements: [
      movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" }),
      movement("m2", "2026-12-15", "agent_payout", 100, { agentId: "a1", compensationMonth: "2026-11" })
    ],
    month: "2026-11"
  });
  assert.equal(r.payable, 300);
  assert.equal(r.paidToAgent, 100);
  assert.equal(r.remainingPayable, 200);
  assert.equal(r.overpaidToAgent, 0);
});


test("agent monthly compensation ignores receipts belonging to other agents", () => {
  const deals = [deal("d1", "a1"), deal("d2", "a2", { expectedCommission: 2000 })];
  const movements = [
    movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" }),
    movement("m2", "2026-11-11", "commission_receipt", 2000, { dealId: "d2" })
  ];
  const a1 = calculateAgentMonthlyCompensation({ agent: { agentId: "a1" }, deals, movements, month: "2026-11" });
  const a2 = calculateAgentMonthlyCompensation({ agent: { agentId: "a2" }, deals, movements, month: "2026-11" });
  assert.equal(a1.status, "calculated");
  assert.equal(a1.paidDealCount, 1);
  assert.equal(a1.payable, 300);
  assert.equal(a2.status, "calculated");
  assert.equal(a2.paidDealCount, 1);
  assert.equal(a2.payable, 600);
});

test("unreconciled unallocated commission receipt blocks agent calculation", () => {
  const r = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals: [],
    movements: [movement("m1", "2026-11-10", "commission_receipt", 1000, { reconciliationStatus: "unreconciled" })],
    month: "2026-11"
  });
  assert.equal(r.status, "review_required");
  assert.equal(r.payable, null);
  assert.match(r.reviewReasons.join(" "), /unallocated movement/);
});

test("unreconciled agent payout without an agent link blocks calculation", () => {
  const r = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals: [deal("d1")],
    movements: [
      movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" }),
      movement("m2", "2026-11-15", "agent_payout", 100, { compensationMonth: "2026-11", reconciliationStatus: "unreconciled" })
    ],
    month: "2026-11"
  });
  assert.equal(r.status, "review_required");
  assert.equal(r.payable, null);
});


test("reconciled agent payout without a compensation month blocks calculation", () => {
  const r = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals: [deal("d1")],
    movements: [
      movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" }),
      movement("m2", "2026-12-15", "agent_payout", 100, { agentId: "a1" })
    ],
    month: "2026-11"
  });
  assert.equal(r.status, "review_required");
  assert.equal(r.payable, null);
  assert.match(r.reviewReasons.join(" "), /compensation month/);
});



const expense = (expenseId, extra = {}) => ({
  expenseId, status: "accrued", amount: 1000, currency: "RUB", category: "rent",
  incurredDate: "2026-11-01", dueDate: "2026-11-10", costType: "fixed",
  costClass: "company_overhead", evidenceRef: "invoice-" + expenseId, ...extra
});

test("expense ledger separates accrued obligations from reconciled cash payments", () => {
  const r = calculateExpenseLedger({
    expenses: [expense("e1")],
    movements: [movement("m1", "2026-11-08", "expense_payment", 400, { expenseId: "e1" })],
    from: "2026-11-01", to: "2026-11-30", asOf: "2026-11-30"
  });
  assert.equal(r.accruedInPeriod, 1000);
  assert.equal(r.paidInPeriod, 400);
  assert.equal(r.outstandingAsOf, 600);
  assert.equal(r.rows[0].calculatedStatus, "partially_paid");
});

test("expense ledger carries prior-month outstanding obligations forward", () => {
  const r = calculateExpenseLedger({
    expenses: [expense("e1", { incurredDate: "2026-10-20" })],
    movements: [],
    from: "2026-11-01", to: "2026-11-30", asOf: "2026-11-30"
  });
  assert.equal(r.rows.length, 0);
  assert.equal(r.outstandingAsOf, 1000);
  assert.equal(r.outstandingCount, 1);
});

test("planned expenses are separate from accrued obligations", () => {
  const r = calculateExpenseLedger({
    expenses: [expense("e1", { status: "planned", incurredDate: undefined, plannedDate: "2026-11-10" })]
  });
  assert.equal(r.plannedInPeriod, 1000);
  assert.equal(r.accruedInPeriod, 0);
  assert.equal(r.outstandingAsOf, 0);
  assert.equal(r.rows[0].calculatedStatus, "planned");
});

test("accrued expense without evidence is excluded from confirmed obligation total", () => {
  const r = calculateExpenseLedger({ expenses: [expense("e1", { evidenceRef: "" })] });
  assert.equal(r.accruedInPeriod, 0);
  assert.equal(r.outstandingAsOf, 0);
  assert.equal(r.rows[0].calculatedStatus, "review_required");
  assert.match(r.rows[0].reviewReasons.join(" "), /lacks evidence/);
});

test("expense marked paid without matching reconciled payment is flagged", () => {
  const r = calculateExpenseLedger({ expenses: [expense("e1", { status: "paid" })] });
  assert.equal(r.outstandingAsOf, 0);
  assert.equal(r.rows[0].calculatedStatus, "review_required");
  assert.match(r.rows[0].reviewReasons.join(" "), /payments are insufficient/);
});

test("unreconciled and unallocated expense payments are surfaced but not counted as paid", () => {
  const r = calculateExpenseLedger({
    expenses: [expense("e1")],
    movements: [
      movement("m1", "2026-11-08", "expense_payment", 400, { expenseId: "e1", reconciliationStatus: "unreconciled" }),
      movement("m2", "2026-11-09", "expense_payment", 200, { expenseId: "missing" }),
      movement("m3", "2026-11-10", "expense_payment", 100)
    ]
  });
  assert.equal(r.paidInPeriod, 0);
  assert.equal(r.unreconciledMovements.length, 1);
  assert.equal(r.unallocatedMovements.length, 2);
});

test("direct deal expenses require a deal link", () => {
  assert.throws(() => calculateExpenseLedger({
    expenses: [expense("e1", { costClass: "direct_deal_cost" })]
  }), /requires dealId/);
});

test("expense payment currency mismatch blocks confirmed paid total", () => {
  const r = calculateExpenseLedger({
    expenses: [expense("e1")],
    movements: [movement("m1", "2026-11-08", "expense_payment", 400, { expenseId: "e1", currency: "USD" })]
  });
  assert.equal(r.paidInPeriod, null);
  assert.equal(r.rows[0].paidToDate, 0);
  assert.equal(r.rows[0].outstanding, null);
  assert.equal(r.rows[0].calculatedStatus, "review_required");
});

test("expense marked paid with full reconciled payment is paid", () => {
  const r = calculateExpenseLedger({
    expenses: [expense("e1", { status: "paid" })],
    movements: [movement("m1", "2026-11-08", "expense_payment", 1000, { expenseId: "e1" })]
  });
  assert.equal(r.rows[0].calculatedStatus, "paid");
  assert.equal(r.rows[0].outstanding, 0);
});


test("legacy commission refund remains a historical cash outflow without reducing deal commission", () => {
  const movements = [
    movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" }),
    movement("m2", "2026-11-20", "commission_refund", 250, { dealId: "d1" })
  ];
  const cash = calculateCashSummary({ movements, openingBalance: 5000 });
  assert.equal(cash.grossCommissionReceipts, 1000);
  assert.equal(cash.legacyCommissionRefunds, 250);
  assert.equal(cash.legacyCommissionRefundCount, 1);
  assert.equal(cash.netCashMovement, 750);
  assert.equal(cash.closingBalance, 5750);

  const ledger = calculateDealLedger({ deals: [deal("d1")], movements });
  assert.equal(ledger.rows[0].grossReceipts, 1000);
  assert.equal(ledger.rows[0].netReceived, 1000);
  assert.equal(ledger.rows[0].receivable, 0);
  assert.equal(ledger.legacyCommissionRefunds.length, 1);
  assert.equal(ledger.unallocatedMovements.length, 0);
});

test("legacy refund currency does not rewrite commission basis or block agent compensation", () => {
  const movements = [
    movement("m1", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" }),
    movement("m2", "2026-11-20", "commission_refund", 250, { dealId: "d1", currency: "USD" })
  ];
  const ledger = calculateDealLedger({ deals: [deal("d1")], movements });
  assert.equal(ledger.rows[0].status, "settled");
  assert.equal(ledger.rows[0].receivable, 0);

  const compensation = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals: [deal("d1")], movements, month: "2026-11"
  });
  assert.equal(compensation.status, "calculated");
  assert.equal(compensation.payable, 300);
});


test("cash summary exposes every cash-flow component without counting internal transfers in net movement", () => {
  const r = calculateCashSummary({
    openingBalance: 1000,
    movements: [
      movement("m1", "2026-11-02", "commission_receipt", 500),
      movement("m2", "2026-11-03", "other_inflow", 70),
      movement("m3", "2026-11-04", "agent_payout", 50),
      movement("m4", "2026-11-05", "expense_payment", 100),
      movement("m5", "2026-11-06", "tax_payment", 20),
      movement("m6", "2026-11-07", "owner_distribution", 30),
      movement("m7", "2026-11-08", "other_outflow", 40),
      movement("m8", "2026-11-09", "internal_transfer", 200)
    ]
  });
  assert.equal(r.grossCommissionReceipts, 500);
  assert.equal(r.otherInflows, 70);
  assert.equal(r.agentPayouts, 50);
  assert.equal(r.paidExpenses, 100);
  assert.equal(r.taxPayments, 20);
  assert.equal(r.ownerDistributions, 30);
  assert.equal(r.otherOutflows, 40);
  assert.equal(r.internalTransfersExcluded, 200);
  assert.equal(r.netCashMovement, 330);
  assert.equal(r.closingBalance, 1330);
});


test("fully paid commission received across multiple months requires explicit monthly allocation policy", () => {
  const deals = [deal("d1")];
  const movements = [
    movement("m1", "2026-11-10", "commission_receipt", 400, { dealId: "d1" }),
    movement("m2", "2026-12-10", "commission_receipt", 600, { dealId: "d1" })
  ];
  const november = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals, movements, month: "2026-11"
  });
  const december = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals, movements, month: "2026-12"
  });

  for (const result of [november, december]) {
    assert.equal(result.status, "review_required");
    assert.equal(result.payable, null);
    assert.equal(result.remainingPayable, null);
    assert.match(result.reviewReasons.join(" "), /span multiple months/);
  }
  assert.equal(november.paidDealCount, 0);
  assert.equal(december.paidDealCount, 0);
});

test("commission fully received within one month remains eligible for normal monthly calculation", () => {
  const result = calculateAgentMonthlyCompensation({
    agent: { agentId: "a1" }, deals: [deal("d1")],
    movements: [
      movement("m1", "2026-11-10", "commission_receipt", 400, { dealId: "d1" }),
      movement("m2", "2026-11-20", "commission_receipt", 600, { dealId: "d1" })
    ],
    month: "2026-11"
  });
  assert.equal(result.status, "calculated");
  assert.equal(result.paidDealCount, 1);
  assert.equal(result.variableCompensation, 300);
  assert.equal(result.payable, 300);
});


test("cumulative agent balance carries a later registered payout against its original month", () => {
  const result = calculateAgentCompensationBalance({
    agent: { agentId: "a1" },
    deals: [deal("d1")],
    movements: [
      movement("receipt-nov", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" }),
      movement("payout-dec", "2026-12-15", "agent_payout", 100, {
        agentId: "a1", compensationMonth: "2026-11"
      })
    ],
    fromMonth: "2026-11",
    throughMonth: "2026-12"
  });

  assert.equal(result.status, "calculated");
  assert.equal(result.totalAccrued, 300);
  assert.equal(result.totalPaid, 100);
  assert.equal(result.outstanding, 200);
  assert.deepEqual(result.months.map((row) => row.month), ["2026-11", "2026-12"]);
  assert.equal(result.months[0].accrued, 300);
  assert.equal(result.months[0].paid, 100);
  assert.equal(result.months[0].outstanding, 200);
  assert.equal(result.months[1].accrued, 0);
});

test("cumulative agent balance does not count payouts dated after the as-of month", () => {
  const result = calculateAgentCompensationBalance({
    agent: { agentId: "a1" },
    deals: [deal("d1")],
    movements: [
      movement("receipt-nov", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" }),
      movement("payout-jan", "2027-01-15", "agent_payout", 100, {
        agentId: "a1", compensationMonth: "2026-11"
      })
    ],
    fromMonth: "2026-11",
    throughMonth: "2026-12"
  });
  assert.equal(result.totalAccrued, 300);
  assert.equal(result.totalPaid, 0);
  assert.equal(result.outstanding, 300);
});

test("cumulative agent balance requires review when a payout exceeds its monthly accrual", () => {
  const result = calculateAgentCompensationBalance({
    agent: { agentId: "a1" },
    deals: [deal("d1")],
    movements: [
      movement("receipt-nov", "2026-11-10", "commission_receipt", 1000, { dealId: "d1" }),
      movement("payout-dec", "2026-12-15", "agent_payout", 350, {
        agentId: "a1", compensationMonth: "2026-11"
      })
    ],
    fromMonth: "2026-11",
    throughMonth: "2026-12"
  });
  assert.equal(result.status, "review_required");
  assert.equal(result.outstanding, null);
  assert.match(result.reviewReasons.join(" "), /exceeds monthly accrued compensation/);
});


test("cumulative agent balance excludes commission receipts recorded after the as-of date", () => {
  const result = calculateAgentCompensationBalance({
    agent: { agentId: "a1" },
    deals: [deal("d1")],
    movements: [
      movement("receipt-after-cutoff", "2026-11-25", "commission_receipt", 1000, { dealId: "d1" })
    ],
    fromMonth: "2026-11",
    throughMonth: "2026-11"
  });
  assert.equal(result.status, "calculated");
  assert.equal(result.totalAccrued, 0);
  assert.equal(result.totalPaid, 0);
  assert.equal(result.outstanding, 0);
});
