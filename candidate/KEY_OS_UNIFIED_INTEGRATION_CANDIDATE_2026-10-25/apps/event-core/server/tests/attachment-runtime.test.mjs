import test from 'node:test';
import assert from 'node:assert/strict';
import { createAttachmentRuntimeFromEnv } from '../src/attachment-runtime.mjs';

const enabledEnv = {
  NODE_ENV: 'test',
  KEY_ATTACHMENT_S3_ENABLED: 'true',
  KEY_ATTACHMENT_S3_BUCKET: 'private-test',
  KEY_ATTACHMENT_S3_REGION: 'us-east-1',
  KEY_ATTACHMENT_S3_ENDPOINT: 'http://127.0.0.1:9000',
  KEY_ATTACHMENT_S3_ACCESS_KEY_ID: 'test-access-key',
  KEY_ATTACHMENT_S3_SECRET_ACCESS_KEY: 'test-secret-key',
  KEY_ATTACHMENT_CLAMAV_HOST: 'clamav'
};

test('attachment runtime stays disabled only for an explicit false or absent flag', async () => {
  assert.equal(await createAttachmentRuntimeFromEnv({}), null);
  assert.equal(await createAttachmentRuntimeFromEnv({ KEY_ATTACHMENT_S3_ENABLED: 'false' }), null);
  await assert.rejects(
    createAttachmentRuntimeFromEnv({ KEY_ATTACHMENT_S3_ENABLED: 'yes' }),
    /invalid_attachment_s3_enabled/
  );
});

test('enabled attachment runtime requires both private storage and ClamAV', async () => {
  const { KEY_ATTACHMENT_CLAMAV_HOST: _host, ...withoutScanner } = enabledEnv;
  await assert.rejects(
    createAttachmentRuntimeFromEnv(withoutScanner),
    /attachment_clamav_host_required/
  );
});

test('enabled attachment runtime returns the real S3 adapter and ClamAV scanner together', async () => {
  const runtime = await createAttachmentRuntimeFromEnv(enabledEnv);
  assert.equal(runtime.storage.enabled, true);
  assert.equal(typeof runtime.storage.createUploadUrl, 'function');
  assert.equal(runtime.scanner.provider, 'clamd');
  assert.equal(typeof runtime.scanner.scanStream, 'function');
});
