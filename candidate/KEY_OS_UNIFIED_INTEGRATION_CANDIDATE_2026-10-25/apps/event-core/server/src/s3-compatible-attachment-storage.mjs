/**
 * S3-compatible private object storage adapter.
 *
 * The AWS SDK is injected by the deployment composition root so this module
 * does not bind KEY OS to one vendor or pull credentials into browser code.
 * The caller must supply SDK command constructors and getSignedUrl from a
 * compatible SDK. Bucket access must remain private.
 */
const MAX_TTL_SECONDS = 300;
const KEY_PREFIX = 'key-os/private/attachments/';

function required(value, name) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(name + '_required');
  return value.trim();
}

function safeObjectKey(id, suffix = 'blob') {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new TypeError('invalid_attachment_id');
  }
  if (!['blob','quarantine'].includes(suffix)) throw new TypeError('invalid_storage_object_suffix');
  return KEY_PREFIX + id + '/' + suffix;
}

function assertStorageKey(storageKey) {
  const pattern = /^key-os\/private\/attachments\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/(?:blob|quarantine)$/i;
  if (typeof storageKey !== 'string' || !pattern.test(storageKey)) {
    throw new TypeError('invalid_storage_key');
  }
  return storageKey;
}

export function createS3CompatibleAttachmentStorage({
  client, bucket, commands, getSignedUrl, enabled = false
} = {}) {
  if (enabled !== true) {
    return Object.freeze({
      enabled: false,
      createUploadUrl: async () => { throw new Error('attachment_storage_disabled'); },
      createDownloadUrl: async () => { throw new Error('attachment_storage_disabled'); },
      headObject: async () => { throw new Error('attachment_storage_disabled'); },
      readObject: async () => { throw new Error('attachment_storage_disabled'); },
      promoteObject: async () => { throw new Error('attachment_storage_disabled'); },
      deleteObject: async () => { throw new Error('attachment_storage_disabled'); }
    });
  }
  const bucketName = required(bucket, 'attachment_bucket');
  if (!client || typeof client.send !== 'function' ||
      !commands?.PutObjectCommand || !commands?.GetObjectCommand ||
      !commands?.HeadObjectCommand || !commands?.CopyObjectCommand || !commands?.DeleteObjectCommand ||
      typeof getSignedUrl !== 'function') {
    throw new TypeError('s3_compatible_sdk_contract_required');
  }

  async function signed(command, key, expiresIn, extra = {}) {
    if (!Number.isInteger(expiresIn) || expiresIn < 30 || expiresIn > MAX_TTL_SECONDS) {
      throw new TypeError('invalid_signed_url_ttl');
    }
    return getSignedUrl(client, new command({ Bucket: bucketName, Key: key, ...extra }), { expiresIn });
  }

  return Object.freeze({
    enabled: true,
    async createUploadUrl({ attachmentId, contentType, contentLength, expiresIn = 120 } = {}) {
      if (typeof contentType !== 'string' || !/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(contentType)) {
        throw new TypeError('invalid_content_type');
      }
      if (!Number.isSafeInteger(contentLength) || contentLength < 1 || contentLength > 52428800) {
        throw new TypeError('invalid_content_length');
      }
      const key = safeObjectKey(attachmentId, 'quarantine');
      const url = await signed(commands.PutObjectCommand, key, expiresIn, {
        ContentType: contentType,
        ContentLength: contentLength,
        ServerSideEncryption: 'AES256'
      });
      return Object.freeze({ url, storageKey: key, expiresIn, headers: Object.freeze({ 'content-type': contentType, 'x-amz-server-side-encryption': 'AES256' }) });
    },
    async createDownloadUrl({ attachmentId, expiresIn = 120 } = {}) {
      const key = safeObjectKey(attachmentId);
      const url = await signed(commands.GetObjectCommand, key, expiresIn);
      return Object.freeze({ url, expiresIn });
    },
    async headObject({ storageKey } = {}) {
      const key = assertStorageKey(storageKey);
      return client.send(new commands.HeadObjectCommand({ Bucket: bucketName, Key: key }));
    },
    async readObject({ storageKey } = {}) {
      const key = assertStorageKey(storageKey);
      if (!key.endsWith('/quarantine')) throw new TypeError('attachment_scan_source_must_be_quarantined');
      const result = await client.send(new commands.GetObjectCommand({ Bucket: bucketName, Key: key }));
      if (!result?.Body || typeof result.Body[Symbol.asyncIterator] !== 'function') {
        throw new Error('attachment_storage_stream_unavailable');
      }
      return Object.freeze({ body: result.Body, contentLength: Number(result.ContentLength), eTag: result.ETag || null });
    },
    async promoteObject({ sourceKey, destinationKey, sourceETag } = {}) {
      const source = assertStorageKey(sourceKey);
      const destination = assertStorageKey(destinationKey);
      if (!source.endsWith('/quarantine') || !destination.endsWith('/blob') ||
          source.slice(0, -'/quarantine'.length) !== destination.slice(0, -'/blob'.length)) {
        throw new TypeError('invalid_attachment_promotion');
      }
      if (typeof sourceETag !== 'string' || !sourceETag.trim() || /[\r\n]/.test(sourceETag)) throw new TypeError('attachment_source_etag_required');
      const copySource = bucketName + '/' + source.split('/').map(encodeURIComponent).join('/');
      return client.send(new commands.CopyObjectCommand({
        Bucket: bucketName,
        Key: destination,
        CopySource: copySource,
        CopySourceIfMatch: sourceETag,
        ServerSideEncryption: 'AES256'
      }));
    },
    async deleteObject({ storageKey } = {}) {
      const key = assertStorageKey(storageKey);
      return client.send(new commands.DeleteObjectCommand({ Bucket: bucketName, Key: key }));
    }
  });
}
