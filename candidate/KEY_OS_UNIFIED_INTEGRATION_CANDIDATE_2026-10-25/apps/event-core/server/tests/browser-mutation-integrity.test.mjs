import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrowserMutationVerifier, hashCsrfToken } from '../src/browser-mutation-integrity.mjs';

const sessionIdHash = 'a'.repeat(64);
const csrfToken = 'a-long-random-test-csrf-token-value-123456';
const origin = 'https://crm.example.test';

function request(overrides = {}) {
  return { headers: {
    origin,
    'content-type': 'application/json; charset=utf-8',
    'x-csrf-token': csrfToken,
    ...overrides
  } };
}

test('valid exact Origin, JSON content type and session-bound CSRF hash pass', async () => {
  const verifier = createBrowserMutationVerifier({
    allowedOrigins: [origin],
    loadCsrfTokenHash: async (hash) => {
      assert.equal(hash, sessionIdHash);
      return hashCsrfToken(csrfToken);
    }
  });
  assert.equal(await verifier(request(), { active: true, sessionIdHash }), true);
});

test('missing, null, malformed, hostile and lookalike Origins fail closed', async () => {
  const verifier = createBrowserMutationVerifier({
    allowedOrigins: [origin],
    loadCsrfTokenHash: async () => hashCsrfToken(csrfToken)
  });
  for (const headers of [
    { origin: undefined },
    { origin: 'null' },
    { origin: 'https://crm.example.test.attacker.invalid' },
    { origin: 'https://crm.example.test/path' },
    { origin: 'not-an-origin' }
  ]) assert.equal(await verifier(request(headers), { active: true, sessionIdHash }), false);
});

test('missing, wrong-session and malformed CSRF values fail closed', async () => {
  const verifier = createBrowserMutationVerifier({
    allowedOrigins: [origin],
    loadCsrfTokenHash: async () => hashCsrfToken('another-session-csrf-token-value-123456')
  });
  assert.equal(await verifier(request(), { active: true, sessionIdHash }), false);
  assert.equal(await verifier(request({ 'x-csrf-token': undefined }), { active: true, sessionIdHash }), false);
  assert.equal(await verifier(request({ 'x-csrf-token': 'short' }), { active: true, sessionIdHash }), false);
});

test('non-JSON content types and inactive/malformed principals fail closed', async () => {
  const verifier = createBrowserMutationVerifier({
    allowedOrigins: [origin],
    loadCsrfTokenHash: async () => hashCsrfToken(csrfToken)
  });
  assert.equal(await verifier(request({ 'content-type': 'text/plain' }), { active: true, sessionIdHash }), false);
  assert.equal(await verifier(request(), { active: false, sessionIdHash }), false);
  assert.equal(await verifier(request(), { active: true, sessionIdHash: 'raw-token' }), false);
});

test('CSRF session-store outage is distinguishable as 503', async () => {
  const verifier = createBrowserMutationVerifier({
    allowedOrigins: [origin],
    loadCsrfTokenHash: async () => { throw new Error('database secret'); }
  });
  await assert.rejects(verifier(request(), { active: true, sessionIdHash }), (error) => {
    assert.equal(error.status, 503);
    assert.equal(error.message, 'request_integrity_service_unavailable');
    return true;
  });
});

test('origin allowlist configuration rejects non-origin and duplicate values', () => {
  assert.throws(() => createBrowserMutationVerifier({
    allowedOrigins: ['https://crm.example.test/path'],
    loadCsrfTokenHash: async () => null
  }), /valid_origin_allowlist_and_csrf_store_required/);
  assert.throws(() => createBrowserMutationVerifier({
    allowedOrigins: ['http://crm.example.test'],
    loadCsrfTokenHash: async () => null
  }), /valid_origin_allowlist_and_csrf_store_required/);
  assert.throws(() => createBrowserMutationVerifier({
    allowedOrigins: [origin, origin],
    loadCsrfTokenHash: async () => null
  }), /valid_origin_allowlist_and_csrf_store_required/);
});
