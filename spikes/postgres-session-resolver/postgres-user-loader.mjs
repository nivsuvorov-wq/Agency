const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Reads identity and role only from the canonical single-agency KEY OS user table.
 * Does not accept role, active state, or user ID from browser-controlled fields.
 */
export function createPostgresUserLoader({ pool }) {
  if (!pool || typeof pool.query !== 'function') {
    throw new TypeError('postgres_pool_required');
  }

  return async function loadUser(userId) {
    if (typeof userId !== 'string' || !UUID.test(userId)) return null;
    const result = await pool.query(
      'SELECT id, role, active FROM key_users WHERE id=$1 LIMIT 1',
      [userId]
    );
    if (result.rowCount !== 1) return null;
    const row = result.rows[0];
    return Object.freeze({
      id: row.id,
      role: row.role,
      active: row.active === true
    });
  };
}
