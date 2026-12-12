import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertMigrationChecksum,
  assertKnownMigrationHistory,
  assertFreshBootstrapState,
  assertPreflightConfirmed,
  assertMigrationExecutionAllowed,
  listEventCoreMigrations,
  normalizeMigrationSql,
  sha256Text
} from '../scripts/migrate-event-core.mjs';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('immutable financial movement migration is part of the ordered Event Core sequence', async () => {
  const files = await listEventCoreMigrations(path.join(serverRoot, 'sql'));
  assert.ok(files.includes('076_immutable_financial_movements.sql'));
  assert.equal(files.indexOf('076_immutable_financial_movements.sql'), files.length - 1);
  const sql = await fs.readFile(path.join(serverRoot, 'sql', '076_immutable_financial_movements.sql'), 'utf8');
  assert.match(sql, /NEW\.reversal_of_id IS NOT NULL/);
  assert.match(sql, /NEW\.movement_type = 'commission_refund'/);
  assert.match(sql, /financial records cannot be deleted or reversed/);
  assert.doesNotMatch(sql, /^\s*(BEGIN|COMMIT|ROLLBACK)\s*;/im);
});

test('migration checksum is stable and rejects changed or untrusted history', () => {
  const checksum = sha256Text('SELECT 1;');
  assert.match(checksum, /^[a-f0-9]{64}$/);
  assert.doesNotThrow(() => assertMigrationChecksum('001_init.sql', checksum, checksum));
  assert.throws(() => assertMigrationChecksum('001_init.sql', null, checksum), /checksum_missing_or_invalid/);
  assert.throws(() => assertMigrationChecksum('001_init.sql', '0'.repeat(64), checksum), /checksum_mismatch/);
});

test('migration normalization removes only standalone transaction wrappers', () => {
  const source = `BEGIN;
CREATE TABLE sample(id uuid);
DO $$
BEGIN
  PERFORM 1;
END;
$$;
COMMIT;
`;
  const normalized = normalizeMigrationSql(source);
  assert.doesNotMatch(normalized, /^\s*BEGIN;\s*$/im);
  assert.doesNotMatch(normalized, /^\s*COMMIT;\s*$/im);
  assert.match(normalized, /DO \$\$\s*\nBEGIN\s*\n  PERFORM 1;/);
  assert.match(normalized, /^\s*END;\s*$/im);
  assert.throws(() => normalizeMigrationSql('ROLLBACK;'), /unsupported_transaction_control/);
  assert.throws(() => normalizeMigrationSql("PREPARE TRANSACTION 'tx-1';"), /unsupported_transaction_control/);
  assert.throws(() => normalizeMigrationSql("\\copy sample TO 'out.csv'"), /psql_meta_command_not_supported/);
  assert.throws(() => normalizeMigrationSql('CREATE INDEX CONCURRENTLY sample_idx ON sample(id);'), /non_transactional_migration_statement/);
  for (const wrapper of [
    'BEGIN TRANSACTION;\nCREATE TABLE sample_tx(id uuid);\nCOMMIT TRANSACTION;',
    'START TRANSACTION;\nCREATE TABLE sample_work(id uuid);\nCOMMIT WORK;'
  ]) {
    const safe = normalizeMigrationSql(wrapper);
    assert.doesNotMatch(safe, /^\s*(?:BEGIN|START|COMMIT)\b/im);
    assert.match(safe, /CREATE TABLE sample_/);
  }
});

