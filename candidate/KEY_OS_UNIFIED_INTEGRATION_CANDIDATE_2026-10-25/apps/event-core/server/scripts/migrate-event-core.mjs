import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const migrationDirectory = path.join(root, 'sql');
const advisoryLockKey = 724638220;
const historyTable = 'key_event_core_schema_migrations';

const PREFLIGHT_BY_MIGRATION = Object.freeze({
  '002_phone_key_normalization.sql': '002_phone_key_normalization_preflight.sql',
  '004_responsible_user_fk.sql': '004_responsible_user_preflight.sql',
  '007_phone_key_ru_normalization.sql': '007_phone_key_ru_normalization_preflight.sql',
  '009_relational_integrity_constraints.sql': '009_relational_integrity_preflight.sql'
});

export function assertPreflightConfirmed(migrationFilename, preflightFilename, confirmedValue = '') {
  const confirmed = new Set(String(confirmedValue).split(',').map(value => value.trim()).filter(Boolean));
  if (!confirmed.has(preflightFilename)) {
    throw new Error('manual_preflight_required:' + preflightFilename +
      '; run it after prerequisite migrations, resolve all findings, then include its exact filename in KEY_EVENT_CORE_PREFLIGHTS_CONFIRMED');
  }
  return true;
}

export function sha256Text(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function assertMigrationChecksum(filename, recorded, current) {
  if (typeof recorded !== 'string' || !/^[a-f0-9]{64}$/.test(recorded)) {
    throw new Error('migration_history_checksum_missing_or_invalid:' + filename);
  }
  if (recorded !== current) {
    throw new Error('migration_checksum_mismatch:' + filename);
  }
}

export function normalizeMigrationSql(sql) {
  if (typeof sql !== 'string' || !sql.trim()) throw new TypeError('migration_sql_required');
  // Migration files may be run manually, so several include standalone transaction
  // wrappers. Remove only top-level-looking standalone lines; PL/pgSQL BEGIN blocks
  // have no semicolon and are intentionally preserved.
  const normalized = sql.replace(
    /^\s*(?:(?:BEGIN|START)\s+(?:TRANSACTION|WORK)|(?:BEGIN|COMMIT)\s*;|COMMIT\s+(?:TRANSACTION|WORK))\s*;?\s*(?:--[^\r\n]*)?$/gim,
    ''
  );
  if (/^\s*(?:ROLLBACK|SAVEPOINT|RELEASE\s+SAVEPOINT|PREPARE\s+TRANSACTION)\b/im.test(normalized)) {
    throw new Error('unsupported_transaction_control_in_migration');
  }
  if (/^\s*\\[a-z]/im.test(normalized)) {
    throw new Error('psql_meta_command_not_supported_in_migration');
  }
  if (/\b(?:CREATE|DROP)\s+INDEX\s+CONCURRENTLY\b/i.test(normalized) ||
      /^\s*(?:VACUUM|CREATE\s+DATABASE|ALTER\s+SYSTEM)\b/im.test(normalized)) {
    throw new Error('non_transactional_migration_statement_not_supported');
  }
  return normalized;
}

export async function listEventCoreMigrations(directory = migrationDirectory) {
  const names = await fs.readdir(directory);
  return names
    .filter(name => /^\d+_[a-z0-9_-]+\.sql$/i.test(name) && !/preflight/i.test(name))
    .sort((a, b) => {
      const an = Number(a.match(/^\d+/)[0]);
      const bn = Number(b.match(/^\d+/)[0]);
      return an - bn || a.localeCompare(b);
    });
}

export function assertKnownMigrationHistory(recordedFilenames, currentFilenames) {
  if (!Array.isArray(recordedFilenames) || !recordedFilenames.every(name => typeof name === 'string') ||
      !Array.isArray(currentFilenames) || !currentFilenames.every(name => typeof name === 'string')) {
    throw new TypeError('migration_history_filenames_invalid');
  }
  const current = new Set(currentFilenames);
  const unknown = recordedFilenames.filter(name => !current.has(name));
  if (unknown.length) {
    throw new Error('migration_history_contains_unknown_files:' + unknown.sort().join(','));
  }
  return true;
}

export function assertFreshBootstrapState({ appliedCount, existingDomainTables }) {
  if (!Number.isInteger(appliedCount) || appliedCount < 0 || !Array.isArray(existingDomainTables)) {
    throw new TypeError('migration_history_state_invalid');
  }
  if (appliedCount === 0 && existingDomainTables.length > 0) {
    throw new Error('existing_event_core_schema_without_migration_history; refusing implicit adoption');
  }
  return true;
}

export function assertMigrationExecutionAllowed(env = process.env) {
  if (env.KEY_EVENT_CORE_ALLOW_MIGRATIONS !== '1') {
    throw new Error('refusing_migrations_without_KEY_EVENT_CORE_ALLOW_MIGRATIONS=1');
  }
  if (!['disposable', 'staging'].includes(env.KEY_EVENT_CORE_MIGRATION_TARGET)) {
    throw new Error('migration_target_must_be_disposable_or_staging; production_is_not_supported');
  }
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL_required');
  return true;
}

async function applyMigrations({ pool, directory = migrationDirectory, logger = console }) {
  const client = await pool.connect();
  let locked = false;
  let discardClientError;
  try {
    await client.query('SELECT pg_advisory_lock($1)', [advisoryLockKey]);
    locked = true;
    await client.query(`CREATE TABLE IF NOT EXISTS ${historyTable} (
      filename text PRIMARY KEY,
      checksum_sha256 text NOT NULL CHECK (checksum_sha256 ~ '^[a-f0-9]{64}$'),
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);
    const historyState = await client.query(`
      SELECT
        (SELECT count(*)::int FROM ${historyTable}) AS applied_count,
        ARRAY(
          SELECT table_name
          FROM information_schema.tables
          WHERE table_schema=current_schema()
            AND table_type='BASE TABLE'
            AND left(table_name,4)='key_'
            AND table_name NOT IN ('key_event_core_schema_migrations','key_os_schema_migrations')
          ORDER BY table_name
        ) AS existing_domain_tables
    `);
    assertFreshBootstrapState(historyState.rows[0]);
    const files = await listEventCoreMigrations(directory);
    const recordedHistory = await client.query(`SELECT filename FROM ${historyTable}`);
    assertKnownMigrationHistory(recordedHistory.rows.map(row => row.filename), files);
    const preflight = (await fs.readdir(directory)).filter(name => /preflight/i.test(name)).sort();
    for (const filename of files) {
      const sql = await fs.readFile(path.join(directory, filename), 'utf8');
      const checksum = sha256Text(sql);
      const found = await client.query(
        `SELECT checksum_sha256 FROM ${historyTable} WHERE filename=$1`, [filename]
      );
      if (found.rowCount) {
        assertMigrationChecksum(filename, found.rows[0].checksum_sha256, checksum);
        logger.log(`SKIP ${filename} (checksum verified)`);
        continue;
      }
      const requiredPreflight = PREFLIGHT_BY_MIGRATION[filename];
      if (requiredPreflight) {
        assertPreflightConfirmed(filename, requiredPreflight,
          process.env.KEY_EVENT_CORE_PREFLIGHTS_CONFIRMED || '');
      }
      const executableSql = normalizeMigrationSql(sql);
      await client.query('BEGIN');
      try {
        await client.query(executableSql);
        await client.query(
          `INSERT INTO ${historyTable}(filename,checksum_sha256) VALUES ($1,$2)`,
          [filename, checksum]
        );
        await client.query('COMMIT');
        logger.log(`APPLIED ${filename} sha256=${checksum}`);
      } catch (error) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          discardClientError = rollbackError;
        }
        throw error;
      }
    }
    logger.log('Preflight SQL is intentionally excluded from automatic execution: ' +
      (preflight.length ? preflight.join(', ') : 'none found'));
  } finally {
    if (locked) {
      try {
        await client.query('SELECT pg_advisory_unlock($1)', [advisoryLockKey]);
      } catch (unlockError) {
        // Never return a session with an uncertain advisory-lock state to the pool.
        discardClientError ||= unlockError;
      }
    }
    client.release(discardClientError);
  }
}

async function main() {
  assertMigrationExecutionAllowed(process.env);
  const { Pool } = await import('pg');
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 1,
    connectionTimeoutMillis: 5000,
    application_name: 'key-event-core-migrator'
  });
  try {
    await applyMigrations({ pool });
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch(error => {
    console.error(error?.message || 'event_core_migration_failed');
    process.exitCode = 1;
  });
}
