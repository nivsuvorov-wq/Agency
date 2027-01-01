import { createS3CompatibleAttachmentStorage } from './s3-compatible-attachment-storage.mjs';

function readBoolean(value, name) {
  if (value === 'true') return true;
  if (value === 'false' || value == null || value === '') return false;
  throw new TypeError('invalid_' + name);
}

function required(value, name) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(name + '_required');
  return value.trim();
}

/**
 * Build the private attachment store from server-only environment variables.
 * No storage client is created unless explicitly enabled. Partial or unsafe
 * configuration fails startup rather than silently falling back to local/public storage.
 */
function readCorsOrigins(value) {
  const raw = required(value, 'attachment_s3_cors_origins');
  const origins = raw.split(',').map(origin => origin.trim()).filter(Boolean);
  if (!origins.length || origins.length > 10 || new Set(origins).size !== origins.length) {
    throw new TypeError('invalid_attachment_s3_cors_origins');
  }
  for (const origin of origins) {
    let parsed;
    try { parsed = new URL(origin); } catch { throw new TypeError('invalid_attachment_s3_cors_origin'); }
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== origin || parsed.username || parsed.password || origin === '*') {
      throw new TypeError('invalid_attachment_s3_cors_origin');
    }
  }
  return origins;
}
export async function createAttachmentStorageFromEnv(env = process.env) {
  const enabled = readBoolean(env.KEY_ATTACHMENT_S3_ENABLED, 'attachment_s3_enabled');
  if (!enabled) return createS3CompatibleAttachmentStorage({ enabled: false });

  const bucket = required(env.KEY_ATTACHMENT_S3_BUCKET, 'attachment_s3_bucket');
  const region = required(env.KEY_ATTACHMENT_S3_REGION, 'attachment_s3_region');
  const endpoint = env.KEY_ATTACHMENT_S3_ENDPOINT?.trim() || undefined;
  const accessKeyId = env.KEY_ATTACHMENT_S3_ACCESS_KEY_ID?.trim() || undefined;
  const secretAccessKey = env.KEY_ATTACHMENT_S3_SECRET_ACCESS_KEY?.trim() || undefined;
  const sessionToken = env.KEY_ATTACHMENT_S3_SESSION_TOKEN?.trim() || undefined;
  const forcePathStyle = readBoolean(env.KEY_ATTACHMENT_S3_FORCE_PATH_STYLE ?? 'true', 'attachment_s3_force_path_style');
  const corsOrigins = readCorsOrigins(env.KEY_ATTACHMENT_S3_CORS_ORIGINS);

  if (Boolean(accessKeyId) !== Boolean(secretAccessKey)) {
    throw new TypeError('attachment_s3_access_key_pair_required');
  }
  if (sessionToken && !accessKeyId) throw new TypeError('attachment_s3_session_token_requires_static_credentials');
  if (endpoint) {
    let parsed;
    try { parsed = new URL(endpoint); } catch { throw new TypeError('invalid_attachment_s3_endpoint'); }
    const localHttp = parsed.protocol === 'http:' && ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname);
    if (parsed.protocol !== 'https:' && !(env.NODE_ENV !== 'production' && localHttp)) {
      throw new TypeError('attachment_s3_endpoint_tls_required');
    }
    if (parsed.username || parsed.password || parsed.search || parsed.hash) {
      throw new TypeError('invalid_attachment_s3_endpoint');
    }
  }

  const [{ S3Client, PutBucketCorsCommand, PutObjectCommand, GetObjectCommand, HeadObjectCommand, CopyObjectCommand, DeleteObjectCommand }, { getSignedUrl }] = await Promise.all([
    import('@aws-sdk/client-s3'),
    import('@aws-sdk/s3-request-presigner')
  ]);
  const client = new S3Client({
    region,
    ...(endpoint ? { endpoint } : {}),
    forcePathStyle,
    ...(accessKeyId ? { credentials: { accessKeyId, secretAccessKey, ...(sessionToken ? { sessionToken } : {}) } } : {})
  });
  try {
    await client.send(new PutBucketCorsCommand({
      Bucket: bucket,
      CORSConfiguration: { CORSRules: [{ AllowedOrigins: corsOrigins, AllowedMethods: ['PUT', 'GET', 'HEAD'], AllowedHeaders: ['*'], ExposeHeaders: ['ETag'], MaxAgeSeconds: 300 }] }
    }));
  } catch (error) {
    client.destroy();
    throw error;
  }
  const storage = createS3CompatibleAttachmentStorage({
    enabled: true,
    client,
    bucket,
    commands: { PutObjectCommand, GetObjectCommand, HeadObjectCommand, CopyObjectCommand, DeleteObjectCommand },
    getSignedUrl
  });
  return Object.freeze({
    storage,
    async close() { await client.destroy(); }
  });
}
