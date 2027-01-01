import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { CreateBucketCommand, DeleteBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { createAttachmentStorageFromEnv } from '../src/attachment-storage-runtime.mjs';
import { createAttachmentScannerFromEnv } from '../src/attachment-scanner-runtime.mjs';

test('private S3 upload, ClamAV scan, promotion and download work with fail-closed malware detection', async () => {
  assert.equal(process.env.KEY_ATTACHMENT_S3_ENABLED, 'true', 'integration workflow must explicitly enable isolated object storage');
  const env = process.env;
  const bucket = env.KEY_ATTACHMENT_S3_BUCKET;
  const client = new S3Client({
    region: env.KEY_ATTACHMENT_S3_REGION,
    endpoint: env.KEY_ATTACHMENT_S3_ENDPOINT,
    forcePathStyle: true,
    credentials: { accessKeyId: env.KEY_ATTACHMENT_S3_ACCESS_KEY_ID, secretAccessKey: env.KEY_ATTACHMENT_S3_SECRET_ACCESS_KEY }
  });
  let storageRuntime = null, quarantineKey = null, blobKey = null, bucketCreated = false;
  try {
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
    bucketCreated = true;
    storageRuntime = await createAttachmentStorageFromEnv(env);
    const storage = storageRuntime.storage;
    const scanner = createAttachmentScannerFromEnv(env, { storageEnabled: true });
    assert.equal(storage.enabled, true);
    assert.equal(scanner.provider, 'clamd');

    const attachmentId = randomUUID();
    const pdf = Buffer.from('%PDF-1.4\\n1 0 obj<<>>endobj\\ntrailer<<>>\\n%%EOF\\n', 'ascii');
    const upload = await storage.createUploadUrl({ attachmentId, contentType: 'application/pdf', contentLength: pdf.length });
    quarantineKey = upload.storageKey;
    assert.deepEqual(upload.headers, { 'content-type': 'application/pdf', 'x-amz-server-side-encryption': 'AES256' });
    const put = await fetch(upload.url, { method: 'PUT', headers: upload.headers, body: pdf });
    assert.equal(put.ok, true, 'presigned upload must succeed');

    const quarantined = await storage.readObject({ storageKey: quarantineKey });
    assert.equal(quarantined.contentLength, pdf.length);
    const cleanScan = await scanner.scanStream(quarantined.body);
    assert.equal(cleanScan.result, 'clean');
    assert.equal(cleanScan.byteSize, pdf.length);
    assert.match(cleanScan.sha256Hex, /^[0-9a-f]{64}$/);

    blobKey = quarantineKey.replace('/quarantine', '/blob');
    await storage.promoteObject({ sourceKey: quarantineKey, destinationKey: blobKey, sourceETag: quarantined.eTag });
    await storage.deleteObject({ storageKey: quarantineKey });
    quarantineKey = null;
    const download = await storage.createDownloadUrl({ attachmentId });
    const response = await fetch(download.url);
    assert.equal(response.ok, true);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), pdf);

    const dollar = String.fromCharCode(36);
    const eicar = Buffer.from('X5O!P%@AP[4\\\\PZX54(P^)7CC)7}' + dollar + 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE!' + dollar + 'H+H*', 'ascii');
    const infected = await scanner.scanStream(Readable.from([eicar]));
    assert.equal(infected.result, 'infected', 'ClamAV must detect the standard EICAR test signature');

    const unavailable = createAttachmentScannerFromEnv({
      KEY_ATTACHMENT_CLAMAV_HOST: '127.0.0.1', KEY_ATTACHMENT_CLAMAV_PORT: '1', KEY_ATTACHMENT_CLAMAV_TIMEOUT_MS: '1000'
    }, { storageEnabled: true });
    await assert.rejects(unavailable.scanStream(Readable.from([pdf])), error => error.message === 'clamav_unavailable');
  } finally {
    if (storageRuntime?.storage && blobKey) await storageRuntime.storage.deleteObject({ storageKey: blobKey }).catch(() => {});
    if (storageRuntime?.storage && quarantineKey) await storageRuntime.storage.deleteObject({ storageKey: quarantineKey }).catch(() => {});
    await storageRuntime?.close?.();
    if (bucketCreated) await client.send(new DeleteBucketCommand({ Bucket: bucket })).catch(() => {});
    client.destroy();
  }
});
