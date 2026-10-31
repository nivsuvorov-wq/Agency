import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { assertSafeVoiceProxyBinding } from '../src/runtime-safety.mjs';

test('trusted proxy identity is permitted only on loopback bindings', () => {
  for (const host of ['127.0.0.1', 'localhost', '::1', ' LOCALHOST ']) {
    assert.equal(assertSafeVoiceProxyBinding(host, true), true);
  }
});

test('trusted proxy identity fails closed on wildcard, private and public interfaces', () => {
  for (const host of ['0.0.0.0', '::', '192.168.1.10', '10.0.0.5', '203.0.113.10', '']) {
    assert.throws(
      () => assertSafeVoiceProxyBinding(host, true),
      error => error.code === 'KEY_VOICE_PROXY_AUTH_BIND_UNSAFE'
    );
  }
});

test('non-proxy service-token mode does not depend on the bind address', () => {
  for (const host of ['127.0.0.1', '0.0.0.0', '::']) {
    assert.equal(assertSafeVoiceProxyBinding(host, false), true);
  }
});

test('server applies the loopback guard to the actual bind address before opening the database pool', async () => {
  const source = await readFile(new URL('../src/server.mjs', import.meta.url), 'utf8');
  assert.match(source, /const host = process\.env\.HOST \|\| '127\.0\.0\.1'/);
  assert.match(source, /assertSafeVoiceProxyBinding\(host, process\.env\.VOICE_TRUST_PROXY_AUTH === 'true'\)/);
  assert.match(source, /server\.listen\(port, host,/);
  assert.ok(source.indexOf('assertSafeVoiceProxyBinding(host') < source.indexOf('new Pool('));
});
