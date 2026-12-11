import test from 'node:test';
import assert from 'node:assert/strict';
import { createS3CompatibleAttachmentStorage } from '../src/s3-compatible-attachment-storage.mjs';

class PutObjectCommand { constructor(input) { this.input = input; } }
class GetObjectCommand { constructor(input) { this.input = input; } }
class HeadObjectCommand { constructor(input) { this.input = input; } }
class DeleteObjectCommand { constructor(input) { this.input = input; } }

function fixture() {
  const calls = [];
  const client = { async send(command) { calls.push(command); return { ContentLength: 12 }; } };
  const storage = createS3CompatibleAttachmentStorage({
    client,
    bucket: 'private-test-bucket',
    commands: { PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand },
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
