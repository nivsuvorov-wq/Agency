import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { bootstrapFirstManager } from '../src/first-manager-bootstrap.mjs';

const TEST_ARGON2ID_HASH = '$argon2id$v=19$m=65536,t=3,p=2$YWJjZGVmZ2hpamtsbW5vcA$YWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXo';

export async function assertFirstManagerBootstrap(client, pool) {
  const username = 'bootstrap.' + randomUUID().replaceAll('-', '').slice(0, 12);
  const email = username + '@example.test';
  const input = {
    username,
    displayName: 'Synthetic First Manager',
    email,
    password: 'synthetic-bootstrap-password',
    passwordMinLength: 12
  };
  const result = await bootstrapFirstManager({
    pool,
    hashPassword: async () => TEST_ARGON2ID_HASH,
    passwordPolicy: async () => true,
    input
  });

  assert.equal(result.username, username);
  assert.equal(result.role, 'manager');
  const account = await client.query(
    "SELECT u.id, u.role, u.active, c.username, c.password_hash, c.activated_at, c.password_changed_at, c.version FROM key_users AS u JOIN key_user_credentials AS c ON c.user_id=u.id WHERE u.id=$1",
    [result.userId]
  );
  assert.equal(account.rowCount, 1);
  assert.equal(account.rows[0].role, 'manager');
  assert.equal(account.rows[0].active, true);
  assert.equal(account.rows[0].username, username);
  assert.equal(account.rows[0].password_hash, TEST_ARGON2ID_HASH);
  assert.ok(account.rows[0].activated_at);
  assert.ok(account.rows[0].password_changed_at);
  assert.equal(Number(account.rows[0].version), 2);

  const audit = await client.query(
    "SELECT event_type FROM key_audit_events WHERE entity_type='employee_credential' AND entity_id=$1 ORDER BY id",
    [result.userId]
  );
  assert.deepEqual(audit.rows.map(row => row.event_type), [
    'auth.employee.provisioned',
    'auth.employee.activated'
  ]);

  await assert.rejects(
    bootstrapFirstManager({ pool, hashPassword: async () => TEST_ARGON2ID_HASH, passwordPolicy: async () => true, input: {
      ...input, username: username + '.retry'
    } }),
    /first_manager_already_exists/
  );
  const privileged = await client.query(
    "SELECT count(*)::int AS n FROM key_users WHERE role IN ('manager','admin')"
  );
  assert.equal(privileged.rows[0].n, 1);
  console.log('PASS: owner-only first manager bootstrap, credential activation audit, and one-time guard');
}
