import { mapFinanceRegisters } from "../../../src/finance/cfoCockpitAdapters.mjs";
import {
  calculateCashSummary,
  calculateDealLedger,
  calculateExpenseLedger,
  calculateAgentCompensationBalance
} from "../../../src/finance/cfoCockpitKernel.mjs";

/**
 * Build the CFO Cockpit's verified financial view from canonical register rows.
 * This intentionally does not calculate tax or net profit: the tax/legal method
 * and full accrual accounting policy have not been approved.
 */
export function calculateCfoCockpitViewModel({
  registers,
  from,
  to,
  asOf = to,
  openingBalance = null,
  currency = "RUB"
} = {}) {
  if (!registers || typeof registers !== "object") {
    throw new TypeError("canonical finance registers are required");
  }
  const mapped = mapFinanceRegisters(registers);
  const cash = calculateCashSummary({
    movements: mapped.movements,
    from,
    to,
    openingBalance,
    currency
  });
  const deals = calculateDealLedger({
    deals: mapped.deals,
    movements: mapped.movements,
    asOf
  });
  const expenses = calculateExpenseLedger({
    expenses: mapped.expenses,
    movements: mapped.movements,
    from,
    to,
    asOf,
    currency
  });

  const throughMonth = asOf ? asOf.slice(0, 7) : null;
  const compensationMonths = [
    ...mapped.movements.filter((m) => m.type === "commission_receipt").map((m) => m.date.slice(0, 7)),
    ...mapped.movements.filter((m) => m.type === "agent_payout" && m.compensationMonth).map((m) => m.compensationMonth)
  ].filter((month) => !throughMonth || month <= throughMonth).sort();
  const compensationFromMonth = throughMonth
    ? (compensationMonths[0] || throughMonth)
    : null;
  const agentCompensation = !mapped.agents.length || !throughMonth
    ? { status: "not_available", fromMonth: compensationFromMonth, throughMonth, agents: [], totalAccrued: null, totalPaid: null, outstanding: null, reviewCount: 0 }
    : (() => {
        const agents = mapped.agents.map((agent) => calculateAgentCompensationBalance({
          agent, deals: mapped.deals, movements: mapped.movements,
          fromMonth: compensationFromMonth, throughMonth
        }));
        const currencyMismatchCount = agents.filter((row) => row.currency !== currency).length;
        const reviewCount = agents.filter((row) => row.status !== "calculated").length + currencyMismatchCount;
        const safe = reviewCount === 0;
        return {
          status: safe ? "calculated" : "review_required",
          fromMonth: compensationFromMonth, throughMonth, agents,
          totalAccrued: safe ? agents.reduce((sum, row) => sum + row.totalAccrued, 0) : null,
          totalPaid: safe ? agents.reduce((sum, row) => sum + row.totalPaid, 0) : null,
          outstanding: safe ? agents.reduce((sum, row) => sum + row.outstanding, 0) : null,
          currencyMismatchCount, reviewCount
        };
      })();

  const unreconciledIds = new Set(
    mapped.movements
      .filter((m) => m.reconciliationStatus !== "reconciled" && (!asOf || m.date <= asOf))
      .map((m) => m.movementId)
  );
  const dealCurrencyMismatchRows = deals.rows.filter((row) => (row.expectedCommission !== null || row.grossReceipts > 0) && row.currency !== currency);
  const expenseCurrencyMismatchRows = mapped.expenses.filter((row) => row.currency !== currency);
  const dealTotalsSafe = dealCurrencyMismatchRows.length === 0;
  const expenseTotalsSafe = expenseCurrencyMismatchRows.length === 0;

  return {
    period: { from, to, asOf, currency },
    agentCompensation,
    cash: {
      grossCommissionReceipts: cash.grossCommissionReceipts,
      otherInflows: cash.otherInflows,
      legacyCommissionRefunds: cash.legacyCommissionRefunds,
      legacyCommissionRefundCount: cash.legacyCommissionRefundCount,
      agentPayouts: cash.agentPayouts,
      paidExpenses: cash.paidExpenses,
      taxPayments: cash.taxPayments,
      ownerDistributions: cash.ownerDistributions,
      otherOutflows: cash.otherOutflows,
      internalTransfersExcluded: cash.internalTransfersExcluded,
      netCashMovement: cash.netCashMovement,
      openingBalance: cash.openingBalance,
      closingBalance: cash.closingBalance,
      hasConfirmedData: cash.hasConfirmedData
    },
    deals: {
      recordCount: deals.rows.length,
      confirmedBasisCount: deals.rows.filter((row) => row.expectedCommission !== null).length,
      hasConfirmedReceipts: deals.rows.some((row) => row.grossReceipts > 0),
      confirmedExpectedCommission: dealTotalsSafe && deals.rows.some((row) => row.expectedCommission !== null)
        ? deals.rows.reduce((sum, row) => sum + (row.expectedCommission === null ? 0 : row.expectedCommission), 0) : null,
      commissionReceivedToDate: dealTotalsSafe && deals.rows.some((row) => row.grossReceipts > 0)
        ? deals.rows.reduce((sum, row) => sum + row.netReceived, 0) : null,
      receivableTotal: dealTotalsSafe && deals.rows.some((row) => row.expectedCommission !== null) &&
        !deals.rows.some((row) => ["currency_review", "over_received_review"].includes(row.status))
        ? deals.receivableTotal : null,
      awaitingReceiptCount: deals.rows.filter((row) => row.status === "awaiting_receipt").length,
      basisUnconfirmedCount: deals.rows.filter((row) => row.status === "basis_unconfirmed").length,
      reviewCount: deals.rows.filter((row) => [
        "currency_review", "over_received_review"
      ].includes(row.status)).length
    },
    expenses: {
      recordCount: mapped.expenses.length,
      periodRecordCount: expenses.rows.length,
      confirmedAccrualCount: expenses.rows.filter((row) => row.allocationConfirmed).length,
      plannedCount: expenses.rows.filter((row) => row.status === "planned").length,
      confirmedPaymentCount: mapped.movements.filter((movement) =>
        movement.type === "expense_payment" && movement.reconciliationStatus === "reconciled" &&
        (!from || movement.date >= from) && (!to || movement.date <= to)
      ).length,
      accruedInPeriod: expenseTotalsSafe && expenses.rows.some((row) => row.allocationConfirmed)
        ? expenses.accruedInPeriod : null,
      plannedInPeriod: expenseTotalsSafe && expenses.rows.some((row) => row.status === "planned")
        ? expenses.plannedInPeriod : null,
      paidInPeriod: expenseTotalsSafe && expenses.unallocatedMovements.length === 0 &&
        expenses.unreconciledMovements.length === 0 && expenses.currencyMismatchMovementCount === 0 &&
        mapped.movements.some((movement) => movement.type === "expense_payment" &&
          movement.reconciliationStatus === "reconciled" && (!from || movement.date >= from) &&
          (!to || movement.date <= to)) ? expenses.paidInPeriod : null,
      outstandingAsOf: expenseTotalsSafe && expenses.reviewRows.length === 0 &&
        expenses.rows.some((row) => row.allocationConfirmed) ? expenses.outstandingAsOf : null,
      outstandingCount: expenses.outstandingCount,
      reviewCount: expenses.reviewRows.length
    },
    dataQuality: {
      unreconciledMovementCount: unreconciledIds.size,
      unallocatedCommissionMovementCount: deals.unallocatedMovements.length,
      legacyCommissionRefundCount: deals.legacyCommissionRefunds.length,
      unallocatedExpensePaymentCount: expenses.unallocatedMovements.length,
      currencyMismatchMovementCount: expenses.currencyMismatchMovementCount,
      currencyMismatchDealCount: dealCurrencyMismatchRows.length,
      currencyMismatchExpenseCount: expenseCurrencyMismatchRows.length
    },
    profitability: {
      status: "not_calculated",
      value: null,
      reason: "Tax treatment and complete accrual accounting policy are not approved."
    }
  };
}
