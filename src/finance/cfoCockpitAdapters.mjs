const DEAL_TYPES = new Set(["standard", "own_client"]);
const MOVEMENT_TYPES = new Set([
  "commission_receipt", "commission_refund", "agent_payout", "expense_payment",
  "tax_payment", "owner_distribution", "internal_transfer", "other_inflow", "other_outflow"
]);
const EXPENSE_STATUSES = new Set(["planned", "accrued", "paid", "cancelled"]);
const COST_TYPES = new Set(["fixed", "variable"]);
const COST_CLASSES = new Set(["direct_deal_cost", "company_overhead"]);

function requiredString(value, field) {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(field + " is required");
  return value;
}
function optionalString(value) {
  return typeof value === "string" && value.trim() ? value : null;
}
function requiredPositiveNumber(value, field) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) throw new TypeError(field + " must be positive");
  return value;
}
function requiredCurrency(value) {
  return requiredString(value, "currency");
}
function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function requiredDate(value, field) {
  if (!validDate(value)) throw new TypeError(field + " must be a valid YYYY-MM-DD date");
  return value;
}
function optionalDate(value, field) {
  if (value == null || value === "") return null;
  return requiredDate(value, field);
}
function optionalMonth(value, field) {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) throw new TypeError(field + " must be YYYY-MM");
  return value;
}
function arrayOrEmpty(value, field) {
  if (value == null) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !item.trim())) {
    throw new TypeError(field + " must be an array of non-empty strings");
  }
  return [...value];
}

export function mapAgentRecord(record) {
  if (!record || typeof record !== "object") throw new TypeError("agent record is required");
  if (record.guarantee_eligible != null && typeof record.guarantee_eligible !== "boolean") {
    throw new TypeError("guarantee_eligible must be boolean");
  }
  return {
    agentId: requiredString(record.agent_id, "agent_id"),
    displayName: optionalString(record.display_name) || optionalString(record.name),
    currency: record.currency == null ? "RUB" : requiredCurrency(record.currency),
    guaranteeEligible: record.guarantee_eligible === true
  };
}

export function mapDealRecord(record) {
  if (!record || typeof record !== "object") throw new TypeError("deal record is required");
  const dealType = record.deal_type == null ? null : requiredString(record.deal_type, "deal_type");
  if (dealType !== null && !DEAL_TYPES.has(dealType)) throw new TypeError("unsupported deal_type");
  const evidenceRefs = arrayOrEmpty(record.evidence_refs, "evidence_refs");
  const hasCommissionBasis = record.expected_commission != null || record.expected_commission_confirmed === true;
  if (hasCommissionBasis && (dealType === null || record.currency == null)) throw new TypeError("commission basis requires deal_type and currency");
  if (!hasCommissionBasis && ((dealType === null) !== (record.currency == null))) throw new TypeError("uncommissioned deal type and currency must both be present or absent");
  if (record.expected_commission_confirmed === true && evidenceRefs.length === 0) throw new TypeError("confirmed expected_commission requires evidence_refs");
  if (record.expected_commission_confirmed === true && (typeof record.expected_commission !== "number" || !Number.isFinite(record.expected_commission) || record.expected_commission <= 0)) throw new TypeError("confirmed expected_commission requires a positive amount");
  if (record.expected_commission_confirmed != null && typeof record.expected_commission_confirmed !== "boolean") throw new TypeError("expected_commission_confirmed must be boolean");
  return {
    dealId: requiredString(record.deal_id, "deal_id"),
    agentId: optionalString(record.agent_id),
    dealType,
    currency: record.currency == null ? null : requiredCurrency(record.currency),
    expectedCommission: record.expected_commission == null ? null : requiredPositiveNumber(record.expected_commission, "expected_commission"),
    expectedCommissionConfirmed: record.expected_commission_confirmed === true,
    evidenceRefs,
    bookingDate: optionalDate(record.booking_date, "booking_date"),
    dduDate: optionalDate(record.ddu_date, "ddu_date"),
    actDate: optionalDate(record.act_date, "act_date"),
    projectId: optionalString(record.project_id),
    partnerId: optionalString(record.partner_id),
    partnerTermsVersionId: optionalString(record.partner_terms_version_id),
    leadSourceId: optionalString(record.lead_source_id),
    clientRef: optionalString(record.client_ref),
    status: optionalString(record.status)
  };
}

