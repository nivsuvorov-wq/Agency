import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256, validateManifest } from './migration-runner.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

/**
 * Load the exact active migration manifest and source checksums without applying
 * migrations. The runtime readiness probe uses this immutable expected ledger.
 */
export async function loadExpectedMigrationChecksums({
  manifestPath = path.resolve(here, '../sql/migrations.manifest.json'),
  migrationsDir = path.resolve(here, '../sql')
} = {}) {
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const names = validateManifest(manifest);
  const expected = await Promise.all(names.map(async (filename, index) => Object.freeze({
    version: index + 1,
    filename,
    checksum: sha256(await readFile(path.join(migrationsDir, filename), 'utf8'))
  })));
  return Object.freeze(expected);
}

/**
 * Build a read-only database/schema readiness probe. It succeeds only when the
 * complete ordered migration ledger exactly matches the current source manifest.
 */
export function createMigrationReadinessHandler({ pool, expectedMigrations } = {}) {
  if (!pool || typeof pool.query !== 'function') {
    throw new TypeError('migration_readiness_pool_required');
  }
  if (!Array.isArray(expectedMigrations) || expectedMigrations.length === 0 ||
      expectedMigrations.some((item, index) => !item || item.version !== index + 1 ||
        typeof item.filename !== 'string' || typeof item.checksum !== 'string' ||
        !/^[a-f0-9]{64}$/.test(item.checksum))) {
    throw new TypeError('migration_readiness_manifest_required');
  }

  const expected = Object.freeze(expectedMigrations.map(item => Object.freeze({ ...item })));
  return async function checkMigrationReadiness() {
    const result = await pool.query(
      'SELECT version, filename, checksum_sha256 FROM public.key_schema_migrations ORDER BY version'
    );
    const rows = result.rows || [];
    if (rows.length !== expected.length) return false;
    return rows.every((row, index) => {
      const migration = expected[index];
      return Number(row.version) === migration.version &&
        row.filename === migration.filename &&
        String(row.checksum_sha256 ?? '').trim().toLowerCase() === migration.checksum;
    });
  };
}
