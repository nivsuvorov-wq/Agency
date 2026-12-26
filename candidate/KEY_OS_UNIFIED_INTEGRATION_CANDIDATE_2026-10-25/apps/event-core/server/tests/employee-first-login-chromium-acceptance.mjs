import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPostgresAuthSessionStore } from '../src/auth-session-store.mjs';
import { readFirstSliceRuntimeConfig } from '../src/first-slice-runtime-config.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const eventCoreRoot = path.resolve(here, '..');
const eventCoreEntry = path.join(eventCoreRoot, 'src', 'server.mjs');
const localAdminRoot = path.resolve(here, '../../../local-admin');
const localAdminEntry = path.join(localAdminRoot, 'src', 'server.mjs');

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitForHttp(url, child, label, logs) {
  const deadline = Date.now() + 20000;
  let lastError = 'no response';
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(label + ' exited before readiness:\n' + logs.join(''));
    }
    try {
      const response = await fetch(url);
      if (response.ok) return;
      lastError = 'HTTP ' + response.status;
    } catch (error) {
      lastError = error?.message || String(error);
    }
    await delay(100);
  }
  throw new Error(label + ' readiness timed out (' + lastError + '):\n' + logs.join(''));
}

async function stopChild(child) {
  if (!child || child.exitCode !== null) return;
  child.kill('SIGTERM');
  await Promise.race([
    new Promise(resolve => child.once('exit', resolve)),
    delay(4000)
  ]);
  if (child.exitCode === null) child.kill('SIGKILL');
}

