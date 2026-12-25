import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  assertLivePostgresTestTarget,
  validatePostgresTestTarget
} from '../src/postgres-test-safety.mjs';
import { assertEmployeeCredentialLifecycle } from '../tests/employee-credential-postgres-assertions.mjs';

const connectionString = process.env.KEY_OS_TEST_DATABASE_URL;
const allowDestructiveTests = process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS;
if (!connectionString || allowDestructiveTests !== '1') {
  console.error('REFUSED: set KEY_OS_TEST_DATABASE_URL and KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1.');
  process.exit(2);
}
validatePostgresTestTarget({ connectionString, allowDestructiveTests });

const { Client, Pool } = await import('pg');
const ssl = process.env.PGSSL === 'disable' ? false : undefined;
const client = new Client({
  connectionString,
  ssl,
  application_name: 'key-os-employee-credential-postgres-acceptance'
});
const schema = 'keyos_it_provisioning_' + randomUUID().replaceAll('-', '').slice(0, 16);
let pool;
let schemaCreated = false;

try {
  await client.connect();
  await assertLivePostgresTestTarget(client, { connectionString, allowDestructiveTests });
  await client.query('CREATE SCHEMA "' + schema + '"');
  schemaCreated = true;
  await client.query('SET search_path TO "' + schema + '", public');

  const migrations = [
    '001_init.sql',
    '003_crm_interactions_tasks.sql',
    '004_responsible_user_fk.sql',
    '005_crm_audit_events.sql',
    '006_audit_append_only.sql',
    '013_employee_sessions.sql',
    '014_employee_credentials.sql',
    '015_argon2_phc_parameter_order.sql'
  ];
  for (const migration of migrations) {
    const source = await readFile(new URL('../sql/' + migration, import.meta.url), 'utf8');
    await client.query(source);
  }

  pool = new Pool({
    connectionString,
    max: 4,
    ssl,
    application_name: 'key-os-employee-credential-postgres-acceptance-pool'
  });
  const scopedPool = {
    async connect() {
      const connection = await pool.connect();
      try {
        await connection.query('SET search_path TO "' + schema + '", public');
        return connection;
      } catch (error) {
        connection.release();
        throw error;
      }
    },
    async query(text, values) {
      const connection = await this.connect();
      try {
        return await connection.query(text, values);
      } finally {
        connection.release();
      }
    }
  };

  await assertEmployeeCredentialLifecycle(client, scopedPool);
  console.log('PASS: isolated PostgreSQL 16 employee credential lifecycle acceptance.');
} catch (error) {
  console.error(error?.stack || error);
  process.exitCode = 1;
} finally {
  if (pool) await pool.end().catch(() => {});
  if (schemaCreated) {
    await client.query('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE').catch(error => {
      console.error('CLEANUP ERROR:', error?.message || error);
      process.exitCode = 1;
    });
  }
  await client.end().catch(() => {});
}
