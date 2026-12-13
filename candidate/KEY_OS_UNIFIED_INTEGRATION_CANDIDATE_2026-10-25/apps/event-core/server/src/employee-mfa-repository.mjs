import { encryptMfaSecret } from './mfa-secret-envelope.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function userId(value) {
  if (typeof value !== 'string' || !UUID.test(value)) throw new TypeError('valid_mfa_user_id_required');
  return value.toLowerCase();
}
function requestId(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 200) {
    throw new TypeError('valid_mfa_request_id_required');
  }
  return value.trim();
}
function counter(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError('valid_mfa_counter_required');
  return value;
}
function expiry(value) {
  const result = new Date(value);
  if (Number.isNaN(result.getTime())) throw new TypeError('valid_mfa_enrollment_expiry_required');
  return result;
}
async function withTransaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
async function lockActiveEmployee(client, id) {
  const result = await client.query(
    'SELECT id, role, active FROM key_users WHERE id=$1 FOR UPDATE',
    [id]
  );
  const employee = result.rows[0];
  if (!employee || employee.active !== true) throw new Error('mfa_employee_unavailable');
  return employee;
}
async function authorize(policy, context) {
  let allowed = false;
  try { allowed = (await policy(Object.freeze(context))) === true; } catch { allowed = false; }
  if (!allowed) throw new Error('mfa_operation_forbidden');
}

/**
 * Persistence boundary for TOTP enrollment and replay state.
 * This module never issues login sessions and is not mounted on an HTTP route.
 * Encryption keys, operational policies and the TOTP verification step are injected.
 */
