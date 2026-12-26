import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const serverSource = await readFile(new URL('../src/server.mjs', import.meta.url), 'utf8');
const httpServerSource = await readFile(new URL('../src/http-server.mjs', import.meta.url), 'utf8');
const runtimeConfigSource = await readFile(new URL('../src/first-slice-runtime-config.mjs', import.meta.url), 'utf8');
const provisioningCliSource = await readFile(new URL('../scripts/provision-local-agent.mjs', import.meta.url), 'utf8');

test('live ingress server retains the hardened canonical repository', () => {
  assert.match(serverSource, /import\s*\{\s*createLeadRepository\s*\}\s*from\s*['"]\.\/repository\.mjs['"]/);
  assert.match(serverSource, /const\s+repository\s*=\s*createLeadRepository\(pool\)\s*;/);
  assert.doesNotMatch(serverSource, /const\s+repository\s*=\s*\{\s*async\s+acceptLead\s*\(/);
});

test('active Event Core server mounts CRM and employee login through one canonical pool', () => {
  assert.match(serverSource, /createEmployeeLoginRuntime/);
  assert.match(serverSource, /createFirstSliceCrmRuntime\(\{\s*pool,\s*authRuntime\s*\}\)/);
  assert.match(serverSource, /employeeLoginHandler:\s*authRuntime\.handleLoginRequest/);
  assert.match(serverSource, /employeeCredentialCompletionHandler:\s*authRuntime\.handleCredentialCompletion/);
  assert.match(serverSource, /employeeMfaHandler:\s*authRuntime\.handleMfaRequest/);
  assert.match(serverSource, /crmHandler:\s*crmRuntime\.handleCrmRequest/);
  assert.match(serverSource, /readFirstSliceRuntimeConfig/);
  assert.match(httpServerSource, /if \(!crmHandler\) return send\(404, \{ error: 'not_found' \}\)/);
  assert.match(httpServerSource, /if \(!employeeLoginHandler\) return send\(404, \{ error: 'not_found' \}\)/);
  assert.match(httpServerSource, /if \(!employeeCredentialCompletionHandler\) return send\(404, \{ error: 'not_found' \}\)/);
});

test('server runtime security policy has no silent defaults and ignores forwarding headers', () => {
  assert.match(runtimeConfigSource, /REQUIRED\s*=\s*\[/);
  assert.match(runtimeConfigSource, /KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET/);
  assert.match(runtimeConfigSource, /KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS/);
  assert.match(runtimeConfigSource, /KEY_OS_ALLOWED_ORIGINS/);
  assert.match(runtimeConfigSource, /request\?\.remoteAddress/);
  assert.doesNotMatch(runtimeConfigSource, /x-forwarded-for|forwarded-for/i);
  assert.match(httpServerSource, /remoteAddress:\s*req\.socket\.remoteAddress/);
  assert.match(httpServerSource, /requestBodyLimit\s*=\s*url\.pathname === '\/api\/auth\/login'/);
});


test('local agent provisioning issues only a one-time temporary credential and never asks admin for the permanent password', () => {
  assert.match(provisioningCliSource, /issueActivationToken/);
  assert.match(provisioningCliSource, /Temporary password/);
  assert.doesNotMatch(provisioningCliSource, /New agent password|Confirm agent password|activateAccount/);
  assert.match(provisioningCliSource, /role: 'agent'/);
});

test('CRM HTTP requests receive server-generated audit request IDs', () => {
  assert.match(httpServerSource, /crmHandler\(\{[\s\S]*?requestId:\s*randomUUID\(\)/);
});
