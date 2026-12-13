import { createHash } from 'node:crypto';

const MAX_BYTES = 20 * 1024 * 1024;
const PREFIX = 'key-os/private/bank-statements/tochka/';
const disabledError = () => Object.assign(new Error('tochka_statement_archive_storage_disabled'), {
  code: 'TOCHKA_STATEMENT_ARCHIVE_DISABLED',
  status: 503
});
const required = (value, name, max = 256) => {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw new TypeError(name + '_required');
  }
  return value.trim();
};
const digest = value => createHash('sha256').update(value).digest('hex');
const objectKey = ({ accountId, statementId }) =>
  PREFIX + digest(accountId) + '/' + digest(statementId) + '.json';
const assertKey = key => {
  if (typeof key !== 'string' || !/^key-os\/private\/bank-statements\/tochka\/[a-f0-9]{64}\/[a-f0-9]{64}\.json$/.test(key)) {
    throw new TypeError('invalid_statement_archive_key');
  }
  return key;
};

/**
 * Private, write-once statement artifact storage.
 * The deployment injects an S3-compatible SDK; no credentials or provider
 * clients are created here. Bucket policy must deny public access and object
 * deletion/overwrite to the application principal. Conditional PutObject is
 * an additional overwrite guard, not a substitute for bucket IAM/Object Lock.
 *
 * Only raw statement JSON bytes are accepted. No presigned URL, delete, list,
 * payment operation, database write or finance-movement mutation is exposed.
 */
export function createTochkaStatementArchiveStorage({
  client,
  bucket,
  commands,
  enabled = false
} = {}) {
  if (enabled !== true) {
    return Object.freeze({
      enabled: false,
      putStatementArtifact: async () => { throw disabledError(); },
      headStatementArtifact: async () => { throw disabledError(); },
      readStatementArtifact: async () => { throw disabledError(); }
    });
  }
  const bucketName = required(bucket, 'statement_archive_bucket');
  if (!client || typeof client.send !== 'function' ||
      !commands?.PutObjectCommand || !commands?.HeadObjectCommand || !commands?.GetObjectCommand) {
    throw new TypeError('statement_archive_s3_sdk_contract_required');
  }

  return Object.freeze({
    enabled: true,
    async putStatementArtifact({ accountId, statementId, body, contentType = 'application/json' } = {}) {
      const account = required(accountId, 'statement_account_id', 128);
      const statement = required(statementId, 'statement_id', 200);
      if (contentType !== 'application/json') throw new TypeError('statement_archive_json_only');
      if (!(Buffer.isBuffer(body) || body instanceof Uint8Array) || body.byteLength < 1 || body.byteLength > MAX_BYTES) {
        throw new TypeError('invalid_statement_archive_body');
      }
      const bytes = Buffer.from(body);
      const jsonText = bytes.toString('utf8');
      if (!Buffer.from(jsonText, 'utf8').equals(bytes)) throw new TypeError('statement_archive_invalid_utf8');
      try { JSON.parse(jsonText); } catch { throw new TypeError('statement_archive_invalid_json'); }
      const sha256 = digest(bytes);
      const key = objectKey({ accountId: account, statementId: statement });
      let result;
      try {
        result = await client.send(new commands.PutObjectCommand({
          Bucket: bucketName,
          Key: key,
          Body: bytes,
          ContentType: 'application/json',
          ContentLength: bytes.byteLength,
          ServerSideEncryption: 'AES256',
          IfNoneMatch: '*',
          Metadata: {
            provider: 'tochka',
            account_sha256: digest(account),
            statement_sha256: digest(statement),
            content_sha256: sha256
          }
        }));
      } catch (error) {
        const preconditionConflict = error?.name === 'PreconditionFailed' ||
          error?.name === 'PreconditionFailedException' ||
          error?.code === 'PreconditionFailed' ||
          error?.code === 'PreconditionFailedException' ||
          error?.$metadata?.httpStatusCode === 412;
        if (!preconditionConflict) throw error;
        let existing;
        try {
          existing = await client.send(new commands.HeadObjectCommand({ Bucket: bucketName, Key: key }));
        } catch {
          throw Object.assign(new Error('tochka_statement_archive_identity_conflict'), {
            code: 'TOCHKA_STATEMENT_ARCHIVE_IDENTITY_CONFLICT',
            status: 409
          });
        }
        if (existing?.Metadata?.content_sha256 !== sha256) {
          throw Object.assign(new Error('tochka_statement_archive_identity_conflict'), {
            code: 'TOCHKA_STATEMENT_ARCHIVE_IDENTITY_CONFLICT',
            status: 409
          });
        }
        return Object.freeze({
          storageKey: key,
          contentSha256: sha256,
          contentLength: bytes.byteLength,
          etag: existing?.ETag || null,
          immutableWriteRequested: true,
          alreadyExists: true
        });
      }
      return Object.freeze({
        storageKey: key,
        contentSha256: sha256,
        contentLength: bytes.byteLength,
        etag: result?.ETag || null,
        immutableWriteRequested: true,
        alreadyExists: false
      });
    },
    async headStatementArtifact({ storageKey } = {}) {
      const key = assertKey(storageKey);
      const result = await client.send(new commands.HeadObjectCommand({ Bucket: bucketName, Key: key }));
      return Object.freeze({
        contentLength: Number(result?.ContentLength),
        contentType: result?.ContentType || null,
        contentSha256: result?.Metadata?.content_sha256 || null,
        etag: result?.ETag || null,
        serverSideEncryption: result?.ServerSideEncryption || null
      });
    },
    async readStatementArtifact({ storageKey } = {}) {
      const key = assertKey(storageKey);
      const result = await client.send(new commands.GetObjectCommand({ Bucket: bucketName, Key: key }));
      if (!result?.Body || typeof result.Body[Symbol.asyncIterator] !== 'function') {
        throw new Error('statement_archive_stream_unavailable');
      }
      return Object.freeze({
        body: result.Body,
        contentLength: Number(result.ContentLength),
        contentSha256: result.Metadata?.content_sha256 || null,
        contentType: result.ContentType || null
      });
    }
  });
}
