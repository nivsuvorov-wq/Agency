const RUB_SCALE = 2;
const DECIMAL_RUB = /^(-?)(0|[1-9][0-9]*)(?:\.([0-9]{1,2}))?$/;

function assertRubMoney(value, field = "money") {
  if (!value || typeof value !== "object" || value.currency !== "RUB" ||
      value.scale !== RUB_SCALE || typeof value.minorUnits !== "bigint") {
    throw new TypeError(field + " must be an exact RUB money value");
  }
  return value;
}

/** Parse a PostgreSQL NUMERIC string without passing through IEEE-754. */
export function parseRubMoney(value) {
  if (typeof value !== "string") throw new TypeError("RUB amount must be a decimal string from the persistence boundary");
  const input = value.trim();
  const match = DECIMAL_RUB.exec(input);
  if (!match) throw new TypeError("RUB amount must be a plain decimal string with at most two fractional digits");
  const sign = match[1] === "-" ? -1n : 1n;
  if (match[2].length > 18) throw new RangeError("RUB amount exceeds NUMERIC(24,6) integer capacity");
  const whole = BigInt(match[2]);
  const fractionalDigits = match[3] || "";
  if (fractionalDigits.length > RUB_SCALE && /[1-9]/.test(fractionalDigits.slice(RUB_SCALE))) {
    throw new TypeError("RUB amount cannot contain fractions smaller than one kopeck");
  }
  const fraction = BigInt(fractionalDigits.slice(0, RUB_SCALE).padEnd(RUB_SCALE, "0") || "0");
  return Object.freeze({ currency: "RUB", scale: RUB_SCALE, minorUnits: sign * (whole * 100n + fraction) });
}

export function addRubMoney(left, right) {
  assertRubMoney(left, "left"); assertRubMoney(right, "right");
  return Object.freeze({ currency: "RUB", scale: RUB_SCALE, minorUnits: left.minorUnits + right.minorUnits });
}

export function subtractRubMoney(left, right) {
  assertRubMoney(left, "left"); assertRubMoney(right, "right");
  return Object.freeze({ currency: "RUB", scale: RUB_SCALE, minorUnits: left.minorUnits - right.minorUnits });
}

export function sumRubMoney(values) {
  if (!Array.isArray(values)) throw new TypeError("values must be an array");
  let total = 0n;
  for (const value of values) { assertRubMoney(value); total += value.minorUnits; }
  return Object.freeze({ currency: "RUB", scale: RUB_SCALE, minorUnits: total });
}

export function compareRubMoney(left, right) {
  assertRubMoney(left, "left"); assertRubMoney(right, "right");
  return left.minorUnits < right.minorUnits ? -1 : left.minorUnits > right.minorUnits ? 1 : 0;
}

/** Serialize exact money as a decimal string, never as a JS number. */
export function formatRubMoney(value) {
  assertRubMoney(value);
  const negative = value.minorUnits < 0n;
  const absolute = negative ? -value.minorUnits : value.minorUnits;
  const whole = absolute / 100n;
  const fraction = String(absolute % 100n).padStart(2, "0");
  return (negative ? "-" : "") + whole.toString() + "." + fraction;
}