test('migration discovery sorts by numeric prefix and excludes preflight scripts', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'key-event-migrations-'));
  try {
    for (const name of [
      '071_deal_lifecycle_schema_alignment.sql', '010_later.sql', '002_second.sql', '002_first.sql',
      '003_manual_preflight.sql', 'preflight_inventory.sql', 'README.md'
    ]) await fs.writeFile(path.join(directory, name), '-- fixture');
    assert.deepEqual(await listEventCoreMigrations(directory), [
      '002_first.sql', '002_second.sql', '010_later.sql', '071_deal_lifecycle_schema_alignment.sql'
    ]);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('migration runner fails closed without explicit target and credentials', () => {
  assert.throws(() => assertMigrationExecutionAllowed({}), /ALLOW_MIGRATIONS/);
  assert.throws(() => assertMigrationExecutionAllowed({
    KEY_EVENT_CORE_ALLOW_MIGRATIONS: '1', DATABASE_URL: 'postgres://localhost/db'
  }), /MIGRATION_TARGET/);
  assert.throws(() => assertMigrationExecutionAllowed({
    KEY_EVENT_CORE_ALLOW_MIGRATIONS: '1',
    KEY_EVENT_CORE_MIGRATION_TARGET: 'production',
    DATABASE_URL: 'postgres://localhost/db'
  }), /production_is_not_supported/);
  assert.throws(() => assertMigrationExecutionAllowed({
    KEY_EVENT_CORE_ALLOW_MIGRATIONS: '1',
    KEY_EVENT_CORE_MIGRATION_TARGET: 'disposable'
  }), /DATABASE_URL_required/);
  assert.equal(assertMigrationExecutionAllowed({
    KEY_EVENT_CORE_ALLOW_MIGRATIONS: '1',
    KEY_EVENT_CORE_MIGRATION_TARGET: 'disposable',
    DATABASE_URL: 'postgres://localhost/db'
  }), true);
});


test('data-sensitive migrations require exact manual preflight acknowledgement', () => {
  assert.throws(() => assertPreflightConfirmed(
    '007_phone_key_ru_normalization.sql',
    '007_phone_key_ru_normalization_preflight.sql'
  ), /manual_preflight_required/);
  assert.throws(() => assertPreflightConfirmed(
    '007_phone_key_ru_normalization.sql',
    '007_phone_key_ru_normalization_preflight.sql',
    '004_responsible_user_preflight.sql'
  ), /manual_preflight_required/);
  assert.equal(assertPreflightConfirmed(
    '007_phone_key_ru_normalization.sql',
    '007_phone_key_ru_normalization_preflight.sql',
    '004_responsible_user_preflight.sql,007_phone_key_ru_normalization_preflight.sql'
  ), true);
});


test('migration runner refuses history entries whose migration files disappeared or were renamed', () => {
  assert.equal(assertKnownMigrationHistory(
    ['001_init.sql', '002_phone_key_normalization.sql'],
    ['001_init.sql', '002_phone_key_normalization.sql', '003_next.sql']
  ), true);
  assert.throws(() => assertKnownMigrationHistory(
    ['001_init.sql', '031_removed_alignment.sql'],
    ['001_init.sql', '071_deal_lifecycle_schema_alignment.sql']
  ), /migration_history_contains_unknown_files:031_removed_alignment.sql/);
  assert.throws(() => assertKnownMigrationHistory(null, []), /migration_history_filenames_invalid/);
});

test('migration runner refuses implicit adoption of an existing schema without history', () => {
  assert.equal(assertFreshBootstrapState({ appliedCount: 0, existingDomainTables: [] }), true);
  assert.equal(assertFreshBootstrapState({ appliedCount: 3, existingDomainTables: ['key_contacts'] }), true);
  assert.throws(() => assertFreshBootstrapState({
    appliedCount: 0,
    existingDomainTables: ['key_contacts', 'key_leads']
  }), /existing_event_core_schema_without_migration_history/);
  assert.throws(() => assertFreshBootstrapState({
    appliedCount: -1,
    existingDomainTables: []
  }), /migration_history_state_invalid/);
});


test('deal lifecycle repository statuses remain aligned with the final SQL constraint', async () => {
  const repository = await fs.readFile(path.join(serverRoot, 'src/deal-lifecycle-repository.mjs'), 'utf8');
  const migration = await fs.readFile(path.join(serverRoot, 'sql/071_deal_lifecycle_schema_alignment.sql'), 'utf8');
  const repositoryStatuses = repository.match(/DEAL_LIFECYCLE_STATUSES=Object\.freeze\(\[([^\]]+)\]\)/)?.[1];
  const sqlStatuses = migration.match(/key_deal_lifecycle_to_status_ck[\s\S]*?CHECK \(to_status IN \(([\s\S]*?)\)\)/)?.[1];
  assert.ok(repositoryStatuses, 'repository lifecycle status list must be discoverable');
  assert.ok(sqlStatuses, 'final SQL lifecycle status constraint must be discoverable');
  const extract = value => [...value.matchAll(/'([a-z_]+)'/g)].map(match => match[1]).sort();
  assert.deepEqual(extract(repositoryStatuses), extract(sqlStatuses));
});

test('deal document register repository status list remains aligned with SQL checks', async () => {
  const repository = await fs.readFile(path.join(serverRoot, 'src/deal-document-register-repository.mjs'), 'utf8');
  const migration = await fs.readFile(path.join(serverRoot, 'sql/066_deal_document_register.sql'), 'utf8');
  const repositoryStatuses = repository.match(/STATUSES=Object\.freeze\(\[([^\]]+)\]\)/)?.[1];
  const sqlStatuses = migration.match(/status text NOT NULL DEFAULT 'needed'[\s\S]*?CHECK \(status IN \(([\s\S]*?)\)\)/)?.[1];
  assert.ok(repositoryStatuses, 'document repository status list must be discoverable');
  assert.ok(sqlStatuses, 'document item SQL status constraint must be discoverable');
  const extract = value => [...value.matchAll(/'([a-z_]+)'/g)].map(match => match[1]).sort();
  assert.deepEqual(extract(repositoryStatuses), extract(sqlStatuses));
});

