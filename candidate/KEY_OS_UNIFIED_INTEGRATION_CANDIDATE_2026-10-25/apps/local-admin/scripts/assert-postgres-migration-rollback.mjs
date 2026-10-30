import assert from 'node:assert/strict';
import { Pool } from 'pg';

if (!process.env.KEY_DATABASE_URL) throw new Error('KEY_DATABASE_URL_required');
const pool = new Pool({ connectionString: process.env.KEY_DATABASE_URL, max: 1, connectionTimeoutMillis: 5000, application_name: 'key-os-migration-rollback-acceptance' });
try {
  const result = await pool.query(`
    SELECT to_regclass('public.key_os_migration_rollback_probe') AS probe,
           EXISTS (SELECT 1 FROM key_os_schema_migrations WHERE version='999_test_failure_injection.sql') AS history_row
  `);
  assert.equal(result.rows[0].probe, null, 'DDL created by the intentionally failing migration was not rolled back');
  assert.equal(result.rows[0].history_row, false, 'Migration history row was recorded despite migration failure');
  console.log('PASS: failed migration left neither its DDL probe nor a migration-history row.');
} finally {
  await pool.end();
}
