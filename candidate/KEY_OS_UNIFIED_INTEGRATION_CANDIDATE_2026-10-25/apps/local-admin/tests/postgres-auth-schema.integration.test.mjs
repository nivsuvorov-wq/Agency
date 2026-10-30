import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

const enabled = process.env.KEY_RUN_POSTGRES_INTEGRATION === '1' && Boolean(process.env.KEY_DATABASE_URL);

test('PostgreSQL auth schema constraints are explicitly gated', { skip: enabled ? false : 'Set KEY_RUN_POSTGRES_INTEGRATION=1 and KEY_DATABASE_URL to an isolated test database' }, async t => {
  const { Pool } = await import('pg');
  const pool = new Pool({ connectionString: process.env.KEY_DATABASE_URL, max: 3, connectionTimeoutMillis: 5000, application_name: 'key-os-auth-schema-acceptance' });
  const userId = randomUUID();
  const inactiveUserId = randomUUID();
  const email = `auth-schema-${userId}@example.invalid`;
  const inactiveEmail = `auth-schema-${inactiveUserId}@example.invalid`;
  const now = new Date();
  const createdAt = now.toISOString();
  const idleExpiry = new Date(now.getTime() + 15 * 60_000).toISOString();
  const absoluteExpiry = new Date(now.getTime() + 8 * 60 * 60_000).toISOString();
  const tokenHash = randomBytes(32);
  const csrfHash = randomBytes(32);
  let sessionId;

  try {
    const schema = await pool.query(`
      SELECT to_regclass('public.auth_sessions') AS auth_sessions,
             EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='password_hash') AS password_hash_column
    `);
    assert.ok(schema.rows[0].auth_sessions, 'auth_sessions table is missing; apply draft migrations to a disposable DB');
    assert.equal(schema.rows[0].password_hash_column, true, 'users.password_hash column is missing');

    await t.test('active users cannot be inserted without a password hash', async () => {
      await assert.rejects(
        () => pool.query("INSERT INTO users(id,email,display_name,status) VALUES ($1,$2,'Synthetic active user','active')", [userId, email]),
        error => error.code === '23514' && /users_active_requires_password_hash/.test(error.constraint ?? '')
      );
    });

    await t.test('password hash must not be empty or whitespace', async () => {
      await assert.rejects(
        () => pool.query("INSERT INTO users(id,email,display_name,status,password_hash) VALUES ($1,$2,'Synthetic active user','active','   ')", [userId, email]),
        error => error.code === '23514' && /users_password_hash_nonempty/.test(error.constraint ?? '')
      );
    });

    await t.test('active synthetic user with placeholder hash is accepted; inactive user may have no hash', async () => {
      await pool.query("INSERT INTO users(id,email,display_name,status,password_hash) VALUES ($1,$2,'Synthetic active user','active','$test-only$not-a-real-password-hash')", [userId, email]);
      await pool.query("INSERT INTO users(id,email,display_name,status) VALUES ($1,$2,'Synthetic invited user','invited')", [inactiveUserId, inactiveEmail]);
      const rows = await pool.query('SELECT id,password_hash FROM users WHERE id = ANY($1::uuid[]) ORDER BY id', [[userId, inactiveUserId]]);
      assert.equal(rows.rowCount, 2);
      assert.equal(rows.rows.find(row => row.id === inactiveUserId).password_hash, null);
    });

    await t.test('valid session persists 32-byte digests only and supports revocation metadata', async () => {
      const inserted = await pool.query(`
        INSERT INTO auth_sessions(user_id, token_hash, csrf_token_hash, created_at, last_seen_at, idle_expires_at, absolute_expires_at)
        VALUES ($1,$2,$3,$4,$4,$5,$6) RETURNING id, octet_length(token_hash) AS token_len, octet_length(csrf_token_hash) AS csrf_len
      `, [userId, tokenHash, csrfHash, createdAt, idleExpiry, absoluteExpiry]);
      sessionId = inserted.rows[0].id;
      assert.equal(Number(inserted.rows[0].token_len), 32);
      assert.equal(Number(inserted.rows[0].csrf_len), 32);
      await pool.query("UPDATE auth_sessions SET revoked_at=now(), revoke_reason='test logout' WHERE id=$1", [sessionId]);
      const revoked = await pool.query('SELECT revoked_at, revoke_reason FROM auth_sessions WHERE id=$1', [sessionId]);
      assert.ok(revoked.rows[0].revoked_at);
      assert.equal(revoked.rows[0].revoke_reason, 'test logout');
    });

    await t.test('session digests, expiry ordering, and revocation metadata are constrained', async () => {
      await assert.rejects(
        () => pool.query(`INSERT INTO auth_sessions(user_id,token_hash,csrf_token_hash,idle_expires_at,absolute_expires_at) VALUES ($1,$2,$3,$4,$5)`, [userId, Buffer.alloc(31), randomBytes(32), idleExpiry, absoluteExpiry]),
        error => error.code === '23514' && /auth_sessions_token_hash_sha256/.test(error.constraint ?? '')
      );
      await assert.rejects(
        () => pool.query(`INSERT INTO auth_sessions(user_id,token_hash,csrf_token_hash,idle_expires_at,absolute_expires_at) VALUES ($1,$2,$3,$4,$5)`, [userId, randomBytes(32), randomBytes(32), absoluteExpiry, idleExpiry]),
        error => error.code === '23514' && /auth_sessions_expiry_order/.test(error.constraint ?? '')
      );
      await assert.rejects(
        () => pool.query(`INSERT INTO auth_sessions(user_id,token_hash,csrf_token_hash,idle_expires_at,absolute_expires_at,revoked_at) VALUES ($1,$2,$3,$4,$5,now())`, [userId, randomBytes(32), randomBytes(32), idleExpiry, absoluteExpiry]),
        error => error.code === '23514' && /auth_sessions_revocation_pair/.test(error.constraint ?? '')
      );
    });

    await t.test('duplicate token digest is rejected', async () => {
      await assert.rejects(
        () => pool.query(`INSERT INTO auth_sessions(user_id,token_hash,csrf_token_hash,idle_expires_at,absolute_expires_at) VALUES ($1,$2,$3,$4,$5)`, [userId, tokenHash, randomBytes(32), idleExpiry, absoluteExpiry]),
        error => error.code === '23505' && /auth_sessions_token_hash_unique/.test(error.constraint ?? '')
      );
    });

    await t.test('deleting a user revokes stored session access by cascading session deletion', async () => {
      const before = await pool.query('SELECT id FROM auth_sessions WHERE id=$1', [sessionId]);
      assert.equal(before.rowCount, 1);
      await pool.query('DELETE FROM users WHERE id=$1', [userId]);
      const after = await pool.query('SELECT id FROM auth_sessions WHERE id=$1', [sessionId]);
      assert.equal(after.rowCount, 0);
    });
  } finally {
    await pool.query('DELETE FROM auth_sessions WHERE user_id = ANY($1::uuid[])', [[userId, inactiveUserId]]).catch(() => {});
    await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [[userId, inactiveUserId]]).catch(() => {});
    await pool.end();
  }
});
