import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const serverSource = await readFile(new URL('../src/server.mjs', import.meta.url), 'utf8');

test('live ingress server wires the hardened createLeadRepository implementation', () => {
  assert.match(serverSource, /import\s*\{\s*createLeadRepository\s*\}\s*from\s*['"]\.\/repository\.mjs['"]/);
  assert.match(serverSource, /const\s+repository\s*=\s*createLeadRepository\(pool\)\s*;/);
  assert.doesNotMatch(serverSource, /const\s+repository\s*=\s*\{\s*async\s+acceptLead\s*\(/);
});

const httpServerSource = await readFile(new URL('../src/http-server.mjs', import.meta.url), 'utf8');

test('protected CRM routes remain unmounted until identity, D-04 and D-05 release gates close', () => {
  // Change this guard only in the same reviewed change that closes the required
  // identity/session, request-integrity, action-policy and actual-HTTP acceptance gates.
  assert.doesNotMatch(serverSource, /crm-http\.mjs|createCrmHttpHandler|createAuthenticatedCrmHttpHandler|crmHandler/);
  assert.match(httpServerSource, /if \(!crmHandler\) return send\(404, \{ error: 'not_found' \}\)/);
});

test('employee login and mutation-integrity handlers remain unmounted until all auth gates close', () => {
  // The handler/service modules are independently tested, but no runtime route is
  // allowed until production Argon2 parameters, shared limiter config, MFA,
  // session lifetimes, trusted proxy/client identity, allowed Origins and D-05
  // action/resource policy have been approved and actual HTTP tests pass.
  assert.doesNotMatch(serverSource, /employeeLoginHandler|createEmployeeLoginRuntime|employee-login-runtime\.mjs|employee-login-http\.mjs|createEmployeeLoginHttpHandler|employee-login-service\.mjs|createEmployeeLoginService|login-rate-limiter\.mjs|createPostgresLoginRateLimiter|session-mutation-integrity\.mjs|createSessionMutationVerifier/);
  assert.match(httpServerSource, /if \(!employeeLoginHandler\) return send\(404, \{ error: 'not_found' \}\)/);
});
