import test from 'node:test';
import assert from 'node:assert/strict';
import { createS3CompatibleAttachmentStorage } from '../src/s3-compatible-attachment-storage.mjs';

class PutObjectCommand { constructor(input) { this.input = input; } }
class GetObjectCommand { constructor(input) { this.input = input; } }
class HeadObjectCommand { constructor(input) { this.input = input; } }
class CopyObjectCommand { constructor(input) { this.input = input; } }
class DeleteObjectCommand { constructor(input) { this.input = input; } }

function fixture() {
  const calls = [];
  const client = { async send(command) { calls.push(command); return { ContentLength: 12, ETag: 'etag-12' }; } };
  const storage = createS3CompatibleAttachmentStorage({
    client,
    bucket: 'private-test-bucket',
    commands: { PutObjectCommand, GetObjectCommand, HeadObjectCommand, CopyObjectCommand, DeleteObjectCommand },
    getSignedUrl: async () => 'https://storage.invalid/signed',
    enabled: true
  });
  return { storage, calls };
}

test('storage metadata and deletion accept only canonical attachment object keys', async () => {
  const { storage, calls } = fixture();
  const id = 'a4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
  await storage.headObject({ storageKey: 'key-os/private/attachments/' + id + '/quarantine' });
  await storage.deleteObject({ storageKey: 'key-os/private/attachments/' + id + '/blob' });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].input.Key, 'key-os/private/attachments/' + id + '/quarantine');
  assert.equal(calls[1].input.Key, 'key-os/private/attachments/' + id + '/blob');
});

test('storage streams only quarantine objects and promotes only matching attachment keys', async () => {
  const calls = [];
  const body = (async function*(){ yield Buffer.from('private bytes'); })();
  const client = { async send(command) {
    calls.push(command);
    if (command instanceof GetObjectCommand) return { Body: body, ContentLength: 13, ETag: 'etag-13' };
    return {};
  }};
  const storage = createS3CompatibleAttachmentStorage({
    client, bucket: 'private-test-bucket',
    commands: { PutObjectCommand, GetObjectCommand, HeadObjectCommand, CopyObjectCommand, DeleteObjectCommand },
    getSignedUrl: async () => 'https://storage.invalid/signed', enabled: true
  });
  const id = 'a4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c';
  const sourceKey = 'key-os/private/attachments/' + id + '/quarantine';
  const destinationKey = 'key-os/private/attachments/' + id + '/blob';
  const read = await storage.readObject({ storageKey: sourceKey });
  assert.equal(read.contentLength, 13);
  assert.equal(read.eTag, 'etag-13');
  assert.equal(Buffer.concat([...(await (async()=>{const out=[];for await(const chunk of read.body)out.push(chunk);return out;})())]).toString(), 'private bytes');
  await storage.promoteObject({ sourceKey, destinationKey, sourceETag: 'etag-13' });
  assert.equal(calls[0].input.Key, sourceKey);
  assert.equal(calls[1].input.Key, destinationKey);
  assert.match(calls[1].input.CopySource, /private-test-bucket/);
  assert.equal(calls[1].input.CopySourceIfMatch, 'etag-13');
  await assert.rejects(storage.readObject({ storageKey: destinationKey }), /attachment_scan_source_must_be_quarantined/);
  await assert.rejects(storage.promoteObject({ sourceKey, destinationKey: 'key-os/private/attachments/b4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c/blob', sourceETag: 'etag-13' }), /invalid_attachment_promotion/);
  await assert.rejects(storage.promoteObject({ sourceKey, destinationKey, sourceETag: '' }), /attachment_source_etag_required/);
});

test('storage metadata and deletion reject traversal, foreign prefixes and unknown suffixes', async () => {
  const { storage, calls } = fixture();
  const invalidKeys = [
    'key-os/private/attachments/../../outside',
    'key-os/private/attachments/a4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c/other',
    'other/private/attachments/a4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c/blob',
    'key-os/private/attachments/a4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c/blob/../quarantine'
  ];
  for (const storageKey of invalidKeys) {
    await assert.rejects(storage.headObject({ storageKey }), /invalid_storage_key/);
    await assert.rejects(storage.deleteObject({ storageKey }), /invalid_storage_key/);
  }
  assert.equal(calls.length, 0);
});

test('disabled storage remains fail-closed', async () => {
  const storage = createS3CompatibleAttachmentStorage({ enabled: false });
  await assert.rejects(storage.headObject({ storageKey: 'anything' }), /attachment_storage_disabled/);
});

test('presigned upload contract returns the exact headers required by private SSE-S3 storage', async () => {
  const { storage } = fixture();
  const result = await storage.createUploadUrl({
    attachmentId: 'a4d8c6e2-7f10-4a2b-8c31-5e9d7f0a2b6c',
    contentType: 'application/pdf',
    contentLength: 1234
  });
  assert.equal(result.url, 'https://storage.invalid/signed');
  assert.deepEqual(result.headers, {
    'content-type': 'application/pdf',
    'x-amz-server-side-encryption': 'AES256'
  });
});
