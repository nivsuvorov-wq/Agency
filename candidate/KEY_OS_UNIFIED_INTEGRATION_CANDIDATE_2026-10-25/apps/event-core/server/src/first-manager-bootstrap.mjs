import { randomUUID } from 'node:crypto';

const USERNAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ARGON2ID_PHC = /^\$argon2id\$v=19\$m=[1-9][0-9]*,(?:t=[1-9][0-9]*,p=[1-9][0-9]*|p=[1-9][0-9]*,t=[1-9][0-9]*)\$[A-Za-z0-9+/]+={0,2}\$[A-Za-z0-9+/]+={0,2}$/;

function validateInput(input) {
  if (!input || typeof input !== 'object') throw new TypeError('bootstrap_input_required');
  if (typeof input.username !== 'string' || !USERNAME.test(input.username)) {
    throw new TypeError('valid_bootstrap_username_required');
  }
  if (typeof input.displayName !== 'string' || !input.displayName.trim() || input.displayName.trim().length > 200) {
    throw new TypeError('valid_bootstrap_display_name_required');
  }
  if (input.email != null && input.email !== '' &&
      (typeof input.email !== 'string' || input.email.length > 254 || !EMAIL.test(input.email))) {
    throw new TypeError('valid_bootstrap_email_required');
  }
  if (!Number.isSafeInteger(input.passwordMinLength) ||
      input.passwordMinLength < 12 || input.passwordMinLength > 128) {
    throw new TypeError('explicit_bootstrap_password_min_length_required');
  }
  if (typeof input.password !== 'string' ||
      Array.from(input.password).length < input.passwordMinLength ||
      Buffer.byteLength(input.password, 'utf8') > 1024) {
    throw new TypeError('bootstrap_password_policy_rejected');
  }
}

/**
 * One-time, owner-operated first-manager bootstrap. This deliberately bypasses
 * the ordinary manager-authorized provisioning repository because no manager
 * exists yet. The transaction locks the identity tables and refuses to run if
 * ANY manager/admin account already exists, including inactive accounts.
 */
export async function bootstrapFirstManager({ pool, hashPassword, passwordPolicy, input } = {}) {
  if (!pool || typeof pool.connect !== 'function') {
    throw new TypeError('transaction_capable_postgres_pool_required');
  }
  if (typeof hashPassword !== 'function') throw new TypeError('argon2id_password_hasher_required');
  if (typeof passwordPolicy !== 'function') throw new TypeError('bootstrap_password_policy_required');
  validateInput(input);
  let passwordAccepted = false;
  try {
    passwordAccepted = await passwordPolicy(input.password, { role: 'manager', purpose: 'activation' }) === true;
  } catch {
    passwordAccepted = false;
  }
  if (!passwordAccepted) throw new Error('bootstrap_password_policy_rejected');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('key-os:first-manager-bootstrap', 0))");
    await client.query('LOCK TABLE key_users, key_user_credentials IN SHARE ROW EXCLUSIVE MODE');

    const existing = await client.query(
      "SELECT id FROM key_users WHERE role IN ('manager', 'admin') LIMIT 1"
    );
    if (existing.rowCount !== 0) throw new Error('first_manager_already_exists');

    const passwordHash = await hashPassword(input.password);
    if (typeof passwordHash !== 'string' || !ARGON2ID_PHC.test(passwordHash)) {
      throw new Error('argon2id_hash_output_invalid');
    }

    const requestId = randomUUID();
    const idempotencyKey = 'owner-bootstrap:' + randomUUID();
    const inserted = await client.query(
      "INSERT INTO key_users (email, display_name, role, active) VALUES ($1,$2,'manager',true) RETURNING id",
      [input.email || null, input.displayName.trim()]
    );
    const userId = inserted.rows[0]?.id;
    if (typeof userId !== 'string') throw new Error('first_manager_insert_failed');

    await client.query(
      'INSERT INTO key_user_credentials (user_id, username, password_hash, activated_at, password_changed_at, provisioned_by, updated_by, idempotency_key, version, last_request_id) VALUES ($1,$2,NULL,NULL,NULL,$1,$1,$3,1,$4)',
      [userId, input.username, idempotencyKey, requestId]
    );
    await client.query(
      'UPDATE key_user_credentials SET password_hash=$2, activated_at=now(), password_changed_at=now(), updated_by=$3, version=version+1, last_request_id=$4 WHERE user_id=$1',
      [userId, passwordHash, userId, randomUUID()]
    );

    await client.query('COMMIT');
    return Object.freeze({ userId, username: input.username, role: 'manager' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
