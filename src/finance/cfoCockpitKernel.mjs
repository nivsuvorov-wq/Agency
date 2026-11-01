const TYPES = new Set([
  "commission_receipt", "commission_refund", "agent_payout", "expense_payment",
  "tax_payment", "owner_distribution", "internal_transfer", "other_inflow", "other_outflow"
]);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const round = (n) => Math.round(n * 100) / 100;
const sum = (xs) => round(xs.reduce((a, b) => a + b, 0));

function dateOk(value) {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const d = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
function validateMovement(m) {
  if (!m || typeof m !== "object" || typeof m.movementId !== "string" || !m.movementId) throw new TypeError("movementId is required");
  if (!dateOk(m.date)) throw new TypeError("movement date must be a valid YYYY-MM-DD date");
  if (!TYPES.has(m.type)) throw new TypeError("unsupported movement type");
  if (typeof m.amount !== "number" || !Number.isFinite(m.amount) || m.amount <= 0) throw new TypeError("amount must be positive");
  if (typeof m.currency !== "string" || !m.currency) throw new TypeError("currency is required");
}
function checkedMovements(movements) {
  const ids = new Set();
  for (const m of movements) {
    validateMovement(m);
    if (ids.has(m.movementId)) throw new Error("duplicate movementId");
    ids.add(m.movementId);
  }
  return movements;
}
const inPeriod = (m, from, to) => (!from || m.date >= from) && (!to || m.date <= to);
const confirmed = (movements) => movements.filter((m) => m.reconciliationStatus === "reconciled");

export function calculateCashSummary({ movements = [], from = null, to = null, openingBalance = null, currency = "RUB" } = {}) {
  checkedMovements(movements);
  if (from && !dateOk(from)) throw new TypeError("invalid from date");
  if (to && !dateOk(to)) throw new TypeError("invalid to date");
  if (from && to && from > to) throw new RangeError("from must not be after to");
  if (openingBalance !== null && (typeof openingBalance !== "number" || !Number.isFinite(openingBalance))) throw new TypeError("opening balance must be finite or null");
  const period = movements.filter((m) => inPeriod(m, from, to));
  if (period.some((m) => m.currency !== currency)) throw new Error("mixed currencies require an approved FX policy");
  const rows = confirmed(period);
  const unverified = period.filter((m) => m.reconciliationStatus !== "reconciled");
  const total = (type) => sum(rows.filter((m) => m.type === type).map((m) => m.amount));
  const receipts = total("commission_receipt");
  const refunds = total("commission_refund");
  const inflows = sum([receipts, total("other_inflow")]);
  const outflows = sum([
    refunds, total("agent_payout"), total("expense_payment"), total("tax_payment"),
    total("owner_distribution"), total("other_outflow")
  ]);
  const netMovement = sum([inflows, -outflows]);
  const hasData = openingBalance !== null || rows.some((m) => m.type !== "internal_transfer");
  return {
    hasConfirmedData: hasData, currency, openingBalance,
    grossCommissionReceipts: receipts, commissionRefunds: refunds,
    netCommissionReceipts: sum([receipts, -refunds]),
    agentPayouts: total("agent_payout"), paidExpenses: total("expense_payment"),
    taxPayments: total("tax_payment"), ownerDistributions: total("owner_distribution"),
    internalTransfersExcluded: total("internal_transfer"), netCashMovement: netMovement,
    closingBalance: hasData && openingBalance !== null ? sum([openingBalance, netMovement]) : null,
    confirmedMovementCount: rows.length, unreconciledMovementCount: unverified.length,
    unreconciledAmount: sum(unverified.map((m) => m.amount))
  };
}

export function calculateDealLedger({ deals = [], movements = [], asOf = null } = {}) {
  checkedMovements(movements);
  if (asOf && !dateOk(asOf)) throw new TypeError("invalid asOf date");
  const rowsInScope = confirmed(movements).filter((m) => !asOf || m.date <= asOf);
  const ids = new Set();
  for (const d of deals) {
    if (!d || typeof d.dealId !== "string" || !d.dealId) throw new TypeError("dealId is required");
    if (ids.has(d.dealId)) throw new Error("duplicate dealId");
    ids.add(d.dealId);
    if (d.expectedCommissionConfirmed && (typeof d.expectedCommission !== "number" || !Number.isFinite(d.expectedCommission) || d.expectedCommission <= 0)) throw new TypeError("confirmed expected commission must be positive");
  }
  const rows = deals.map((d) => {
    const linked = rowsInScope.filter((m) => m.dealId === d.dealId);
    const receipts = sum(linked.filter((m) => m.type === "commission_receipt").map((m) => m.amount));
    const refunds = sum(linked.filter((m) => m.type === "commission_refund").map((m) => m.amount));
    const net = sum([receipts, -refunds]);
    const basis = d.expectedCommissionConfirmed === true && Array.isArray(d.evidenceRefs) && d.evidenceRefs.length > 0;
    const currencyMismatch = linked.some((m) => m.currency !== (d.currency || "RUB"));
    const refundReview = refunds > 0;
    const receivable = basis && !currencyMismatch && !refundReview ? Math.max(0, round(d.expectedCommission - net)) : null;
    const overReceived = basis && !currencyMismatch && !refundReview ? Math.max(0, round(net - d.expectedCommission)) : null;
    let status = "basis_unconfirmed";
    if (basis && currencyMismatch) status = "currency_review";
    else if (basis && refundReview) status = "refund_review";
    else if (basis && overReceived > 0) status = "over_received_review";
    else if (basis && receivable > 0) status = "awaiting_receipt";
    else if (basis) status = "settled";
    return {
      dealId: d.dealId, agentId: d.agentId || null, currency: d.currency || "RUB",
      expectedCommission: basis ? d.expectedCommission : null, grossReceipts: receipts,
      refunds, netReceived: net, receivable, overReceived, status
    };
  });
  const unallocatedMovements = rowsInScope.filter((m) =>
    ["commission_receipt", "commission_refund"].includes(m.type) && (!m.dealId || !ids.has(m.dealId))
  );
  const unreconciledMovements = movements.filter((m) => m.reconciliationStatus !== "reconciled" && (!asOf || m.date <= asOf));
  return {
    rows, unallocatedMovements, unreconciledMovements,
    receivableTotal: sum(rows.filter((r) => r.receivable !== null).map((r) => r.receivable))
  };
}

function payoutDate(month) {
  if (typeof month !== "string" || !MONTH.test(month)) throw new TypeError("month must be a valid YYYY-MM");
  const [year, mm] = month.split("-").map(Number);
  if (mm < 1 || mm > 12) throw new TypeError("invalid month");
  return new Date(Date.UTC(year, mm, 15)).toISOString().slice(0, 10);
}

export function calculateAgentMonthlyCompensation({ agent, deals = [], movements = [], month } = {}) {
  if (!agent || !agent.agentId) throw new TypeError("agentId is required");
  const dueDate = payoutDate(month);
  checkedMovements(movements);
  const all = confirmed(movements);
  const monthRows = all.filter((m) => m.date.slice(0, 7) === month);
  const dealMap = new Map();
  for (const d of deals) {
    if (!d || !d.dealId) throw new TypeError("dealId is required");
    if (d.expectedCommissionConfirmed && (typeof d.expectedCommission !== "number" || !Number.isFinite(d.expectedCommission) || d.expectedCommission <= 0)) throw new TypeError("confirmed expected commission must be positive");
    if (dealMap.has(d.dealId)) throw new Error("duplicate dealId");
    dealMap.set(d.dealId, d);
  }
  const review = [];
  const unverified = movements.filter((m) => m.reconciliationStatus !== "reconciled" && m.date.slice(0, 7) === month);
  for (const m of unverified) {
    const d = m.dealId ? dealMap.get(m.dealId) : null;
    const unallocatedCommission = ["commission_receipt", "commission_refund"].includes(m.type) && (!m.dealId || !d);
    const unallocatedAgentPayout = m.type === "agent_payout" && (!m.agentId || !MONTH.test(m.compensationMonth || ""));
    if (unallocatedCommission || unallocatedAgentPayout || (d && d.agentId === agent.agentId) || (m.type === "agent_payout" && m.agentId === agent.agentId)) {
      review.push(m.movementId + ": unreconciled or unallocated movement");
    }
  }
  const receiptDealIds = new Set(monthRows.filter((m) => m.type === "commission_receipt").map((m) => m.dealId));
  const eligible = [];
  for (const id of receiptDealIds) {
    const d = dealMap.get(id);
    if (!d) { review.push("receipt cannot be matched to deal"); continue; }
    if (!d.agentId) { review.push("deal has no assigned agent"); continue; }
    if (d.agentId !== agent.agentId) continue;
    const lifetime = all.filter((m) => m.dealId === id);
    const dealReceipts = sum(lifetime.filter((m) => m.type === "commission_receipt").map((m) => m.amount));
    const monthReceipts = sum(monthRows.filter((m) => m.dealId === id && m.type === "commission_receipt").map((m) => m.amount));
    const refunds = sum(lifetime.filter((m) => m.type === "commission_refund").map((m) => m.amount));
    const basis = d.expectedCommissionConfirmed === true && Array.isArray(d.evidenceRefs) && d.evidenceRefs.length > 0;
    if (!basis) review.push(id + ": commission basis/evidence not confirmed");
    if (lifetime.some((m) => m.currency !== (d.currency || "RUB"))) review.push(id + ": currency mismatch");
    if (refunds > 0) review.push(id + ": commission refund requires review");
    if (basis && Math.abs(dealReceipts - d.expectedCommission) > 0.01) review.push(id + ": partial or mismatched receipt");
    if (basis && Math.abs(dealReceipts - monthReceipts) <= 0.01 && refunds === 0) {
      let deductions = 0;
      for (const x of (d.directDeductions || [])) {
        if (typeof x.amount !== "number" || !Number.isFinite(x.amount) || x.amount <= 0) throw new TypeError("invalid direct deduction");
        if (x.alreadyNetOfReceipt === true) continue;
        if (x.approvalStatus !== "approved" || !x.evidenceRef) { review.push(id + ": direct deduction not approved/evidenced"); continue; }
        deductions += x.amount;
      }
      const base = round(monthReceipts - deductions);
      if (base < 0) review.push(id + ": deductions exceed receipt");
      else eligible.push({ dealId: id, dealType: d.dealType === "own_client" ? "own_client" : "standard", base });
    }
  }
  const count = eligible.length;
  const standardRate = count >= 3 ? 0.4 : count === 2 ? 0.35 : count === 1 ? 0.3 : 0;
  const breakdown = eligible.map((d) => {
    const rate = d.dealType === "own_client" ? 0.45 : standardRate;
    return { dealId: d.dealId, dealType: d.dealType, base: d.base, rate, variableCompensation: round(d.base * rate) };
  });
  const variable = sum(breakdown.map((d) => d.variableCompensation));
  const hasReceipt = monthRows.some((m) => m.type === "commission_receipt" && dealMap.get(m.dealId)?.agentId === agent.agentId);
  const guarantee = agent.guaranteeEligible === true;
  const malformedAgentPayouts = all.filter((m) => m.type === "agent_payout" && ((!m.agentId && m.compensationMonth === month) || (!MONTH.test(m.compensationMonth || "") && m.date.slice(0, 7) === payoutDueDate.slice(0, 7))));
  if (malformedAgentPayouts.length) review.push("agent payout missing agent or compensation month");
  const agentPayoutRows = all.filter((m) => m.type === "agent_payout" && m.compensationMonth === month);
  const agentCurrency = agent.currency || "RUB";
  const ownPayoutRows = agentPayoutRows.filter((m) => m.agentId === agent.agentId);
  if (ownPayoutRows.some((m) => m.currency !== agentCurrency)) review.push("agent payout currency mismatch");
  const paid = sum(ownPayoutRows.filter((m) => m.currency === agentCurrency).map((m) => m.amount));
  let status = "calculated";
  let payable = guarantee ? Math.max(variable, 30000) : variable;
  if (review.length) { status = "review_required"; payable = null; }
  else if (!hasReceipt && !guarantee) { status = deals.some((d) => d.agentId === agent.agentId) ? "no_paid_deals" : "no_data"; payable = null; }
  return {
    agentId: agent.agentId, month, payoutDueDate: dueDate, status, paidDealCount: count,
    standardRate, breakdown, variableCompensation: variable, guaranteeEligible: guarantee,
    guaranteeAmount: guarantee ? 30000 : 0, payable, paidToAgent: paid,
    remainingPayable: payable === null ? null : Math.max(0, round(payable - paid)),
    overpaidToAgent: payable === null ? null : Math.max(0, round(paid - payable)),
    reviewReasons: [...new Set(review)]
  };
}