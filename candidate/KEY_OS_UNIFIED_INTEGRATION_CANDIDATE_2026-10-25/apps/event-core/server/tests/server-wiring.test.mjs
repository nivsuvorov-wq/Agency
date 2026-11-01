import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const serverSource = await readFile(new URL('../src/server.mjs', import.meta.url), 'utf8');

test('live ingress server wires the hardened createLeadRepository implementation', () => {
  assert.match(serverSource, /import\s*\{\s*createLeadRepository\s*\}\s*from\s*['"]\.\/repository\.mjs['"]/);
  assert.match(serverSource, /const\s+repository\s*=\s*createLeadRepository\(pool\)\s*;/);
  assert.doesNotMatch(serverSource, /crm-http\.mjs|createCrmHttpHandler|createAuthenticatedCrmHttpHandler|crmHandler/);
});

const httpServerSource = await readFile(new URL('../src/http-server.mjs', import.meta.url), 'utf8');

test('protected CRM routes remain unmounted until identity, D-04 and D-05 release gates close', () => {
  // Change this guard only in the same reviewed change that closes the required
  // identity/session, request-integrity, action-policy and actual-HTTP acceptance gates.
  assert.doesNotMatch(serverSource, /crm-http\.mjs|createCrmHttpHandler|createAuthenticatedCrmHttpHandler|crmHandler/);
  assert.match(httpServerSource, /if \(!crmHandler\) return send\(404, \{ error: 'not_found' \}\)/);
});