export function mapMovementRecord(record) {
  if (!record || typeof record !== "object") throw new TypeError("movement record is required");
  const type = requiredString(record.type, "type");
  if (!MOVEMENT_TYPES.has(type)) throw new TypeError("unsupported movement type");
  const reconciliationStatus = record.reconciliation_status == null ? "unreconciled" : record.reconciliation_status;
  if (!["reconciled", "unreconciled"].includes(reconciliationStatus)) throw new TypeError("unsupported reconciliation_status");
  const compensationMonth = optionalMonth(record.compensation_month, "compensation_month");
  if (type === "agent_payout" && (!optionalString(record.agent_id) || !compensationMonth)) throw new TypeError("agent_payout requires agent_id and compensation_month");
  if (type === "expense_payment" && !optionalString(record.expense_id)) throw new TypeError("expense_payment requires expense_id");
  return {
    movementId: requiredString(record.movement_id, "movement_id"),
    date: requiredDate(record.date, "date"),
    type,
    amount: requiredPositiveNumber(record.amount, "amount"),
    currency: requiredCurrency(record.currency),
    dealId: optionalString(record.deal_id),
    expenseId: optionalString(record.expense_id),
    agentId: optionalString(record.agent_id),
    compensationMonth,
    counterparty: optionalString(record.counterparty),
    purpose: optionalString(record.purpose),
    accountRef: optionalString(record.account_ref),
    evidenceRef: optionalString(record.evidence_ref),
    reconciliationStatus,
    reconciledBy: optionalString(record.reconciled_by)
  };
}

export function mapExpenseRecord(record) {
  if (!record || typeof record !== "object") throw new TypeError("expense record is required");
  const status = requiredString(record.status, "status");
  const costType = requiredString(record.cost_type, "cost_type");
  const costClass = requiredString(record.cost_class, "cost_class");
  if (!EXPENSE_STATUSES.has(status)) throw new TypeError("unsupported expense status");
  if (!COST_TYPES.has(costType)) throw new TypeError("unsupported cost_type");
  if (!COST_CLASSES.has(costClass)) throw new TypeError("unsupported cost_class");
  if (status === "planned" && !validDate(record.planned_date)) throw new TypeError("planned expense requires valid planned_date");
  if (["accrued", "paid"].includes(status) && (!validDate(record.incurred_date) || !optionalString(record.evidence_ref))) throw new TypeError("accrued/paid expense requires incurred_date and evidence_ref");
  if (costClass === "direct_deal_cost" && !optionalString(record.deal_id)) throw new TypeError("direct_deal_cost requires deal_id");
  return {
    expenseId: requiredString(record.expense_id, "expense_id"),
    status,
    amount: requiredPositiveNumber(record.amount, "amount"),
    currency: requiredCurrency(record.currency),
    category: requiredString(record.category, "category"),
    incurredDate: optionalDate(record.incurred_date, "incurred_date"),
    plannedDate: optionalDate(record.planned_date, "planned_date"),
    dueDate: optionalDate(record.due_date, "due_date"),
    costType,
    costClass,
    dealId: optionalString(record.deal_id),
    counterparty: optionalString(record.counterparty),
    description: optionalString(record.description),
    approvedBy: optionalString(record.approved_by),
    evidenceRef: optionalString(record.evidence_ref)
  };
}

export function mapFinanceRegisters({ agents = [], deals = [], movements = [], expenses = [] } = {}) {
  if (!Array.isArray(agents) || !Array.isArray(deals) || !Array.isArray(movements) || !Array.isArray(expenses)) {
    throw new TypeError("finance registers must be arrays");
  }
  const mapped = {
    agents: agents.map(mapAgentRecord),
    deals: deals.map(mapDealRecord),
    movements: movements.map(mapMovementRecord),
    expenses: expenses.map(mapExpenseRecord)
  };

  const assertUnique = (rows, key, label) => {
    const seen = new Set();
    for (const row of rows) {
      const id = row[key];
      if (seen.has(id)) throw new TypeError(`duplicate ${label}: ${id}`);
      seen.add(id);
    }
    return seen;
  };
  assertUnique(mapped.agents, "agentId", "agent_id");
  const dealIds = assertUnique(mapped.deals, "dealId", "deal_id");
  const expenseIds = assertUnique(mapped.expenses, "expenseId", "expense_id");
  assertUnique(mapped.movements, "movementId", "movement_id");

  for (const movement of mapped.movements) {
    if (movement.dealId && !dealIds.has(movement.dealId)) {
      throw new TypeError(`movement ${movement.movementId} references unknown deal_id: ${movement.dealId}`);
    }
    if (movement.expenseId && !expenseIds.has(movement.expenseId)) {
      throw new TypeError(`movement ${movement.movementId} references unknown expense_id: ${movement.expenseId}`);
    }
  }
  for (const expense of mapped.expenses) {
    if (expense.dealId && !dealIds.has(expense.dealId)) {
      throw new TypeError(`expense ${expense.expenseId} references unknown deal_id: ${expense.dealId}`);
    }
  }

  return mapped;
}
