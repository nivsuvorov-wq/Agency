import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const authUi = await readFile(new URL('../public/auth-ui.js', import.meta.url), 'utf8');
const indexHtml = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const appJs = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
const authProxy = await readFile(new URL('../src/event-core-auth-proxy.mjs', import.meta.url), 'utf8');

test('first-slice authentication remains password-only and defers MFA for every role', () => {
  assert.doesNotMatch(authUi, /mfa|totp|authenticator/i);
  assert.doesNotMatch(indexHtml, /mfa|totp|authenticator|enrollmentPanel|verifyPanel/i);
  assert.match(authUi, /\/api\/auth\/login/);
  assert.match(authUi, /result\.status === 202 && result\.data\?\.firstLoginRequired === true/);
});

test('temporary password never creates a normal session and first-login challenge stays in memory', () => {
  assert.match(authUi, /firstLoginChallengeToken = null/);
  assert.match(authUi, /\/api\/auth\/first-login\/change/);
  assert.match(authUi, /challengeToken: firstLoginChallengeToken/);
  assert.match(indexHtml, /id="firstLoginForm"/);
  assert.match(indexHtml, /id="firstLoginPasswordConfirm"/);
  assert.doesNotMatch(authUi, /localStorage|sessionStorage/);
  assert.doesNotMatch(authUi, /\/api\/auth\/activate|\/api\/auth\/password-reset/);
  assert.doesNotMatch(authProxy, /\/api\/auth\/activate|\/api\/auth\/password-reset/);
});

test('administrator-only provisioning displays the temporary password once and supports explicit reissue', () => {
  assert.match(authUi, /auth\$\('#employeeProvisionPanel'\)\.hidden = user\.role !== 'admin'/);
  assert.match(authUi, /\/api\/auth\/employees/);
  assert.match(authUi, /\/temporary-password/);
  assert.match(authUi, /temporaryPasswordValue/);
  assert.match(indexHtml, /id="employeeProvisionPanel"/);
  assert.match(indexHtml, /id="temporaryPasswordResult"/);
  assert.match(indexHtml, /id="temporaryPasswordReissueForm"/);
  assert.match(authProxy, /isAdminAuthMutation/);
  assert.match(authProxy, /TEMP_PASSWORD_REISSUE_ROUTE/);
  assert.doesNotMatch(authUi, /localStorage|sessionStorage/);
});

test('authenticated Event Core UI restores CSRF continuity but never reveals the demo app shell', async () => {
  assert.match(authUi, /__Host-key_os_csrf/);
  assert.match(authUi, /async function restoreSession\(\)/);
  assert.match(authUi, /window\.dispatchEvent\(new CustomEvent\('keyos:authenticated'/);
  assert.match(appJs, /window\.addEventListener\('keyos:authenticated', loadCrmWorkspace\)/);
  assert.match(authUi, /fetch\('\/api\/crm\/me'/);
  assert.match(authUi, /authRequest\('\/api\/auth\/logout', \{\}, true\)/);
  assert.match(authUi, /\[data-auth-logout\]/);
  assert.match(authUi, /document\.querySelector\('\.app-shell'\)\?\.removeAttribute\('hidden'\)/);
  assert.match(authUi, /document\.querySelector\('\.app-shell'\)\?\.setAttribute\('hidden', ''\)/);
  assert.match(appJs, /data-auth-logout/);
  assert.match(indexHtml, /data-auth-logout/);
  assert.match(authUi, /SameSite=Strict/);
  assert.doesNotMatch(authUi, /localStorage|sessionStorage/);
});

test('manager workload UI reads aggregate counts and never renders task or contact details', () => {
  assert.match(appJs, /workloadSummary: null/);
  assert.match(appJs, /crmRequest\('\/api\/crm\/workload'\)/);
  assert.match(appJs, /crmState\.workloadSummary = workload\.item \|\| null/);
  const start = appJs.indexOf('function renderManagerWorkloadPanel()');
  const end = appJs.indexOf('function renderCrmWorkspace()', start);
  assert.ok(start >= 0 && end > start);
  const renderer = appJs.slice(start, end);
  assert.match(renderer, /agent\.openTasks/);
  assert.match(renderer, /agent\.overdueTasks/);
  assert.match(renderer, /agent\.dueTodayTasks/);
  assert.doesNotMatch(renderer, /task\.id|task\.title|task\.description|contact_name|contact_phone|contact_email|lead_id/);
});

