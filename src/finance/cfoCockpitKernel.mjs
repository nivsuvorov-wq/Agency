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
  // Legacy commission_refund rows remain historical cash outflows, but are never
  // netted against commission receipts or agent compensation.
  const legacyCommissionRefunds = total("commission_refund");
  const inflows = sum([receipts, total("other_inflow")]);
  const outflows = sum([
    legacyCommissionRefunds, total("agent_payout"), total("expense_payment"), total("tax_payment"),
    total("owner_distribution"), total("other_outflow")
  ]);
  const netMovement = sum([inflows, -outflows]);
  const hasData = openingBalance !== null || rows.some((m) => m.type !== "internal_transfer");
  return {
    hasConfirmedData: hasData, currency, openingBalance,
    grossCommissionReceipts: receipts,
    otherInflows: total("other_inflow"),
    legacyCommissionRefunds,
    legacyCommissionRefundCount: rows.filter((m) => m.type === "commission_refund").length,
    agentPayouts: total("agent_payout"), paidExpenses: total("expense_payment"),
    taxPayments: total("tax_payment"), ownerDistributions: total("owner_distribution"),
    otherOutflows: total("other_outflow"),
    internalTransfersExcluded: total("internal_transfer"), netCashMovement: netMovement,
    closingBalance: hasData && openingBalance !== null ? sum([openingBalance, netMovement]) : null,
    confirmedMovementCount: rows.length, unreconciledMovementCount: unverified.length,
    unreconciledAmount: sum(unverified.map((m) => m.amount))
  };
}


const EXPENSE_STATUSES = new Set(["planned", "accrued", "paid", "cancelled"]);
const EXPENSE_COST_TYPES = new Set(["fixed", "variable"]);
const EXPENSE_COST_CLASSES = new Set(["direct_deal_cost", "company_overhead"]);

function validateExpense(expense) {
  if (!expense || typeof expense !== "object" || typeof expense.expenseId !== "string" || !expense.expenseId) {
    throw new TypeError("expenseId is required");
  }
  if (!EXPENSE_STATUSES.has(expense.status)) throw new TypeError("unsupported expense status");
  if (typeof expense.amount !== "number" || !Number.isFinite(expense.amount) || expense.amount <= 0) throw new TypeError("expense amount must be positive");
  if (typeof expense.currency !== "string" || !expense.currency) throw new TypeError("expense currency is required");
  if (typeof expense.category !== "string" || !expense.category.trim()) throw new TypeError("expense category is required");
  if (!EXPENSE_COST_TYPES.has(expense.costType)) throw new TypeError("unsupported expense costType");
  if (!EXPENSE_COST_CLASSES.has(expense.costClass)) throw new TypeError("unsupported expense costClass");
  if (expense.incurredDate && !dateOk(expense.incurredDate)) throw new TypeError("invalid expense incurredDate");
  if (expense.plannedDate && !dateOk(expense.plannedDate)) throw new TypeError("invalid expense plannedDate");
  if (expense.dueDate && !dateOk(expense.dueDate)) throw new TypeError("invalid expense dueDate");
  if (["accrued", "paid"].includes(expense.status) && !dateOk(expense.incurredDate)) throw new TypeError("accrued expense requires a valid incurredDate");
  if (expense.status === "planned" && !dateOk(expense.plannedDate || expense.incurredDate)) throw new TypeError("planned expense requires plannedDate");
  if (expense.costClass === "direct_deal_cost" && (typeof expense.dealId !== "string" || !expense.dealId)) throw new TypeError("direct deal expense requires dealId");
}

