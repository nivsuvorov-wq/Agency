import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createSessionMutationVerifier } from '../src/session-mutation-integrity.mjs';

const csrfToken = 'C'.repeat(43);
const csrfHash = createHash('sha256').update(csrfToken).digest('hex');
const sessionIdHash = 'a'.repeat(64);
const principal = { userId: '00000000-0000-4000-8000-000000000001', role: 'agent', active: true, sessionIdHash };
const allowedOrigin = 'https://crm.example.test';

function makeVerifier(overrides = {}) {
  const calls = [];
  const sessionStore = {
    async loadCsrfTokenHash(hash) {
      calls.push(hash);
      return csrfHash;
    },
    ...overrides.sessionStore
  };
  const verifier = createSessionMutationVerifier({
    sessionStore,
    allowedOrigins: [allowedOrigin]
  });
  return { verifier, calls };
}

const validRequest = {
  method: 'PATCH',
  headers: {
    origin: allowedOrigin,
    'content-type': 'application/json; charset=utf-8',
    'x-csrf-token': csrfToken
  }
};

test('mutation verifier requires a session store and explicit exact HTTPS origins', () => {
  assert.throws(() => createSessionMutationVerifier(), /session_store_csrf_lookup_required/);
  assert.throws(() => createSessionMutationVerifier({
    sessionStore: { loadCsrfTokenHash() {} }, allowedOrigins: []
  }), /explicit_https_origin_allowlist_required/);
  assert.throws(() => createSessionMutationVerifier({
    sessionStore: { loadCsrfTokenHash() {} }, allowedOrigins: ['https://crm.example.test/']
  }), /invalid_https_origin_allowlist/);
  assert.throws(() => createSessionMutationVerifier({
    sessionStore: { loadCsrfTokenHash() {} }, allowedOrigins: ['http://crm.example.test']
  }), /invalid_https_origin_allowlist/);
});

test('valid HTTPS Origin, JSON content type and session-bound CSRF token pass', async () => {
  const { verifier, calls } = makeVerifier();
  assert.equal(await verifier(validRequest, principal), true);
  assert.deepEqual(calls, [sessionIdHash]);
});

test('absent, null, malformed, hostile and lookalike origins are denied before session lookup', async () => {
  const invalidOrigins = [undefined, 'null', 'not-a-url', 'https://evil.example.test', 'https://crm.example.test.evil'];
  for (const origin of invalidOrigins) {
    const { verifier, calls } = makeVerifier();
    const headers = { ...validRequest.headers };
    if (origin === undefined) delete headers.origin;
    else headers.origin = origin;
    assert.equal(await verifier({ ...validRequest, headers }, principal), false);
    assert.equal(calls.length, 0);
  }
});

test('non-JSON mutations and non-mutation methods are denied before session lookup', async () => {
  for (const contentType of ['text/plain', 'application/jsonp', '']) {
    const { verifier, calls } = makeVerifier();
    assert.equal(await verifier({
      ...validRequest,
      headers: { ...validRequest.headers, 'content-type': contentType }
    }, principal), false);
    assert.equal(calls.length, 0);
  }
  const { verifier, calls } = makeVerifier();
  assert.equal(await verifier({ ...validRequest, method: 'GET' }, principal), false);
  assert.equal(calls.length, 0);
});

test('missing, malformed, wrong-session and invalid CSRF tokens are denied', async () => {
  const { verifier, calls } = makeVerifier();
  assert.equal(await verifier({
    ...validRequest, headers: { ...validRequest.headers, 'x-csrf-token': 'bad' }
  }, principal), false);
  assert.equal(calls.length, 0);
  assert.equal(await verifier(validRequest, { ...principal, sessionIdHash: 'bad' }), false);
  assert.equal(calls.length, 0);

  const wrongToken = { ...validRequest, headers: { ...validRequest.headers, 'x-csrf-token': 'D'.repeat(43) } };
  assert.equal(await verifier(wrongToken, principal), false);
  assert.equal(calls.length, 1);

  const wrongSession = makeVerifier({
    sessionStore: { async loadCsrfTokenHash() { return 'b'.repeat(64); } }
  });
  assert.equal(await wrongSession.verifier(validRequest, {
    ...principal, sessionIdHash: 'c'.repeat(64)
  }), false);
});

test('missing or revoked server-side CSRF state denies the request', async () => {
  const { verifier } = makeVerifier({ sessionStore: { async loadCsrfTokenHash() { return null; } } });
  assert.equal(await verifier(validRequest, principal), false);
});

test('session store outage fails closed with 503', async () => {
  const { verifier } = makeVerifier({
    sessionStore: { async loadCsrfTokenHash() { throw new Error('database detail'); } }
  });
  await assert.rejects(verifier(validRequest, principal), error => error?.status === 503);
});
