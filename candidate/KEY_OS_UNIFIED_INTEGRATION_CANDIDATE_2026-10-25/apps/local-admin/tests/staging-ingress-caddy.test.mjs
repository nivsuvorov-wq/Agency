import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const caddyfile = await readFile(new URL('../deploy/staging/Caddyfile', import.meta.url), 'utf8');

test('staging Caddy listens and proxies only over loopback', () => {
  assert.match(caddyfile, /http:\/\/:8080\s*\{/);
  assert.match(caddyfile, /^\s*bind\s+127\.0\.0\.1\s*$/m, 'host-agnostic tunnel routing must remain loopback-bound');
  assert.match(caddyfile, /reverse_proxy\s+127\.0\.0\.1:4173\s*\{/);
  assert.doesNotMatch(caddyfile, /(?:0\.0\.0\.0|\[::\]|trusted_proxies)/i);
});

test('staging Caddy rejects requests without Cloudflare client identity', () => {
  assert.match(caddyfile, /@missing_client_ip\s+not\s+header\s+CF-Connecting-IP\s+\*/);
  assert.match(caddyfile, /respond\s+@missing_client_ip\s+403/);
});

test('staging Caddy replaces rather than trusts or appends client X-Forwarded-For', () => {
  const replace = caddyfile.indexOf('header_up X-Forwarded-For {http.request.header.CF-Connecting-IP}');
  assert.ok(replace >= 0, 'must replace inbound X-Forwarded-For with the Cloudflare client identity');
  assert.equal((caddyfile.match(/header_up X-Forwarded-For/g) || []).length, 1, 'exactly one XFF assignment is allowed');
  assert.match(caddyfile, /header_up -CF-Connecting-IP/);
  assert.match(caddyfile, /header_up -X-Real-IP/);
  assert.match(caddyfile, /header_up -X-Forwarded-Proto/);
  assert.match(caddyfile, /header_up -X-Forwarded-Host/);
  assert.match(caddyfile, /header_up -Forwarded/);
  assert.match(caddyfile, /header_up -True-Client-IP/);
  assert.match(caddyfile, /header_up -X-Client-IP/);
});