export function calculateExpenseLedger({ expenses = [], movements = [], from = null, to = null, asOf = null, currency = "RUB" } = {}) {
  checkedMovements(movements);
  if (from && !dateOk(from)) throw new TypeError("invalid from date");
  if (to && !dateOk(to)) throw new TypeError("invalid to date");
  if (asOf && !dateOk(asOf)) throw new TypeError("invalid asOf date");
  if (from && to && from > to) throw new RangeError("from must not be after to");
  if (typeof currency !== "string" || !currency) throw new TypeError("currency is required");
  const cutoff = asOf || to || null;
  const expenseIds = new Set();
  for (const expense of expenses) {
    validateExpense(expense);
    if (expenseIds.has(expense.expenseId)) throw new Error("duplicate expenseId");
    expenseIds.add(expense.expenseId);
  }
  const expenseMap = new Map(expenses.map((expense) => [expense.expenseId, expense]));
  const eligibleMovements = movements.filter((m) => m.type === "expense_payment" && (!cutoff || m.date <= cutoff));
  const confirmedPayments = confirmed(eligibleMovements);
  const periodExpensePayments = eligibleMovements.filter((m) => inPeriod(m, from, to));
  const unallocatedMovements = periodExpensePayments.filter((m) => !m.expenseId || !expenseIds.has(m.expenseId));
  const unreconciledMovements = periodExpensePayments.filter((m) => m.reconciliationStatus !== "reconciled");
  const allRows = expenses.map((expense) => {
    const linked = eligibleMovements.filter((m) => m.expenseId === expense.expenseId);
    const paidRows = confirmedPayments.filter((m) => m.expenseId === expense.expenseId && m.currency === expense.currency);
    const paidToDate = sum(paidRows.map((m) => m.amount));
    const paidInPeriod = sum(paidRows.filter((m) => inPeriod(m, from, to)).map((m) => m.amount));
    const currencyMismatch = linked.some((m) => m.currency !== expense.currency);
    const evidenceConfirmed = typeof expense.evidenceRef === "string" && expense.evidenceRef.trim().length > 0;
    const isAccrued = ["accrued", "paid"].includes(expense.status);
    const reviewReasons = [];
    if (isAccrued && !evidenceConfirmed) reviewReasons.push("accrued expense lacks evidence");
    if (currencyMismatch) reviewReasons.push("expense payment currency mismatch");
    if (expense.status === "paid" && paidToDate + 0.01 < expense.amount) reviewReasons.push("expense marked paid but reconciled payments are insufficient");
    if (expense.status === "cancelled" && linked.length) reviewReasons.push("cancelled expense has linked payments");
    if (expense.status === "planned" && linked.length) reviewReasons.push("planned expense has linked payments");
    if (paidToDate - expense.amount > 0.01) reviewReasons.push("expense is overpaid");
    const confirmedAccrual = isAccrued && evidenceConfirmed && !currencyMismatch && expense.status !== "cancelled";
    let calculatedStatus = expense.status;
    if (reviewReasons.length) calculatedStatus = "review_required";
    else if (expense.status === "planned") calculatedStatus = "planned";
    else if (expense.status === "cancelled") calculatedStatus = "cancelled";
    else if (paidToDate - expense.amount > 0.01) calculatedStatus = "review_required";
    else if (paidToDate + 0.01 >= expense.amount) calculatedStatus = "paid";
    else if (paidToDate > 0) calculatedStatus = "partially_paid";
    else calculatedStatus = "accrued";
    const outstanding = confirmedAccrual && !reviewReasons.length && paidToDate - expense.amount <= 0.01
      ? Math.max(0, round(expense.amount - paidToDate))
      : null;
    const rowDate = expense.incurredDate || expense.plannedDate;
    return {
      expenseId: expense.expenseId, category: expense.category, currency: expense.currency,
      status: expense.status, calculatedStatus, amount: expense.amount,
      incurredDate: expense.incurredDate || null, plannedDate: expense.plannedDate || null,
      dueDate: expense.dueDate || null, costType: expense.costType, costClass: expense.costClass,
      dealId: expense.dealId || null, paidToDate, paidInPeriod,
      outstanding, evidenceConfirmed, allocationConfirmed: confirmedAccrual && !reviewReasons.length, reviewReasons, rowDate
    };
  });
  const rows = allRows.filter((row) => (!from || (row.rowDate && row.rowDate >= from)) && (!to || (row.rowDate && row.rowDate <= to)) && (!cutoff || (row.rowDate && row.rowDate <= cutoff)));
  const accruedRows = rows.filter((row) => ["accrued", "paid"].includes(row.status) && row.outstanding !== null);
  const plannedRows = rows.filter((row) => row.status === "planned");
  const currencyMismatchMovements = confirmedPayments.filter((m) => inPeriod(m, from, to) && m.expenseId && expenseMap.has(m.expenseId) && (m.currency !== currency || m.currency !== expenseMap.get(m.expenseId).currency));
  const allocatableExpenseIds = new Set(allRows.filter((row) => row.allocationConfirmed).map((row) => row.expenseId));
  const paidInPeriod = sum(confirmedPayments.filter((m) => inPeriod(m, from, to) && m.currency === currency && m.expenseId && allocatableExpenseIds.has(m.expenseId)).map((m) => m.amount));
  const outstandingRows = allRows.filter((row) => ["accrued", "paid"].includes(row.status) && row.outstanding !== null && (!cutoff || (row.incurredDate && row.incurredDate <= cutoff)));
  const reviewRows = allRows.filter((row) => row.reviewReasons.length > 0);
  return {
    rows, currency, accruedInPeriod: sum(accruedRows.map((row) => row.amount)),
    plannedInPeriod: sum(plannedRows.map((row) => row.amount)),
    paidInPeriod: currencyMismatchMovements.length ? null : paidInPeriod,
    outstandingAsOf: sum(outstandingRows.map((row) => row.outstanding)),
    outstandingCount: outstandingRows.filter((row) => row.outstanding > 0).length,
    unallocatedMovements, unreconciledMovements, reviewRows,
    currencyMismatchMovementCount: currencyMismatchMovements.length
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
    const net = receipts;
    const basis = d.expectedCommissionConfirmed === true && Array.isArray(d.evidenceRefs) && d.evidenceRefs.length > 0;
    // Only actual commission receipts participate in the commission ledger.
    // Legacy refund rows remain separately visible and cannot rewrite the basis.
    const receiptRows = linked.filter((m) => m.type === "commission_receipt");
    const currencyMismatch = receiptRows.some((m) => m.currency !== (d.currency || "RUB"));
    const receivable = basis && !currencyMismatch ? Math.max(0, round(d.expectedCommission - net)) : null;
    const overReceived = basis && !currencyMismatch ? Math.max(0, round(net - d.expectedCommission)) : null;
    let status = "basis_unconfirmed";
    if (basis && currencyMismatch) status = "currency_review";
    else if (basis && overReceived > 0) status = "over_received_review";
    else if (basis && receivable > 0) status = "awaiting_receipt";
    else if (basis) status = "settled";
    return {
      dealId: d.dealId, agentId: d.agentId || null, currency: d.currency || "RUB",
      expectedCommission: basis ? d.expectedCommission : null, grossReceipts: receipts,
      netReceived: net, receivable, overReceived, status
    };
  });
  const unallocatedMovements = rowsInScope.filter((m) =>
    m.type === "commission_receipt" && (!m.dealId || !ids.has(m.dealId))
  );
  const legacyCommissionRefunds = rowsInScope.filter((m) => m.type === "commission_refund");
  const unreconciledMovements = movements.filter((m) => m.reconciliationStatus !== "reconciled" && (!asOf || m.date <= asOf));
  return {
    rows, unallocatedMovements, legacyCommissionRefunds, unreconciledMovements,
    receivableTotal: sum(rows.filter((r) => r.receivable !== null).map((r) => r.receivable))
  };
}

