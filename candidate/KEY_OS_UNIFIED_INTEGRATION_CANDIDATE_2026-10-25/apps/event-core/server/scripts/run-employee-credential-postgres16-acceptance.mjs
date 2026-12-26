import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createArgon2idAdapter } from '../src/argon2id-adapter.mjs';
import { createEmployeeCredentialRepository } from '../src/employee-credential-repository.mjs';
import { createEmployeeLoginRuntime } from '../src/employee-login-runtime.mjs';
import { createFirstSliceCrmRuntime } from '../src/first-slice-crm-runtime.mjs';
import {
  assertLivePostgresTestTarget,
  validatePostgresTestTarget
} from '../src/postgres-test-safety.mjs';
import { assertEmployeeCredentialLifecycle } from '../tests/employee-credential-postgres-assertions.mjs';

const connectionString = process.env.KEY_OS_TEST_DATABASE_URL;
const allowDestructiveTests = process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS;
if (!connectionString || allowDestructiveTests !== '1') {
  console.error('REFUSED: set KEY_OS_TEST_DATABASE_URL and KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1.');
  process.exit(2);
}
validatePostgresTestTarget({ connectionString, allowDestructiveTests });

const { Client, Pool } = await import('pg');
const ssl = process.env.PGSSL === 'disable' ? false : undefined;
const client = new Client({
  connectionString,
  ssl,
  application_name: 'key-os-employee-credential-postgres-acceptance'
});
const schema = 'keyos_it_provisioning_' + randomUUID().replaceAll('-', '').slice(0, 16);
let pool;
let schemaCreated = false;