export async function assertEmployeeFirstLoginChromiumAcceptance(client, pool, schemaName) {
  const { chromium } = await import('playwright');
  const eventCorePort = 43000 + (process.pid % 1000);
  const localAdminPort = 44000 + (process.pid % 1000);
  const httpsPort = 45000 + (process.pid % 1000);
  const origin = 'https://localhost:' + httpsPort;
  const databaseUrl = new URL(process.env.KEY_OS_TEST_DATABASE_URL);
  databaseUrl.searchParams.set('options', '-c search_path=' + schemaName + ',public');

  const serverEnv = {
    ...process.env,
    DATABASE_URL: databaseUrl.toString(),
    PGSSL: 'disable',
    HOST: '127.0.0.1',
    PORT: String(eventCorePort),
    FORM_WEBHOOK_SECRET: 'mvp03-chromium-form-webhook-secret-32-bytes',
    INTERNAL_API_TOKEN: 'mvp03-chromium-internal-api-token-32-bytes',
    VOICE_TRUST_PROXY_AUTH: 'false',
    KEY_OS_ALLOWED_ORIGINS: origin,
    KEY_OS_ARGON2_MEMORY_COST_KIB: '19456',
    KEY_OS_ARGON2_TIME_COST: '2',
    KEY_OS_ARGON2_PARALLELISM: '1',
    KEY_OS_ARGON2_HASH_LENGTH: '32',
    KEY_OS_ARGON2_SALT_LENGTH: '16',
    KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET: 'mvp03-chromium-login-rate-limit-secret-32-bytes',
    KEY_OS_LOGIN_RATE_WINDOW_SECONDS: '60',
    KEY_OS_LOGIN_RATE_MAX_ATTEMPTS: '20',
    KEY_OS_LOGIN_RATE_BLOCK_SECONDS: '60',
    KEY_OS_LOGIN_RATE_RETENTION_SECONDS: '3600',
    KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE: '100',
    KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS: '1800',
    KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS: '28800',
    KEY_OS_LOGIN_MAX_BODY_BYTES: '4096'
  };
  const authConfig = readFirstSliceRuntimeConfig(serverEnv);
  const localAdminEnv = {
    ...process.env,
    HOST: '127.0.0.1',
    PORT: String(localAdminPort),
    KEY_EVENT_CORE_URL: 'http://127.0.0.1:' + eventCorePort,
    KEY_EVENT_CORE_ORIGIN: origin
  };

  const adminId = randomUUID();
  await client.query(
    'INSERT INTO key_users (id, email, display_name, role, active) VALUES ($1,$2,$3,$4,true)',
    [adminId, 'mvp03-chromium-admin-' + adminId + '@example.test', 'MVP-03 Chromium Admin', 'admin']
  );
  const sessionStore = createPostgresAuthSessionStore({
    pool,
    idleTimeoutSeconds: authConfig.sessionPolicy.idleTimeoutSeconds,
    absoluteLifetimeSeconds: authConfig.sessionPolicy.absoluteLifetimeSeconds
  });
  const adminSession = await sessionStore.issueSession({
    userId: adminId,
    requestId: randomUUID(),
    expectedRole: 'admin'
  });

  const eventCoreLogs = [];
  const localAdminLogs = [];
  let eventCore;
  let localAdmin;
  let browser;
  let reverseProxy;
  let tlsDirectory;
  try {
    eventCore = spawn(process.execPath, [eventCoreEntry], {
      cwd: eventCoreRoot,
      env: serverEnv,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    eventCore.stdout.on('data', chunk => eventCoreLogs.push(chunk.toString()));
    eventCore.stderr.on('data', chunk => eventCoreLogs.push(chunk.toString()));
    await waitForHttp('http://127.0.0.1:' + eventCorePort + '/health', eventCore, 'Event Core', eventCoreLogs);

    localAdmin = spawn(process.execPath, [localAdminEntry], {
      cwd: localAdminRoot,
      env: localAdminEnv,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    localAdmin.stdout.on('data', chunk => localAdminLogs.push(chunk.toString()));
    localAdmin.stderr.on('data', chunk => localAdminLogs.push(chunk.toString()));
    const localAdminHttpUrl = 'http://127.0.0.1:' + localAdminPort;
    await waitForHttp(localAdminHttpUrl + '/', localAdmin, 'Local Admin', localAdminLogs);

    tlsDirectory = mkdtempSync(path.join(tmpdir(), 'mvp03-chromium-tls-'));
    const keyPath = path.join(tlsDirectory, 'localhost-key.pem');
    const certPath = path.join(tlsDirectory, 'localhost-cert.pem');
    execFileSync('openssl', [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
      '-keyout', keyPath, '-out', certPath,
      '-subj', '/CN=localhost', '-days', '1',
      '-addext', 'subjectAltName=DNS:localhost'
    ], { stdio: 'ignore' });
    reverseProxy = https.createServer({ key: readFileSync(keyPath), cert: readFileSync(certPath) }, (request, response) => {
      const upstream = http.request({
        hostname: '127.0.0.1',
        port: localAdminPort,
        path: request.url,
        method: request.method,
        headers: {
          ...request.headers,
          host: 'localhost:' + httpsPort,
          'x-forwarded-proto': 'https',
          'x-forwarded-host': 'localhost:' + httpsPort
        }
      }, upstreamResponse => {
        response.writeHead(upstreamResponse.statusCode || 502, upstreamResponse.headers);
        upstreamResponse.pipe(response);
      });
      upstream.on('error', error => {
        response.statusCode = 502;
        response.end('Local Admin HTTPS test proxy failed: ' + error.message);
      });
      request.pipe(upstream);
    });
    await new Promise((resolve, reject) => {
      reverseProxy.once('error', reject);
      reverseProxy.listen(httpsPort, 'localhost', resolve);
    });
    const baseUrl = 'https://localhost:' + httpsPort;

    browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage']
    });

    const adminContext = await browser.newContext({ ignoreHTTPSErrors: true });
    await adminContext.addCookies([
      {
        name: '__Host-key_os_session',
        value: adminSession.sessionToken,
        url: baseUrl,
        secure: true,
        httpOnly: true,
        sameSite: 'Lax'
      },
      {
        name: '__Host-key_os_csrf',
        value: adminSession.csrfToken,
        url: baseUrl,
        secure: true,
        httpOnly: false,
        sameSite: 'Strict'
      }
    ]);
    const adminPage = await adminContext.newPage();
    let employeeProvisionResponseStatus = null;
    let employeeProvisionResponseError = null;
    adminPage.on('response', async response => {
      try {
        if (new URL(response.url()).pathname === '/api/auth/employees') {
          employeeProvisionResponseStatus = response.status();
          const responseBody = await response.json();
          employeeProvisionResponseError = typeof responseBody?.error === 'string' ? responseBody.error : null;
        }
      } catch {}
    });
    await adminPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await adminPage.locator('#employeeProvisionPanel').waitFor({ state: 'visible', timeout: 20000 });

    const username = 'chromium.agent.' + randomUUID().replaceAll('-', '').slice(0, 8);
    await adminPage.locator('#newEmployeeUsername').fill(username);
    await adminPage.locator('#newEmployeeDisplayName').fill('Chromium E2E Agent');
    const employeeEmail = username + '@example.test';
    await adminPage.locator('#newEmployeeEmail').fill(employeeEmail);
    await adminPage.locator('#employeeProvisionSubmit').click();
    await adminPage.waitForFunction(() => {
      const result = document.querySelector('#temporaryPasswordResult');
      const error = document.querySelector('#authError');
      return Boolean((result && !result.hidden) || error?.textContent?.trim());
    }, null, { timeout: 20000 });
    const provisioningUiError = (await adminPage.locator('#authError').textContent()).trim();
    assert.equal(provisioningUiError, '',
      'employee provisioning UI failed (HTTP ' + employeeProvisionResponseStatus +
      ', code=' + String(employeeProvisionResponseError || 'none') + '): ' + provisioningUiError);
    await adminPage.locator('#temporaryPasswordResult').waitFor({ state: 'visible', timeout: 1000 });
    const temporaryPassword = (await adminPage.locator('#temporaryPasswordValue').textContent()).trim();
    assert.match(temporaryPassword, /^[A-Za-z0-9_-]{43}$/);

    const employeeContext = await browser.newContext({ ignoreHTTPSErrors: true });
    const employeePage = await employeeContext.newPage();
    await employeePage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await employeePage.locator('#loginForm').waitFor({ state: 'visible', timeout: 15000 });
    await employeePage.locator('#authUsername').fill(username);
    await employeePage.locator('#authPassword').fill(temporaryPassword);
    await employeePage.locator('#loginSubmit').click();
    await employeePage.locator('#firstLoginForm').waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(
      (await employeeContext.cookies(baseUrl)).some(cookie => cookie.name === '__Host-key_os_session'),
      false,
      'temporary password login must not issue a session cookie'
    );

    const permanentPassword = randomBytes(32).toString('base64url');
    await employeePage.locator('#firstLoginPassword').fill(permanentPassword);
    await employeePage.locator('#firstLoginPasswordConfirm').fill(permanentPassword);
    await employeePage.locator('#firstLoginSubmit').click();
    await employeePage.locator('#loginForm').waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(
      (await employeeContext.cookies(baseUrl)).some(cookie => cookie.name === '__Host-key_os_session'),
      false,
      'changing the permanent password must not implicitly create a session'
    );

    await employeePage.locator('#authUsername').fill(username);
    await employeePage.locator('#authPassword').fill(permanentPassword);
    await employeePage.locator('#loginSubmit').click();
    await employeePage.locator('#authenticatedPanel').waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(await employeePage.locator('#employeeProvisionPanel').isVisible(), false,
      'agent must not see the admin provisioning panel');
    assert.equal(
      (await employeeContext.cookies(baseUrl)).some(cookie => cookie.name === '__Host-key_os_session'),
      true,
      'permanent password login must issue a session cookie'
    );
    const storedSecrets = await employeePage.evaluate(() => JSON.stringify({
      local: Object.keys(localStorage).map(key => [key, localStorage.getItem(key)]),
      session: Object.keys(sessionStorage).map(key => [key, sessionStorage.getItem(key)])
    }));
    assert.equal(storedSecrets.includes(temporaryPassword), false);
    assert.equal(storedSecrets.includes(permanentPassword), false);

    const employeeUser = await client.query(
      "SELECT id FROM key_users WHERE email=$1 AND role='agent' AND active=true",
      [employeeEmail]
    );
    assert.equal(employeeUser.rowCount, 1);
    const employeeId = employeeUser.rows[0].id;
    const activeBeforeReissue = await client.query(
      'SELECT count(*)::int AS count FROM key_sessions WHERE user_id=$1 AND revoked_at IS NULL',
      [employeeId]
    );
    assert.equal(activeBeforeReissue.rows[0].count, 1);

    const oldTemporaryPassword = temporaryPassword;
    await adminPage.locator('#reissueEmployeeUsername').fill(username);
    await adminPage.locator('#temporaryPasswordReissueSubmit').click();
    await adminPage.waitForFunction(oldValue => {
      const output = document.querySelector('#temporaryPasswordValue');
      const value = output?.textContent?.trim();
      return Boolean(value && value !== oldValue);
    }, oldTemporaryPassword, { timeout: 20000 });
    const reissuedTemporaryPassword = (await adminPage.locator('#temporaryPasswordValue').textContent()).trim();
    assert.match(reissuedTemporaryPassword, /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(reissuedTemporaryPassword, oldTemporaryPassword);

    const activeAfterReissue = await client.query(
      'SELECT count(*)::int AS count FROM key_sessions WHERE user_id=$1 AND revoked_at IS NULL',
      [employeeId]
    );
    assert.equal(activeAfterReissue.rows[0].count, 0, 'admin reissue must revoke the employee session');

    const oldPasswordContext = await browser.newContext({ ignoreHTTPSErrors: true });
    const oldPasswordPage = await oldPasswordContext.newPage();
    await oldPasswordPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await oldPasswordPage.locator('#authUsername').fill(username);
    await oldPasswordPage.locator('#authPassword').fill(permanentPassword);
    await oldPasswordPage.locator('#loginSubmit').click();
    await oldPasswordPage.waitForFunction(() =>
      (document.querySelector('#authError')?.textContent || '').trim().length > 0,
    null, { timeout: 15000 });

    const reissuedContext = await browser.newContext({ ignoreHTTPSErrors: true });
    const reissuedPage = await reissuedContext.newPage();
    await reissuedPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await reissuedPage.locator('#authUsername').fill(username);
    await reissuedPage.locator('#authPassword').fill(reissuedTemporaryPassword);
    await reissuedPage.locator('#loginSubmit').click();
    await reissuedPage.locator('#firstLoginForm').waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(
      (await reissuedContext.cookies(baseUrl)).some(cookie => cookie.name === '__Host-key_os_session'),
      false,
      'reissued temporary password must again require first-login password change'
    );

    const audit = await client.query(
      'SELECT to_jsonb(e)::text AS payload FROM key_audit_events AS e WHERE entity_id=$1 OR actor_id=$1',
      [employeeId]
    );
    for (const row of audit.rows) {
      assert.equal(row.payload.includes(temporaryPassword), false, 'audit must not contain original temporary password');
      assert.equal(row.payload.includes(reissuedTemporaryPassword), false, 'audit must not contain reissued temporary password');
      assert.equal(row.payload.includes(permanentPassword), false, 'audit must not contain permanent password');
    }

    console.log('PASS: Chromium first-login UI, admin-only provisioning, temporary-password one-time display, no pre-change session, permanent-password login, reissue revocation and no-secret browser storage/audit');
    await adminContext.close();
    await employeeContext.close();
    await oldPasswordContext.close();
    await reissuedContext.close();
  } finally {
    await browser?.close().catch(() => {});
    if (reverseProxy?.listening) await new Promise(resolve => reverseProxy.close(resolve));
    if (tlsDirectory) rmSync(tlsDirectory, { recursive: true, force: true });
    await stopChild(localAdmin);
    await stopChild(eventCore);
    if (eventCoreLogs.length || localAdminLogs.length) {
      console.log('Chromium acceptance server logs:\n' + eventCoreLogs.join('') + localAdminLogs.join(''));
    }
  }
}