function payoutDate(month) {
  if (typeof month !== "string" || !MONTH.test(month)) throw new TypeError("month must be a valid YYYY-MM");
  const [year, mm] = month.split("-").map(Number);
  if (mm < 1 || mm > 12) throw new TypeError("invalid month");
  return new Date(Date.UTC(year, mm, 15)).toISOString().slice(0, 10);
}


function enumerateMonths(fromMonth, throughMonth) {
  if (typeof fromMonth !== "string" || !MONTH.test(fromMonth)
    || typeof throughMonth !== "string" || !MONTH.test(throughMonth)
    || fromMonth > throughMonth) throw new TypeError("valid fromMonth and throughMonth range is required");
  const months = [];
  let [year, month] = fromMonth.split("-").map(Number);
  const [endYear, endMonth] = throughMonth.split("-").map(Number);
  while (year < endYear || (year === endYear && month <= endMonth)) {
    months.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month === 13) { year += 1; month = 1; }
  }
  return months;
}

/**
 * Builds an as-of cumulative agent obligation ledger for an explicit month range.
 * Payouts reduce the obligation only when their actual movement date is on/before
 * the through-month end and their compensationMonth identifies a month in range.
 * The underlying monthly accruals and financial movements are never rewritten.
 */
export function calculateAgentCompensationBalance({
  agent, deals = [], movements = [], fromMonth, throughMonth
} = {}) {
  if (!agent || !agent.agentId) throw new TypeError("agentId is required");
  const months = enumerateMonths(fromMonth, throughMonth);
  checkedMovements(movements);
  const all = confirmed(movements);
  const monthSet = new Set(months);
  const cutoffDate = throughMonth + "-31";
  const asOfMovements = movements.filter((movement) => movement.date <= cutoffDate);
  const monthRows = [];
  const reviewReasons = [];

  for (const month of months) {
    const result = calculateAgentMonthlyCompensation({ agent, deals, movements: asOfMovements, month });
    if (result.status === "review_required") {
      reviewReasons.push(...result.reviewReasons.map((reason) => month + ": " + reason));
      monthRows.push({
        month, status: result.status, accrued: null, paid: null, outstanding: null,
        payoutDueDate: result.payoutDueDate
      });
    } else {
      const accrued = result.status === "calculated" ? result.payable : 0;
      monthRows.push({
        month, status: result.status, accrued,
        paid: 0, outstanding: accrued,
        payoutDueDate: result.payoutDueDate
      });
    }
  }

  const payoutRows = all.filter((m) =>
    m.type === "agent_payout" && m.agentId === agent.agentId && m.date <= cutoffDate
  );
  for (const m of all) {
    if (m.type !== "agent_payout" || m.date > cutoffDate) continue;
    if (m.agentId === agent.agentId && !MONTH.test(m.compensationMonth || "")) {
      reviewReasons.push(m.movementId + ": payout missing valid compensation month");
    }
    if (!m.agentId && monthSet.has(m.compensationMonth)) {
      reviewReasons.push(m.movementId + ": payout missing agent attribution");
    }
  }

  const agentCurrency = agent.currency || "RUB";
  for (const payout of payoutRows) {
    if (!monthSet.has(payout.compensationMonth)) {
      reviewReasons.push(payout.movementId + ": payout compensation month outside requested balance range");
      continue;
    }
    if (payout.currency !== agentCurrency) {
      reviewReasons.push(payout.movementId + ": agent payout currency mismatch");
      continue;
    }
    const row = monthRows.find((item) => item.month === payout.compensationMonth);
    if (!row || row.accrued === null) continue;
    row.paid = round(row.paid + payout.amount);
  }

  for (const row of monthRows) {
    if (row.accrued === null) continue;
    row.outstanding = Math.max(0, round(row.accrued - row.paid));
    if (row.paid - row.accrued > 0.01) {
      reviewReasons.push(row.month + ": agent payout exceeds monthly accrued compensation");
    }
  }

  const unresolved = reviewReasons.length > 0;
  const totalAccrued = monthRows.some((r) => r.accrued === null)
    ? null : sum(monthRows.map((r) => r.accrued));
  const totalPaid = sum(monthRows.map((r) => r.paid));
  const outstanding = unresolved || totalAccrued === null
    ? null : Math.max(0, round(totalAccrued - totalPaid));
  return {
    agentId: agent.agentId, currency: agentCurrency, fromMonth, throughMonth,
    status: unresolved ? "review_required" : "calculated",
    months: monthRows,
    totalAccrued, totalPaid, outstanding,
    reviewReasons: [...new Set(reviewReasons)]
  };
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
    const unallocatedCommission = m.type === "commission_receipt" && (!m.dealId || !d);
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
    const lifetimeReceipts = lifetime.filter((m) => m.type === "commission_receipt");
    const dealReceipts = sum(lifetimeReceipts.map((m) => m.amount));
    const monthReceipts = sum(monthRows.filter((m) => m.dealId === id && m.type === "commission_receipt").map((m) => m.amount));
    const basis = d.expectedCommissionConfirmed === true && Array.isArray(d.evidenceRefs) && d.evidenceRefs.length > 0;
    if (!basis) review.push(id + ": commission basis/evidence not confirmed");
    if (lifetimeReceipts.some((m) => m.currency !== (d.currency || "RUB"))) review.push(id + ": currency mismatch");
    if (basis && Math.abs(dealReceipts - d.expectedCommission) > 0.01) review.push(id + ": partial or mismatched receipt");
    if (basis
      && Math.abs(dealReceipts - d.expectedCommission) <= 0.01
      && Math.abs(dealReceipts - monthReceipts) > 0.01) {
      review.push(id + ": commission receipts span multiple months; monthly allocation policy required");
    }
    if (basis && Math.abs(dealReceipts - monthReceipts) <= 0.01) {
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
  const malformedAgentPayouts = all.filter((m) => m.type === "agent_payout" && ((!m.agentId && m.compensationMonth === month) || (!MONTH.test(m.compensationMonth || "") && m.date.slice(0, 7) === dueDate.slice(0, 7))));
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