try {
  await client.connect();
  await assertLivePostgresTestTarget(client, { connectionString, allowDestructiveTests });
  await client.query('CREATE SCHEMA "' + schema + '"');
  schemaCreated = true;
  await client.query('SET search_path TO "' + schema + '", public');

  const migrations = [
    '001_init.sql',
    '003_crm_interactions_tasks.sql',
    '004_responsible_user_fk.sql',
    '005_crm_audit_events.sql',
    '006_audit_append_only.sql',
    '013_employee_sessions.sql',
    '014_employee_credentials.sql',
    '015_argon2_phc_parameter_order.sql',
    '016_login_rate_limit_buckets.sql',
    '017_lead_assignment.sql',
    '018_employee_mfa_state.sql',
    '022_lead_request_type_purchase.sql',
    '026_contact_identity_review.sql',
    '028_lead_lifecycle_version.sql'
  ];
  for (const migration of migrations) {
    const source = await readFile(new URL('../sql/' + migration, import.meta.url), 'utf8');
    await client.query(source);
  }

  pool = new Pool({
    connectionString,
    max: 4,
    ssl,
    application_name: 'key-os-employee-credential-postgres-acceptance-pool'
  });
  const scopedPool = {
    async connect() {
      const connection = await pool.connect();
      try {
        await connection.query('SET search_path TO "' + schema + '", public');
        return connection;
      } catch (error) {
        connection.release();
        throw error;
      }
    },
    async query(text, values) {
      const connection = await this.connect();
      try {
        return await connection.query(text, values);
      } finally {
        connection.release();
      }
    }
  };

  await assertEmployeeCredentialLifecycle(client, scopedPool);

  const adminId = randomUUID();
  const adminPassword = 'AdminPassphrase!2026';
  const managerId = randomUUID();
  const managerPassword = 'ManagerPassphrase!2026';
  const failurePassword = 'AnotherAgentPassphrase!2026';
  const recoveryPassword = 'RecoveryAgentPassphrase!2026';
  await client.query(
    'INSERT INTO key_users (id, email, display_name, role, active) VALUES ($1,$2,$3,$4,true)',
    [managerId, 'manager-provisioning@example.test', 'Provisioning Test Manager', 'manager']
  );
  await client.query(
    'INSERT INTO key_user_credentials (user_id, username, password_hash, provisioned_by, updated_by, idempotency_key, version, last_request_id) VALUES ($1,$2,NULL,$1,$1,$3,1,$4)',
    [managerId, 'manager1', 'seed-manager-1', 'seed-manager-request']
  );
  await client.query(
    'INSERT INTO key_users (id, email, display_name, role, active) VALUES ($1,$2,$3,$4,true)',
    [adminId, 'admin-provisioning@example.test', 'Provisioning Test Administrator', 'admin']
  );
  await client.query(
    'INSERT INTO key_user_credentials (user_id, username, password_hash, provisioned_by, updated_by, idempotency_key, version, last_request_id) VALUES ($1,$2,NULL,$1,$1,$3,1,$4)',
    [adminId, 'admin1', 'seed-admin-1', 'seed-admin-request']
  );

  const argon2 = createArgon2idAdapter({
    memoryCostKiB: 19456, timeCost: 2, parallelism: 1, hashLength: 32, saltLength: 16
  });
  const allow = async () => true;
  const managerRepository = createEmployeeCredentialRepository({
    pool: scopedPool,
    hashPassword: password => argon2.hashPassword(password),
    passwordPolicy: async () => true,
    authorizeProvisionEmployee: allow,
    authorizeIssueActivationToken: allow,
    authorizeIssuePasswordResetToken: allow,
    authorizeDeactivateEmployee: allow
  });
  for (const [userId, password, label] of [[managerId, managerPassword, 'manager'], [adminId, adminPassword, 'admin']]) {
    const activation = await managerRepository.issueActivationToken({
      actorId: userId, userId,
      expiresAt: new Date(Date.now() + 600000),
      requestId: 'seed-' + label + '-activation'
    });
    await managerRepository.activateAccount({
      token: activation.token, password,
      requestId: 'seed-' + label + '-password'
    });
  }

  const cliDatabaseUrl = new URL(connectionString);
  cliDatabaseUrl.searchParams.set('options', '-c search_path=' + schema + ',public');
  const preloadDirectory = await mkdtemp(join(tmpdir(), 'keyos-hibp-'));
  const preloadPath = join(preloadDirectory, 'mock-hibp.mjs');
  await writeFile(preloadPath, [
    "globalThis.fetch = async (url, options) => {",
    "  if (!/^https:\\/\\/api\\.pwnedpasswords\\.com\\/range\\/[A-F0-9]{5}$/.test(String(url))) throw new Error('unexpected_hibp_endpoint');",
    "  if (options?.method !== 'GET' || options?.redirect !== 'error' || options?.headers?.['Add-Padding'] !== 'true') throw new Error('hibp_request_policy_invalid');",
    "  if (process.env.KEY_OS_TEST_HIBP_MODE === 'fail') return new Response('', { status: 503 });",
    "  return new Response('00000000000000000000000000000000000:1\\r\\n', { status: 200 });",
    "};"
  ].join('\n'), 'utf8');

  async function runCli({ username, displayName, adminPasswordInput, adminAuthExpected, expectedCode, expectedMarker }) {
    const prompts = [
      ['Administrator username:', 'admin1'],
      ['New agent username:', username],
      ['Agent display name:', displayName],
      ['Agent email (optional):', ''],
      ['Administrator password (hidden):', adminPasswordInput]
    ];
    if (adminAuthExpected) prompts.push(['Type CREATE AGENT:', 'CREATE AGENT']);
    const env = {
      ...process.env,
      DATABASE_URL: cliDatabaseUrl.toString(),
      KEY_OS_AGENT_PROVISION_ENV: 'local',
      KEY_OS_AGENT_PROVISION_TRACE: '1',
      NODE_ENV: 'test',
      KEY_OS_ARGON2_MEMORY_COST_KIB: '19456',
      KEY_OS_ARGON2_TIME_COST: '2',
      KEY_OS_ARGON2_PARALLELISM: '1',
      KEY_OS_ARGON2_HASH_LENGTH: '32',
      KEY_OS_ARGON2_SALT_LENGTH: '16',
      NODE_OPTIONS: '--import=' + preloadPath,
      KEY_OS_TEST_HIBP_MODE: 'unused'
    };
    const ptyDriver = [
      "import os, pty, select, time, signal, json, sys",
      "config = json.loads(os.environ['KEY_OS_CLI_TEST_CONFIG'])",
      "prompts = config['prompts']",
      "pid, fd = pty.fork()",
      "if pid == 0:",
      "    os.execvpe('node', ['node', 'scripts/provision-local-agent.mjs'], os.environ.copy())",
      "output = bytearray()",
      "sent = 0",
      "deadline = time.monotonic() + 60",
      "status = None",
      "while time.monotonic() < deadline:",
      "    ready, _, _ = select.select([fd], [], [], 0.1)",
      "    if ready:",
      "        try:",
      "            chunk = os.read(fd, 4096)",
      "        except OSError:",
      "            chunk = b''",
      "        if chunk:",
      "            output.extend(chunk)",
      "    rendered = output.decode('utf-8', errors='replace')",
      "    while sent < len(prompts) and prompts[sent][0] in rendered:",
      "        os.write(fd, (prompts[sent][1] + '\\n').encode())",
      "        sent += 1",
      "    waited, child_status = os.waitpid(pid, os.WNOHANG)",
      "    if waited:",
      "        status = child_status",
      "        break",
      "if status is None:",
      "    os.kill(pid, signal.SIGKILL)",
      "    os.waitpid(pid, 0)",
      "    print(json.dumps({'error': 'pty_timeout', 'sent': sent, 'output': output.decode('utf-8', errors='replace')}))",
      "    sys.exit(0)",
      "try:",
      "    while True:",
      "        ready, _, _ = select.select([fd], [], [], 0)",
      "        if not ready:",
      "            break",
      "        chunk = os.read(fd, 4096)",
      "        if not chunk:",
      "            break",
      "        output.extend(chunk)",
      "except OSError:",
      "    pass",
      "code = os.waitstatus_to_exitcode(status)",
      "print(json.dumps({'exitCode': code, 'sent': sent, 'output': output.decode('utf-8', errors='replace')}))"
    ].join('\n');
    env.KEY_OS_CLI_TEST_CONFIG = JSON.stringify({ prompts });
    const child = spawn('python3', ['-c', ptyDriver], {
      cwd: process.cwd(),
      env,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk.toString('utf8'); });
    child.stderr.on('data', chunk => { stderr += chunk.toString('utf8'); });
    let timer;
    const closePromise = new Promise((resolve, reject) => {
      child.on('error', reject);
      child.on('close', code => resolve(code));
    });
    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => {
        child.kill('SIGKILL');
        reject(new Error('provisioning_pty_driver_timed_out'));
      }, 70000);
    });
    const driverCode = await Promise.race([closePromise, timeoutPromise]);
    clearTimeout(timer);
    if (driverCode !== 0) throw new Error('provisioning_pty_driver_failed: ' + stderr);
    const result = JSON.parse(stdout.trim());
    const output = result.output || '';
    const tokenMatch = output.match(/Temporary password \(show once; valid until [^)]+\): ([A-Za-z0-9_-]{43})/);
    const activationToken = tokenMatch?.[1] || null;
    const secrets = [adminPassword, adminPasswordInput].filter(Boolean);
    const safeOutput = secrets.reduce((value, secret) => value.replaceAll(secret, '[REDACTED]'), output)
      .replace(/(Temporary password \(show once; valid until [^)]+\): )[A-Za-z0-9_-]{43}/, '$1[REDACTED]');
    if (result.error) throw new Error('provisioning_pty_driver_error: ' + result.error + ' sent=' + result.sent + ' output=' + safeOutput);
    if (result.sent !== prompts.length) throw new Error('provisioning_cli_prompt_sequence_incomplete: ' + safeOutput);
    if (result.exitCode !== expectedCode) throw new Error('provisioning_cli_exit_code_unexpected: ' + safeOutput);
    if (!output.includes(expectedMarker)) throw new Error('provisioning_cli_result_marker_missing: ' + safeOutput);
    if (secrets.some(secret => output.includes(secret))) throw new Error('provisioning_cli_echoed_a_password');
    if (expectedCode === 0 && !activationToken) throw new Error('provisioning_cli_activation_token_missing');
    if (expectedCode !== 0 && activationToken) throw new Error('provisioning_cli_issued_token_after_failure');
    return { output: safeOutput, activationToken };
  }

  await runCli({
    username: 'agent.rejected',
    displayName: 'Rejected Agent',
    adminPasswordInput: 'WrongAdminPassphrase!2026',
    adminAuthExpected: false,
    expectedCode: 1,
    expectedMarker: 'admin_authentication_rejected'
  });
  const activationTokens = new Map();
  const agentPasswords = [];
  for (let index = 1; index <= 10; index += 1) {
    const suffix = String(index).padStart(2, '0');
    const password = 'AgentPassphrase!2026-' + suffix;
    agentPasswords.push(password);
    const provisioned = await runCli({
      username: 'agent.' + suffix,
      displayName: 'Provisioned Agent ' + suffix,
      adminPasswordInput: adminPassword,
      adminAuthExpected: true,
      expectedCode: 0,
      expectedMarker: 'Agent account created.'
    });
    activationTokens.set('agent.' + suffix, provisioned.activationToken);
  }
  const failedPolicyProvisioning = await runCli({
    username: 'agent.failure',
    displayName: 'Failure Agent',
    adminPasswordInput: adminPassword,
    adminAuthExpected: true,
    expectedCode: 0,
    expectedMarker: 'Agent account created.'
  });
  activationTokens.set('agent.failure', failedPolicyProvisioning.activationToken);

  let rejectPasswordPolicy = false;
  const loginRuntime = await createEmployeeLoginRuntime({
    pool: scopedPool,
    argon2Parameters: {
      memoryCostKiB: 19456, timeCost: 2, parallelism: 1, hashLength: 32, saltLength: 16
    },
    rateLimitPolicy: {
      hmacSecret: 'local-provisioning-acceptance-hmac-secret-32-bytes',
      windowSeconds: 60,
      maxAttempts: 20,
      blockSeconds: 120,
      retentionSeconds: 3600,
      pruneBatchSize: 100
    },
    sessionPolicy: { idleTimeoutSeconds: 900, absoluteLifetimeSeconds: 3600 },
    allowedOrigins: ['https://crm.example.test'],
    maxLoginBodyBytes: 4096,
    resolveTrustedClientKey: async request => request.testClientKey || 'provisioning-acceptance-client',
    isCommonOrCompromised: async () => rejectPasswordPolicy
  });
  const loginRequest = {
    method: 'POST',
    url: '/api/auth/login',
    headers: { origin: 'https://crm.example.test', 'content-type': 'application/json' }
  };
  async function login(username, password) {
    const body = { username, password };
    const response = await loginRuntime.handleLoginRequest({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin: 'https://crm.example.test', 'content-type': 'application/json' },
      body,
      bodyBytes: Buffer.byteLength(JSON.stringify(body)),
      testClientKey: 'provisioning-device-' + username,
      requestId: randomUUID()
    });
    if (response.status !== 200 || !/^[A-Za-z0-9_-]{43}$/.test(response.body?.csrfToken || '')) {
      throw new Error('provisioned_account_login_failed: username=' + username + ' status=' + response.status + ' error=' + String(response.body?.error || 'none'));
    }
    const cookies = response.headers['set-cookie'];
    const sessionCookie = Array.isArray(cookies)
      ? cookies.find(value => value.startsWith('__Host-key_os_session='))
      : null;
    const csrfCookie = Array.isArray(cookies)
      ? cookies.find(value => value.startsWith('__Host-key_os_csrf='))
      : null;
    if (!sessionCookie || !csrfCookie ||
        !sessionCookie.includes('; Path=/') || !sessionCookie.includes('; Secure') ||
        !sessionCookie.includes('; HttpOnly') || !sessionCookie.includes('; SameSite=Lax') ||
        /;\\s*Domain=/i.test(sessionCookie) ||
        !csrfCookie.includes('; Path=/') || !csrfCookie.includes('; Secure') ||
        !csrfCookie.includes('; SameSite=Strict') || /;\\s*Domain=/i.test(csrfCookie)) {
      throw new Error('provisioned_account_login_cookie_security_attributes_invalid');
    }
    const sessionToken = sessionCookie.split(';', 1)[0].split('=', 2)[1];
    const csrfToken = response.body.csrfToken;
    const principal = await loginRuntime.resolvePrincipal({
      method: 'GET',
      headers: { cookie: sessionCookie.split(';', 1)[0] }
    });
    if (!principal.userId || principal.active !== true || principal.authMethod !== 'server-session' ||
        principal.role !== (username === 'admin1' ? 'admin' : username === 'manager1' ? 'manager' : 'agent')) {
      throw new Error('provisioned_account_login_did_not_resolve_expected_principal');
    }
    return { response, sessionCookie, csrfCookie, sessionToken, csrfToken, principal };
  }

  async function activate(username, password) {
    const body = { token: activationTokens.get(username), password };
    return loginRuntime.handleCredentialCompletion({
      method: 'POST', url: '/api/auth/activate',
      headers: { origin: 'https://crm.example.test', 'content-type': 'application/json' },
      body, bodyBytes: Buffer.byteLength(JSON.stringify(body)),
      testClientKey: 'provisioning-device-' + username, requestId: randomUUID()
    });
  }
  rejectPasswordPolicy = true;
  const rejectedActivation = await activate('agent.failure', failurePassword);
  rejectPasswordPolicy = false;
  if (rejectedActivation.status !== 400 || rejectedActivation.body?.error !== 'password_policy_rejected') {
    throw new Error('compromised_password_activation_was_not_rejected');
  }
  const recoveredActivation = await activate('agent.failure', recoveryPassword);
  if (recoveredActivation.status !== 200 || recoveredActivation.body?.ok !== true) {
    throw new Error('activation_token_was_consumed_by_password_policy_rejection');
  }
  for (let index = 1; index <= 10; index += 1) {
    const username = 'agent.' + String(index).padStart(2, '0');
    const activated = await activate(username, agentPasswords[index - 1]);
    if (activated.status !== 200 || activated.body?.ok !== true) throw new Error('agent_first_password_activation_failed');
  }
  const activationReplay = await activate('agent.01', agentPasswords[0]);
  if (activationReplay.status !== 400 || activationReplay.body?.error !== 'invalid_or_expired_link') {
    throw new Error('activation_token_replay_was_not_rejected: status=' + activationReplay.status + ' error=' + activationReplay.body?.error);
  }

  const agentLogin = await login('agent.01', 'AgentPassphrase!2026-01');
  const { response: loginResponse, sessionCookie, csrfCookie, sessionToken, csrfToken, principal } = agentLogin;
  const managerLogin = await login('manager1', managerPassword);
  const secondAgentLogin = await login('agent.02', 'AgentPassphrase!2026-02');
  const additionalAgentLogins = [];
  for (let index = 3; index <= 10; index += 1) {
    const username = 'agent.' + String(index).padStart(2, '0');
    additionalAgentLogins.push(await login(username, agentPasswords[index - 1]));
  }
  const allAgentLogins = [agentLogin, secondAgentLogin, ...additionalAgentLogins];
  const uniqueAgentIds = new Set(allAgentLogins.map(item => item.principal.userId));
  const uniqueAgentSessionTokens = new Set(allAgentLogins.map(item => item.sessionToken));
  const uniqueAgentCsrfTokens = new Set(allAgentLogins.map(item => item.csrfToken));
  if (allAgentLogins.length !== 10 || uniqueAgentIds.size !== 10 ||
      uniqueAgentSessionTokens.size !== 10 || uniqueAgentCsrfTokens.size !== 10 ||
      allAgentLogins.some(item => item.principal.role !== 'agent')) {
    throw new Error('ten_agent_login_sessions_not_unique_or_role_scoped');
  }

  const mutationAllowed = await loginRuntime.verifyMutationRequest({
    method: 'POST',
    headers: {
      origin: 'https://crm.example.test',
      'content-type': 'application/json',
      'x-csrf-token': csrfToken
    }
  }, principal);
  const mutationDenied = await loginRuntime.verifyMutationRequest({
    method: 'POST',
    headers: {
      origin: 'https://crm.example.test',
      'content-type': 'application/json',
      'x-csrf-token': 'X'.repeat(43)
    }
  }, principal);
  if (mutationAllowed !== true || mutationDenied !== false) {
    throw new Error('provisioned_agent_login_csrf_binding_invalid');
  }
  const badPasswordBody = { username: 'agent.01', password: 'WrongAgentPassword!2026' };
  const badPasswordResponse = await loginRuntime.handleLoginRequest({
    ...loginRequest,
    body: badPasswordBody,
    bodyBytes: Buffer.byteLength(JSON.stringify(badPasswordBody)),
    requestId: randomUUID()
  });
  const inactiveBody = { username: 'agent.failure', password: failurePassword };
  const inactiveResponse = await loginRuntime.handleLoginRequest({
    ...loginRequest,
    body: inactiveBody,
    bodyBytes: Buffer.byteLength(JSON.stringify(inactiveBody)),
    requestId: randomUUID()
  });
  if (badPasswordResponse.status !== 401 || inactiveResponse.status !== 401) {
    throw new Error('invalid_or_inactive_agent_login_was_not_rejected');
  }
  const expectedSessionHash = createHash('sha256').update(sessionToken, 'utf8').digest('hex');
  const expectedCsrfHash = createHash('sha256').update(csrfToken, 'utf8').digest('hex');
  const expectedAgentSessionHashes = allAgentLogins.map(item =>
    createHash('sha256').update(item.sessionToken, 'utf8').digest('hex')
  );
  const storedAgentSessions = await scopedPool.query(
    'SELECT user_id, token_hash FROM key_sessions WHERE token_hash = ANY($1::text[])',
    [expectedAgentSessionHashes]
  );
  if (storedAgentSessions.rowCount !== 10 ||
      new Set(storedAgentSessions.rows.map(row => row.user_id)).size !== 10 ||
      new Set(storedAgentSessions.rows.map(row => row.token_hash)).size !== 10) {
    throw new Error('ten_agent_sessions_not_persisted_as_distinct_hashes');
  }
  const storedSession = await scopedPool.query(
    'SELECT user_id, token_hash, csrf_token_hash, revoked_at FROM key_sessions WHERE token_hash=$1',
    [expectedSessionHash]
  );
  if (storedSession.rowCount !== 1 || storedSession.rows[0].user_id !== principal.userId ||
      storedSession.rows[0].token_hash !== expectedSessionHash ||
      storedSession.rows[0].csrf_token_hash !== expectedCsrfHash ||
      storedSession.rows[0].revoked_at !== null) {
    throw new Error('provisioned_agent_session_hash_persistence_invalid');
  }
  const rawSessionLeaks = await scopedPool.query(
    "SELECT count(*)::int AS count FROM key_audit_events WHERE after_state::text LIKE '%' || $1 || '%' OR before_state::text LIKE '%' || $1 || '%' OR after_state::text LIKE '%' || $2 || '%' OR before_state::text LIKE '%' || $2 || '%'",
    [sessionToken, csrfToken]
  );
  if (Number(rawSessionLeaks.rows[0].count) !== 0) {
    throw new Error('raw_login_session_or_csrf_token_found_in_audit');
  }
  const crmRuntime = createFirstSliceCrmRuntime({ pool: scopedPool, authRuntime: loginRuntime });
  const contactId = randomUUID();
  const leadId = randomUUID();
  const browserContactId = randomUUID();
  const browserLeadId = randomUUID();
  await scopedPool.query(
    'INSERT INTO key_contacts (id, name, phone, email) VALUES ($1,$2,$3,$4)',
    [contactId, 'Synthetic Buyer', '+79990000001', 'buyer-' + leadId + '@example.test']
  );
  await scopedPool.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, request_type, source, channel, interest, status)
     VALUES ($1,$2,'provisioning-acceptance',$3,now(),'purchase','website','phone','new build','new')`,
    [leadId, contactId, 'provisioning-' + leadId]
  );
  await scopedPool.query(
    'INSERT INTO key_contacts (id, name, phone, email) VALUES ($1,$2,$3,$4)',
    [browserContactId, 'Browser Acceptance Buyer', '+79990000002', 'browser-' + browserLeadId + '@example.test']
  );
  await scopedPool.query(
    `INSERT INTO key_contact_points
       (contact_id,kind,display_value,normalized_value,normalization_version,is_primary)
     VALUES
       ($1,'phone','+79990000001','9990000001','ru-v1',true),
       ($1,'email',$2,lower($2),'email-v1',true),
       ($3,'phone','+79990000002','9990000002','ru-v1',true),
       ($3,'email',$4,lower($4),'email-v1',true)`,
    [contactId, 'buyer-' + leadId + '@example.test', browserContactId, 'browser-' + browserLeadId + '@example.test']
  );
  await scopedPool.query(
    `INSERT INTO key_leads
       (lead_id, contact_id, provider, submission_id, received_at, request_type, source, channel, interest, status)
     VALUES ($1,$2,'provisioning-browser-acceptance',$3,now(),NULL,'website','phone','browser acceptance purchase','new')`,
    [browserLeadId, browserContactId, 'provisioning-browser-' + browserLeadId]
  );

  const managerCookie = managerLogin.sessionCookie.split(';', 1)[0];
  const agentCookie = sessionCookie.split(';', 1)[0];
  const secondAgentCookie = secondAgentLogin.sessionCookie.split(';', 1)[0];
  const managerLeadList = await crmRuntime.handleCrmRequest({
    method: 'GET', url: '/api/crm/leads?limit=50', headers: { cookie: managerCookie }
  });
  if (managerLeadList.status !== 200 ||
      !managerLeadList.body.items.some(item => item.lead_id === leadId)) {
    throw new Error('manager_could_not_read_unassigned_agency_lead');
  }
  const unassignedAgentList = await crmRuntime.handleCrmRequest({
    method: 'GET', url: '/api/crm/leads?limit=50', headers: { cookie: agentCookie }
  });
  if (unassignedAgentList.status !== 200 || unassignedAgentList.body.items.some(item => item.lead_id === leadId)) {
    throw new Error('agent_read_unassigned_lead_before_assignment');
  }

  const assignmentUrl = '/api/crm/leads/' + leadId + '/assignment';
  const assignmentPreview = await crmRuntime.handleCrmRequest({
    method: 'GET', url: assignmentUrl, headers: { cookie: managerCookie }
  });
  if (assignmentPreview.status !== 200 || assignmentPreview.body.item.currentAssigneeId !== null ||
      assignmentPreview.body.item.leadVersion !== 1) {
    throw new Error('manager_assignment_preview_did_not_match_unassigned_lead');
  }
  const assignmentPayload = {
    targetAgentId: principal.userId,
    expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1,
    requestId: 'provisioning-assignment-' + randomUUID(),
    taskHandoffs: []
  };
  const assignmentResponse = await crmRuntime.handleCrmRequest({
    method: 'POST',
    url: assignmentUrl,
    headers: {
      cookie: managerCookie,
      origin: 'https://crm.example.test',
      'content-type': 'application/json',
      'x-csrf-token': managerLogin.csrfToken
    },
    body: assignmentPayload
  });
  if (assignmentResponse.status !== 201 || assignmentResponse.body.item.assigneeId !== principal.userId ||
      assignmentResponse.body.item.leadVersion !== 2) {
    throw new Error('manager_could_not_assign_lead_to_provisioned_agent');
  }

  const agentLeadList = await crmRuntime.handleCrmRequest({
    method: 'GET', url: '/api/crm/leads?limit=50', headers: { cookie: agentCookie }
  });
  if (agentLeadList.status !== 200 ||
      !agentLeadList.body.items.some(item => item.lead_id === leadId && item.responsible_user_id === principal.userId)) {
    throw new Error('provisioned_agent_could_not_read_assigned_lead');
  }
  const otherAgentLeadList = await crmRuntime.handleCrmRequest({
    method: 'GET', url: '/api/crm/leads?limit=50', headers: { cookie: secondAgentCookie }
  });
  if (otherAgentLeadList.status !== 200 || otherAgentLeadList.body.items.some(item => item.lead_id === leadId)) {
    throw new Error('lead_scope_leaked_to_another_agent');
  }
  const otherAgentDetail = await crmRuntime.handleCrmRequest({
    method: 'GET', url: '/api/crm/leads/' + leadId, headers: { cookie: secondAgentCookie }
  });
  if (otherAgentDetail.status !== 404) throw new Error('unassigned_agent_could_read_another_agents_lead');

  const interactionPayload = {
    idempotencyKey: 'provisioning-interaction-' + randomUUID(),
    channel: 'phone',
    direction: 'outbound',
    occurredAt: new Date().toISOString(),
    outcome: 'connected',
    notes: 'Synthetic provisioning acceptance interaction',
    nextTask: {
      title: 'Send shortlist',
      description: 'Synthetic follow-up task',
      dueAt: new Date(Date.now() + 3600000).toISOString(),
      priority: 'normal'
    }
  };
  const interactionUrl = '/api/crm/leads/' + leadId + '/interactions';
  const managerInteraction = await crmRuntime.handleCrmRequest({
    method: 'POST',
    url: interactionUrl,
    headers: {
      cookie: managerCookie,
      origin: 'https://crm.example.test',
      'content-type': 'application/json',
      'x-csrf-token': managerLogin.csrfToken
    },
    body: { ...interactionPayload, idempotencyKey: interactionPayload.idempotencyKey + '-manager' }
  });
  if (managerInteraction.status !== 403) throw new Error('manager_was_allowed_agent_only_interaction_action');

  const otherAgentInteraction = await crmRuntime.handleCrmRequest({
    method: 'POST',
    url: interactionUrl,
    headers: {
      cookie: secondAgentCookie,
      origin: 'https://crm.example.test',
      'content-type': 'application/json',
      'x-csrf-token': secondAgentLogin.csrfToken
    },
    body: { ...interactionPayload, idempotencyKey: interactionPayload.idempotencyKey + '-other-agent' }
  });
  if (otherAgentInteraction.status !== 404) throw new Error('unassigned_agent_could_record_interaction');

  const interactionResponse = await crmRuntime.handleCrmRequest({
    method: 'POST',
    url: interactionUrl,
    headers: {
      cookie: agentCookie,
      origin: 'https://crm.example.test',
      'content-type': 'application/json',
      'x-csrf-token': csrfToken
    },
    body: interactionPayload
  });
  if (interactionResponse.status !== 201 || interactionResponse.body.item.duplicate !== false) {
    throw new Error('provisioned_agent_could_not_record_interaction_and_followup');
  }
  const taskList = await crmRuntime.handleCrmRequest({
    method: 'GET', url: '/api/crm/tasks?limit=50', headers: { cookie: agentCookie }
  });
  if (taskList.status !== 200 ||
      !taskList.body.items.some(item => item.id === interactionResponse.body.item.taskId &&
        item.lead_id === leadId && item.assigned_to === principal.userId && item.title === 'Send shortlist')) {
    throw new Error('provisioned_agent_followup_task_not_visible_or_not_self_assigned');
  }
  const flowRows = await scopedPool.query(
    `SELECT i.id AS interaction_id, t.id AS task_id, t.assigned_to, t.created_by,
            count(a.id)::int AS audit_count
       FROM key_interactions i
       JOIN key_tasks t ON t.interaction_id=i.id
       LEFT JOIN key_audit_events a
         ON (a.entity_type='interaction' AND a.entity_id=i.id AND a.event_type='interaction.recorded')
         OR (a.entity_type='task' AND a.entity_id=t.id AND a.event_type='task.created')
      WHERE i.id=$1
      GROUP BY i.id, t.id, t.assigned_to, t.created_by`,
    [interactionResponse.body.item.interactionId]
  );
  if (flowRows.rowCount !== 1 || flowRows.rows[0].task_id !== interactionResponse.body.item.taskId ||
      flowRows.rows[0].assigned_to !== principal.userId || flowRows.rows[0].created_by !== principal.userId ||
      Number(flowRows.rows[0].audit_count) !== 2) {
    throw new Error('provisioned_agent_interaction_task_audit_transaction_invalid');
  }

  const browserAcceptance = spawn(process.execPath, [
    '../../local-admin/scripts/acceptance/first-agency-postgres-browser.mjs'
  ], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DATABASE_URL: cliDatabaseUrl.toString(),
      PGSSL: 'disable',
      KEY_OS_TEST_BROWSER_LEAD_ID: browserLeadId
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let browserStdout = '';
  let browserStderr = '';
  browserAcceptance.stdout.setEncoding('utf8').on('data', chunk => { browserStdout += chunk; });
  browserAcceptance.stderr.setEncoding('utf8').on('data', chunk => { browserStderr += chunk; });
  let browserTimer;
  const browserClose = new Promise((resolve, reject) => {
    browserAcceptance.once('error', reject);
    browserAcceptance.once('close', resolve);
  });
  const browserTimeout = new Promise((_, reject) => {
    browserTimer = setTimeout(() => {
      browserAcceptance.kill('SIGKILL');
      reject(new Error('postgres_browser_acceptance_timed_out'));
    }, 150000);
  });
  const browserExitCode = await Promise.race([browserClose, browserTimeout]);
  clearTimeout(browserTimer);
  if (browserExitCode !== 0) {
    throw new Error('postgres_browser_acceptance_failed: ' + (browserStderr || browserStdout));
  }
  console.log(browserStdout.trim());


  // A 404 alone is not enough: prove the denied former-agent command left no
  // interaction, follow-up task or audit event in the isolated PostgreSQL schema.
  const deniedMutationKey = 'former-agent-after-reassignment';
  const deniedMutationTaskTitle = 'Former agent must not create follow-up';
  const deniedMutationRows = await scopedPool.query(
    `SELECT
       (SELECT count(*)::int FROM key_interactions WHERE lead_id=$1 AND idempotency_key=$2) AS interaction_count,
       (SELECT count(*)::int FROM key_tasks WHERE lead_id=$1 AND title=$3) AS task_count,
       (SELECT count(*)::int FROM key_audit_events WHERE request_id=$2) AS audit_count`,
    [browserLeadId, deniedMutationKey, deniedMutationTaskTitle]
  );
  const deniedMutation = deniedMutationRows.rows[0];
  if (Number(deniedMutation.interaction_count) !== 0 ||
      Number(deniedMutation.task_count) !== 0 ||
      Number(deniedMutation.audit_count) !== 0) {
    throw new Error('former_assignee_denied_interaction_mutation_created_database_rows');
  }
  console.log('PASS: former-assignee interaction denial created no interaction, task or audit rows.');

  for (let index = 1; index <= 10; index += 1) {
    const suffix = String(index).padStart(2, '0');
    const password = 'AgentPassphrase!2026-' + suffix;
    const agent = await scopedPool.query(
      'SELECT u.id, u.active, u.role, c.password_hash, c.activated_at FROM key_users u JOIN key_user_credentials c ON c.user_id=u.id WHERE c.username=$1',
      ['agent.' + suffix]
    );
    if (agent.rowCount !== 1 || agent.rows[0].active !== true ||
        agent.rows[0].role !== 'agent' || !agent.rows[0].password_hash ||
        !agent.rows[0].activated_at ||
        !(await argon2.verifyPassword(agent.rows[0].password_hash, password))) {
      throw new Error('provisioned_agent_' + suffix + '_account_or_login_hash_invalid');
    }
  }
  const rejectedAgent = await scopedPool.query(
    'SELECT user_id FROM key_user_credentials WHERE username=$1', ['agent.rejected']
  );
  if (rejectedAgent.rowCount !== 0) throw new Error('unauthorized_manager_created_an_agent');
  const recoveredAgent = await scopedPool.query(
    'SELECT u.active, c.password_hash, c.activated_at, c.user_id FROM key_users u JOIN key_user_credentials c ON c.user_id=u.id WHERE c.username=$1',
    ['agent.failure']
  );
  if (recoveredAgent.rowCount !== 1 || recoveredAgent.rows[0].active !== true ||
      !recoveredAgent.rows[0].password_hash || !recoveredAgent.rows[0].activated_at ||
      !(await argon2.verifyPassword(recoveredAgent.rows[0].password_hash, recoveryPassword))) {
    throw new Error('valid_password_retry_after_policy_rejection_did_not_activate_account');
  }
  const recoveredTokens = await scopedPool.query(
    "SELECT revoked_at, consumed_at FROM key_user_activation_tokens WHERE user_id=$1 AND purpose='activation'",
    [recoveredAgent.rows[0].user_id]
  );
  if (recoveredTokens.rowCount !== 1 || recoveredTokens.rows[0].revoked_at !== null || !recoveredTokens.rows[0].consumed_at) {
    throw new Error('activation_token_retry_lifecycle_invalid');
  }
  const secretLeaks = await scopedPool.query(
    "SELECT count(*)::int AS count FROM key_audit_events e WHERE EXISTS (SELECT 1 FROM unnest($1::text[]) AS secret(value) WHERE e.before_state::text LIKE '%' || secret.value || '%' OR e.after_state::text LIKE '%' || secret.value || '%')",
    [ [managerPassword, ...agentPasswords, failurePassword, recoveryPassword] ]
  );
  if (Number(secretLeaks.rows[0].count) !== 0) throw new Error('plaintext_password_found_in_audit');
  await rm(preloadDirectory, { recursive: true, force: true });

  console.log('PASS: 10 agents provisioned and activated through the manager CLI.');
  console.log('PASS: provisioned agent authenticated through the real Event Core HTTP login, session, principal and CSRF path.');
  console.log('PASS: manager assignment, assigned-agent lead visibility, interaction and self-assigned follow-up task verified against PostgreSQL 16.');
  console.log('PASS: admin-only CLI provisioning, employee-owned activation, HIBP fail-closed retry, and secret non-disclosure.');
  console.log('PASS: isolated PostgreSQL 16 employee credential lifecycle acceptance.');

} catch (error) {
  console.error(error?.stack || error);
  process.exitCode = 1;
} finally {
  if (pool) await pool.end().catch(() => {});
  if (schemaCreated) {
    await client.query('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE').catch(error => {
      console.error('CLEANUP ERROR:', error?.message || error);
      process.exitCode = 1;
    });
  }
  await client.end().catch(() => {});
}
