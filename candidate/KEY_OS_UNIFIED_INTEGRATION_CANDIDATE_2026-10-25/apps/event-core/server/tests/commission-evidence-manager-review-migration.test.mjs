import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// This migration is intentionally deferred. The contract test must inspect the
// canonical deferred source; it must not imply that the migration is active.
const migration = await readFile(
  new URL('../sql/deferred/pr154/068_commission_evidence_attachment_retention.sql', import.meta.url),
  'utf8'
);

test('commission-basis evidence requires an available, clean, manager-approved attachment', () => {
  assert.match(migration, /a\.state\s*=\s*'available'/);
  assert.match(migration, /a\.scan_result\s*=\s*'clean'/);
  assert.match(migration, /a\.review_status\s*=\s*'approved'/);
  assert.match(migration, /a\.sha256_hex\s+IS\s+NOT\s+NULL/);
  assert.match(migration, /a\.scanned_at\s+IS\s+NOT\s+NULL/);
  assert.match(migration, /FOR SHARE/);
  assert.match(migration, /NEW\.review_status\s+IS\s+DISTINCT\s+FROM\s+OLD\.review_status/);
  assert.match(migration, /NEW\.reviewed_by\s+IS\s+DISTINCT\s+FROM\s+OLD\.reviewed_by/);
  assert.match(migration, /NEW\.reviewed_at\s+IS\s+DISTINCT\s+FROM\s+OLD\.reviewed_at/);
  assert.match(migration, /NEW\.review_note\s+IS\s+DISTINCT\s+FROM\s+OLD\.review_note/);
});
