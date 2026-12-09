const denied = () => Object.assign(new Error('forbidden'), { status: 403, code: 'forbidden' });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createEmployeeDirectoryRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');
  return Object.freeze({
    async listAssignableAgents(principal, { limit = 100 } = {}) {
      if (!principal || principal.active !== true || principal.role !== 'manager' ||
          principal.authMethod !== 'server-session' || !UUID.test(principal.userId || '') ||
          !/^[a-f0-9]{64}$/.test(principal.sessionIdHash || '')) throw denied();
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw denied();
      const result = await pool.query(
        "SELECT id, display_name, email FROM key_users WHERE role='agent' AND active=true ORDER BY lower(display_name), lower(email), id LIMIT $1",
        [limit]
      );
      return result.rows;
    }
  });
}
