import { mapFinanceRegisters } from "../../../../src/finance/cfoCockpitAdapters.mjs";
import {
  calculateCashSummary,
  calculateDealLedger,
  calculateExpenseLedger
} from "../../../../src/finance/cfoCockpitKernel.mjs";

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

  const unreconciledIds = new Set([
    ...cash.unreconciledMovementCount
      ? mapped.movements.filter((m) => m.date >= from && m.date <= to && m.reconciliationStatus !== "reconciled").map((m) => m.movementId)
      : [],
    ...deals.unreconciledMovements.map((m) => m.movementId),
    ...expenses.unreconciledMovements.map((m) => m.movementId)
  ]);

  return {
    period: { from, to, asOf, currency },
    cash: {
      grossCommissionReceipts: cash.grossCommissionReceipts,
      commissionRefunds: cash.commissionRefunds,
      netCommissionReceipts: cash.netCommissionReceipts,
      agentPayouts: cash.agentPayouts,
      paidExpenses: cash.paidExpenses,
      taxPayments: cash.taxPayments,
      netCashMovement: cash.netCashMovement,
      openingBalance: cash.openingBalance,
      closingBalance: cash.closingBalance,
      hasConfirmedData: cash.hasConfirmedData
    },
    deals: {
      confirmedExpectedCommission: deals.rows.reduce((sum, row) =>
        sum + (row.expectedCommission === null ? 0 : row.expectedCommission), 0),
      netCommissionReceivedToDate: deals.rows.reduce((sum, row) => sum + row.netReceived, 0),
      receivableTotal: deals.receivableTotal,
      awaitingReceiptCount: deals.rows.filter((row) => row.status === "awaiting_receipt").length,
      basisUnconfirmedCount: deals.rows.filter((row) => row.status === "basis_unconfirmed").length,
      reviewCount: deals.rows.filter((row) => [
        "currency_review", "refund_review", "over_received_review"
      ].includes(row.status)).length
    },
    expenses: {
      accruedInPeriod: expenses.accruedInPeriod,
      plannedInPeriod: expenses.plannedInPeriod,
      paidInPeriod: expenses.paidInPeriod,
      outstandingAsOf: expenses.outstandingAsOf,
      outstandingCount: expenses.outstandingCount,
      reviewCount: expenses.reviewRows.length
    },
    dataQuality: {
      unreconciledMovementCount: unreconciledIds.size,
      unallocatedCommissionMovementCount: deals.unallocatedMovements.length,
      unallocatedExpensePaymentCount: expenses.unallocatedMovements.length,
      currencyMismatchMovementCount: expenses.currencyMismatchMovementCount
    },
    profitability: {
      status: "not_calculated",
      value: null,
      reason: "Tax treatment and complete accrual accounting policy are not approved."
    }
  };
}
