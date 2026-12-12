import { createClamAvScanner } from './clamav-scanner.mjs';

function required(value, name) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(name + '_required');
  return value.trim();
}

function boundedInteger(value, name, fallback, max) {
  if (value == null || value === '') return fallback;
  if (!/^[0-9]+$/.test(String(value))) throw new TypeError('invalid_' + name);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > max) throw new TypeError('invalid_' + name);
  return parsed;
}

/**
 * The scanner is required whenever private attachment storage is enabled.
 * It is never silently replaced by a no-op scanner.
 */
export function createAttachmentScannerFromEnv(env = process.env, { storageEnabled = false } = {}) {
  if (storageEnabled !== true) return null;
  const host = required(env.KEY_ATTACHMENT_CLAMAV_HOST, 'attachment_clamav_host');
  const port = boundedInteger(env.KEY_ATTACHMENT_CLAMAV_PORT, 'attachment_clamav_port', 3310, 65535);
  const timeoutMs = boundedInteger(env.KEY_ATTACHMENT_CLAMAV_TIMEOUT_MS, 'attachment_clamav_timeout_ms', 120000, 120000);
  return createClamAvScanner({ host, port, timeoutMs, maxConcurrentScans: 1 });
}
