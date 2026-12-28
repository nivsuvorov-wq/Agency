import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { bootstrapFirstAdmin } from '../src/first-admin-bootstrap.mjs';

const TEST_ARGON2ID_HASH = '$argon2id$v=19$m=65536,t=3,p=2$YWJjZGVmZ2hpamtsbW5vcA$YWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXo';

export async function assertFirstAdminBootstrap(client, pool) {
  const username = 'bootstrap.' + randomUUID().replaceAll('-', '').slice(0, 12);
  const email = username + '@example.test';
  const input = {
    username,
    displayName: 'Synthetic First Admin',
    email,
    password: 'synthetic-bootstrap-password',
    passwordMinLength: 12
  };
  const attempts = await Promise.allSettled([
    bootstrapFirstAdmin({
      pool,
      hashPassword: async () => TEST_ARGON2ID_HASH,
      input
    }),
    bootstrapFirstAdmin({
      pool,
      hashPassword: async () => TEST_ARGON2ID_HASH,
      input: {
        ...input,
        username: username + '.race',
        email: username + '.race@example.test',
        displayName: 'Synthetic Concurrent Admin'
      }
    })
  ]);
  const created = attempts.filter(item => item.status === 'fulfilled');
  const rejected = attempts.filter(item => item.status === 'rejected');
  assert.equal(created.length, 1, 'exactly one concurrent first-admin bootstrap may commit');
  assert.equal(rejected.length, 1, 'the competing first-admin bootstrap must be rejected');
  assert.match(rejected[0].reason?.message || '', /first_admin_already_exists/);
  const result = created[0].value;

  assert.equal(result.username === username || result.username === username + '.race', true);
  assert.equal(result.role, 'admin');
  const account = await client.query(
    "SELECT u.id, u.role, u.active, c.username, c.password_hash, c.activated_at, c.password_changed_at, c.version FROM key_users AS u JOIN key_user_credentials AS c ON c.user_id=u.id WHERE u.id=$1",
    [result.userId]
  );
  assert.equal(account.rowCount, 1);
  assert.equal(account.rows[0].role, 'admin');
  assert.equal(account.rows[0].active, true);
  assert.equal(account.rows[0].username, username);
  assert.equal(account.rows[0].password_hash, TEST_ARGON2ID_HASH);
  assert.ok(account.rows[0].activated_at);
  assert.ok(account.rows[0].password_changed_at);
  assert.equal(Number(account.rows[0].version), 2);

  const audit = await client.query(
    "SELECT actor_id, actor_type, event_type FROM key_audit_events WHERE entity_type='employee_credential' AND entity_id=$1 ORDER BY id",
    [result.userId]
  );
  assert.deepEqual(audit.rows, [
    { actor_id: null, actor_type: 'system.bootstrap', event_type: 'auth.employee.provisioned' },
    { actor_id: null, actor_type: 'system.bootstrap', event_type: 'auth.employee.activated' }
  ]);

  await assert.rejects(
    client.query(
      `INSERT INTO key_audit_events
         (actor_id, actor_type, event_type, entity_type, entity_id, before_state, after_state, request_id)
       VALUES (NULL, 'employee', 'test.invalid_actor', 'employee', $1, '{}'::jsonb, '{}'::jsonb, 'invalid-employee-null-actor')`,
      [result.userId]
    ),
    error => error?.code === '23514'
  );
  await assert.rejects(
    client.query(
      `INSERT INTO key_audit_events
         (actor_id, actor_type, event_type, entity_type, entity_id, before_state, after_state, request_id)
       VALUES ($1, 'system.bootstrap', 'test.invalid_actor', 'employee', $2, '{}'::jsonb, '{}'::jsonb, 'invalid-system-actor-id')`,
      [result.userId, result.userId]
    ),
    error => error?.code === '23514'
  );

  await assert.rejects(
    client.query(
      `INSERT INTO key_audit_events
         (actor_id, actor_type, event_type, entity_type, entity_id, before_state, after_state, request_id)
       VALUES (NULL, 'system.bootstrap', 'test.invalid_actor', 'employee_credential', $1, '{}'::jsonb, '{}'::jsonb, 'invalid-system-event')`,
      [result.userId]
    ),
    error => error?.code === '23514'
  );
  await assert.rejects(
    client.query(
      `INSERT INTO key_audit_events
         (actor_id, actor_type, event_type, entity_type, entity_id, before_state, after_state, request_id)
       VALUES (NULL, 'system.bootstrap', 'auth.employee.provisioned', 'employee', $1, '{}'::jsonb, '{}'::jsonb, 'invalid-system-entity')`,
      [result.userId]
    ),
    error => error?.code === '23514'
  );

  await assert.rejects(
    bootstrapFirstAdmin({ pool, hashPassword: async () => TEST_ARGON2ID_HASH, input: {
      ...input, username: username + '.retry'
    } }),
    /first_admin_already_exists/
  );
  const privileged = await client.query(
    "SELECT count(*)::int AS n FROM key_users WHERE role IN ('manager','admin')"
  );
  assert.equal(privileged.rows[0].n, 1);
  console.log('PASS: owner-only first admin bootstrap, credential activation audit, and one-time guard');
}
