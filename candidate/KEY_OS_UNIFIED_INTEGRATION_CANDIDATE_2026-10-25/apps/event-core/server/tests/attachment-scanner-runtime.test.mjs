import test from 'node:test';
import assert from 'node:assert/strict';
import { createAttachmentScannerFromEnv } from '../src/attachment-scanner-runtime.mjs';

test('attachment scanner is not initialized while private object storage is disabled', () => {
  assert.equal(createAttachmentScannerFromEnv({}).null, undefined);
  assert.equal(createAttachmentScannerFromEnv({}, { storageEnabled: false }), null);
});

test('enabled private object storage requires a configured ClamAV host', () => {
  assert.throws(
    () => createAttachmentScannerFromEnv({}, { storageEnabled: true }),
    /attachment_clamav_host_required/
  );
});

test('ClamAV scanner configuration validates bounded port and timeout values', () => {
  const base = { KEY_ATTACHMENT_CLAMAV_HOST: 'clamav.internal' };
  assert.throws(
    () => createAttachmentScannerFromEnv({ ...base, KEY_ATTACHMENT_CLAMAV_PORT: '70000' }, { storageEnabled: true }),
    /invalid_attachment_clamav_port/
  );
  assert.throws(
    () => createAttachmentScannerFromEnv({ ...base, KEY_ATTACHMENT_CLAMAV_TIMEOUT_MS: '120001' }, { storageEnabled: true }),
    /invalid_attachment_clamav_timeout_ms/
  );
  const scanner = createAttachmentScannerFromEnv(base, { storageEnabled: true });
  assert.equal(scanner.provider, 'clamd');
  assert.equal(typeof scanner.scanStream, 'function');
});
