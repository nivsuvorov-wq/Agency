/**
 * Recover scan claims abandoned by a process crash or expired clamd request.
 * Recovery never marks an attachment clean and leaves its private quarantine
 * object available for an explicit retry.
 */
export function createAttachmentScanRecovery(pool) {
  if (!pool || typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');

  return Object.freeze({
    async recoverStaleScans({ limit = 50, staleAfterSeconds = 900 } = {}) {
      if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new TypeError('invalid_recovery_limit');
      if (!Number.isInteger(staleAfterSeconds) || staleAfterSeconds < 60 || staleAfterSeconds > 86400) {
        throw new TypeError('invalid_scan_stale_after_seconds');
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const table = await client.query("SELECT to_regclass('key_crm_attachments') AS relation");
        if (!table.rows[0]?.relation) {
          await client.query('COMMIT');
          return Object.freeze({ recovered: 0, skipped: true });
        }
        const result = await client.query(
          `WITH stale AS (
             SELECT id, uploaded_by
             FROM key_crm_attachments
             WHERE state = 'scanning'
               AND verified_at < now() - ($2::integer * interval '1 second')
             ORDER BY verified_at ASC, id ASC
             FOR UPDATE SKIP LOCKED
             LIMIT $1
           ), recovered AS (
             UPDATE key_crm_attachments AS attachment
             SET state = 'quarantined',
                 scan_result = 'error',
                 scan_provider_ref = 'recovery:stale_scan_timeout',
                 scanned_at = now()
             FROM stale
             WHERE attachment.id = stale.id
               AND attachment.state = 'scanning'
             RETURNING attachment.id, stale.uploaded_by
           )
           INSERT INTO key_crm_attachment_audit(attachment_id, actor_id, action, details)
           SELECT id, uploaded_by, 'scan_rejected',
                  jsonb_build_object('reason','stale_scan_recovered','retryable',true)
           FROM recovered
           RETURNING attachment_id`,
          [limit, staleAfterSeconds]
        );
        await client.query('COMMIT');
        return Object.freeze({ recovered: result.rowCount || 0 });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  });
}
