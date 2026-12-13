import test from "node:test";
import assert from "node:assert/strict";
import { parseRubMoney, addRubMoney, subtractRubMoney, sumRubMoney, compareRubMoney, formatRubMoney } from "../../src/finance/rubMoney.mjs";

test("parses PostgreSQL decimal strings exactly into kopecks", () => {
  assert.equal(parseRubMoney("0").minorUnits, 0n);
  assert.equal(parseRubMoney("12").minorUnits, 1200n);
  assert.equal(parseRubMoney("12.3").minorUnits, 1230n);
  assert.equal(parseRubMoney("12.34").minorUnits, 1234n);
  assert.equal(parseRubMoney("12.340000").minorUnits, 1234n); // PostgreSQL NUMERIC(24,6) representation
  assert.equal(parseRubMoney("12.300000").minorUnits, 1230n);
  assert.equal(parseRubMoney("-0.01").minorUnits, -1n);
});

test("adds and subtracts without floating-point drift", () => {
  const values = Array.from({ length: 10 }, () => parseRubMoney("0.10"));
  assert.equal(formatRubMoney(sumRubMoney(values)), "1.00");
  assert.equal(formatRubMoney(addRubMoney(parseRubMoney("0.10"), parseRubMoney("0.20"))), "0.30");
  assert.equal(formatRubMoney(subtractRubMoney(parseRubMoney("100.00"), parseRubMoney("0.01"))), "99.99");
});

test("preserves values beyond JavaScript safe integer range while respecting NUMERIC(24,6)", () => {
  const value = parseRubMoney("90071992547409.93");
  assert.equal(formatRubMoney(value), "90071992547409.93");
  assert.equal(value.minorUnits, 9007199254740993n);
});

test("rejects numbers, exponent notation, excess precision and malformed strings", () => {
  for (const value of [100, 0.1, "1e3", "1.234", "1.234000", "01.00", ".50", "1,25", "", "NaN"]) assert.throws(() => parseRubMoney(value));
  assert.throws(() => parseRubMoney("1000000000000000000"), /NUMERIC\(24,6\)/);
});

test("rejects mixed or forged money objects", () => {
  const rub = parseRubMoney("1.00");
  assert.throws(() => addRubMoney(rub, { currency: "USD", scale: 2, minorUnits: 100n }));
  assert.throws(() => formatRubMoney({ currency: "RUB", scale: 2, minorUnits: 100 }));
});

test("compares exact amounts", () => {
  assert.equal(compareRubMoney(parseRubMoney("1.01"), parseRubMoney("1.00")), 1);
  assert.equal(compareRubMoney(parseRubMoney("1.00"), parseRubMoney("1.00")), 0);
  assert.equal(compareRubMoney(parseRubMoney("0.99"), parseRubMoney("1.00")), -1);
});
