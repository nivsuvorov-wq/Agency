const USERNAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/;
const ROLES = new Set(['agent', 'manager', 'admin', 'operations']);

/**
 * Read-only login lookup against Event Core's canonical employee credential tables.
 * Never returns this record to a browser or logs it: passwordHash is for the verifier only.
 */
export function createEmployeeLoginCredentialReader({ pool } = {}) {
  if (!pool || typeof pool.query !== 'function') {
    throw new TypeError('postgres_query_pool_required');
  }

  return Object.freeze({
    async findByUsername(value) {
      if (typeof value !== 'string' || !USERNAME.test(value)) return null;
      const result = await pool.query(
        `SELECT c.user_id, c.username, c.password_hash, c.version, c.must_change_password,
                c.temporary_password_expires_at,\n                (c.temporary_password_expires_at IS NOT NULL AND c.temporary_password_expires_at > now()) AS temporary_password_valid,\n                u.role, u.active, m.state AS mfa_state
         FROM key_user_credentials AS c
         JOIN key_users AS u ON u.id = c.user_id
         LEFT JOIN key_user_mfa AS m ON m.user_id = u.id
         WHERE c.username_normalized = lower($1)
         LIMIT 1`,
        [value]
      );
      if (result.rowCount !== 1) return null;
      const row = result.rows[0];
      return Object.freeze({
        userId: row.user_id,
        username: row.username,
        passwordHash: row.password_hash,
        credentialVersion: Number(row.version),
        mustChangePassword: row.must_change_password === true,
        temporaryPasswordExpiresAt: row.temporary_password_expires_at ?? null,\n        temporaryPasswordValid: row.temporary_password_valid === true,
        role: row.role,
        active: row.active === true && ROLES.has(row.role),
        mfaState: row.mfa_state ?? null
      });
    }
  });
}
