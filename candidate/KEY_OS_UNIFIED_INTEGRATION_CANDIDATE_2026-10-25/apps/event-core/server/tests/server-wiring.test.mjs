import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const serverSource = await readFile(new URL('../src/server.mjs', import.meta.url), 'utf8');
const httpServerSource = await readFile(new URL('../src/http-server.mjs', import.meta.url), 'utf8');
const authConfigSource = await readFile(new URL('../src/employee-auth-config.mjs', import.meta.url), 'utf8');

test('Event Core server retains the canonical lead repository and existing ingress composition', () => {
  assert.match(serverSource, /import\s*\{\s*createLeadRepository\s*\}\s*from\s*['"]\.\/repository\.mjs['"]/);
  assert.match(serverSource, /const\s+repository\s*=\s*createLeadRepository\(pool\)\s*;/);
  assert.match(serverSource, /createIngressHandler\(\{\s*repository/);
  assert.match(serverSource, /createVoiceTranscriptionHandler/);
  assert.doesNotMatch(serverSource, /const\s+repository\s*=\s*\{\s*async\s+acceptLead\s*\(/);
});

test('first-slice auth and CRM are mounted only after explicit validated opt-in configuration', () => {
  assert.match(serverSource, /readEmployeeAuthConfig\(process\.env\)/);
  assert.match(serverSource, /if\s*\(authConfig\)/);
  assert.match(serverSource, /createEmployeeLoginRuntime\(\{/);
  assert.match(serverSource, /createFirstSliceCrmRuntime\(\{\s*pool,\s*authRuntime\s*\}\)/);
  assert.match(serverSource, /employeeLoginHandler:\s*authRuntime\?\.handleLoginRequest/);
  assert.match(serverSource, /employeeLogoutHandler:\s*authRuntime\?\.handleLogoutRequest/);
  assert.match(serverSource, /createEmployeeCredentialRuntime\(\{/);
  assert.match(serverSource, /createEmployeeCredentialPublicHttpHandler\(\{/);
  assert.match(serverSource, /createEmployeeCredentialIssueHttpHandler\(\{/);
  assert.match(serverSource, /createEmployeeProvisionHttpHandler\(\{/);
  assert.match(serverSource, /employeeProvisionHandler\s*=\s*createEmployeeProvisionHttpHandler/);
  assert.match(serverSource, /employeeProvisionHandler,/
  assert.match(serverSource, /createCredentialEmailRelay\(authConfig\.credentialEmailRelay\)/);
  assert.match(serverSource, /employeeCredentialIssueHandler:\s*credentialIssueHandler/);
  assert.match(serverSource, /employeeCredentialCompletionHandler:\s*credentialCompletionHandler/);
  assert.match(serverSource, /crmHandler:\s*crmRuntime\?\.handleCrmRequest/);
  assert.match(authConfigSource, /KEY_OS_AUTH_ENABLED/);
  assert.match(authConfigSource, /AUTH_ALLOWED_ORIGINS/);
  assert.match(authConfigSource, /LOGIN_RATE_LIMIT_HMAC_SECRET/);
  assert.match(authConfigSource, /AUTH_SESSION_IDLE_TIMEOUT_SECONDS/);
  assert.match(authConfigSource, /ARGON2_MEMORY_COST_KIB/);
  assert.match(authConfigSource, /AUTH_CREDENTIAL_COMPLETION_MAX_BODY_BYTES/);
  assert.match(authConfigSource, /AUTH_CREDENTIAL_TOKEN_TTL_SECONDS/);
  assert.match(authConfigSource, /AUTH_PUBLIC_APP_ORIGIN/);
  assert.match(authConfigSource, /allowedOrigins\.includes\(credentialEmailRelay\.publicAppOrigin\)/);
  assert.match(httpServerSource, /if \(!crmHandler\) return send\(404, \{ error: 'not_found' \}\)/);
  assert.match(httpServerSource, /if \(!employeeLoginHandler\) return send\(404, \{ error: 'not_found' \}\)/);
  assert.match(httpServerSource, /if \(!employeeLogoutHandler\) return send\(404, \{ error: 'not_found' \}\)/);
  assert.match(httpServerSource, /if \(!employeeCredentialCompletionHandler\) return send\(404, \{ error: 'not_found' \}\)/);
  assert.match(httpServerSource, /if \(!employeeCredentialIssueHandler\) return send\(404, \{ error: 'not_found' \}\)/);
});

test('trusted client key uses the socket peer and never trusts forwarding headers', () => {
  assert.match(serverSource, /request\?\.remoteAddress/);
  assert.doesNotMatch(serverSource, /headers\s*\[\s*['\"]x-forwarded-for/i);
  assert.match(httpServerSource, /remoteAddress:\s*req\.socket\.remoteAddress/);
  assert.match(httpServerSource, /url\.pathname === '\/api\/auth\/login' && employeeLoginHandler/);
  assert.match(httpServerSource, /isCredentialCompletionRoute && employeeCredentialCompletionHandler/);
});

test('MFA is not part of the first-slice server composition', () => {
  assert.doesNotMatch(serverSource, /employeeMfaHandler|handleMfaRequest|createEmployeeMfa/);
  assert.doesNotMatch(httpServerSource, /employeeMfaHandler|handleMfaRequest|createEmployeeMfa/);
  assert.equal(httpServerSource.includes('/api/auth/mfa/'), false);
  assert.match(serverSource, /employeeLoginHandler:\s*authRuntime\?\.handleLoginRequest/);
  assert.match(serverSource, /employeeLogoutHandler:\s*authRuntime\?\.handleLogoutRequest/);
});
