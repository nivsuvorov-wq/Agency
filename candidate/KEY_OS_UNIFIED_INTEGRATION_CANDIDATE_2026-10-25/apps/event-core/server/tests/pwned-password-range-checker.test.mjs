import test from 'node:test';
import assert from 'node:assert/strict';
import { createPwnedPasswordRangeChecker } from '../src/pwned-password-range-checker.mjs';

const password = 'password';
const suffix = '1E4C9B93F3F0682250B6CF8331B7EE68FD8';
const fetchOk = async (_url, options) => {
  assert.equal(options.method, 'GET');
  assert.equal(options.redirect, 'error');
  assert.equal(options.headers['add-padding'], 'true');
  return { status: 200, text: async () => suffix + ':100\n' };
};

test('range checker sends only the five-character SHA-1 prefix and detects a compromised password', async () => {
  const calls = [];
  const checker = createPwnedPasswordRangeChecker({
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return fetchOk(url, options);
    }
  });
  assert.equal(await checker(password), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.pwnedpasswords.com/range/5BAA6');
  assert.equal(calls[0].options.body, undefined);
});

test('range checker accepts a well-formed range with no matching suffix', async () => {
  const checker = createPwnedPasswordRangeChecker({
    fetchImpl: async () => ({ status: 200, text: async () => '00000000000000000000000000000000000:1\n' })
  });
  assert.equal(await checker(password), false);
});

test('range checker fails closed on HTTP, network and malformed response errors', async () => {
  const httpFailure = createPwnedPasswordRangeChecker({ fetchImpl: async () => ({ status: 503, text: async () => '' }) });
  const networkFailure = createPwnedPasswordRangeChecker({ fetchImpl: async () => { throw new Error('offline'); } });
  const malformed = createPwnedPasswordRangeChecker({ fetchImpl: async () => ({ status: 200, text: async () => 'not-a-valid-range-line' }) });
  await assert.rejects(httpFailure(password), /password_range_service_unavailable/);
  await assert.rejects(networkFailure(password), /offline/);
  await assert.rejects(malformed(password), /invalid_password_range_response/);
});

test('range checker rejects invalid input and unsafe timeout settings', async () => {
  const checker = createPwnedPasswordRangeChecker({ fetchImpl: async () => ({ status: 200, text: async () => '' }) });
  await assert.rejects(checker(''), /invalid_password_for_range_check/);
  assert.throws(() => createPwnedPasswordRangeChecker({ fetchImpl: async () => {}, timeoutMs: 1 }), /invalid_password_range_timeout/);
});
