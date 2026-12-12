import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const migration = await readFile(new URL('../sql/012_finance_core.sql', import.meta.url), 'utf8');
const evidenceMigration = await readFile(new URL('../sql/067_commission_basis_attachment_evidence.sql', import.meta.url), 'utf8');
const retentionMigration = await readFile(new URL('../sql/068_commission_evidence_attachment_retention.sql', import.meta.url), 'utf8');
const revocationMigration = await readFile(new URL('../sql/069_commission_evidence_revocation.sql', import.meta.url), 'utf8');
const replacementMigration = await readFile(new URL('../sql/070_commission_evidence_replacement.sql', import.meta.url), 'utf8');
const campaignIdentityMigration = await readFile(new URL('../sql/078_marketing_campaign_identity.sql', import.meta.url), 'utf8');
const campaignUtmMappingMigration = await readFile(new URL('../sql/079_marketing_utm_campaign_review_mapping.sql', import.meta.url), 'utf8');
const immutableMovementsMigration = await readFile(new URL('../sql/076_immutable_financial_movements.sql', import.meta.url), 'utf8');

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

test('expense model separates planned/accrued status, direct costs and overhead', () => {
  assert.match(migration, /status IN \('planned', 'accrued', 'cancelled'\)/i);
  assert.match(migration, /cost_type text NOT NULL CHECK \(cost_type IN \('fixed', 'variable'\)\)/i);
  assert.match(migration, /cost_class text NOT NULL CHECK \(cost_class IN \('direct_deal_cost', 'company_overhead'\)\)/i);
  assert.match(migration, /cost_class = 'direct_deal_cost' AND deal_id IS NOT NULL/i);
  assert.match(migration, /cost_class = 'company_overhead' AND deal_id IS NULL/i);
});

test('legacy cash movement schema remains immutable and retains historical linkage metadata', () => {
  assert.match(migration, /movement_type text NOT NULL CHECK/i);
  assert.match(migration, /direction text NOT NULL CHECK \(direction IN \('inflow', 'outflow'\)\)/i);
  assert.match(migration, /reconciliation_status text NOT NULL DEFAULT 'unreconciled'/i);
  assert.match(migration, /reversal_of_id uuid REFERENCES key_finance_movements\(id\)/i);
  assert.match(migration, /reversed_total \+ NEW.amount > original.amount/i);
  assert.match(migration, /movement is immutable except for one-way reconciliation/i);
});

test('new financial movements cannot be represented as reversals or commission refunds', () => {
  assert.match(immutableMovementsMigration, /NEW\.reversal_of_id IS NOT NULL/);
  assert.match(immutableMovementsMigration, /linked movement reversals are not supported/);
  assert.match(immutableMovementsMigration, /NEW\.movement_type = 'commission_refund'/);
  assert.match(immutableMovementsMigration, /commission_refund is retired/);
  assert.match(immutableMovementsMigration, /new movement must begin unreconciled at version one/);
  assert.match(immutableMovementsMigration, /Legacy-only field retained for historical rows/);
  assert.match(immutableMovementsMigration, /financial records cannot be deleted or reversed; recorded facts remain immutable/);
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


test('commission evidence links are append-only and require a clean same-deal attachment', () => {
  assert.match(evidenceMigration, /CREATE TABLE IF NOT EXISTS key_finance_commission_basis_evidence/i);
  assert.match(evidenceMigration, /parent_type='deal'/i);
  assert.match(evidenceMigration, /parent_id=basis_deal_id/i);
  assert.match(evidenceMigration, /state='available'/i);
  assert.match(evidenceMigration, /scan_result='clean'/i);
  assert.match(evidenceMigration, /sha256_hex IS NOT NULL/i);
  assert.match(evidenceMigration, /scanned_at IS NOT NULL/i);
  assert.match(evidenceMigration, /BEFORE UPDATE OR DELETE ON key_finance_commission_basis_evidence/i);
  assert.match(retentionMigration, /commission_basis_evidence_attachment_is_locked/i);
  assert.match(retentionMigration, /commission_basis_evidence_attachment_retention_required/i);
  assert.doesNotMatch(retentionMigration, /review_status\s*=\s*'approved'/i);
});

test('commission evidence revocation and replacement preserve append-only history', () => {
  assert.match(revocationMigration, /CREATE TABLE IF NOT EXISTS key_finance_commission_basis_evidence_revocations/i);
  assert.match(revocationMigration, /FOREIGN KEY \(commission_basis_id, attachment_id\)/i);
  assert.match(revocationMigration, /UNIQUE \(revoked_by, idempotency_key\)/i);
  assert.match(revocationMigration, /BEFORE UPDATE OR DELETE ON key_finance_commission_basis_evidence_revocations/i);
  assert.match(revocationMigration, /finance\.commission_basis\.evidence_revoked/i);
  assert.match(replacementMigration, /ADD COLUMN IF NOT EXISTS link_request_id text/i);
  assert.match(replacementMigration, /ADD COLUMN IF NOT EXISTS idempotency_key text/i);
  assert.match(replacementMigration, /CREATE UNIQUE INDEX IF NOT EXISTS key_finance_commission_basis_evidence_link_idempotency_uq/i);
  assert.match(replacementMigration, /COALESCE\(NEW\.link_request_id,basis_request_id\)/i);
});

test('marketing campaigns have stable internal IDs and provider/account-scoped external identities',()=>{
 assert.match(campaignIdentityMigration,/CREATE TABLE IF NOT EXISTS key_marketing_campaigns/i);
 assert.match(campaignIdentityMigration,/id uuid PRIMARY KEY DEFAULT gen_random_uuid\(\)/i);
 assert.match(campaignIdentityMigration,/CREATE TABLE IF NOT EXISTS key_marketing_campaign_external_ids/i);
 assert.match(campaignIdentityMigration,/UNIQUE\(provider,provider_account_key,external_campaign_id\)/i);
 assert.match(campaignIdentityMigration,/ADD COLUMN IF NOT EXISTS campaign_id uuid REFERENCES key_marketing_campaigns\(id\)/i);
 assert.match(campaignIdentityMigration,/BEFORE UPDATE OR DELETE ON key_marketing_campaigns/i);
 assert.match(campaignIdentityMigration,/BEFORE UPDATE OR DELETE ON key_marketing_campaign_external_ids/i);
 assert.doesNotMatch(campaignIdentityMigration,/UPDATE key_marketing_spend_entries/i);
 assert.doesNotMatch(campaignIdentityMigration,/utm_campaign.*REFERENCES key_marketing_campaigns/is);
});

test('reviewed UTM mapping is exact, effective-dated and append-only',()=>{
 assert.match(campaignUtmMappingMigration,/CREATE TABLE IF NOT EXISTS key_marketing_campaign_utm_mappings/i);
 assert.match(campaignUtmMappingMigration,/UNIQUE\(utm_source,utm_medium,utm_campaign\)/i);
 assert.match(campaignUtmMappingMigration,/effective_from date NOT NULL/i);
 assert.match(campaignUtmMappingMigration,/UNIQUE\(created_by,idempotency_key\)/i);
 assert.match(campaignUtmMappingMigration,/BEFORE UPDATE OR DELETE ON key_marketing_campaign_utm_mappings/i);
 assert.match(campaignUtmMappingMigration,/BEFORE TRUNCATE ON key_marketing_campaign_utm_mappings/i);
 assert.doesNotMatch(campaignUtmMappingMigration,/UPDATE key_leads/i);
 assert.doesNotMatch(campaignUtmMappingMigration,/UPDATE key_marketing_spend_entries/i);
});
