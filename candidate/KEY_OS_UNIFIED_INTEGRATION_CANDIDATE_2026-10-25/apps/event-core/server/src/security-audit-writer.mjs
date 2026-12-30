const EVENT_REASONS = Object.freeze({
  'auth.login.failed': 'invalid_credentials',
  'auth.login.rate_limited': 'rate_limit_exceeded'
});
const REQUEST_ID = /^[A-Za-z0-9._:-]{1,200}$/;

/**
 * Narrow application adapter for the database-owned security audit append function.
 * It accepts only the two owner-approved generic login outcomes; it has no API for
 * actor IDs, usernames, IP addresses, user agents, credentials or arbitrary payloads.
 */
export function createPostgresSecurityAuditWriter({ pool } = {}) {
  if (!pool || typeof pool.query !== 'function') {
    throw new TypeError('security_audit_postgres_pool_required');
  }

  return Object.freeze({
    async append({ eventType, reasonCode, requestId } = {}) {
      if (!Object.hasOwn(EVENT_REASONS, eventType) || EVENT_REASONS[eventType] !== reasonCode ||
          typeof requestId !== 'string' || !REQUEST_ID.test(requestId)) {
        throw new TypeError('invalid_minimized_security_audit_event');
      }
      await pool.query(
        'SELECT key_audit_append_security_event($1, $2, $3)',
        [eventType, reasonCode, requestId]
      );
      return true;
    }
  });
}
