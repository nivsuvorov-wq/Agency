import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import pg from 'pg';
import { assertLivePostgresTestTarget, validatePostgresTestTarget } from '../src/postgres-test-safety.mjs';
import { runMigrations } from '../src/migration-runner.mjs';
import { createAttachmentStorageFromEnv } from '../src/attachment-storage-runtime.mjs';
import { createAttachmentScannerFromEnv } from '../src/attachment-scanner-runtime.mjs';
import { createCrmAttachmentRepository } from '../src/crm-attachment-repository.mjs';
import { createCommissionBasisEvidenceRepository, verifyCommissionBasisEvidence } from '../src/commission-basis-evidence-repository.mjs';
import { createFinanceRepository } from '../src/finance-repository.mjs';


async function expectPermissionDenied(client, label, sql) {
  try {
    await client.query(sql);
  } catch (error) {
    if (error.code === '42501') return;
    throw new Error(`${label}: expected PostgreSQL permission_denied (42501), received ${error.code || error.message}.`);
  }
  throw new Error(`${label}: operation unexpectedly succeeded.`);
}

function sameTarget(leftValue, rightValue) {
  const left = new URL(leftValue);
  const right = new URL(rightValue);
  return left.protocol === right.protocol &&
    left.hostname === right.hostname &&
    (left.port || '5432') === (right.port || '5432') &&
    left.pathname === right.pathname;
}

const testUrl = process.env.KEY_OS_TEST_DATABASE_URL;
const migrationUrl = process.env.DATABASE_MIGRATION_URL;
const runtimeUrl = process.env.DATABASE_URL;
const allowDestructiveTests = process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS;

try {
  // The keyos_test account verifies the disposable target and applies only the
  // explicit test-only readiness grant. Schema changes are made by the separate
  // migration role through runMigrations(); the runtime role is never elevated.
  validatePostgresTestTarget({ connectionString: testUrl, allowDestructiveTests });
  if (!migrationUrl || !runtimeUrl) throw new Error('DATABASE_MIGRATION_URL and DATABASE_URL are both required.');
  if (!sameTarget(testUrl, migrationUrl) || !sameTarget(testUrl, runtimeUrl)) {
    throw new Error('Test guard, migration role and runtime role must point to the exact same local database host/port/name.');
  }
  if (process.env.KEY_OS_MIGRATION_ENV !== 'test') throw new Error('KEY_OS_MIGRATION_ENV must be exactly test.');
  if (process.env.KEY_OS_MIGRATION_CONFIRM_DATABASE !== 'keyos_test') {
    throw new Error('KEY_OS_MIGRATION_CONFIRM_DATABASE must be exactly keyos_test.');
  }
  if (!process.env.KEY_OS_MIGRATION_ROLE) throw new Error('KEY_OS_MIGRATION_ROLE must name the dedicated migration role.');
  if (process.env.KEY_OS_RUNTIME_ROLE !== 'keyos_runtime_acceptance') throw new Error('KEY_OS_RUNTIME_ROLE must be the isolated keyos_runtime_acceptance role.');
} catch (error) {
  console.error(`REFUSED: ${error.message}`);
  process.exit(2);
}

const guardClient = new pg.Client({
  connectionString: testUrl,
  ssl: process.env.PGSSL === 'disable' ? false : undefined,
  connectionTimeoutMillis: 5000,
  application_name: 'key-os-migration-acceptance-guard'
});
const migrationClient = new pg.Client({
  connectionString: migrationUrl,
  ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: true },
  connectionTimeoutMillis: 5000,
  application_name: 'key-os-migration-acceptance'
});
let acceptanceStage = 'startup';
const runtimeClient = new pg.Client({
  connectionString: runtimeUrl,
  ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: true },
  connectionTimeoutMillis: 5000,
  application_name: 'key-os-runtime-role-acceptance'
});

