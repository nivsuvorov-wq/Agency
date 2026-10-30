import { assertMigrationChecksum, sha256Text } from '../src/db/migration-integrity.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const connectionString = process.env.KEY_DATABASE_URL;
if (!connectionString) throw new Error('KEY_DATABASE_URL_required');
if (process.env.KEY_ALLOW_INTERNAL_MIGRATIONS !== '1') {
  throw new Error('Refusing to run draft migrations without KEY_ALLOW_INTERNAL_MIGRATIONS=1. Never point this tool at production.');
}
const { Pool } = await import('pg');
const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 5000, application_name: 'key-os-internal-migrator' });
const lockKey = 724638219;
let client;
let lockAcquired = false;
try {
  client = await pool.connect();
  await client.query('SELECT pg_advisory_lock($1)', [lockKey]);
  lockAcquired = true;
  await client.query(`CREATE TABLE IF NOT EXISTS key_os_schema_migrations (
    version text PRIMARY KEY,
    checksum_sha256 text,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);
  // Existing internal histories may predate checksums. Add the column but fail closed on NULL rows below;
  // do not bless an unknown historical schema by calculating a checksum from today's file.
  await client.query('ALTER TABLE key_os_schema_migrations ADD COLUMN IF NOT EXISTS checksum_sha256 text');
  const dir = path.join(root, 'docs', 'db', 'migrations');
  const files = (await fs.readdir(dir)).filter(name => /^\d+_.*\.sql$/.test(name)).sort();
  for (const file of files) {
    const sql = await fs.readFile(path.join(dir, file), 'utf8');
    const checksum = sha256Text(sql);
    const found = await client.query('SELECT checksum_sha256 FROM key_os_schema_migrations WHERE version=$1', [file]);
    if (found.rowCount) {
      const recordedChecksum = found.rows[0].checksum_sha256;
      assertMigrationChecksum(file, recordedChecksum, checksum);
      console.log(`SKIP ${file} (checksum verified)`);
      continue;
    }
    // SQL and its immutable history checksum share one transaction. Advisory lock serializes migrators.
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO key_os_schema_migrations(version, checksum_sha256) VALUES ($1, $2)', [file, checksum]);
      await client.query('COMMIT');
      console.log(`APPLIED ${file} sha256=${checksum}`);
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch {}
      throw error;
    }
  }
} finally {
  if (client) {
    if (lockAcquired) await client.query('SELECT pg_advisory_unlock($1)', [lockKey]).catch(() => {});
    client.release();
  }
  await pool.end();
}
