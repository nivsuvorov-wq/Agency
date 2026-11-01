import { createHash, timingSafeEqual } from 'node:crypto';

const CSRF_TOKEN = /^[A-Za-z0-9_-]{43}$/;
const HASH = /^[a-f0-9]{64}$/;
const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function unavailable() {
  return Object.assign(new Error('mutation_integrity_service_unavailable'), { status: 503 });
}

function header(headers, name) {
  if (!headers || typeof headers !== 'object') return null;
  const direct = headers[name];
  if (typeof direct === 'string') return direct;
  const key = Object.keys(headers).find(candidate => candidate.toLowerCase() === name);
  return key && typeof headers[key] === 'string' ? headers[key] : null;
}

function validOrigin(value, allowedOrigins) {
  if (typeof value !== 'string' || value === 'null' || !allowedOrigins.has(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.origin === value && parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * D-04 browser mutation integrity: exact HTTPS Origin allowlist, JSON content type,
 * and a session-bound synchronizer token compared against its stored SHA-256 hash.
 * This verifier does not resolve identity; it requires the immutable principal created
 * by Event Core's trusted session resolver. Missing configuration denies mutations.
 */
export function createSessionMutationVerifier({ sessionStore, allowedOrigins } = {}) {
  if (!sessionStore || typeof sessionStore.loadCsrfTokenHash !== 'function') {
    throw new TypeError('session_store_csrf_lookup_required');
  }
  if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0 ||
      allowedOrigins.some(origin => typeof origin !== 'string' || !origin.trim())) {
    throw new TypeError('explicit_https_origin_allowlist_required');
  }

  const originSet = new Set(allowedOrigins);
  if (originSet.size !== allowedOrigins.length ||
      [...originSet].some(origin => {
        try {
          const parsed = new URL(origin);
          return parsed.origin !== origin || parsed.protocol !== 'https:';
        } catch { return true; }
      })) {
    throw new TypeError('invalid_https_origin_allowlist');
  }

  return async function verifyMutationRequest(request, principal) {
    const method = String(request?.method || '').toUpperCase();
    if (!MUTATION_METHODS.has(method)) return false;

    const headers = request?.headers;
    const origin = header(headers, 'origin');
    if (!validOrigin(origin, originSet)) return false;

    const contentType = header(headers, 'content-type');
    if (typeof contentType !== 'string' ||
        contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
      return false;
    }

    const csrfToken = header(headers, 'x-csrf-token');
    if (typeof csrfToken !== 'string' || !CSRF_TOKEN.test(csrfToken) ||
        typeof principal?.sessionIdHash !== 'string' || !HASH.test(principal.sessionIdHash)) {
      return false;
    }

    let storedHash;
    try {
      storedHash = await sessionStore.loadCsrfTokenHash(principal.sessionIdHash);
    } catch {
      throw unavailable();
    }
    if (typeof storedHash !== 'string' || !HASH.test(storedHash)) return false;

    const suppliedHash = createHash('sha256').update(csrfToken, 'utf8').digest();
    const expectedHash = Buffer.from(storedHash, 'hex');
    return expectedHash.length === suppliedHash.length && timingSafeEqual(expectedHash, suppliedHash);
  };
}
