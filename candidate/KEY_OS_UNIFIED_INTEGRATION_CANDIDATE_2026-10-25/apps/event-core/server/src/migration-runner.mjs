import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

export const MIGRATION_LOCK_KEY = '734921680214';

export function sha256(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

// Older donor migrations wrapped themselves in BEGIN/COMMIT. The canonical
// runner owns the transaction, so remove only a matched outer pair. Procedural
// BEGIN blocks inside PL/pgSQL function bodies are intentionally untouched.
export function unwrapOuterTransaction(sql) {
  const leading = /^((?:[ \t]*(?:--[^\n]*|\/\*[\s\S]*?\*\/)?[ \t]*\r?\n)*)[ \t]*BEGIN\s*;\s*/i;
  const trailing = /\s*COMMIT\s*;\s*(?:--[^\n]*(?:\n|$)\s*)*$/i;
  const hasBegin = leading.test(sql);
  const hasCommit = trailing.test(sql);
  if (hasBegin !== hasCommit) throw new Error('Migration has an unmatched outer BEGIN/COMMIT; refusing to execute.');
  if (!hasBegin) return sql;
  return sql.replace(leading, '$1').replace(trailing, '\n');
}

export function validateManifest(manifest) {
  if (!manifest || manifest.version !== 1 || !Array.isArray(manifest.migrations)) {
    throw new Error('Unsupported or malformed migration manifest.');
  }
  const expected = [
    "001_init.sql",
    "002_phone_key_normalization.sql",
    "003_crm_interactions_tasks.sql",
    "004_responsible_user_fk.sql",
    "005_crm_audit_events.sql",
    "006_audit_append_only.sql",
    "007_phone_key_ru_normalization.sql",
    "008_scope_list_order_indexes.sql",
    "009_relational_integrity_constraints.sql",
    "010_task_assignment_version.sql",
    "011_crm_deals.sql",
    "012_finance_core.sql",
    "013_employee_sessions.sql",
    "014_employee_credentials.sql",
    "015_argon2_phc_parameter_order.sql",
    "016_login_rate_limit_buckets.sql",
    "017_lead_assignment.sql",
    "018_employee_mfa_state.sql",
    "019_employee_auth_challenges.sql",
    "020_crm_history_integrity.sql",
    "021_background_job_queue.sql",
    "022_lead_request_type_purchase.sql",
    "023_real_estate_catalog.sql",
    "024_buyer_matching.sql",
    "025_buyer_matching_v2_requirement_metadata.sql",
    "026_lead_lifecycle_version.sql",
    "027_employee_temporary_password_first_login.sql",
    "028_contact_identity_review.sql",
    "029_system_bootstrap_audit_actor.sql",
    "030_stage4_audit_history_replay_retention.sql",
    "031_crm_audit_scoped_read_functions.sql",
    "032_buyer_matching_command_idempotency.sql",
    "033_minimized_security_audit_events.sql",
    "034_inbound_lead_round_robin.sql",
    "035_manual_lead_round_robin.sql",
    "036_crm_calendar_events.sql",
    "037_crm_showing_integrity.sql",
    "038_calendar_event_properties.sql",
    "039_calendar_event_command_idempotency.sql",
    "040_canonical_booking_property_link.sql",
    "041_deal_lifecycle_runtime.sql",
    "042_finance_commission_basis_audit_allowlist.sql",
    "043_crm_attachments_commission_evidence.sql",
    "044_commission_evidence_immutable_link_locking.sql",
    "045_attachment_review_note_immutability.sql",
    "046_commission_basis_confirmation_evidence_guard.sql"
  ];
  if (manifest.migrations.length !== expected.length ||
      manifest.migrations.some((name, index) => name !== expected[index])) {
    throw new Error('Migration manifest must contain the reviewed, contiguous sequence 001–046.');
  }
  if (manifest.migrations.some(name => !/^\d{3}_[a-z0-9_]+\.sql$/.test(name) || /preflight/i.test(name))) {
    throw new Error('Manifest contains an invalid migration filename or a preflight script.');
  }
  return manifest.migrations;
}

export async function runMigrations({ client, migrationsDir, manifestPath, environment, confirmedDatabase, expectedMigrationRole, runtimeDatabaseUrl }) {
  if (!['development', 'test', 'staging'].includes(environment)) {
    throw new Error('KEY_OS_MIGRATION_ENV must explicitly be development, test, or staging; production is never supported.');
  }
  if (!confirmedDatabase) throw new Error('Set KEY_OS_MIGRATION_CONFIRM_DATABASE to the exact intended database name.');
  if (!expectedMigrationRole) throw new Error('Set KEY_OS_MIGRATION_ROLE to the exact dedicated migration-role name.');
  if (!runtimeDatabaseUrl) throw new Error('DATABASE_URL is required only to verify that the migration role is distinct from the runtime role.');
  {
    const migrationUser = client.connectionParameters?.user;
    const runtimeUser = new URL(runtimeDatabaseUrl).username;
    if (!migrationUser || !runtimeUser || migrationUser === runtimeUser) {
      throw new Error('Migration and runtime database URLs must use distinct, verifiable database roles.');
    }
  }

  await client.query('SELECT pg_advisory_lock($1::bigint)', [MIGRATION_LOCK_KEY]);
  try {
    const identity = await client.query(`
      SELECT current_database() AS database_name,
             current_user AS role_name,
             current_setting('server_version_num')::integer AS server_version_num,
             r.rolsuper AS is_superuser,
             r.rolcreatedb AS can_create_database,
             r.rolcreaterole AS can_create_roles,
             has_database_privilege(current_user, current_database(), 'CREATE') AS can_create_in_database,
             has_schema_privilege(current_user, 'public', 'CREATE') AS can_create_public
      FROM pg_roles r
      WHERE r.rolname = current_user
    `);
    const db = identity.rows?.[0];
    if (!db) throw new Error('Could not verify the connected database role.');
    if (db.database_name !== confirmedDatabase) throw new Error('Connected database does not match KEY_OS_MIGRATION_CONFIRM_DATABASE.');
    if (db.role_name !== expectedMigrationRole) throw new Error('Connected database role does not match KEY_OS_MIGRATION_ROLE.');
    const safeDatabaseName = { development: /(^|[_-])(dev|development)([_-]|$)/i, test: /(^|[_-])(test|testing)([_-]|$)/i, staging: /(^|[_-])(stage|staging)([_-]|$)/i }[environment];
    if (!safeDatabaseName.test(db.database_name) || /(^|[_-])(prod|production|live)([_-]|$)/i.test(db.database_name)) {
      throw new Error('Database name must explicitly identify the selected non-production environment.');
    }
    if (Number(db.server_version_num) < 160000) throw new Error('PostgreSQL 16 or newer is required.');
    if (db.is_superuser || db.can_create_database || db.can_create_roles) throw new Error('Migration role must not be a superuser or have CREATEDB/CREATEROLE.');
    if (!db.can_create_in_database) throw new Error('Migration role needs CREATE privilege on the confirmed database (without CREATEDB role attribute).');
    if (!db.can_create_public) throw new Error('Migration role lacks CREATE privilege on schema public.');

    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    const names = validateManifest(manifest);
    const exists = await client.query(`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'key_schema_migrations'
      ) AS present
    `);
    if (!exists.rows?.[0]?.present) {
      const objects = await client.query(`
        SELECT count(*)::integer AS count FROM (
          SELECT c.oid
          FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public' AND c.relkind IN ('r','p','v','m','S','f','c')
            AND c.relname <> 'key_schema_migrations'
            AND NOT EXISTS (
              SELECT 1 FROM pg_depend d
              WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid
                AND d.deptype = 'e'
            )
          UNION ALL
          SELECT p.oid
          FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public'
            AND NOT EXISTS (
              SELECT 1 FROM pg_depend d
              WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid
                AND d.deptype = 'e'
            )
          UNION ALL
          SELECT t.oid
          FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
          WHERE n.nspname = 'public' AND t.typelem = 0 AND t.typtype IN ('d','e','r')
            AND NOT EXISTS (
              SELECT 1 FROM pg_depend d
              WHERE d.classid = 'pg_type'::regclass AND d.objid = t.oid
                AND d.deptype = 'e'
            )
        ) untracked_public_objects
      `);
      if (Number(objects.rows?.[0]?.count || 0) !== 0) {
        throw new Error('Existing public-schema objects found without a migration ledger. Refusing implicit adoption; reconcile this database separately.');
      }
      await client.query(`
        CREATE TABLE public.key_schema_migrations (
          version integer PRIMARY KEY,
          filename text NOT NULL UNIQUE,
          checksum_sha256 char(64) NOT NULL,
          applied_at timestamptz NOT NULL DEFAULT now(),
          applied_by text NOT NULL DEFAULT current_user
        )
      `);
    }

    const appliedResult = await client.query(
      'SELECT version, filename, checksum_sha256 FROM public.key_schema_migrations ORDER BY version'
    );
    const applied = appliedResult.rows || [];
    if (applied.length === 0) {
      const objects = await client.query(`
        SELECT count(*)::integer AS count FROM (
          SELECT c.oid
          FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public' AND c.relkind IN ('r','p','v','m','S','f','c')
            AND c.relname <> 'key_schema_migrations'
            AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'e')
          UNION ALL
          SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public'
            AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e')
          UNION ALL
          SELECT t.oid FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
          WHERE n.nspname = 'public' AND t.typelem = 0 AND t.typtype IN ('d','e','r')
            AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_type'::regclass AND d.objid = t.oid AND d.deptype = 'e')
        ) untracked_public_objects
      `);
      if (Number(objects.rows?.[0]?.count || 0) !== 0) {
        throw new Error('Migration ledger is empty but public-schema objects already exist. Refusing to replay from 001.');
      }
    }
    if (applied.length > names.length) throw new Error('Migration ledger contains versions unknown to this manifest.');
    for (let i = 0; i < applied.length; i++) {
      const row = applied[i];
      if (Number(row.version) !== i + 1 || row.filename !== names[i]) {
        throw new Error('Migration ledger has an unknown, missing, or out-of-order history entry.');
      }
      const sql = await readFile(path.join(migrationsDir, row.filename), 'utf8');
      if (sha256(sql) !== String(row.checksum_sha256).trim()) {
        throw new Error(`Checksum mismatch for already-applied migration ${row.filename}; refusing to continue.`);
      }
    }

    const pending = [];
    for (let i = applied.length; i < names.length; i++) {
      const filename = names[i];
      const rawSql = await readFile(path.join(migrationsDir, filename), 'utf8');
      pending.push({ version: i + 1, filename, checksum: sha256(rawSql), sql: unwrapOuterTransaction(rawSql) });
    }

    for (const migration of pending) {
      await client.query('BEGIN');
      try {
        await client.query(migration.sql);
        await client.query(
          'INSERT INTO public.key_schema_migrations(version, filename, checksum_sha256) VALUES ($1, $2, $3)',
          [migration.version, migration.filename, migration.checksum]
        );
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw new Error(`Migration ${migration.filename} failed; transaction rolled back: ${error.message}`, { cause: error });
      }
    }
    return { database: db.database_name, role: db.role_name, applied: pending.map(x => x.filename), alreadyApplied: applied.length };
  } finally {
    await client.query('SELECT pg_advisory_unlock($1::bigint)', [MIGRATION_LOCK_KEY]).catch(() => {});
  }
}

const STAGING_SSL_URL_OPTIONS = new Set([
  'ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'sslpassword', 'sslnegotiation'
]);

/**
 * Staging migrations must use the runner's verified-TLS configuration.
 * Local disposable development/test acceptance may explicitly disable TLS;
 * staging must not inherit that convenience or accept URL SSL overrides.
 */
export function validateMigrationTransport({ environment, connectionString, pgssl, pgsslmode }) {
  if (!['development', 'test', 'staging'].includes(environment)) {
    throw new Error('Migration environment must be explicitly set to development, test, or staging.');
  }
  if (environment !== 'staging') return true;
  if (String(pgssl || '').toLowerCase() === 'disable' ||
      String(pgsslmode || '').toLowerCase() === 'disable') {
    throw new Error('Staging migration connections require TLS; SSL disable is prohibited.');
  }
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('Staging migration connection URL is invalid.');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('Staging migration connection must use PostgreSQL.');
  }
  if ([...url.searchParams.keys()].some(key => STAGING_SSL_URL_OPTIONS.has(key.toLowerCase()))) {
    throw new Error('Staging migration connection URL must not contain SSL connection-string overrides.');
  }
  return true;
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  const connectionString = process.env.DATABASE_MIGRATION_URL;
  if (!connectionString) {
    console.error('REFUSED: DATABASE_MIGRATION_URL is required; DATABASE_URL is never used for schema changes.');
    process.exit(2);
  }
  try {
    validateMigrationTransport({
      environment: process.env.KEY_OS_MIGRATION_ENV,
      connectionString,
      pgssl: process.env.PGSSL,
      pgsslmode: process.env.PGSSLMODE
    });
  } catch (error) {
    console.error(`REFUSED: ${error.message}`);
    process.exit(2);
  }
  const client = new pg.Client({
    connectionString,
    ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: true },
    connectionTimeoutMillis: 5000,
    application_name: 'key-os-canonical-migration-runner'
  });
  const here = path.dirname(fileURLToPath(import.meta.url));
  try {
    await client.connect();
    const result = await runMigrations({
      client,
      migrationsDir: path.resolve(here, '../sql'),
      manifestPath: path.resolve(here, '../sql/migrations.manifest.json'),
      environment: process.env.KEY_OS_MIGRATION_ENV,
      confirmedDatabase: process.env.KEY_OS_MIGRATION_CONFIRM_DATABASE,
      expectedMigrationRole: process.env.KEY_OS_MIGRATION_ROLE,
      runtimeDatabaseUrl: process.env.DATABASE_URL
    });
    console.log(JSON.stringify({ status: 'success', ...result }, null, 2));
  } catch (error) {
    console.error(`REFUSED/FAILED: ${error.message}`);
    process.exitCode = 2;
  } finally {
    await client.end().catch(() => {});
  }
}