import test from 'node:test';
import assert from 'node:assert/strict';
import { createAttachmentStorageFromEnv } from '../src/attachment-storage-runtime.mjs';

test('private attachment storage remains disabled unless explicitly enabled', async () => {
  const storage = await createAttachmentStorageFromEnv({});
  assert.equal(storage.enabled, false);
  await assert.rejects(storage.headObject({ storageKey: 'anything' }), /attachment_storage_disabled/);
});

test('enabled storage rejects incomplete bucket and region configuration before loading SDK', async () => {
  await assert.rejects(
    createAttachmentStorageFromEnv({ KEY_ATTACHMENT_S3_ENABLED: 'true' }),
    /attachment_s3_bucket_required/
  );
  await assert.rejects(
    createAttachmentStorageFromEnv({ KEY_ATTACHMENT_S3_ENABLED: 'true', KEY_ATTACHMENT_S3_BUCKET: 'private' }),
    /attachment_s3_region_required/
  );
});

test('enabled storage requires a paired static credential and TLS endpoint in production', async () => {
  const base = {
    KEY_ATTACHMENT_S3_ENABLED: 'true',
    KEY_ATTACHMENT_S3_BUCKET: 'private',
    KEY_ATTACHMENT_S3_REGION: 'eu-central-1',
    NODE_ENV: 'production'
  };
  await assert.rejects(
    createAttachmentStorageFromEnv({ ...base, KEY_ATTACHMENT_S3_ACCESS_KEY_ID: 'only-half-a-pair' }),
    /attachment_s3_access_key_pair_required/
  );
  await assert.rejects(
    createAttachmentStorageFromEnv({ ...base, KEY_ATTACHMENT_S3_ENDPOINT: 'http://s3.internal' }),
    /attachment_s3_endpoint_tls_required/
  );
  await assert.rejects(
    createAttachmentStorageFromEnv({ ...base, KEY_ATTACHMENT_S3_SESSION_TOKEN: 'token' }),
    /attachment_s3_session_token_requires_static_credentials/
  );
});

test('invalid boolean settings are rejected instead of interpreted as false', async () => {
  await assert.rejects(
    createAttachmentStorageFromEnv({ KEY_ATTACHMENT_S3_ENABLED: 'yes' }),
    /invalid_attachment_s3_enabled/
  );
});

test('enabled storage requires explicit exact browser origins for signed upload CORS', async () => {
  const base = {
    KEY_ATTACHMENT_S3_ENABLED: 'true',
    KEY_ATTACHMENT_S3_BUCKET: 'private',
    KEY_ATTACHMENT_S3_REGION: 'eu-central-1',
    NODE_ENV: 'production'
  };
  await assert.rejects(createAttachmentStorageFromEnv(base), /attachment_s3_cors_origins_required/);
  await assert.rejects(createAttachmentStorageFromEnv({ ...base, KEY_ATTACHMENT_S3_CORS_ORIGINS: '*' }), /invalid_attachment_s3_cors_origin/);
  await assert.rejects(createAttachmentStorageFromEnv({ ...base, KEY_ATTACHMENT_S3_CORS_ORIGINS: 'https://agency.example.com/path' }), /invalid_attachment_s3_cors_origin/);
});
