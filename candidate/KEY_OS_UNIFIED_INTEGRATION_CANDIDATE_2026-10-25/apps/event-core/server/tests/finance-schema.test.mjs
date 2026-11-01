import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const migration = await readFile(new URL('../sql/012_finance_core.sql', import.meta.url), 'utf8');

test('Finance persistence is bounded to canonical CRM deal/user IDs and exact numeric money fields', () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS key_finance_commission_bases/i);
  assert.match(migration, /deal_id uuid NOT NULL UNIQUE REFERENCES key_deals\(id\)/i);
  assert.match(migration, /expected_commission numeric\(24,6\)/i);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS key_finance_expenses/i);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS key_finance_movements/i);
  assert.match(migration, /amount numeric\(24,6\) NOT NULL CHECK \(amount > 0\)/i);
  assert.match(migration, /expense_id uuid REFERENCES key_finance_expenses\(id\)/i);
  assert.match(migration, /agent_id uuid REFERENCES key_users\(id\)/i);
  assert.doesNotMatch(migration, /CREATE TABLE IF NOT EXISTS key_finance_(contacts|leads|deals)/i);
});

test('confirmed commission basis requires positive amount and documentary references', () => {
  assert.match(migration, /expected_commission_confirmed boolean NOT NULL DEFAULT false/i);
  assert.match(migration, /NOT expected_commission_confirmed OR[\s\S]*expected_commission IS NOT NULL AND cardinality\(evidence_refs\) > 0/i);
  assert.match(migration, /deal_type text NOT NULL CHECK \(deal_type IN \('standard', 'own_client'\)\)/i);
  assert.match(migration, /version bigint NOT NULL DEFAULT 1/i);
  assert.match(migration, /last_change_reason text NOT NULL DEFAULT ''/i);
});

test('expense model separates planned/accrued/paid status, direct costs and overhead', () => {
  assert.match(migration, /status IN \('planned', 'accrued', 'paid', 'cancelled'\)/i);
  assert.match(migration, /cost_type text NOT NULL CHECK \(cost_type IN \('fixed', 'variable'\)\)/i);
  assert.match(migration, /cost_class text NOT NULL CHECK \(cost_class IN \('direct_deal_cost', 'company_overhead'\)\)/i);
  assert.match(migration, /cost_class = 'direct_deal_cost' AND deal_id IS NOT NULL/i);
  assert.match(migration, /cost_class = 'company_overhead' AND deal_id IS NULL/i);
});

test('cash movements use positive amounts, explicit direction, reconciliation and linked reversals', () => {
  assert.match(migration, /movement_type text NOT NULL CHECK/i);
  assert.match(migration, /direction text NOT NULL CHECK \(direction IN \('inflow', 'outflow'\)\)/i);
  assert.match(migration, /reconciliation_status text NOT NULL DEFAULT 'unreconciled'/i);
  assert.match(migration, /reversal_of_id uuid REFERENCES key_finance_movements\(id\)/i);
  assert.match(migration, /reversed_total \+ NEW.amount > original.amount/i);
  assert.match(migration, /movement is immutable except for one-way reconciliation/i);
});

test('finance changes append to shared audit and cannot be deleted or silently rewritten', () => {
  assert.match(migration, /INSERT INTO key_audit_events/i);
  assert.match(migration, /finance\.commission_basis\.recorded/i);
  assert.match(migration, /finance\.expense\.recorded/i);
  assert.match(migration, /finance\.movement\.recorded/i);
  assert.match(migration, /BEFORE DELETE ON key_finance_movements/i);
  assert.match(migration, /BEFORE TRUNCATE ON key_finance_movements/i);
  assert.match(migration, /BEFORE DELETE ON key_finance_expenses/i);
  assert.match(migration, /BEFORE DELETE ON key_finance_commission_bases/i);
});
