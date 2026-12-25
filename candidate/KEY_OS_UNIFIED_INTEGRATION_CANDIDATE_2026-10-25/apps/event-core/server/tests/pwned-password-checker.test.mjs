import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createPwnedPasswordChecker } from '../src/pwned-password-checker.mjs';

function response(status, body) {
  const bytes = new TextEncoder().encode(body);
  return {
    status,
    headers: new Headers({ 'content-length': String(bytes.byteLength) }),
    body: new ReadableStream({
      start(controller) { controller.enqueue(bytes); controller.close(); }
    })
  };
}

test('Pwned Passwords checker sends only a five-character SHA-1 prefix with padding', async () => {
  const password = 'correct horse battery staple';
  const digest = createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase();
  let request;
  const checker = createPwnedPasswordChecker({
    fetchImpl: async (url, options) => {
      request = { url, options };
      return response(200, digest.slice(5) + ':3\r\n' + 'A'.repeat(35) + ':0\r\n');
    }
  });
  assert.equal(await checker(password), true);
  assert.equal(request.url, 'https://api.pwnedpasswords.com/range/' + digest.slice(0, 5));
  assert.equal(request.url.includes(password), false);
  assert.equal(request.options.redirect, 'error');
  assert.equal(request.options.headers['Add-Padding'], 'true');
  assert.equal(request.options.headers['User-Agent'], 'KEY-OS-Agent-Provisioning/0.1');
});

test('unknown password is accepted when its full suffix is absent', async () => {
  const checker = createPwnedPasswordChecker({
    fetchImpl: async () => response(200, 'A'.repeat(35) + ':4\r\n' + 'B'.repeat(35) + ':2\r\n')
  });
  assert.equal(await checker('a unique generated passphrase'), false);
});

test('zero-count padded rows do not mark a password as compromised', async () => {
  const password = 'zero count padded row test';
  const digest = createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase();
  const checker = createPwnedPasswordChecker({
    fetchImpl: async () => response(200, digest.slice(5) + ':0\r\n')
  });
  assert.equal(await checker(password), false);
});

test('checker fails closed on service errors and malformed responses', async () => {
  const unavailable = createPwnedPasswordChecker({ fetchImpl: async () => response(503, '') });
  const malformed = createPwnedPasswordChecker({ fetchImpl: async () => response(200, 'not-a-hash-row') });
  await assert.rejects(unavailable('a sufficiently long password'), /pwned_password_service_unavailable/);
  await assert.rejects(malformed('a sufficiently long password'), /pwned_password_response_malformed/);
});

test('oversized response is rejected before the full stream is consumed', async () => {
  let cancelled = false;
  let emitted = false;
  const oversized = createPwnedPasswordChecker({
    fetchImpl: async () => ({
      status: 200,
      headers: new Headers(),
      body: new ReadableStream({
        pull(controller) {
          if (emitted) return;
          emitted = true;
          controller.enqueue(new Uint8Array(512 * 1024 + 1));
        },
        cancel() { cancelled = true; }
      })
    })
  });
  await assert.rejects(oversized('a sufficiently long password'), /pwned_password_response_invalid/);
  assert.equal(cancelled, true);
});

test('checker validates configuration and input', async () => {
  assert.throws(() => createPwnedPasswordChecker({ timeoutMs: 50 }), /invalid_pwned_password_timeout/);
  const checker = createPwnedPasswordChecker({ fetchImpl: async () => response(200, 'A'.repeat(35) + ':1') });
  await assert.rejects(checker(''), /invalid_password_for_compromise_check/);
  await assert.rejects(checker('x'.repeat(1025)), /invalid_password_for_compromise_check/);
});
