import test from 'node:test';
import assert from 'node:assert/strict';
import { createAttachmentScanRecovery } from '../src/attachment-scan-recovery.mjs';

test('recovers only stale scanning rows to retryable quarantine and appends audit evidence', async () => {
  const calls = [];
  const client = {
    async query(sql, values) {
      calls.push({ sql, values });
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rowCount: 0, rows: [] };
      if (sql.includes('to_regclass')) return { rowCount: 1, rows: [{ relation: 'key_crm_attachments' }] };
      return { rowCount: 2, rows: [{ attachment_id: 'a' }, { attachment_id: 'b' }] };
    },
    release() {}
  };
  const pool = { async connect() { return client; } };
  const result = await createAttachmentScanRecovery(pool).recoverStaleScans({ limit: 25, staleAfterSeconds: 600 });
  assert.deepEqual(result, { recovered: 2 });
  assert.equal(calls[0].sql, 'BEGIN');
  assert.equal(calls[1].sql.includes('to_regclass'), true);
  assert.match(calls[2].sql, /state = 'scanning'/);
  assert.match(calls[2].sql, /state = 'quarantined'/);
  assert.match(calls[2].sql, /scan_result = 'error'/);
  assert.match(calls[2].sql, /FOR UPDATE SKIP LOCKED/);
  assert.match(calls[2].sql, /stale_scan_recovered/);
  assert.match(calls[2].sql, /'quarantined'/);
  assert.deepEqual(calls[2].values, [25, 600]);
  assert.equal(calls[3].sql, 'COMMIT');
});

test('rejects unsafe recovery limits and stale windows', async () => {
  const recovery = createAttachmentScanRecovery({ connect: async () => { throw new Error('must_not_connect'); } });
  await assert.rejects(recovery.recoverStaleScans({ limit: 0 }), /invalid_recovery_limit/);
  await assert.rejects(recovery.recoverStaleScans({ staleAfterSeconds: 1 }), /invalid_scan_stale_after_seconds/);
});


test('skips safely when CRM attachment migrations are not installed yet', async () => {
  const calls = [];
  const client = {
    async query(sql) {
      calls.push(sql);
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rowCount: 0, rows: [] };
      return { rowCount: 1, rows: [{ relation: null }] };
    },
    release() {}
  };
  const result = await createAttachmentScanRecovery({ connect: async () => client }).recoverStaleScans();
  assert.deepEqual(result, { recovered: 0, skipped: true });
  assert.equal(calls.some(sql => sql.includes('WITH stale AS')), false);
});
