import { createHash } from 'node:crypto';

export function sha256Text(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/** Fail closed when a historical checksum is unknown or applied SQL has changed. */
export function assertMigrationChecksum(version, recordedChecksum, currentChecksum) {
  if (!recordedChecksum) {
    throw new Error(`migration_checksum_missing:${version}; manual_schema_history_reconciliation_required; do_not_backfill_from_current_file`);
  }
  if (recordedChecksum !== currentChecksum) {
    throw new Error(`migration_checksum_mismatch:${version}; applied_migration_was_modified; create_a_new_migration_instead`);
  }
  return true;
}
