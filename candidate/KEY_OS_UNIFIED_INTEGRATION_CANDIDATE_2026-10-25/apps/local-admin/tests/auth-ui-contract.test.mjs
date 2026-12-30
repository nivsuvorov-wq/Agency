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


test('agent and manager skip the full-screen authentication confirmation while administrator provisioning remains available', () => {
  assert.match(authUi, /const isAdmin = user\\.role === 'admin'/);
  assert.match(authUi, /auth\\$\\('#authScreen'\\)\\.hidden = !isAdmin/);
  assert.match(authUi, /auth\\$\\('#authenticatedPanel'\\)\\.hidden = !isAdmin/);
  assert.match(authUi, /auth\\$\\('#employeeProvisionPanel'\\)\\.hidden = !isAdmin/);
  assert.match(authUi, /if \\(isAdmin\\) void loadEmployeeDirectory\\(\\)/);
});

test('temporary password display clears on expiry and when the browser tab is hidden', () => {
  assert.match(authUi, /function displayTemporaryPassword\(data\)/);
  assert.match(authUi, /Date\.parse\(data\?\.expiresAt\)/);
  assert.match(authUi, /window\.setTimeout\(/);
  assert.match(authUi, /clearTimeout\(temporaryPasswordClearTimer\)/);
  assert.match(authUi, /document\.addEventListener\('visibilitychange'/);
  assert.match(authUi, /document\.visibilityState !== 'visible'/);
  assert.match(authUi, /hideTemporaryPassword\(\);/);
});

test('administrator employee directory uses only the approved fields and supports deactivation without exposing extra identity data', () => {
  assert.match(indexHtml, /id="employeeDirectoryRows"/);
  assert.match(indexHtml, /id="refreshEmployeeDirectory"/);
  assert.match(authUi, /fetch\('\/api\/auth\/employees'/);
  assert.match(authUi, /employee\.displayName/);
  assert.match(authUi, /employee\.username/);
  assert.match(authUi, /employee\.activatedAt/);
  assert.match(authUi, /employee\.active/);
  assert.match(authUi, /\/api\/auth\/employees\/.*\/deactivate/);
  assert.match(authUi, /window\.confirm\(/);
  assert.doesNotMatch(authUi, /employee\.email|employee\.phone|employee\.password|employee\.token/);
  assert.match(authProxy, /\['GET', 'POST'\]/);
});
