import { createAttachmentStorageFromEnv } from './attachment-storage-runtime.mjs';
import { createAttachmentScannerFromEnv } from './attachment-scanner-runtime.mjs';

/**
 * Resolve the complete private attachment service as one fail-closed unit.
 * Invalid enablement values must not silently disable storage at server startup.
 */
export async function createAttachmentRuntimeFromEnv(env = process.env) {
  const configured = await createAttachmentStorageFromEnv(env);
  const storage = configured.storage ?? configured;
  if (storage.enabled !== true) return null;

  const scanner = createAttachmentScannerFromEnv(env, { storageEnabled: true });
  return Object.freeze({ storage, scanner });
}