try {
  await guardClient.connect();
  const liveTarget = await assertLivePostgresTestTarget(guardClient, {
    connectionString: testUrl,
    allowDestructiveTests
  });
  console.log(`DISPOSABLE TARGET VERIFIED: ${liveTarget.database} on PostgreSQL 16 at ${liveTarget.host}:${liveTarget.port}`);

  await migrationClient.connect();
  await migrationClient.query('SET search_path TO public');
  await runtimeClient.connect();
  const runtimeIdentity = await runtimeClient.query(`
    SELECT current_database() AS database_name, current_user AS role_name,
           r.rolsuper AS is_superuser, r.rolcreatedb AS can_create_database,
           r.rolcreaterole AS can_create_roles,
           has_database_privilege(current_user, current_database(), 'CREATE') AS can_create_in_database,
           has_schema_privilege(current_user, 'public', 'CREATE') AS can_create_public
    FROM pg_roles r WHERE r.rolname = current_user
  `);
  const runtimeRole = runtimeIdentity.rows[0];
  if (!runtimeRole || runtimeRole.database_name !== 'keyos_test' ||
      runtimeRole.role_name !== decodeURIComponent(new URL(runtimeUrl).username) ||
      runtimeRole.role_name !== process.env.KEY_OS_RUNTIME_ROLE ||
      runtimeRole.role_name === process.env.KEY_OS_MIGRATION_ROLE ||
      runtimeRole.is_superuser || runtimeRole.can_create_database || runtimeRole.can_create_roles ||
      runtimeRole.can_create_in_database || runtimeRole.can_create_public) {
    throw new Error('Runtime role must connect to keyos_test as a distinct, non-privileged role with no schema/database CREATE rights.');
  }
  const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const migrationsDir = path.resolve(serverRoot, 'sql');
  const manifestPath = path.resolve(serverRoot, 'sql/migrations.manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const migrationNames = manifest.migrations;
  const lifecycleMigration = migrationNames.find(name => name.startsWith('041_'));
  const lifecycleVersion = Number(lifecycleMigration?.slice(0, 3));
  const lifecyclePriorCount = lifecycleVersion - 1;
  const auditMigration = migrationNames.find(name => name.startsWith('042_'));
  const auditVersion = Number(auditMigration?.slice(0, 3));
  const finalMigration = migrationNames.at(-1);
  const finalVersion = Number(finalMigration?.slice(0, 3));
  if (!Number.isSafeInteger(finalVersion) || finalVersion < 1) throw new Error('Migration manifest has no final version.');
  const priorMigrationCount = finalVersion - 1;

  // Preserve the 041 lifecycle rollback/upgrade proof and separately prove 042 audit-allowlist rollback/upgrade.
  if (lifecycleVersion !== 41 || lifecycleMigration !== '041_deal_lifecycle_runtime.sql' || lifecyclePriorCount !== 40 ||
      auditVersion !== 42 || auditMigration !== '042_finance_commission_basis_audit_allowlist.sql' ||
      finalVersion !== 43 || finalMigration !== '043_commission_evidence_attachments.sql' || priorMigrationCount !== 42) {
    throw new Error('Migration fixtures must prove 041 lifecycle, 042 audit-allowlist and 043 attachment-evidence upgrades on the reviewed 001–043 sequence.');
  }

  // Prove PostgreSQL transaction rollback on the current final migration, including DDL changes.
  acceptanceStage = 'rollback_final_migration';
  const rollbackFixtureDir = await mkdtemp(path.join(os.tmpdir(), 'keyos-migration-rollback-'));
  let rollbackRefused = false;
  try {
    await cp(migrationsDir, rollbackFixtureDir, { recursive: true });
    const lifecycleMigrationPath = path.join(rollbackFixtureDir, lifecycleMigration);
    const lifecycleMigrationSql = await readFile(lifecycleMigrationPath, 'utf8');
    const rollbackFailureSql = lifecycleMigrationSql + '\nTHIS IS AN INTENTIONAL POSTGRESQL ROLLBACK TEST FAILURE;\n';
    if (rollbackFailureSql === lifecycleMigrationSql) throw new Error('Could not append the intentional rollback failure to the 041 lifecycle migration fixture.');
    await writeFile(lifecycleMigrationPath, rollbackFailureSql, 'utf8');
    try {
      await runMigrations({
        client: migrationClient,
        migrationsDir: rollbackFixtureDir,
        manifestPath,
        environment: 'test',
        confirmedDatabase: 'keyos_test',
        expectedMigrationRole: process.env.KEY_OS_MIGRATION_ROLE,
        runtimeDatabaseUrl: runtimeUrl
      });
    } catch (error) {
      rollbackRefused = error.message.includes(`${lifecycleMigration} failed; transaction rolled back`);
    }
    if (!rollbackRefused) throw new Error('Runner did not report the deliberately failing 041 lifecycle migration.');
    const rollbackState = await migrationClient.query(`
      SELECT
        (SELECT count(*)::integer FROM public.key_schema_migrations) AS ledger_rows,
        to_regclass('public.key_contact_points') IS NOT NULL AS prior_contact_points_preserved,
        to_regclass('public.key_contact_identity_review_cases') IS NOT NULL AS prior_review_cases_preserved,
        EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_contacts' AND column_name='merged_into_contact_id') AS prior_contact_merge_columns_preserved,
        EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_audit_events' AND column_name='actor_type') AS bootstrap_actor_ddl_preserved,
        (SELECT is_nullable='YES' FROM information_schema.columns WHERE table_schema='public' AND table_name='key_audit_events' AND column_name='actor_id') AS bootstrap_actor_nullable_preserved,
        to_regclass('public.key_audit_event_runtime_projection') IS NOT NULL AS prior_stage4_projection_preserved,
        EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_catalog_commands' AND column_name IN ('response_snapshot_expires_at','tombstone_expires_at')) AS prior_stage4_retention_columns_preserved,
        to_regprocedure('public.key_catalog_command_prune()') IS NOT NULL AS prior_stage4_prune_routine_preserved,
        to_regprocedure('public.key_crm_interaction_replay_audit_counts(uuid,text,uuid,uuid)') IS NOT NULL AS prior_scoped_replay_routine_preserved,
        to_regprocedure('public.key_crm_lead_activity_events(uuid,uuid,integer)') IS NOT NULL AS prior_scoped_activity_routine_preserved,
        to_regprocedure('public.key_audit_append_security_event(text,text,text)') IS NOT NULL AS prior_security_audit_function_preserved,
        to_regclass('public.key_lead_assignment_rotation_state') IS NOT NULL AS prior_rotation_table_preserved,
        to_regprocedure('public.key_os_assign_inbound_lead_round_robin()') IS NOT NULL AS prior_rotation_function_preserved,
        to_regprocedure('public.key_os_guard_automation_assignment_actor()') IS NOT NULL AS prior_actor_guard_function_preserved,
        EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='key_os_inbound_lead_round_robin' AND tgrelid='public.key_leads'::regclass AND NOT tgisinternal) AS prior_inbound_trigger_preserved,
        EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='key_lead_assignments_automation_actor_guard' AND tgrelid='public.key_lead_assignments'::regclass AND NOT tgisinternal) AS prior_history_guard_preserved,
        EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='key_audit_events_automation_actor_guard' AND tgrelid='public.key_audit_events'::regclass AND NOT tgisinternal) AS prior_audit_guard_preserved,
        EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='key_os_manual_lead_round_robin' AND tgrelid='public.key_leads'::regclass AND NOT tgisinternal) AS manual_trigger_preserved,
        to_regclass('public.key_calendar_event_command_idempotency') IS NOT NULL AS prior_command_table_preserved,
        EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_deals' AND column_name='project_id') AS prior_deal_project_column_preserved,
        EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_deals' AND column_name='property_id') AS prior_deal_property_column_preserved,
        EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_properties_id_project_id_uq') AS prior_property_pair_constraint_preserved,
        to_regclass('public.key_deals_project_booked_at_idx') IS NOT NULL AS prior_deal_project_index_preserved,
        to_regclass('public.key_deals_property_booked_at_idx') IS NOT NULL AS prior_deal_property_index_preserved,
        to_regclass('public.key_deal_lifecycle_events') IS NULL AS deal_lifecycle_table_rolled_back,
        to_regprocedure('public.key_deal_lifecycle_reject_mutation()') IS NULL AS deal_lifecycle_guard_rolled_back,
        NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='key_deals_seed_lifecycle_trigger' AND tgrelid='public.key_deals'::regclass AND NOT tgisinternal) AS deal_lifecycle_seed_trigger_rolled_back,
        EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_lead_assignments' AND column_name='actor_type') AS prior_assignment_actor_type_preserved,
        to_regclass('public.key_buyer_command_idempotency') IS NOT NULL AS prior_buyer_command_table_preserved,
        to_regprocedure('public.key_buyer_command_prune()') IS NOT NULL AS prior_buyer_command_prune_preserved,
        to_regprocedure('public.key_buyer_command_begin(uuid,uuid,text,text,text)') IS NOT NULL AS prior_buyer_command_begin_preserved,
        to_regprocedure('public.key_buyer_command_complete(uuid,uuid,text,text,text,jsonb)') IS NOT NULL AS prior_buyer_command_complete_preserved
    `);
    if (Number(rollbackState.rows[0].ledger_rows) !== lifecyclePriorCount || !rollbackState.rows[0].prior_contact_points_preserved || !rollbackState.rows[0].prior_review_cases_preserved || !rollbackState.rows[0].prior_contact_merge_columns_preserved || !rollbackState.rows[0].bootstrap_actor_ddl_preserved || !rollbackState.rows[0].bootstrap_actor_nullable_preserved || !rollbackState.rows[0].prior_stage4_projection_preserved || !rollbackState.rows[0].prior_stage4_retention_columns_preserved || !rollbackState.rows[0].prior_stage4_prune_routine_preserved || !rollbackState.rows[0].prior_scoped_replay_routine_preserved || !rollbackState.rows[0].prior_scoped_activity_routine_preserved || !rollbackState.rows[0].prior_security_audit_function_preserved || !rollbackState.rows[0].prior_rotation_table_preserved || !rollbackState.rows[0].prior_rotation_function_preserved || !rollbackState.rows[0].prior_actor_guard_function_preserved || !rollbackState.rows[0].prior_inbound_trigger_preserved || !rollbackState.rows[0].prior_history_guard_preserved || !rollbackState.rows[0].prior_audit_guard_preserved || !rollbackState.rows[0].manual_trigger_preserved || !rollbackState.rows[0].prior_command_table_preserved || !rollbackState.rows[0].prior_deal_project_column_preserved || !rollbackState.rows[0].prior_deal_property_column_preserved || !rollbackState.rows[0].prior_property_pair_constraint_preserved || !rollbackState.rows[0].prior_deal_project_index_preserved || !rollbackState.rows[0].prior_deal_property_index_preserved || !rollbackState.rows[0].deal_lifecycle_table_rolled_back || !rollbackState.rows[0].deal_lifecycle_guard_rolled_back || !rollbackState.rows[0].deal_lifecycle_seed_trigger_rolled_back || !rollbackState.rows[0].prior_assignment_actor_type_preserved || !rollbackState.rows[0].prior_buyer_command_table_preserved || !rollbackState.rows[0].prior_buyer_command_prune_preserved || !rollbackState.rows[0].prior_buyer_command_begin_preserved || !rollbackState.rows[0].prior_buyer_command_complete_preserved) {
      throw new Error('PostgreSQL rollback failed: final migration DDL or ledger row remained after rollback.');
    }
  } finally {
    await rm(rollbackFixtureDir, { recursive: true, force: true });
  }

  // Preserve synthetic contact and employee-attributed assignment history from
  // the supported 001–040 schema while migration 041 is pending. No real data is used.
  const upgradeFixtureBefore = await migrationClient.query(
    `INSERT INTO public.key_contacts (name, phone, email)
     VALUES ('A-08 synthetic upgrade fixture', '+7 999 000-00-08', 'a08-upgrade-fixture@example.test')
     RETURNING id, name, phone, email, created_at`
  );
  if (upgradeFixtureBefore.rowCount !== 1) {
    throw new Error('Manual round-robin upgrade could not seed the synthetic pre-current contact fixture.');
  }
  const upgradeManager = await migrationClient.query(
    `INSERT INTO public.key_users (email, display_name, role)
     VALUES ($1,'Upgrade Manager','manager') RETURNING id`,
    [`round-robin-upgrade-manager-${randomUUID()}@example.test`]
  );
  const upgradeAgent = await migrationClient.query(
    `INSERT INTO public.key_users (email, display_name, role)
     VALUES ($1,'Upgrade Agent','agent') RETURNING id`,
    [`round-robin-upgrade-agent-${randomUUID()}@example.test`]
  );
  const upgradeLeadId = randomUUID();
  await migrationClient.query(
    `INSERT INTO public.key_leads
       (lead_id, contact_id, provider, submission_id, received_at, responsible_user_id)
     VALUES ($1,$2,'upgrade-fixture','assignment-before-034',now(),$3)`,
    [upgradeLeadId, upgradeFixtureBefore.rows[0].id, upgradeAgent.rows[0].id]
  );
  const historyBefore = await migrationClient.query(
    `INSERT INTO public.key_lead_assignments
       (lead_id, previous_assignee_id, new_assignee_id, actor_id, request_id, reason)
     VALUES ($1,NULL,$2,$3,'a08-upgrade-assignment',NULL)
     RETURNING id, assigned_at`,
    [upgradeLeadId, upgradeAgent.rows[0].id, upgradeManager.rows[0].id]
  );
  await migrationClient.query(
    `INSERT INTO public.key_audit_events
       (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
     VALUES ($1,'lead.assigned','lead',$2,'{}'::jsonb,
       jsonb_build_object('responsibleUserId',$3::text,'assignmentVersion',1),
       'a08-upgrade-assignment',clock_timestamp())`,
    [upgradeManager.rows[0].id, upgradeLeadId, upgradeAgent.rows[0].id]
  );

  acceptanceStage = 'rollback_commission_basis_audit_allowlist';
  let auditRollbackRefused = false;
  const auditRollbackFixtureDir = await mkdtemp(path.join(os.tmpdir(), 'keyos-audit-allowlist-rollback-'));
  try {
    await cp(migrationsDir, auditRollbackFixtureDir, { recursive: true });
    const auditMigrationPath = path.join(auditRollbackFixtureDir, auditMigration);
    const auditMigrationSql = await readFile(auditMigrationPath, 'utf8');
    const rollbackFailureSql = auditMigrationSql.replace(/\nCOMMIT;\s*$/, '\nTHIS IS AN INTENTIONAL AUDIT ALLOWLIST ROLLBACK FAILURE;\nCOMMIT;\n');
    if (rollbackFailureSql === auditMigrationSql) throw new Error('Migration 042 rollback fixture could not locate its transaction boundary.');
    await writeFile(auditMigrationPath, rollbackFailureSql, 'utf8');
    try {
      await runMigrations({
        client: migrationClient,
        migrationsDir: auditRollbackFixtureDir,
        manifestPath,
        environment: 'test',
        confirmedDatabase: 'keyos_test',
        expectedMigrationRole: process.env.KEY_OS_MIGRATION_ROLE,
        runtimeDatabaseUrl: runtimeUrl
      });
    } catch (error) {
      auditRollbackRefused = error.message.includes(auditMigration + ' failed; transaction rolled back');
    }
    if (!auditRollbackRefused) throw new Error('Runner did not roll back the deliberately failing 042 audit-allowlist migration.');
    const auditRollbackState = await migrationClient.query(
      "SELECT\n        (SELECT count(*)::integer FROM public.key_schema_migrations) AS ledger_rows,\n        to_regclass('public.key_deal_lifecycle_events') IS NOT NULL AS prior_041_table_preserved,\n        pg_get_functiondef('public.key_os_audit_state_allowlist(jsonb)'::regprocedure) AS allowlist_definition"
    );
    if (Number(auditRollbackState.rows[0].ledger_rows) !== lifecycleVersion ||
        auditRollbackState.rows[0].prior_041_table_preserved !== true ||
        auditRollbackState.rows[0].allowlist_definition.includes('expectedCommissionConfirmed')) {
      throw new Error('Migration 042 rollback changed the applied 041 lifecycle state or leaked partial audit-allowlist DDL.');
    }
  } finally {
    await rm(auditRollbackFixtureDir, { recursive: true, force: true });
  }

  // Prove 043 DDL and ledger insertion roll back after 042 has committed.
  acceptanceStage = 'rollback_attachment_evidence_migration';
  const attachmentRollbackFixtureDir = await mkdtemp(path.join(os.tmpdir(), 'keyos-attachment-evidence-rollback-'));
  let attachmentRollbackRefused = false;
  try {
    await cp(migrationsDir, attachmentRollbackFixtureDir, { recursive: true });
    const attachmentMigrationPath = path.join(attachmentRollbackFixtureDir, finalMigration);
    const attachmentMigrationSql = await readFile(attachmentMigrationPath, 'utf8');
    const rollbackFailureSql = attachmentMigrationSql + '\\nTHIS IS AN INTENTIONAL ATTACHMENT EVIDENCE ROLLBACK FAILURE;\\n';
    await writeFile(attachmentMigrationPath, rollbackFailureSql, 'utf8');
    try {
      await runMigrations({
        client: migrationClient,
        migrationsDir: attachmentRollbackFixtureDir,
        manifestPath,
        environment: 'test',
        confirmedDatabase: 'keyos_test',
        expectedMigrationRole: process.env.KEY_OS_MIGRATION_ROLE,
        runtimeDatabaseUrl: runtimeUrl
      });
    } catch (error) {
      attachmentRollbackRefused = error.message.includes(finalMigration + ' failed; transaction rolled back');
    }
    if (!attachmentRollbackRefused) throw new Error('Runner did not roll back the deliberately failing 043 attachment-evidence migration.');
    const rollbackState = await migrationClient.query(`
      SELECT
        (SELECT count(*)::integer FROM public.key_schema_migrations) AS ledger_rows,
        to_regclass('public.key_crm_attachments') IS NULL AS attachment_table_rolled_back,
        to_regclass('public.key_crm_attachment_audit') IS NULL AS attachment_audit_rolled_back,
        to_regclass('public.key_finance_commission_basis_evidence') IS NULL AS commission_evidence_rolled_back,
        to_regclass('public.key_finance_commission_basis_evidence_revocations') IS NULL AS revocations_rolled_back,
        to_regprocedure('public.key_finance_commission_basis_confirmation_guard()') IS NULL AS confirmation_guard_rolled_back,
        to_regprocedure('public.key_os_audit_state_allowlist(jsonb)') IS NOT NULL AS prior_042_allowlist_preserved
    `);
    if (Number(rollbackState.rows[0].ledger_rows) !== 42 ||
        !rollbackState.rows[0].attachment_table_rolled_back ||
        !rollbackState.rows[0].attachment_audit_rolled_back ||
        !rollbackState.rows[0].commission_evidence_rolled_back ||
        !rollbackState.rows[0].revocations_rolled_back ||
        !rollbackState.rows[0].confirmation_guard_rolled_back ||
        !rollbackState.rows[0].prior_042_allowlist_preserved) {
      throw new Error('PostgreSQL rollback failed: 043 attachment/evidence DDL remained or 042 state was lost.');
    }
  } finally {
    await rm(attachmentRollbackFixtureDir, { recursive: true, force: true });
  }

  acceptanceStage = 'apply_final_migration_and_verify_acl';
  const first = await runMigrations({
    client: migrationClient,
    migrationsDir,
    manifestPath,
    environment: 'test',
    confirmedDatabase: 'keyos_test',
    expectedMigrationRole: process.env.KEY_OS_MIGRATION_ROLE,
    runtimeDatabaseUrl: runtimeUrl
  });
  if (first.applied.length !== 1 || first.alreadyApplied !== priorMigrationCount || first.applied[0] !== finalMigration) {
    throw new Error(`Migration 043 upgrade expectation failed: applied=${first.applied.length}, alreadyApplied=${first.alreadyApplied}.`);
  }
  const auditAllowlistDefinition = await migrationClient.query(
    `SELECT pg_get_functiondef('public.key_os_audit_state_allowlist(jsonb)'::regprocedure) AS definition`
  );
  const auditAllowlistSql = auditAllowlistDefinition.rows[0]?.definition || '';
  if (!auditAllowlistSql.includes('expectedCommissionConfirmed') || !auditAllowlistSql.includes('evidenceRefs') || !auditAllowlistSql.includes('partnerTermsVersionRef')) {
    throw new Error('Migration 042 did not install the minimal commission confirmation audit allowlist.');
  }

  const attachmentEvidenceSchema = await migrationClient.query(`
    SELECT
      to_regclass('public.key_crm_attachments') IS NOT NULL AS attachments,
      to_regclass('public.key_crm_attachment_audit') IS NOT NULL AS attachment_audit,
      to_regclass('public.key_finance_commission_basis_evidence') IS NOT NULL AS commission_evidence,
      to_regclass('public.key_finance_commission_basis_evidence_revocations') IS NOT NULL AS revocations,
      to_regprocedure('public.key_crm_attachment_manager_review_guard()') IS NOT NULL AS manager_review_guard,
      to_regprocedure('public.key_finance_commission_basis_confirmation_guard()') IS NOT NULL AS basis_confirmation_guard,
      to_regprocedure('public.key_finance_commission_evidence_attachment_guard()') IS NOT NULL AS evidence_retention_guard,
      EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_crm_attachments' AND column_name='review_status') AS review_state,
      EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='key_finance_commission_basis_evidence_validate_trigger') AS evidence_validation_trigger
  `);
  if (Object.values(attachmentEvidenceSchema.rows[0]).some(value => value !== true)) {
    throw new Error('Migration 043 did not install the complete attachment, manager-review and commission-evidence schema.');
  }

  // Exercise the new database invariants with synthetic rows only.
  // This is a PostgreSQL trigger test, not a claim that the external scanner or object store ran.
  const evidenceRequestSuffix = randomUUID();
  const evidenceDeal = await migrationClient.query(
    "INSERT INTO public.key_deals (lead_id,contact_id,booking_agent_id,booked_at,created_by,idempotency_key) VALUES ($1,$2,$3,clock_timestamp(),$4,$5) RETURNING id",
    [upgradeLeadId, upgradeFixtureBefore.rows[0].id, upgradeAgent.rows[0].id, upgradeManager.rows[0].id, 'evidence-deal-' + evidenceRequestSuffix]
  );
  const evidenceDealId = evidenceDeal.rows[0].id;
  const evidenceBasis = await migrationClient.query(
    "INSERT INTO public.key_finance_commission_bases (deal_id,deal_type,currency,expected_commission,expected_commission_confirmed,evidence_refs,partner_terms_version_ref,created_by,updated_by,idempotency_key,last_request_id) VALUES ($1,'standard','RUB',1000,false,ARRAY[]::text[],'ci:synthetic-partner-terms-v1',$2,$2,$3,$3) RETURNING id",
    [evidenceDealId, upgradeManager.rows[0].id, 'evidence-basis-' + evidenceRequestSuffix]
  );
  const evidenceBasisId = evidenceBasis.rows[0].id;
  const directApprovalId = randomUUID();
  let directApprovalRefused = false;
  try {
    await migrationClient.query(
      "INSERT INTO public.key_crm_attachments (id,parent_type,parent_id,storage_key,original_filename,detected_media_type,byte_size,sha256_hex,state,uploaded_by,idempotency_key,scan_result,scanned_at,review_status,reviewed_by,reviewed_at) VALUES ($1,'deal',$2,$3,'synthetic.pdf','application/pdf',64,$4,'available',$5,$6,'clean',clock_timestamp(),'approved',$7,clock_timestamp())",
      [directApprovalId, evidenceDealId, 'key-os/private/attachments/' + directApprovalId + '/blob', 'a'.repeat(64), upgradeAgent.rows[0].id, 'direct-approval-' + evidenceRequestSuffix, upgradeManager.rows[0].id]
    );
  } catch (error) {
    directApprovalRefused = error.code === '42501';
  }
  if (!directApprovalRefused) throw new Error('Database accepted a manager-approved attachment at INSERT without the review transition.');
  const evidenceAttachmentId = randomUUID();
  await migrationClient.query(
    "INSERT INTO public.key_crm_attachments (id,parent_type,parent_id,storage_key,original_filename,detected_media_type,state,uploaded_by,idempotency_key,review_status) VALUES ($1,'deal',$2,$3,'synthetic-commission.pdf','application/pdf','scanning',$4,$5,'not_ready')",
    [evidenceAttachmentId, evidenceDealId, 'key-os/private/attachments/' + evidenceAttachmentId + '/quarantine', upgradeAgent.rows[0].id, 'scan-intent-' + evidenceRequestSuffix]
  );
  await migrationClient.query(
    "UPDATE public.key_crm_attachments SET state='available',byte_size=64,sha256_hex=$2,scan_result='clean',scanned_at=clock_timestamp(),review_status='pending' WHERE id=$1",
    [evidenceAttachmentId, 'b'.repeat(64)]
  );
  const expectRefusal = async (label, code, work) => {
    let refused = false;
    try { await work(); } catch (error) { refused = error.code === code; }
    if (!refused) throw new Error('PostgreSQL did not refuse ' + label + ' with SQLSTATE ' + code + '.');
  };
  await expectRefusal('agent commission-evidence linking', '42501', () => migrationClient.query(
    "INSERT INTO public.key_finance_commission_basis_evidence (commission_basis_id,attachment_id,linked_by,link_request_id,idempotency_key) VALUES ($1,$2,$3,$4,$5)",
    [evidenceBasisId, evidenceAttachmentId, upgradeAgent.rows[0].id, 'agent-link-' + evidenceRequestSuffix, 'agent-idem-' + evidenceRequestSuffix]
  ));
  await expectRefusal('linking before manager review', '23514', () => migrationClient.query(
    "INSERT INTO public.key_finance_commission_basis_evidence (commission_basis_id,attachment_id,linked_by,link_request_id,idempotency_key) VALUES ($1,$2,$3,$4,$5)",
    [evidenceBasisId, evidenceAttachmentId, upgradeManager.rows[0].id, 'pending-link-' + evidenceRequestSuffix, 'pending-idem-' + evidenceRequestSuffix]
  ));
  await expectRefusal('basis confirmation without evidence', '23514', () => migrationClient.query(
    "UPDATE public.key_finance_commission_bases SET expected_commission_confirmed=true,evidence_refs=ARRAY[$2::text],updated_by=$3,version=version+1,last_change_reason='confirmation_without_evidence',last_request_id=$4 WHERE id=$1",
    [evidenceBasisId, 'attachment:' + evidenceAttachmentId, upgradeManager.rows[0].id, 'premature-confirm-' + evidenceRequestSuffix]
  ));
  await migrationClient.query(
    "UPDATE public.key_crm_attachments SET review_status='approved',reviewed_by=$2,reviewed_at=clock_timestamp(),review_note=NULL WHERE id=$1",
    [evidenceAttachmentId, upgradeManager.rows[0].id]
  );
  await migrationClient.query(
    "INSERT INTO public.key_finance_commission_basis_evidence (commission_basis_id,attachment_id,linked_by,link_request_id,idempotency_key) VALUES ($1,$2,$3,$4,$5)",
    [evidenceBasisId, evidenceAttachmentId, upgradeManager.rows[0].id, 'manager-link-' + evidenceRequestSuffix, 'manager-idem-' + evidenceRequestSuffix]
  );
  await migrationClient.query(
    "UPDATE public.key_finance_commission_bases SET expected_commission_confirmed=true,evidence_refs=ARRAY[$2::text],updated_by=$3,version=version+1,last_change_reason='manager_approved_commission_evidence',last_request_id=$4 WHERE id=$1",
    [evidenceBasisId, 'attachment:' + evidenceAttachmentId, upgradeManager.rows[0].id, 'confirm-' + evidenceRequestSuffix]
  );
  const confirmedBasis = await migrationClient.query(
    "SELECT expected_commission_confirmed FROM public.key_finance_commission_bases WHERE id=$1",
    [evidenceBasisId]
  );
  if (confirmedBasis.rows[0]?.expected_commission_confirmed !== true) throw new Error('Manager-reviewed evidence did not permit commission-basis confirmation.');
  await expectRefusal('post-link attachment storage-key mutation', '55000', () => migrationClient.query(
    "UPDATE public.key_crm_attachments SET storage_key=$2 WHERE id=$1",
    [evidenceAttachmentId, 'key-os/private/attachments/' + evidenceAttachmentId + '/tampered']
  ));
  await migrationClient.query(
    "INSERT INTO public.key_finance_commission_basis_evidence_revocations (commission_basis_id,attachment_id,revoked_by,reason,idempotency_key,request_id) VALUES ($1,$2,$3,$4,$5,$6)",
    [evidenceBasisId, evidenceAttachmentId, upgradeManager.rows[0].id, 'Synthetic PostgreSQL acceptance revocation.', 'revoke-' + evidenceRequestSuffix, 'revocation-' + evidenceRequestSuffix]
  );
  const revokedBasis = await migrationClient.query(
    "SELECT expected_commission_confirmed FROM public.key_finance_commission_bases WHERE id=$1",
    [evidenceBasisId]
  );
  if (revokedBasis.rows[0]?.expected_commission_confirmed !== false) throw new Error('Revoking the last active evidence did not clear stale commission confirmation.');
  const replacementAttachmentId = randomUUID();
  await migrationClient.query(
    "INSERT INTO public.key_crm_attachments (id,parent_type,parent_id,storage_key,original_filename,detected_media_type,state,uploaded_by,idempotency_key,review_status) VALUES ($1,'deal',$2,$3,'synthetic-replacement.pdf','application/pdf','scanning',$4,$5,'not_ready')",
    [replacementAttachmentId, evidenceDealId, 'key-os/private/attachments/' + replacementAttachmentId + '/quarantine', upgradeAgent.rows[0].id, 'replacement-scan-' + evidenceRequestSuffix]
  );
  await migrationClient.query(
    "UPDATE public.key_crm_attachments SET state='available',byte_size=64,sha256_hex=$2,scan_result='clean',scanned_at=clock_timestamp(),review_status='pending' WHERE id=$1",
    [replacementAttachmentId, 'c'.repeat(64)]
  );
  await migrationClient.query(
    "UPDATE public.key_crm_attachments SET review_status='approved',reviewed_by=$2,reviewed_at=clock_timestamp(),review_note=NULL WHERE id=$1",
    [replacementAttachmentId, upgradeManager.rows[0].id]
  );
  await migrationClient.query(
    "INSERT INTO public.key_finance_commission_basis_evidence (commission_basis_id,attachment_id,linked_by,link_request_id,idempotency_key) VALUES ($1,$2,$3,$4,$5)",
    [evidenceBasisId, replacementAttachmentId, upgradeManager.rows[0].id, 'replacement-link-' + evidenceRequestSuffix, 'replacement-idem-' + evidenceRequestSuffix]
  );
  await migrationClient.query(
    "UPDATE public.key_finance_commission_bases SET expected_commission_confirmed=true,evidence_refs=ARRAY[$2::text],updated_by=$3,version=version+1,last_change_reason='replacement_evidence_approved',last_request_id=$4 WHERE id=$1",
    [evidenceBasisId, 'attachment:' + replacementAttachmentId, upgradeManager.rows[0].id, 'replacement-confirm-' + evidenceRequestSuffix]
  );
  const replacementBasis = await migrationClient.query(
    "SELECT expected_commission_confirmed FROM public.key_finance_commission_bases WHERE id=$1",
    [evidenceBasisId]
  );
  if (replacementBasis.rows[0]?.expected_commission_confirmed !== true) throw new Error('A newly reviewed replacement attachment did not permit re-confirmation.');

  if (process.env.KEY_OS_ATTACHMENT_RUNTIME_INTEGRATION === 'true') {
    acceptanceStage = 'private_s3_clamav_attachment_runtime_integration';
    const storageRuntime = await createAttachmentStorageFromEnv(process.env);
    const storage = storageRuntime.storage ?? storageRuntime;
    try {
      const scanner = createAttachmentScannerFromEnv(process.env, { storageEnabled: storage.enabled === true });
      if (storage.enabled !== true || typeof scanner?.scanStream !== 'function') {
        throw new Error('Attachment integration requires enabled private S3 storage and an active ClamAV scanner.');
      }
      const repositoryPool = {
        async connect() { return migrationClient; },
        query(sql, values) { return migrationClient.query(sql, values); }
      };
      const attachmentRepository = createCrmAttachmentRepository(repositoryPool, { storage, scanner });
      const evidenceRepository = createCommissionBasisEvidenceRepository(repositoryPool);
      const financeRepository = createFinanceRepository(repositoryPool, { verifyCommissionBasisEvidence });
      const managerPrincipal = { userId: upgradeManager.rows[0].id, role: 'manager', active: true };
      const runtimeRequestSuffix = randomUUID();
      await evidenceRepository.revoke(managerPrincipal, {
        dealId: evidenceDealId,
        basisId: evidenceBasisId,
        attachmentId: replacementAttachmentId,
        reason: 'Switch direct SQL fixture to runtime repository proof.',
        idempotencyKey: 's3-revoke-' + runtimeRequestSuffix + '-fixture',
        requestId: 's3-revoke-request-' + runtimeRequestSuffix + '-fixture'
      });
      if (await verifyCommissionBasisEvidence({ client: migrationClient, deal: { id: evidenceDealId } })) {
        throw new Error('Revoking the direct SQL fixture did not clear financial evidence eligibility.');
      }
      let receiptBlockedBeforeConfirmation = false;
      try {
        await financeRepository.recordMovement({
          actorId: managerPrincipal.userId,
          movementDate: '2027-01-01',
          movementType: 'commission_receipt',
          direction: 'inflow',
          amount: '1000.00',
          currency: 'RUB',
          dealId: evidenceDealId,
          idempotencyKey: 's3-receipt-' + runtimeRequestSuffix + '-blocked'
        });
      } catch (error) {
        receiptBlockedBeforeConfirmation = error.code === 'KEY_FINANCE_COMMISSION_BASIS_NOT_CONFIRMED';
      }
      if (!receiptBlockedBeforeConfirmation) throw new Error('Financial receipt was not blocked before runtime evidence confirmation.');
      const uploadAndReview = async (filename, bytes, suffix) => {
        const intent = await attachmentRepository.createUploadIntent(managerPrincipal, {
          parentType: 'deal',
          parentId: evidenceDealId,
          filename,
          mediaType: 'application/pdf',
          byteSize: bytes.length,
          idempotencyKey: 's3-upload-' + suffix
        });
        if (!intent.upload?.headers?.['x-amz-server-side-encryption'] ||
            intent.upload.headers['x-amz-server-side-encryption'] !== 'AES256') {
          throw new Error('Presigned upload did not return the required SSE-S3 request header.');
        }
        const put = await fetch(intent.upload.url, {
          method: 'PUT',
          headers: intent.upload.headers,
          body: bytes
        });
        if (!put.ok) throw new Error('Private S3 upload failed with HTTP ' + put.status + '.');
        const scanned = await attachmentRepository.completeUpload(managerPrincipal, intent.attachment.id);
        if (scanned.state !== 'available' || scanned.scan_result !== 'clean' || !scanned.sha256_hex) {
          throw new Error('ClamAV did not return a clean, hash-verified attachment state.');
        }
        const reviewed = await attachmentRepository.review(managerPrincipal, intent.attachment.id, {
          decision: 'approve',
          note: 'Synthetic CI manager approval.'
        });
        if (reviewed.review_status !== 'approved') throw new Error('Manager review did not approve the clean synthetic attachment.');
        return { attachmentId: intent.attachment.id, storageKey: (await migrationClient.query(
          'SELECT storage_key FROM public.key_crm_attachments WHERE id=$1',
          [intent.attachment.id]
        )).rows[0].storage_key };
      };

      const cleanPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
      const firstRuntimeEvidence = await uploadAndReview('runtime-commission-evidence.pdf', cleanPdf, runtimeRequestSuffix + '-first');
      const firstHead = await storage.headObject({ storageKey: firstRuntimeEvidence.storageKey });
      if (firstHead.ServerSideEncryption !== 'AES256') throw new Error('S3 object is not encrypted at rest with SSE-S3.');
      await evidenceRepository.link(managerPrincipal, {
        dealId: evidenceDealId,
        basisId: evidenceBasisId,
        attachmentId: firstRuntimeEvidence.attachmentId,
        idempotencyKey: 's3-link-' + runtimeRequestSuffix + '-first',
        requestId: 's3-link-request-' + runtimeRequestSuffix + '-first'
      });
      await evidenceRepository.confirm(managerPrincipal, {
        dealId: evidenceDealId,
        basisId: evidenceBasisId,
        requestId: 's3-confirm-request-' + runtimeRequestSuffix + '-first'
      });
      if (!await verifyCommissionBasisEvidence({ client: migrationClient, deal: { id: evidenceDealId } })) {
        throw new Error('Financial verifier rejected the active clean and manager-approved commission evidence.');
      }
      const download = await attachmentRepository.createDownload(managerPrincipal, firstRuntimeEvidence.attachmentId);
      const downloadedResponse = await fetch(download.url);
      const downloadedBytes = Buffer.from(await downloadedResponse.arrayBuffer());
      if (!downloadedResponse.ok || !downloadedBytes.equals(cleanPdf)) {
        throw new Error('SSE-S3 download did not reproduce the uploaded synthetic PDF.');
      }
      let linkedDeleteBlocked = false;
      try {
        await attachmentRepository.delete(managerPrincipal, firstRuntimeEvidence.attachmentId);
      } catch (error) {
        linkedDeleteBlocked = error.status === 409 && error.message === 'commission_basis_evidence_retention_required';
      }
      if (!linkedDeleteBlocked) throw new Error('A linked commission-evidence attachment could be deleted.');
      await evidenceRepository.revoke(managerPrincipal, {
        dealId: evidenceDealId,
        basisId: evidenceBasisId,
        attachmentId: firstRuntimeEvidence.attachmentId,
        reason: 'Synthetic CI replacement.',
        idempotencyKey: 's3-revoke-' + runtimeRequestSuffix + '-first',
        requestId: 's3-revoke-request-' + runtimeRequestSuffix + '-first'
      });
      if (await verifyCommissionBasisEvidence({ client: migrationClient, deal: { id: evidenceDealId } })) {
        throw new Error('Financial verifier accepted a revoked commission-evidence attachment.');
      }

      const replacementRuntimeEvidence = await uploadAndReview('runtime-commission-evidence-replacement.pdf', cleanPdf, runtimeRequestSuffix + '-replacement');
      await evidenceRepository.link(managerPrincipal, {
        dealId: evidenceDealId,
        basisId: evidenceBasisId,
        attachmentId: replacementRuntimeEvidence.attachmentId,
        idempotencyKey: 's3-link-' + runtimeRequestSuffix + '-replacement',
        requestId: 's3-link-request-' + runtimeRequestSuffix + '-replacement'
      });
      await evidenceRepository.confirm(managerPrincipal, {
        dealId: evidenceDealId,
        basisId: evidenceBasisId,
        requestId: 's3-confirm-request-' + runtimeRequestSuffix + '-replacement'
      });
      if (!await verifyCommissionBasisEvidence({ client: migrationClient, deal: { id: evidenceDealId } })) {
        throw new Error('A reviewed replacement did not restore commission evidence eligibility.');
      }
      const receipt = await financeRepository.recordMovement({
        actorId: managerPrincipal.userId,
        movementDate: '2027-01-01',
        movementType: 'commission_receipt',
        direction: 'inflow',
        amount: '1000.00',
        currency: 'RUB',
        dealId: evidenceDealId,
        idempotencyKey: 's3-receipt-' + runtimeRequestSuffix + '-approved'
      });
      if (!receipt.movementId || receipt.duplicate) throw new Error('Verified and manager-approved evidence did not enable the commission receipt.');
      
      const eicar = Buffer.from('%PDF-1.4\nX5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*\n%%EOF\n');
      const infectedIntent = await attachmentRepository.createUploadIntent(managerPrincipal, {
        parentType: 'deal',
        parentId: evidenceDealId,
        filename: 'synthetic-eicar-test.pdf',
        mediaType: 'application/pdf',
        byteSize: eicar.length,
        idempotencyKey: 's3-eicar-' + runtimeRequestSuffix
      });
      const infectedPut = await fetch(infectedIntent.upload.url, {
        method: 'PUT',
        headers: infectedIntent.upload.headers,
        body: eicar
      });
      if (!infectedPut.ok) throw new Error('EICAR synthetic upload failed with HTTP ' + infectedPut.status + '.');
      const infected = await attachmentRepository.completeUpload(managerPrincipal, infectedIntent.attachment.id);
      if (infected.state !== 'rejected' || infected.scan_result !== 'infected') {
        throw new Error('ClamAV did not reject the synthetic EICAR test signature.');
      }
      await attachmentRepository.delete(managerPrincipal, infectedIntent.attachment.id);
      await evidenceRepository.revoke(managerPrincipal, {
        dealId: evidenceDealId,
        basisId: evidenceBasisId,
        attachmentId: replacementRuntimeEvidence.attachmentId,
        reason: 'Synthetic CI cleanup after replacement proof.',
        idempotencyKey: 's3-revoke-' + runtimeRequestSuffix + '-replacement',
        requestId: 's3-revoke-request-' + runtimeRequestSuffix + '-replacement'
      });
      if (await verifyCommissionBasisEvidence({ client: migrationClient, deal: { id: evidenceDealId } })) {
        throw new Error('Revoking the replacement did not fail-close financial receipt eligibility.');
      }
      console.log('ATTACHMENT RUNTIME INTEGRATION PASS: private S3 upload, SSE-S3, ClamAV clean/EICAR, manager review, evidence link/confirm/revoke/replacement and financial verifier.');
    } finally {
      await storageRuntime.close?.();
    }
  }

  const calendarSchema = await migrationClient.query(\`
    SELECT
      to_regclass('public.key_calendar_events') IS NOT NULL AS events_table,
      to_regclass('public.key_calendar_event_attendees') IS NOT NULL AS attendees_table,
      to_regclass('public.key_calendar_event_properties') IS NOT NULL AS properties_table,
      to_regclass('public.key_calendar_event_command_idempotency') IS NOT NULL AS command_table,
      to_regprocedure('public.key_calendar_event_command_idempotency_immutable()') IS NOT NULL AS command_immutable_function,
      to_regclass('public.key_calendar_events_responsible_start_idx') IS NOT NULL AS showing_index,
      to_regclass('public.key_calendar_event_properties_property_idx') IS NOT NULL AS property_index,
      to_regprocedure('public.key_calendar_event_property_requires_showing()') IS NOT NULL AS property_guard,
      to_regprocedure('public.key_calendar_event_purpose_property_guard()') IS NOT NULL AS purpose_guard,
      to_regprocedure('public.key_calendar_event_showing_requires_property()') IS NOT NULL AS property_set_guard,
      EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_interactions' AND column_name='calendar_event_id') AS interaction_link
  `);
  if (Object.values(calendarSchema.rows[0]).some(value => value !== true)) {
    throw new Error('Calendar migrations 036–038 did not install the complete event, showing and property-link schema.');
  }

     const dealSchema = await migrationClient.query(`
     SELECT
       EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_deals' AND column_name='project_id') AS project_column,
       EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_deals' AND column_name='property_id') AS property_column,
       EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_deals_property_project_fk') AS property_project_fk,
       EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_deals_canonical_property_pair_check') AS property_pair_check,
       to_regclass('public.key_deals_project_booked_at_idx') IS NOT NULL AS project_index,
       to_regclass('public.key_deals_property_booked_at_idx') IS NOT NULL AS property_index,
       to_regprocedure('public.key_crm_deal_replay_audit_count(uuid,text,uuid)') IS NOT NULL AS audit_count_function`
   );
   if (Object.values(dealSchema.rows[0]).some(value => value !== true)) {
     throw new Error('Migration 040 did not install the canonical project/property foreign-key contract.');
   }
const showingDeveloper = await migrationClient.query(
    `INSERT INTO public.key_developers(name,created_by,updated_by)
     VALUES ('Synthetic calendar developer',$1,$1) RETURNING id`,
    [upgradeManager.rows[0].id]
  );
  const showingProject = await migrationClient.query(
    `INSERT INTO public.key_projects(developer_id,name,created_by,updated_by)
     VALUES ($1,'Synthetic calendar project',$2,$2) RETURNING id`,
    [showingDeveloper.rows[0].id, upgradeManager.rows[0].id]
  );
  const showingProperty = await migrationClient.query(
    `INSERT INTO public.key_properties(project_id,unit_number,external_availability,availability_checked_at,created_by,updated_by)
     VALUES ($1,'SYNTH-038','available',clock_timestamp(),$2,$2) RETURNING id`,
    [showingProject.rows[0].id, upgradeManager.rows[0].id]
  );
  await migrationClient.query('BEGIN');
  const showingEvent = await migrationClient.query(
    `INSERT INTO public.key_calendar_events
       (lead_id,contact_id,title,starts_at,ends_at,created_by,updated_by,event_purpose,responsible_agent_id)
     VALUES ($1,$2,'Synthetic property showing',clock_timestamp()+interval '2 hours',
       clock_timestamp()+interval '3 hours',$3,$3,'showing',$4) RETURNING id`,
    [upgradeLeadId, upgradeFixtureBefore.rows[0].id, upgradeManager.rows[0].id, upgradeAgent.rows[0].id]
  );
  await migrationClient.query(
    'INSERT INTO public.key_calendar_event_properties(event_id,property_id,linked_by) VALUES ($1,$2,$3)',
    [showingEvent.rows[0].id, showingProperty.rows[0].id, upgradeManager.rows[0].id]
  );
  await migrationClient.query('COMMIT');
  let emptyShowingRefused = false;
  await migrationClient.query('BEGIN');
  try {
    await migrationClient.query(
      'DELETE FROM public.key_calendar_event_properties WHERE event_id=$1 AND property_id=$2',
      [showingEvent.rows[0].id, showingProperty.rows[0].id]
    );
    await migrationClient.query('COMMIT');
  } catch (error) {
    emptyShowingRefused = error.code === '23514';
    await migrationClient.query('ROLLBACK').catch(() => {});
  }
  if (!emptyShowingRefused) throw new Error('PostgreSQL allowed a committed showing with no linked property.');
  const preservedShowingProperty = await migrationClient.query(
    'SELECT 1 FROM public.key_calendar_event_properties WHERE event_id=$1 AND property_id=$2',
    [showingEvent.rows[0].id, showingProperty.rows[0].id]
  );
  if (preservedShowingProperty.rowCount !== 1) {
    throw new Error('Rejected property removal did not preserve the showing-property link.');
  }

  const upgradeFixtureAfter = await migrationClient.query(
    `SELECT id, name, phone, email, created_at
     FROM public.key_contacts
     WHERE id = $1`,
    [upgradeFixtureBefore.rows[0].id]
  );
  const before = upgradeFixtureBefore.rows[0];
  const after = upgradeFixtureAfter.rows[0];
  if (upgradeFixtureAfter.rowCount !== 1 ||
      after.name !== before.name ||
      after.phone !== before.phone ||
      after.email !== before.email ||
      new Date(after.created_at).getTime() !== new Date(before.created_at).getTime()) {
    throw new Error('Upgrade from the supported 001–039 baseline did not preserve the synthetic contact row.');
  }

  const migratedAuditAcl = await migrationClient.query(
    "SELECT NOT has_table_privilege('keyos_runtime_acceptance','public.key_audit_event_runtime_projection','SELECT') AS view_select_revoked, " +
    "to_regprocedure('public.key_crm_interaction_replay_audit_counts(uuid,text,uuid,uuid)') IS NOT NULL AS replay_function_created, " +
    "to_regprocedure('public.key_crm_lead_activity_events(uuid,uuid,integer)') IS NOT NULL AS activity_function_created, " +
    "to_regprocedure('public.key_audit_append_security_event(text,text,text)') IS NOT NULL AS security_audit_function_created, " +
    "to_regclass('public.key_buyer_command_idempotency') IS NOT NULL AS buyer_command_table_created, " +
    "to_regprocedure('public.key_buyer_command_prune()') IS NOT NULL AS buyer_command_prune_created, " +
    "to_regprocedure('public.key_buyer_command_begin(uuid,uuid,text,text,text)') IS NOT NULL AS buyer_command_begin_created, " +
    "to_regprocedure('public.key_buyer_command_complete(uuid,uuid,text,text,text,jsonb)') IS NOT NULL AS buyer_command_complete_created, " +
    "NOT has_table_privilege('keyos_runtime_acceptance','public.key_buyer_command_idempotency','SELECT') AS buyer_command_table_hidden"
  );
  const preservedHistory = await migrationClient.query(
    `SELECT actor_id, actor_type, new_assignee_id, request_id, assigned_at
     FROM public.key_lead_assignments WHERE id=$1`,
    [historyBefore.rows[0].id]
  );
  if (preservedHistory.rowCount !== 1 ||
      preservedHistory.rows[0].actor_id !== upgradeManager.rows[0].id ||
      preservedHistory.rows[0].actor_type !== 'employee' ||
      preservedHistory.rows[0].new_assignee_id !== upgradeAgent.rows[0].id ||
      preservedHistory.rows[0].request_id !== 'a08-upgrade-assignment' ||
      new Date(preservedHistory.rows[0].assigned_at).getTime() !== new Date(historyBefore.rows[0].assigned_at).getTime()) {
    throw new Error('Migration 034 did not preserve pre-existing employee assignment history.');
  }
  const roundRobinObjects = await migrationClient.query(
    `SELECT to_regclass('public.key_lead_assignment_rotation_state') IS NOT NULL AS state_created,
            to_regprocedure('public.key_os_assign_inbound_lead_round_robin()') IS NOT NULL AS function_created,
            to_regprocedure('public.key_os_guard_automation_assignment_actor()') IS NOT NULL AS actor_guard_created,
            EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='key_os_inbound_lead_round_robin' AND tgrelid='public.key_leads'::regclass AND NOT tgisinternal) AS inbound_trigger_created,
            EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='key_os_manual_lead_round_robin' AND tgrelid='public.key_leads'::regclass AND NOT tgisinternal) AS manual_trigger_created,
            EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='key_lead_assignments_automation_actor_guard' AND tgrelid='public.key_lead_assignments'::regclass AND NOT tgisinternal) AS history_guard_created,
            EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='key_audit_events_automation_actor_guard' AND tgrelid='public.key_audit_events'::regclass AND NOT tgisinternal) AS audit_guard_created,
            NOT has_function_privilege('keyos_runtime_acceptance','public.key_os_assign_inbound_lead_round_robin()','EXECUTE') AS assignment_function_hidden,
            NOT has_function_privilege('keyos_runtime_acceptance','public.key_os_guard_automation_assignment_actor()','EXECUTE') AS actor_guard_hidden,
            NOT has_table_privilege('keyos_runtime_acceptance','public.key_lead_assignment_rotation_state','SELECT') AS state_hidden,
            NOT has_table_privilege('keyos_runtime_acceptance','public.key_lead_assignment_rotation_state','UPDATE') AS state_unwritable,
            NOT has_column_privilege('keyos_runtime_acceptance','public.key_lead_assignments','actor_type','INSERT') AS history_actor_type_hidden,
            NOT has_column_privilege('keyos_runtime_acceptance','public.key_audit_events','actor_type','INSERT') AS audit_actor_type_hidden`
  );
  if (Object.values(roundRobinObjects.rows[0]).some(value => value !== true)) {
    throw new Error('Migration 035 did not preserve the shared allocator, install the manual trigger, or protect system-actor columns.');
  }
  const acl = migratedAuditAcl.rows[0];
  if (!acl.view_select_revoked || !acl.replay_function_created || !acl.activity_function_created || !acl.security_audit_function_created ||
      !acl.buyer_command_table_created || !acl.buyer_command_prune_created || !acl.buyer_command_begin_created ||
      !acl.buyer_command_complete_created || !acl.buyer_command_table_hidden) {
    throw new Error('Migration 034 did not preserve scoped audit ACLs and install the minimized system-assignment trigger.');
  }

  acceptanceStage = 'verify_idempotent_second_run';
  const second = await runMigrations({
    client: migrationClient,
    migrationsDir: path.resolve(serverRoot, 'sql'),
    manifestPath: path.resolve(serverRoot, 'sql/migrations.manifest.json'),
    environment: 'test',
    confirmedDatabase: 'keyos_test',
    expectedMigrationRole: process.env.KEY_OS_MIGRATION_ROLE,
    runtimeDatabaseUrl: runtimeUrl
  });
  if (second.applied.length !== 0 || second.alreadyApplied !== finalVersion) {
    throw new Error('Idempotent second-run expectation failed.');
  }

  // This is a deliberately narrow, test-only runtime grant. It proves the
  // exact read needed by GET /ready without granting application-table access.
  // The grant is applied by the disposable CI superuser, never by migrations.
  await guardClient.query('GRANT USAGE ON SCHEMA public TO keyos_runtime_acceptance');
  await guardClient.query(
    'GRANT SELECT (version, filename, checksum_sha256) ON TABLE public.key_schema_migrations TO keyos_runtime_acceptance'
  );

  // Exercise refusal paths against the real PostgreSQL ledger, then restore
  // the exact original state before continuing the acceptance run.
  const originalChecksum = await migrationClient.query(
    'SELECT checksum_sha256 FROM public.key_schema_migrations WHERE version = 1'
  );
  if (originalChecksum.rows.length !== 1) throw new Error('Could not read migration 001 checksum for drift test.');
  await migrationClient.query(
    "UPDATE public.key_schema_migrations SET checksum_sha256 = $1 WHERE version = 1",
    ['0'.repeat(64)]
  );
  try {
    let checksumRefused = false;
    try {
      await runMigrations({
        client: migrationClient,
        migrationsDir: path.resolve(serverRoot, 'sql'),
        manifestPath: path.resolve(serverRoot, 'sql/migrations.manifest.json'),
        environment: 'test',
        confirmedDatabase: 'keyos_test',
        expectedMigrationRole: process.env.KEY_OS_MIGRATION_ROLE,
        runtimeDatabaseUrl: runtimeUrl
      });
    } catch (error) {
      checksumRefused = /Checksum mismatch/.test(error.message);
    }
    if (!checksumRefused) throw new Error('Runner did not refuse a deliberately altered migration checksum.');
  } finally {
    await migrationClient.query(
      'UPDATE public.key_schema_migrations SET checksum_sha256 = $1 WHERE version = 1',
      [originalChecksum.rows[0].checksum_sha256]
    );
  }

  await migrationClient.query(
    "INSERT INTO public.key_schema_migrations(version, filename, checksum_sha256) VALUES ($2, '099_unknown.sql', $1)",
    ['0'.repeat(64), finalVersion + 1]
  );
  try {
    let historyRefused = false;
    try {
      await runMigrations({
        client: migrationClient,
        migrationsDir: path.resolve(serverRoot, 'sql'),
        manifestPath: path.resolve(serverRoot, 'sql/migrations.manifest.json'),
        environment: 'test',
        confirmedDatabase: 'keyos_test',
        expectedMigrationRole: process.env.KEY_OS_MIGRATION_ROLE,
        runtimeDatabaseUrl: runtimeUrl
      });
    } catch (error) {
      historyRefused = /versions unknown to this manifest/.test(error.message);
    }
    if (!historyRefused) throw new Error('Runner did not refuse an unknown migration-history entry.');
  } finally {
    await migrationClient.query('DELETE FROM public.key_schema_migrations WHERE version = $1', [finalVersion + 1]);
  }

  const ledger = await migrationClient.query(
    'SELECT version, filename, checksum_sha256 FROM public.key_schema_migrations ORDER BY version'
  );
  if (ledger.rows.length !== finalVersion || Number(ledger.rows[0].version) !== 1 || Number(ledger.rows.at(-1).version) !== finalVersion) {
    throw new Error('Migration ledger does not contain the complete ordered manifest sequence.');
  }
  const required = await migrationClient.query(`
    SELECT
      to_regclass('public.key_background_jobs') IS NOT NULL AS queue_ready,
      to_regclass('public.key_leads') IS NOT NULL AS crm_ready,
      to_regclass('public.key_developers') IS NOT NULL AS catalogue_ready,
      EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_leads' AND column_name='request_type') AS buyer_request_type_ready,
      EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_user_credentials' AND column_name='must_change_password') AS first_login_ready,
      EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_user_auth_challenges' AND column_name='credential_version') AS first_login_challenge_ready,
      EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_audit_events' AND column_name='actor_type') AS bootstrap_audit_actor_ready
  `);
  const readiness = required.rows[0];
  if (!readiness.queue_ready || !readiness.crm_ready || !readiness.catalogue_ready || !readiness.buyer_request_type_ready || !readiness.first_login_ready || !readiness.first_login_challenge_ready || !readiness.bootstrap_audit_actor_ready) {
    throw new Error('One or more required first-slice schema objects are missing.');
  }

  acceptanceStage = 'runtime_least_privilege_snapshot';
  const runtimePrivileges = await runtimeClient.query(`
    SELECT current_user AS role_name,
           NOT r.rolsuper AS not_superuser,
           NOT r.rolcreatedb AS no_createdb,
           NOT r.rolcreaterole AS no_createrole,
           NOT has_database_privilege(current_user, current_database(), 'CREATE') AS no_database_create,
           has_schema_privilege(current_user, 'public', 'USAGE') AS public_usage,
           NOT has_schema_privilege(current_user, 'public', 'CREATE') AS no_public_create,
           NOT EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member = (current_user::regrole)::oid) AS no_role_memberships,
           NOT EXISTS (
             SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
             WHERE n.nspname='public' AND c.relowner=(current_user::regrole)::oid
           ) AS owns_no_public_relations,
           (SELECT n.nspowner <> (current_user::regrole)::oid FROM pg_namespace n WHERE n.nspname='public') AS does_not_own_public_schema,
           (SELECT d.datdba <> (current_user::regrole)::oid FROM pg_database d WHERE d.datname=current_database()) AS does_not_own_database,
           has_column_privilege('public.key_schema_migrations', 'version', 'SELECT') AS ledger_version_select,
           has_column_privilege('public.key_schema_migrations', 'filename', 'SELECT') AS ledger_filename_select,
           has_column_privilege('public.key_schema_migrations', 'checksum_sha256', 'SELECT') AS ledger_checksum_select,
           NOT has_column_privilege('public.key_schema_migrations', 'applied_at', 'SELECT') AS no_ledger_applied_at_select,
           NOT has_table_privilege('public.key_users', 'SELECT') AS no_user_table_select,
           NOT has_table_privilege('public.key_audit_events', 'UPDATE') AS no_audit_update,
           NOT has_table_privilege('public.key_audit_events', 'TRUNCATE') AS no_audit_truncate,
           NOT has_table_privilege('public.key_lead_assignment_rotation_state', 'SELECT') AS no_allocator_select,
           NOT has_table_privilege('public.key_lead_assignment_rotation_state', 'UPDATE') AS no_allocator_update,
           NOT has_column_privilege('public.key_lead_assignments', 'actor_type', 'INSERT') AS no_history_actor_type_insert,
           NOT has_column_privilege('public.key_audit_events', 'actor_type', 'INSERT') AS no_audit_actor_type_insert,
           NOT has_sequence_privilege('public.key_audit_events_id_seq', 'USAGE') AS no_audit_sequence_usage,
           NOT has_sequence_privilege('public.key_audit_events_id_seq', 'UPDATE') AS no_audit_sequence_update
    FROM pg_roles r WHERE r.rolname = current_user
  `);
  const privilegeSnapshot = runtimePrivileges.rows[0];
  if (!privilegeSnapshot || Object.entries(privilegeSnapshot).some(([key, value]) => key !== 'role_name' && value !== true)) {
    throw new Error(`Runtime role least-privilege snapshot failed: ${JSON.stringify(privilegeSnapshot)}`);
  }
  const runtimeLedger = await runtimeClient.query(
    'SELECT version, filename, checksum_sha256 FROM public.key_schema_migrations ORDER BY version'
  );
  if (runtimeLedger.rows.length !== finalVersion) throw new Error('Runtime role could not read the complete readiness migration ledger.');

  await expectPermissionDenied(runtimeClient, 'read ungranted ledger metadata',
    'SELECT applied_at FROM public.key_schema_migrations LIMIT 1');
  await expectPermissionDenied(runtimeClient, 'read employee table',
    'SELECT * FROM public.key_users LIMIT 0');
  await expectPermissionDenied(runtimeClient, 'create public table',
    'CREATE TABLE public.keyos_runtime_privilege_probe (id integer)');
  await expectPermissionDenied(runtimeClient, 'update append-only audit',
    'UPDATE public.key_audit_events SET event_type = event_type WHERE false');
  await expectPermissionDenied(runtimeClient, 'delete property history',
    'DELETE FROM public.key_property_history WHERE false');
  await expectPermissionDenied(runtimeClient, 'truncate audit',
    'TRUNCATE TABLE public.key_audit_events');
  await expectPermissionDenied(runtimeClient, 'mutate audit sequence',
    "SELECT setval('public.key_audit_events_id_seq', 1, false)");
  await expectPermissionDenied(runtimeClient, 'read round-robin allocator',
    'SELECT * FROM public.key_lead_assignment_rotation_state LIMIT 0');
  await expectPermissionDenied(runtimeClient, 'write round-robin allocator',
    'UPDATE public.key_lead_assignment_rotation_state SET updated_at=updated_at WHERE false');
  await expectPermissionDenied(runtimeClient, 'forge automation history actor',
    "INSERT INTO public.key_lead_assignments (lead_id,previous_assignee_id,new_assignee_id,actor_id,actor_type,request_id,reason) VALUES ('00000000-0000-4000-8000-000000000001',NULL,'00000000-0000-4000-8000-000000000002',NULL,'system.automation','inbound:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',NULL)");
  await expectPermissionDenied(runtimeClient, 'forge automation audit actor',
    "INSERT INTO public.key_audit_events (actor_id,actor_type,event_type,entity_type,entity_id,before_state,after_state,request_id) VALUES (NULL,'system.automation','lead.assigned','lead','00000000-0000-4000-8000-000000000001','{}'::jsonb,'{\"responsibleUserId\":\"00000000-0000-4000-8000-000000000002\",\"assignmentVersion\":2}'::jsonb,'inbound:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')");
  await expectPermissionDenied(runtimeClient, 'assume migration role',
    'SET ROLE keyos_migrator_acceptance');


  console.log(JSON.stringify({
    status: 'PASS',
    database: 'keyos_test',
    migrationRole: process.env.KEY_OS_MIGRATION_ROLE,
    rollbackFailureObserved: rollbackRefused,
    rollbackRetainedLedgerRows: lifecyclePriorCount,
    auditAllowlistRollbackFailureObserved: auditRollbackRefused,
    upgradeBaseline: '001–041',
    upgradeApplied: '042_finance_commission_basis_audit_allowlist.sql',
    upgradeDataPreserved: true,
    recoveryApplied: first.applied.length,
    secondRunApplied: second.applied.length,
    ledgerRows: ledger.rows.length,
    readiness,
    runtimeRole: process.env.KEY_OS_RUNTIME_ROLE,
    runtimeLedgerRows: runtimeLedger.rows.length,
    runtimePrivileges: privilegeSnapshot,
    negativePrivilegeProbes: 12
  }, null, 2));
} catch (error) {
  console.error(`FAIL: ${error.stack || error.message}`);
  const reportPath = process.env.KEY_OS_MIGRATION_ACCEPTANCE_REPORT_PATH;
  if (reportPath) {
    try {
      await writeFile(reportPath, JSON.stringify({
        status: 'failed',
        stage: acceptanceStage,
        error: {
          name: error?.name || 'Error',
          code: error?.code || null,
          message: String(error?.message || error),
          constraint: error?.constraint || null,
          detail: error?.detail || null,
          schema: error?.schema || null,
          table: error?.table || null,
          routine: error?.routine || null
        }
      }, null, 2));
    } catch (reportError) {
      console.error('Could not write structured migration acceptance report:', reportError?.message || reportError);
    }
  }
  process.exitCode = 2;
} finally {
  await runtimeClient.end().catch(() => {});
  await migrationClient.end().catch(() => {});
  await guardClient.end().catch(() => {});
}