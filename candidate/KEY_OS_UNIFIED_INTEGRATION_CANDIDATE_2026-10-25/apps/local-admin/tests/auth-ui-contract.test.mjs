import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const authUi = await readFile(new URL('../public/auth-ui.js', import.meta.url), 'utf8');
const indexHtml = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const appJs = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
const authProxy = await readFile(new URL('../src/event-core-auth-proxy.mjs', import.meta.url), 'utf8');

test('first-slice auth UI is password-only and contains no deferred MFA/TOTP flow', () => {
  assert.doesNotMatch(authUi, /mfa|totp|authenticator|challengeToken/i);
  assert.doesNotMatch(indexHtml, /mfa|totp|authenticator|enrollmentPanel|verifyPanel/i);
  assert.match(authUi, /\/api\/auth\/login/);
  assert.match(authUi, /result\.status !== 200/);
});

test('employee credential activation/reset remains unexposed while D-03 lifecycle details are open', () => {
  assert.doesNotMatch(authUi, /location\.hash|credentialToken|\/api\/auth\/activate|\/api\/auth\/password-reset/i);
  assert.doesNotMatch(indexHtml, /credentialForm|credentialPasswordConfirm/i);
  assert.doesNotMatch(authProxy, /\/api\/auth\/activate|\/api\/auth\/password-reset|\/api\/auth\/employees/i);
});

test('manager employee provisioning UI remains unexposed until invitation/bootstrap policy is closed', () => {
  assert.doesNotMatch(appJs, /renderCrmEmployeeAccessPanel|data-employee-provision|\/api\/auth\/employees/i);
});

test('authenticated UI restores CSRF continuity and exposes logout inside the visible CRM workspace', async () => {
  const appJs = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(authUi, /__Host-key_os_csrf/);
  assert.match(authUi, /async function restoreSession\(\)/);
  assert.match(authUi, /fetch\('\/api\/crm\/me'/);
  assert.match(authUi, /authRequest\('\/api\/auth\/logout', \{\}, true\)/);
  assert.match(authUi, /\[data-auth-logout\]/);
  assert.match(appJs, /data-auth-logout/);
  assert.doesNotMatch(indexHtml, /logoutBtn/);
  assert.match(authUi, /SameSite=Strict/);
  assert.doesNotMatch(authUi, /localStorage|sessionStorage/);
});
