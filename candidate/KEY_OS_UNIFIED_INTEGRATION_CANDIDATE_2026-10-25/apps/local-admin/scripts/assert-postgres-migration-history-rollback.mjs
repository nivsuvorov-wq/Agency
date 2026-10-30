import assert from 'node:assert/strict';
import { Pool } from 'pg';

if (!process.env.KEY_DATABASE_URL) throw new Error('KEY_DATABASE_URL_required');
const pool = new Pool({ connectionString: process.env.KEY_DATABASE_URL, max: 1, connectionTimeoutMillis: 5000, application_name: 'key-os-migration-history-rollback-acceptance' });
try {
  const result = await pool.query(`
    SELECT to_regclass('public.key_os_migration_history_insert_probe') AS probe,
           EXISTS (SELECT 1 FROM key_os_schema_migrations WHERE version='998_test_history_insert_failure.sql') AS history_row
  `);
  assert.equal(result.rows[0].probe, null, 'DDL was not rolled back when migration-history INSERT failed');
  assert.equal(result.rows[0].history_row, false, 'Migration history row exists despite failed history INSERT');
  console.log('PASS: history INSERT failure rolled back the migration DDL and left no history row.');
} finally {
  await pool.end();
}
