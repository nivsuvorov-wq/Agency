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
        "SELECT agent.id, agent.display_name, agent.email FROM key_users AS agent WHERE agent.role='agent' AND agent.active=true AND EXISTS (SELECT 1 FROM key_users AS manager WHERE manager.id=$1::uuid AND manager.role='manager' AND manager.active=true) ORDER BY lower(agent.display_name), lower(agent.email), agent.id LIMIT $2",
        [principal.userId, limit]
      );
      return result.rows;
    },
async listAdminEmployeeDirectory(principal, { limit = 100 } = {}) {
      if (!principal || principal.active !== true || principal.role !== 'admin' ||
          principal.authMethod !== 'server-session' || !UUID.test(principal.userId || '') ||
          !/^[a-f0-9]{64}$/.test(principal.sessionIdHash || '')) throw denied();
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw denied();
      const result = await pool.query(
        "SELECT users.id, credentials.username, users.display_name, users.active, credentials.activated_at FROM key_users AS users JOIN key_user_credentials AS credentials ON credentials.user_id=users.id WHERE users.role='agent' ORDER BY lower(credentials.username), users.id LIMIT $1",
        [limit]
      );
      return result.rows.map(row => Object.freeze({
        id: row.id,
        username: row.username,
        displayName: row.display_name,
        active: row.active,
        activatedAt: row.activated_at
      }));
    }
  });
}
