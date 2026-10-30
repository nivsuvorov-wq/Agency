import test from 'node:test';
import assert from 'node:assert/strict';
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
