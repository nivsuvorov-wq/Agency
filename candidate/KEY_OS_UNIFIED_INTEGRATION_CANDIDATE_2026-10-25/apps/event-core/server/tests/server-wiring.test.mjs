import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const serverSource = await readFile(new URL('../src/server.mjs', import.meta.url), 'utf8');
const httpServerSource = await readFile(new URL('../src/http-server.mjs', import.meta.url), 'utf8');
const runtimeConfigSource = await readFile(new URL('../src/first-slice-runtime-config.mjs', import.meta.url), 'utf8');
const crmRuntimeSource = await readFile(new URL('../src/first-slice-crm-runtime.mjs', import.meta.url), 'utf8');
const attachmentRuntimeSource = await readFile(new URL('../src/attachment-runtime.mjs', import.meta.url), 'utf8');

test('live ingress server retains the hardened canonical repository', () => {
  assert.match(serverSource, /import\s*\{\s*createLeadRepository\s*\}\s*from\s*['"]\.\/repository\.mjs['"]/);
  assert.match(serverSource, /const\s+repository\s*=\s*createLeadRepository\(pool\)\s*;/);
  assert.doesNotMatch(serverSource, /const\s+repository\s*=\s*\{\s*async\s+acceptLead\s*\(/);
});

test('active Event Core server mounts CRM and employee login through one canonical pool', () => {
  assert.match(serverSource, /createEmployeeLoginRuntime/);
  assert.match(serverSource, /createFirstSliceCrmRuntime\(\{\s*pool,\s*authRuntime,\s*attachmentRepository\s*\}\)/);
  assert.match(serverSource, /createAttachmentRuntimeFromEnv/);
  assert.match(serverSource, /createAttachmentRuntimeFromEnv\(process\.env\)/);
  assert.match(serverSource, /createCrmAttachmentRepository\(pool, attachmentRuntime\)/);
  assert.match(attachmentRuntimeSource, /createAttachmentStorageFromEnv\(env\)/);
  assert.match(attachmentRuntimeSource, /storage\.enabled !== true/);
  assert.match(attachmentRuntimeSource, /createAttachmentScannerFromEnv\(env,\s*\{\s*storageEnabled:\s*true\s*\}\)/);
  assert.doesNotMatch(serverSource, /KEY_ATTACHMENT_S3_ENABLED\s*===\s*['"]true['"]/);
  assert.match(serverSource, /employeeLoginHandler:\s*authRuntime\.handleLoginRequest/);
  assert.match(serverSource, /employeeFirstLoginHandler:\s*authRuntime\.handleFirstLoginPasswordChange/);
  assert.match(serverSource, /employeeProvisionHandler/);
  assert.match(serverSource, /createEmployeeCredentialRuntime/);
  assert.match(serverSource, /employeeMfaHandler:\s*authRuntime\.handleMfaRequest/);
  assert.match(serverSource, /crmHandler:\s*crmRuntime\.handleCrmRequest/);
  assert.match(serverSource, /readFirstSliceRuntimeConfig/);
  assert.match(httpServerSource, /if \(!crmHandler\) return send\(404, \{ error: 'not_found' \}\)/);
  assert.match(httpServerSource, /if \(!employeeLoginHandler\) return send\(404, \{ error: 'not_found' \}\)/);
  assert.match(httpServerSource, /if \(!employeeFirstLoginHandler\) return send\(404, \{ error: 'not_found' \}\)/);
  assert.match(httpServerSource, /if \(!employeeProvisionHandler\) return send\(404, \{ error: 'not_found' \}\)/);
});

test('server runtime security policy has no silent defaults and ignores forwarding headers', () => {
  assert.match(runtimeConfigSource, /REQUIRED\s*=\s*\[/);
  assert.match(runtimeConfigSource, /KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET/);
  assert.match(runtimeConfigSource, /KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS/);
  assert.match(runtimeConfigSource, /KEY_OS_ALLOWED_ORIGINS/);
  assert.match(runtimeConfigSource, /request\?\.remoteAddress/);
  assert.doesNotMatch(runtimeConfigSource, /x-forwarded-for|forwarded-for/i);
  assert.match(httpServerSource, /remoteAddress:\s*req\.socket\.remoteAddress/);
  assert.match(httpServerSource, /requestBodyLimit\s*=\s*isEmployeeDirectoryRoute[\s\S]*url\.pathname === '\/api\/auth\/login'/);
});


test('CRM HTTP requests receive server-generated audit request IDs', () => {
  assert.match(httpServerSource, /const requestId = randomUUID\(\)/);
  assert.match(httpServerSource, /crmHandler\(\{[\s\S]*?requestId,/);
  assert.match(httpServerSource, /send\(500, \{ error: 'internal_server_error', requestId \}/);
});

test('active Event Core mounts the admin-only employee directory using the canonical pool and named read capability', () => {
  assert.match(serverSource, /createEmployeeDirectoryRepository\(pool\)/);
  assert.match(serverSource, /createEmployeeDirectoryHttpHandler/);
  assert.match(serverSource, /employeeDirectoryHandler/);
  assert.match(httpServerSource, /employeeDirectoryHandler/);
  assert.match(httpServerSource, /isEmployeeDirectoryRoute/);
});


test('first-slice runtime injects the owner-approved task transition policy explicitly', () => {
  assert.match(crmRuntimeSource, /import\s*\{\s*createTaskScopeRepository\s*,\s*isFirstSliceTaskStatusTransitionAllowed\s*\}/);
  assert.match(crmRuntimeSource, /statusTransitionPolicy:\s*isFirstSliceTaskStatusTransitionAllowed/);
  assert.doesNotMatch(crmRuntimeSource, /statusTransitionPolicy:\s*async\s*\(\s*\)\s*=>\s*true/);
});
