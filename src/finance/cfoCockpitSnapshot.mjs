import { mapFinanceRegisters } from "./cfoCockpitAdapters.mjs";

const SNAPSHOT_VERSION = "cfo-register-snapshot/v1";
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;

function isDate(value) {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function requiredDate(value, field) {
  if (!isDate(value)) throw new TypeError(`${field} must be a valid YYYY-MM-DD date`);
  return value;
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Parse a versioned, portable register snapshot. This function performs
 * validation only: it does not persist, upload, or transmit the data.
 */
export function parseCfoRegisterSnapshot(jsonText, { maxBytes = DEFAULT_MAX_BYTES } = {}) {
  if (typeof jsonText !== "string") throw new TypeError("snapshot must be JSON text");
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) throw new TypeError("maxBytes must be a positive safe integer");
  const byteLength = new TextEncoder().encode(jsonText).length;
  if (byteLength > maxBytes) throw new RangeError("snapshot exceeds maximum allowed size");
  let input;
  try {
    input = JSON.parse(jsonText);
  } catch {
    throw new TypeError("snapshot contains invalid JSON");
  }
  if (!isPlainObject(input)) throw new TypeError("snapshot root must be an object");
  const allowedRootKeys = new Set(["schema_version", "generated_at", "from", "to", "as_of", "currency", "opening_balance", "registers"]);
  const unknownRootKeys = Object.keys(input).filter((key) => !allowedRootKeys.has(key));
  if (unknownRootKeys.length) throw new TypeError(`unsupported snapshot fields: ${unknownRootKeys.join(", ")}`);
  if (input.schema_version !== SNAPSHOT_VERSION) throw new TypeError("unsupported snapshot schema_version");
  if (typeof input.generated_at !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(input.generated_at) || !isDate(input.generated_at.slice(0, 10)) || !Number.isFinite(Date.parse(input.generated_at))) {
    throw new TypeError("generated_at must be an ISO-8601 UTC timestamp");
  }
  const from = requiredDate(input.from, "from");
  const to = requiredDate(input.to, "to");
  const asOf = requiredDate(input.as_of, "as_of");
  if (from > to) throw new RangeError("from must not be after to");
  if (asOf < to) throw new RangeError("as_of must not be before to");
  if (typeof input.currency !== "string" || !CURRENCY.test(input.currency)) {
    throw new TypeError("currency must be a three-letter uppercase currency code");
  }
  if (input.opening_balance !== null && (typeof input.opening_balance !== "number" || !Number.isFinite(input.opening_balance))) {
    throw new TypeError("opening_balance must be a finite number or null");
  }
  if (!isPlainObject(input.registers)) throw new TypeError("registers must be an object");
  const allowedRegisterKeys = new Set(["agents", "deals", "movements", "expenses"]);
  const unknownRegisterKeys = Object.keys(input.registers).filter((key) => !allowedRegisterKeys.has(key));
  if (unknownRegisterKeys.length) throw new TypeError(`unsupported register collections: ${unknownRegisterKeys.join(", ")}`);
  const registersInput = { ...input.registers, agents: input.registers.agents ?? [], deals: [...(input.registers.deals ?? [])] };
  const knownDealIds = new Set(registersInput.deals.map((deal) => deal.deal_id));
  for (const reference of [...(input.registers.movements ?? []).map((movement) => movement.deal_id), ...(input.registers.expenses ?? []).map((expense) => expense.deal_id)]) {
    if (typeof reference === "string" && reference.trim() && !knownDealIds.has(reference)) {
      knownDealIds.add(reference);
      registersInput.deals.push({ deal_id: reference, deal_type: null, currency: null, expected_commission: null, expected_commission_confirmed: false, evidence_refs: [] });
    }
  }
  const registers = mapFinanceRegisters(registersInput);
  return {
    schemaVersion: SNAPSHOT_VERSION,
    generatedAt: input.generated_at,
    from,
    to,
    asOf,
    currency: input.currency,
    openingBalance: input.opening_balance,
    registers
  };
}

export const CFO_REGISTER_SNAPSHOT_VERSION = SNAPSHOT_VERSION;
export const CFO_REGISTER_SNAPSHOT_MAX_BYTES = DEFAULT_MAX_BYTES;