test('core schema migrations preserve repository dependency order', async () => {
  const migrations = await listEventCoreMigrations(path.join(serverRoot, 'sql'));
  const before = (earlier, later) => {
    const earlierIndex = migrations.indexOf(earlier);
    const laterIndex = migrations.indexOf(later);
    assert.ok(earlierIndex >= 0, 'missing prerequisite migration: ' + earlier);
    assert.ok(laterIndex >= 0, 'missing dependent migration: ' + later);
    assert.ok(earlierIndex < laterIndex, earlier + ' must run before ' + later);
  };

  before('003_crm_interactions_tasks.sql', '004_responsible_user_fk.sql');
  before('005_crm_audit_events.sql', '011_crm_deals.sql');
  before('011_crm_deals.sql', '025_canonical_booking_inventory.sql');
  before('022_object_relation_metadata.sql', '023_record_relations.sql');
  before('023_real_estate_catalog.sql', '025_canonical_booking_inventory.sql');
  before('026_deal_lifecycle.sql', '056_deal_signed_contract_evidence.sql');
  before('034_crm_attachments.sql', '056_deal_signed_contract_evidence.sql');
  before('058_crm_attachment_scanning_state.sql', '071_deal_lifecycle_schema_alignment.sql');
  before('012_finance_core.sql', '067_commission_basis_attachment_evidence.sql');
  before('034_crm_attachments.sql', '067_commission_basis_attachment_evidence.sql');
  before('069_commission_evidence_revocation.sql', '070_commission_evidence_replacement.sql');
});

test('deal lifecycle alignment runs after attachments and replaces existing checks safely', async () => {
  const migrations = await listEventCoreMigrations(path.join(serverRoot, 'sql'));
  assert.ok(migrations.indexOf('034_crm_attachments.sql') >= 0);
  assert.ok(migrations.indexOf('034_crm_attachments.sql') < migrations.indexOf('071_deal_lifecycle_schema_alignment.sql'));

  const migration = await fs.readFile(path.join(serverRoot, 'sql', '071_deal_lifecycle_schema_alignment.sql'), 'utf8');
  assert.match(migration, /DROP CONSTRAINT IF EXISTS key_deal_lifecycle_to_status_ck/);
  assert.match(migration, /DROP CONSTRAINT IF EXISTS key_deal_lifecycle_signed_evidence_ck/);
  assert.ok(migration.indexOf('NOT VALID;') > migration.indexOf('ADD CONSTRAINT key_deal_lifecycle_signed_evidence_ck'));
});


test('signed contract evidence attachment retention follows the final lifecycle schema', async () => {
  const migrations = await listEventCoreMigrations(path.join(serverRoot, 'sql'));
  const signedEvidence = migrations.indexOf('056_deal_signed_contract_evidence.sql');
  const lifecycleAlignment = migrations.indexOf('071_deal_lifecycle_schema_alignment.sql');
  const retention = migrations.indexOf('072_signed_contract_evidence_attachment_retention.sql');
  assert.ok(signedEvidence >= 0 && lifecycleAlignment > signedEvidence && retention > lifecycleAlignment);

  const migration = await fs.readFile(path.join(serverRoot, 'sql/072_signed_contract_evidence_attachment_retention.sql'), 'utf8');
  assert.match(migration, /BEFORE UPDATE OR DELETE ON key_crm_attachments/);
  assert.match(migration, /e\.evidence_attachment_id=OLD\.id/);
  assert.match(migration, /signed_contract_evidence_attachment_retention_required/);
  assert.match(migration, /signed_contract_evidence_attachment_is_locked/);
  for (const column of ['parent_type','parent_id','storage_key','original_filename','detected_media_type','uploaded_by','idempotency_key','created_at','state','scan_result','sha256_hex','scanned_at','byte_size']) {
    assert.match(migration, new RegExp('NEW\\.' + column + ' IS DISTINCT FROM'));
  }
  assert.doesNotMatch(migration, /evidence_attachment_id IS NOT NULL AND signed_at IS NOT NULL/);
});


test('signed contract evidence database validation serializes attachment integrity and requires an active manager', async () => {
  const migrations = await listEventCoreMigrations(path.join(serverRoot, 'sql'));
  const retention = migrations.indexOf('072_signed_contract_evidence_attachment_retention.sql');
  const validation = migrations.indexOf('073_signed_contract_evidence_database_validation.sql');
  assert.ok(retention >= 0 && validation > retention);

  const migration = await fs.readFile(path.join(serverRoot, 'sql/073_signed_contract_evidence_database_validation.sql'), 'utf8');
  assert.match(migration, /BEFORE INSERT ON key_deal_lifecycle_events/);
  assert.match(migration, /NEW\.to_status <> 'contract_signed'/);
  assert.match(migration, /actor_role IS DISTINCT FROM 'manager'/);
  assert.match(migration, /actor_active IS DISTINCT FROM true/);
  assert.match(migration, /a\.parent_type='deal'/);
  assert.match(migration, /a\.parent_id=NEW\.deal_id/);
  assert.match(migration, /a\.state='available'/);
  assert.match(migration, /a\.scan_result='clean'/);
  assert.match(migration, /a\.sha256_hex IS NOT NULL/);
  assert.match(migration, /a\.scanned_at IS NOT NULL/);
  assert.match(migration, /FOR SHARE/);
});
