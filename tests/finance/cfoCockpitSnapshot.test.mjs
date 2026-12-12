import test from "node:test";
import assert from "node:assert/strict";
import {
  parseCfoRegisterSnapshot,
  CFO_REGISTER_SNAPSHOT_VERSION
} from "../../src/finance/cfoCockpitSnapshot.mjs";

const validSnapshot = () => ({
  schema_version: CFO_REGISTER_SNAPSHOT_VERSION,
  generated_at: "2026-11-01T12:00:00.000Z",
  from: "2026-10-01",
  to: "2026-10-31",
  as_of: "2026-11-01",
  currency: "RUB",
  opening_balance: null,
  registers: {
    agents: [{ agent_id: "agent-1", display_name: "Agent One", currency: "RUB" }],
    deals: [{
      deal_id: "deal-1", agent_id: "agent-1", deal_type: "standard", currency: "RUB",
      expected_commission: 100000, expected_commission_confirmed: true, evidence_refs: ["contract-ref-1"]
    }],
    movements: [{
      movement_id: "movement-1", date: "2026-10-15", type: "commission_receipt",
      amount: 50000, currency: "RUB", deal_id: "deal-1",
      reconciliation_status: "reconciled", evidence_ref: "bank-row-ref-1"
    }],
    expenses: [{
      expense_id: "expense-1", status: "accrued", amount: 12000, currency: "RUB",
      category: "rent", incurred_date: "2026-10-01", cost_type: "fixed",
      cost_class: "company_overhead", evidence_ref: "invoice-ref-1"
    }]
  }
});

test("parses a valid versioned snapshot and maps the optional agent register", () => {
  const parsed = parseCfoRegisterSnapshot(JSON.stringify(validSnapshot()));
  assert.equal(parsed.schemaVersion, CFO_REGISTER_SNAPSHOT_VERSION);
  assert.equal(parsed.currency, "RUB");
  assert.equal(parsed.openingBalance, null);
  assert.equal(parsed.registers.agents[0].agentId, "agent-1");
  assert.equal(parsed.registers.agents[0].displayName, "Agent One");
  assert.equal(parsed.registers.deals[0].dealId, "deal-1");
  assert.equal(parsed.registers.movements[0].dealId, "deal-1");
  assert.equal(parsed.registers.expenses[0].expenseId, "expense-1");
});

test("rejects malformed JSON, wrong root shape and unsupported version", () => {
  assert.throws(() => parseCfoRegisterSnapshot("{"), /invalid JSON/);
  assert.throws(() => parseCfoRegisterSnapshot("[]"), /root must be an object/);
  const input = validSnapshot();
  input.schema_version = "v0";
  assert.throws(() => parseCfoRegisterSnapshot(JSON.stringify(input)), /unsupported snapshot schema_version/);
});

test("rejects snapshots over the configured byte limit", () => {
  assert.throws(() => parseCfoRegisterSnapshot(JSON.stringify(validSnapshot()), { maxBytes: 10 }), /maximum allowed size/);
  assert.throws(() => parseCfoRegisterSnapshot("{}", { maxBytes: 0 }), /positive safe integer/);
});

test("rejects invalid calendar dates and reversed or incomplete periods", () => {
  const invalidDate = validSnapshot();
  invalidDate.from = "2026-02-30";
  assert.throws(() => parseCfoRegisterSnapshot(JSON.stringify(invalidDate)), /valid YYYY-MM-DD/);
  const reversed = validSnapshot();
  reversed.from = "2026-11-01";
  reversed.to = "2026-10-31";
  assert.throws(() => parseCfoRegisterSnapshot(JSON.stringify(reversed)), /from must not be after to/);
  const staleAsOf = validSnapshot();
  staleAsOf.as_of = "2026-10-30";
  assert.throws(() => parseCfoRegisterSnapshot(JSON.stringify(staleAsOf)), /as_of must not be before to/);
});

test("rejects impossible generated timestamp, invalid currency and non-finite opening balance", () => {
  const badTimestamp = validSnapshot();
  badTimestamp.generated_at = "2026-02-30T12:00:00.000Z";
  assert.throws(() => parseCfoRegisterSnapshot(JSON.stringify(badTimestamp)), /ISO-8601 UTC timestamp/);
  const badCurrency = validSnapshot();
  badCurrency.currency = "rub";
  assert.throws(() => parseCfoRegisterSnapshot(JSON.stringify(badCurrency)), /three-letter uppercase/);
  const badBalance = validSnapshot();
  badBalance.opening_balance = "100";
  assert.throws(() => parseCfoRegisterSnapshot(JSON.stringify(badBalance)), /finite number or null/);
});

test("rejects unknown envelope and register collection fields", () => {
  const extraRoot = validSnapshot();
  extraRoot.password = "should-not-be-here";
  assert.throws(() => parseCfoRegisterSnapshot(JSON.stringify(extraRoot)), /unsupported snapshot fields/);
  const extraRegister = validSnapshot();
  extraRegister.registers.bank_accounts = [];
  assert.throws(() => parseCfoRegisterSnapshot(JSON.stringify(extraRegister)), /unsupported register collections/);
});

test("rejects duplicate IDs and dangling references through the canonical adapter", () => {
  const duplicate = validSnapshot();
  duplicate.registers.deals.push({ ...duplicate.registers.deals[0] });
  assert.throws(() => parseCfoRegisterSnapshot(JSON.stringify(duplicate)), /duplicate deal_id/);
  const dangling = validSnapshot();
  dangling.registers.movements[0].deal_id = "missing-deal";
  assert.throws(() => parseCfoRegisterSnapshot(JSON.stringify(dangling)), /references unknown deal_id/);
});

test("accepts an empty template but does not invent opening balance or records", () => {
  const input = validSnapshot();
  input.opening_balance = null;
  input.registers = { agents: [], deals: [], movements: [], expenses: [] };
  const parsed = parseCfoRegisterSnapshot(JSON.stringify(input));
  assert.deepEqual(parsed.registers, { agents: [], deals: [], movements: [], expenses: [] });
  assert.equal(parsed.openingBalance, null);
});


test("keeps older v1 snapshots valid when the optional agent register is absent", () => {
  const input = validSnapshot();
  delete input.registers.agents;
  const parsed = parseCfoRegisterSnapshot(JSON.stringify(input));
  assert.deepEqual(parsed.registers.agents, []);
});

test("rejects duplicate agent identities in the snapshot", () => {
  const input = validSnapshot();
  input.registers.agents.push({ ...input.registers.agents[0] });
  assert.throws(() => parseCfoRegisterSnapshot(JSON.stringify(input)), /duplicate agent_id/);
});


test("snapshot parser preserves deal references without inventing commission basis", () => {
  const input = validSnapshot();
  input.registers.movements.push({
    movement_id: "movement-uncommissioned", date: "2026-10-20", type: "other_inflow",
    amount: 1000, currency: "RUB", deal_id: "deal-without-basis",
    reconciliation_status: "reconciled"
  });
  const parsed = parseCfoRegisterSnapshot(JSON.stringify(input));
  const placeholder = parsed.registers.deals.find((deal) => deal.dealId === "deal-without-basis");
  assert.ok(placeholder);
  assert.equal(placeholder.dealType, null);
  assert.equal(placeholder.currency, null);
  assert.equal(placeholder.expectedCommission, null);
  assert.equal(placeholder.expectedCommissionConfirmed, false);
});
