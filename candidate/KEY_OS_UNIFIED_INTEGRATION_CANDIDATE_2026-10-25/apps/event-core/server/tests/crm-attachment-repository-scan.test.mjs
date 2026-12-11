import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createCrmAttachmentRepository } from '../src/crm-attachment-repository.mjs';

const attachmentId = 'a4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const agentId = 'b4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const leadId = 'c4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
const principal = { userId: agentId, role: 'agent', active: true };
const quarantineKey = 'key-os/private/attachments/' + attachmentId + '/quarantine';
const blobKey = 'key-os/private/attachments/' + attachmentId + '/blob';
const bytes = Buffer.from('%PDF-1.7 private contract');

function fixture({ verdict = 'clean', scannerError = null } = {}) {
  const calls = [];
  const row = {
    id: attachmentId, parent_type: 'lead', parent_id: leadId, original_filename: 'contract.pdf',
    storage_key: quarantineKey, byte_size: bytes.length,
    detected_media_type: 'application/pdf', state: 'quarantined'
  };
  const client = {
    async query(sql, values = []) {
      calls.push(['db', sql, values]);
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rowCount: 0, rows: [] };
      if (sql.startsWith('SELECT * FROM key_crm_attachments')) {
        return row.state === 'pending' || row.state === 'quarantined'
          ? { rowCount: 1, rows: [{ ...row }] } : { rowCount: 0, rows: [] };
      }
      if (sql.startsWith('SELECT l.lead_id AS id FROM key_leads')) return { rowCount: 1, rows: [{ id: leadId }] };
      if (sql.includes("SET state='scanning'")) { row.state = 'scanning'; return { rowCount: 1, rows: [] }; }
      if (sql.includes("SET state='rejected',scan_result='infected'")) {
        row.state = 'rejected'; row.scan_result = 'infected';
        return { rowCount: 1, rows: [{ id: attachmentId, state: row.state, scan_result: row.scan_result, scanned_at: new Date().toISOString() }] };
      }
      if (sql.includes("state='available'")) {
        row.state = 'available'; row.storage_key = values[1]; row.sha256_hex = values[2]; row.scan_result = 'clean';
        return { rowCount: 1, rows: [{ id: attachmentId, state: row.state, byte_size: row.byte_size, sha256_hex: row.sha256_hex, scan_result: row.scan_result, scanned_at: new Date().toISOString() }] };
      }
      if (sql.includes("SET state='quarantined',scan_result='error'")) {
        row.state = 'quarantined'; row.scan_result = 'error'; return { rowCount: 1, rows: [] };
      }
      if (sql.startsWith('INSERT INTO key_crm_attachment_audit')) return { rowCount: 1, rows: [] };
      throw new Error('unexpected_sql:' + sql);
    },
    release() {}
  };
  const pool = {
    async connect() { return client; },
    async query(sql, values = []) { calls.push(['pool', sql, values]); return { rowCount: 1, rows: [] }; }
  };
  const storage = {
    async createUploadUrl() { return { url: 'https://storage.invalid/upload', expiresIn: 120, storageKey: quarantineKey }; },
    async createDownloadUrl() { return { url: 'https://storage.invalid/download', expiresIn: 120 }; },
    async headObject() { return { ContentLength: bytes.length, ETag: 'fixture-etag' }; },
    async readObject() { return { contentLength: bytes.length, eTag: 'fixture-etag', body: (async function*(){ yield bytes; })() }; },
    async promoteObject(input) { calls.push(['promote', input]); },
    async deleteObject(input) { calls.push(['delete', input]); }
  };
  const scanner = {
    provider: 'clamd',
    async scanStream() {
      if (scannerError) throw scannerError;
      return { result: verdict, provider: 'clamd', providerRef: verdict === 'infected' ? 'stream: Test FOUND' : 'clamd:clean', sha256Hex: createHash('sha256').update(bytes).digest('hex'), byteSize: bytes.length };
    }
  };
  return { repository: createCrmAttachmentRepository(pool, { storage, scanner }), row, calls, storage, scanner };
}

test('clean ClamAV result plus exact byte count promotes attachment and records server SHA-256', async () => {
  const f = fixture();
  const result = await f.repository.completeUpload(principal, attachmentId);
  assert.equal(result.state, 'available');
  assert.equal(result.scan_result, 'clean');
  assert.equal(result.sha256_hex, createHash('sha256').update(bytes).digest('hex'));
  assert.equal(f.row.storage_key, blobKey);
  assert.ok(f.calls.some(call => call[0] === 'promote' && call[1].sourceKey === quarantineKey && call[1].destinationKey === blobKey && call[1].sourceETag === 'fixture-etag'));
  assert.ok(f.calls.some(call => call[0] === 'delete' && call[1].storageKey === quarantineKey));
});

test('infected ClamAV result rejects the attachment without promoting or deleting quarantine', async () => {
  const f = fixture({ verdict: 'infected' });
  const result = await f.repository.completeUpload(principal, attachmentId);
  assert.equal(result.state, 'rejected');
  assert.equal(result.scan_result, 'infected');
  assert.equal(f.calls.some(call => call[0] === 'promote'), false);
  assert.equal(f.calls.some(call => call[0] === 'delete'), false);
});

test('scanner outage returns the attachment to quarantine and fails closed', async () => {
  const f = fixture({ scannerError: new Error('clamav_unavailable') });
  await assert.rejects(f.repository.completeUpload(principal, attachmentId), error => error.status === 503);
  assert.equal(f.row.state, 'quarantined');
  assert.equal(f.row.scan_result, 'error');
  assert.equal(f.calls.some(call => call[0] === 'promote'), false);
});

test('missing scanner never advances an attachment to available', async () => {
  const f = fixture();
  const repo = createCrmAttachmentRepository({ connect: async()=>{ throw new Error('must_not_connect'); }, query: async()=>{} }, {
    storage: f.storage, scanner: null
  });
  await assert.rejects(repo.completeUpload(principal, attachmentId), /attachment_scanner_unavailable/);
});


test('object replacement between HEAD and GET cannot be scanned or promoted', async () => {
  const f = fixture();
  f.storage.readObject = async () => ({
    contentLength: bytes.length,
    eTag: 'replacement-etag',
    body: (async function*(){ yield bytes; })()
  });
  await assert.rejects(
    f.repository.completeUpload(principal, attachmentId),
    error => error.status === 503 && error.message === 'attachment_scan_temporarily_unavailable'
  );
  assert.equal(f.row.state, 'quarantined');
  assert.equal(f.calls.some(call => call[0] === 'promote'), false);
});


test('bounds the full buffer-validation and scan pipeline to two active attachments', async () => {
  const f = fixture();
  let enterScan;
  let finishScan;
  const entered = new Promise(resolve => { enterScan = resolve; });
  const resultPromise = new Promise(resolve => { finishScan = resolve; });
  f.scanner.scanStream = async () => {
    enterScan();
    return resultPromise;
  };
  const first = f.repository.completeUpload(principal, attachmentId);
  await entered;
  await assert.rejects(
    f.repository.completeUpload(principal, attachmentId),
    error => error.status === 503 && error.message === 'attachment_scan_busy'
  );
  finishScan({
    result: 'clean', provider: 'clamd', providerRef: 'clamd:clean',
    sha256Hex: createHash('sha256').update(bytes).digest('hex'), byteSize: bytes.length
  });
  const completed = await first;
  assert.equal(completed.state, 'available');
});