export function createEmployeeMfaRepository({
  pool,
  keyProvider,
  authorizeStartEnrollment,
  authorizeConfirmEnrollment,
  authorizeVerifyTotp
} = {}) {
  if (!pool || typeof pool.query !== 'function' || typeof pool.connect !== 'function') {
    throw new TypeError('canonical_event_core_postgres_pool_required');
  }
  if (typeof keyProvider !== 'function') throw new TypeError('explicit_mfa_key_provider_required');
  for (const policy of [authorizeStartEnrollment, authorizeConfirmEnrollment, authorizeVerifyTotp]) {
    if (typeof policy !== 'function') throw new TypeError('explicit_employee_mfa_policy_required');
  }

  async function startEnrollment(command = {}) {
    const id = userId(command.userId);
    const actorId = userId(command.actorId);
    if (id !== actorId) throw new Error('mfa_self_enrollment_required');
    const request = requestId(command.requestId);
    const expiresAt = expiry(command.expiresAt);
    if (expiresAt.getTime() <= Date.now()) throw new TypeError('future_mfa_enrollment_expiry_required');
    if (!Buffer.isBuffer(command.secret) || command.secret.length < 16 || command.secret.length > 128) {
      throw new TypeError('mfa_secret_must_be_16_to_128_bytes');
    }
    const keyId = command.keyId;
    const envelope = await encryptMfaSecret({
      userId: id, secret: command.secret, keyId, keyProvider
    });

    return withTransaction(pool, async client => {
      const employee = await lockActiveEmployee(client, id);
      await authorize(authorizeStartEnrollment, {
        actor: { id: employee.id, role: employee.role },
        target: { id: employee.id, role: employee.role, active: employee.active },
        requestId: request
      });
      const result = await client.query(
        `INSERT INTO key_user_mfa
           (user_id, state, secret_envelope, last_accepted_counter,
            enrollment_expires_at, enabled_at, updated_by, version, last_request_id)
         VALUES ($1, 'pending', $2::jsonb, -1, $3, NULL, $1, 1, $4)
         ON CONFLICT (user_id) DO UPDATE
           SET state='pending',
               secret_envelope=EXCLUDED.secret_envelope,
               last_accepted_counter=-1,
               enrollment_expires_at=EXCLUDED.enrollment_expires_at,
               enabled_at=NULL,
               updated_by=EXCLUDED.updated_by,
               version=key_user_mfa.version+1,
               last_request_id=EXCLUDED.last_request_id
         WHERE key_user_mfa.state='pending'
         RETURNING user_id, state, enrollment_expires_at, version`,
        [id, JSON.stringify(envelope), expiresAt, request]
      );
      if (result.rowCount !== 1) throw new Error('mfa_already_enabled');
      return Object.freeze({
        userId: result.rows[0].user_id,
        state: result.rows[0].state,
        expiresAt: result.rows[0].enrollment_expires_at,
        version: result.rows[0].version
      });
    });
  }

  async function loadEnabledSecret(command = {}) {
    const id = userId(command.userId);
    const actorId = userId(command.actorId);
    if (id !== actorId) throw new Error('mfa_self_verification_required');
    const request = requestId(command.requestId);
    return withTransaction(pool, async client => {
      const employee = await lockActiveEmployee(client, id);
      await authorize(authorizeVerifyTotp, {
        actor: { id: employee.id, role: employee.role },
        target: { id: employee.id, role: employee.role, active: employee.active },
        requestId: request
      });
      const result = await client.query(
        `SELECT secret_envelope, last_accepted_counter, version
         FROM key_user_mfa
         WHERE user_id=$1 AND state='enabled'
         FOR SHARE`,
        [id]
      );
      if (result.rowCount !== 1) return null;
      return Object.freeze({
        userId: id,
        secretEnvelope: result.rows[0].secret_envelope,
        lastAcceptedCounter: Number(result.rows[0].last_accepted_counter),
        version: Number(result.rows[0].version)
      });
    });
  }

  async function loadPendingSecret(command = {}) {
    const id = userId(command.userId);
    const actorId = userId(command.actorId);
    if (id !== actorId) throw new Error('mfa_self_enrollment_required');
    const request = requestId(command.requestId);
    return withTransaction(pool, async client => {
      const employee = await lockActiveEmployee(client, id);
      await authorize(authorizeConfirmEnrollment, {
        actor: { id: employee.id, role: employee.role },
        target: { id: employee.id, role: employee.role, active: employee.active },
        requestId: request
      });
      const result = await client.query(
        `SELECT secret_envelope, enrollment_expires_at, version
         FROM key_user_mfa
         WHERE user_id=$1 AND state='pending' AND enrollment_expires_at>now()
         FOR SHARE`,
        [id]
      );
      if (result.rowCount !== 1) return null;
      return Object.freeze({
        userId: id,
        secretEnvelope: result.rows[0].secret_envelope,
        expiresAt: result.rows[0].enrollment_expires_at,
        version: Number(result.rows[0].version)
      });
    });
  }

  async function confirmEnrollment(command = {}) {
    const id = userId(command.userId);
    const actorId = userId(command.actorId);
    if (id !== actorId) throw new Error('mfa_self_enrollment_required');
    const request = requestId(command.requestId);
    const matchedCounter = counter(command.matchedCounter);
    return withTransaction(pool, async client => {
      const employee = await lockActiveEmployee(client, id);
      await authorize(authorizeConfirmEnrollment, {
        actor: { id: employee.id, role: employee.role },
        target: { id: employee.id, role: employee.role, active: employee.active },
        matchedCounter
      });
      const result = await client.query(
        `UPDATE key_user_mfa
         SET state='enabled',
             last_accepted_counter=$2,
             enrollment_expires_at=NULL,
             enabled_at=now(),
             updated_by=$3,
             version=version+1,
             last_request_id=$4
         WHERE user_id=$1 AND state='pending'
           AND enrollment_expires_at>now()
           AND last_accepted_counter < $2
         RETURNING user_id, state, enabled_at, last_accepted_counter, version`,
        [id, matchedCounter, id, request]
      );
      if (result.rowCount !== 1) throw new Error('mfa_enrollment_invalid_or_expired');
      return Object.freeze({
        userId: result.rows[0].user_id,
        state: result.rows[0].state,
        enabledAt: result.rows[0].enabled_at,
        lastAcceptedCounter: Number(result.rows[0].last_accepted_counter),
        version: Number(result.rows[0].version)
      });
    });
  }

  async function consumeTotpCounter(command = {}) {
    const id = userId(command.userId);
    const actorId = userId(command.actorId);
    if (id !== actorId) throw new Error('mfa_self_verification_required');
    const request = requestId(command.requestId);
    const matchedCounter = counter(command.matchedCounter);
    return withTransaction(pool, async client => {
      const employee = await lockActiveEmployee(client, id);
      await authorize(authorizeVerifyTotp, {
        actor: { id: employee.id, role: employee.role },
        target: { id: employee.id, role: employee.role, active: employee.active },
        matchedCounter,
        requestId: request
      });
      const result = await client.query(
        `UPDATE key_user_mfa
         SET last_accepted_counter=$2,
             updated_by=$3,
             version=version+1,
             last_request_id=$4
         WHERE user_id=$1 AND state='enabled'
           AND last_accepted_counter < $2
         RETURNING user_id, last_accepted_counter, version`,
        [id, matchedCounter, id, request]
      );
      if (result.rowCount !== 1) return false;
      return Object.freeze({
        userId: result.rows[0].user_id,
        lastAcceptedCounter: Number(result.rows[0].last_accepted_counter),
        version: Number(result.rows[0].version)
      });
    });
  }

  async function getState(command = {}) {
    const id = userId(command.userId);
    const actorId = userId(command.actorId);
    if (id !== actorId) throw new Error('mfa_self_access_required');
    const result = await pool.query(
      `SELECT state, enabled_at, enrollment_expires_at, version
       FROM key_user_mfa WHERE user_id=$1 LIMIT 1`,
      [id]
    );
    if (result.rowCount !== 1) return null;
    return Object.freeze({
      state: result.rows[0].state,
      enabledAt: result.rows[0].enabled_at,
      enrollmentExpiresAt: result.rows[0].enrollment_expires_at,
      version: Number(result.rows[0].version)
    });
  }

  return Object.freeze({ startEnrollment, loadPendingSecret, loadEnabledSecret, confirmEnrollment, consumeTotpCounter, getState });
}
