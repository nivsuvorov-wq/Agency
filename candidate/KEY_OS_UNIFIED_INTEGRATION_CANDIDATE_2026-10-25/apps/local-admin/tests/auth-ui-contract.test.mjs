import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const authUi = await readFile(new URL('../public/auth-ui.js', import.meta.url), 'utf8');
const indexHtml = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');

test('first-slice auth UI is password-only and contains no MFA/TOTP flow', () => {
  assert.doesNotMatch(authUi, /mfa|totp|authenticator|challengeToken/i);
  assert.doesNotMatch(indexHtml, /mfa|totp|authenticator|enrollmentPanel|verifyPanel/i);
  assert.match(authUi, /\/api\/auth\/login/);
  assert.match(authUi, /result\.status !== 200/);
});

test('activation and reset use a URL fragment token, remove it from history, and post it in JSON', () => {
  assert.match(authUi, /location\.hash/);
  assert.match(authUi, /history\.replaceState/);
  assert.match(authUi, /credentialToken = token/);
  assert.match(authUi, /\/api\/auth\/activate/);
  assert.match(authUi, /\/api\/auth\/password-reset/);
  assert.match(authUi, /JSON\.stringify\(body\)/);
  assert.doesNotMatch(authUi, /localStorage|sessionStorage/);
  assert.match(indexHtml, /id="credentialForm"/);
  assert.match(indexHtml, /id="credentialPasswordConfirm"/);
});

test('credential password UI enforces the approved 12-character minimum', () => {
  assert.match(authUi, /Array\.from\(password\)\.length < 12/);
});


test('manager employee access UI provisions agents and issues credential links through the CSRF-aware BFF', async () => {
  const appJs = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(appJs, /renderCrmEmployeeAccessPanel/);
  assert.match(appJs, /data-crm-access-toggle/);
  assert.match(appJs, /data-employee-provision/);
  assert.match(appJs, /name="displayName"/);
  assert.match(appJs, /name="email"/);
  assert.match(appJs, /name="username"/);
  assert.match(appJs, /crmRequest\('\/api\/auth\/employees', \{ method: 'POST', body: payload \}\)/);
  assert.match(appJs, /data-credential-issue/);
  assert.match(appJs, /activation-link/);
  assert.match(appJs, /password-reset-link/);
  assert.match(appJs, /crmRequest\('\/api\/auth\/employees\//);
  assert.match(appJs, /activated_at/);
  assert.match(appJs, /employee_invitation_unavailable/);
  assert.match(appJs, /crmCommandRequestId\(form, payload, 'employee-provision'\)/);
  assert.match(appJs, /crmClearCommandRequestId\(form\)/);
  assert.match(appJs, /Создание сотрудников отключено/);
});


test('authenticated UI restores CSRF continuity from the host-only cookie and exposes logout', () => {
  assert.match(authUi, /__Host-key_os_csrf/);
  assert.match(authUi, /async function restoreSession\(\)/);
  assert.match(authUi, /fetch\('\/api\/crm\/me'/);
  assert.match(authUi, /authRequest\('\/api\/auth\/logout', \{\}, true\)/);
  assert.match(authUi, /auth\$\('#logoutBtn'\)/);
  assert.match(indexHtml, /id="logoutBtn"/);
  assert.match(authUi, /SameSite=Strict/);
  assert.doesNotMatch(authUi, /localStorage|sessionStorage/);
});
