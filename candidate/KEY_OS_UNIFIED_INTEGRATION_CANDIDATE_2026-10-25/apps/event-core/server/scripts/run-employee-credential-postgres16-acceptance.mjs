import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createArgon2idAdapter } from '../src/argon2id-adapter.mjs';
import { createEmployeeCredentialRepository } from '../src/employee-credential-repository.mjs';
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
    '015_argon2_phc_parameter_order.sql'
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

  const managerId = randomUUID();
  const managerPassword = 'ManagerPassphrase!2026';
  const successPassword = 'AgentPassphrase!2026';
  const failurePassword = 'AnotherAgentPassphrase!2026';
  await client.query(
    'INSERT INTO key_users (id, email, display_name, role, active) VALUES ($1,$2,$3,$4,true)',
    [managerId, 'manager-provisioning@example.test', 'Provisioning Test Manager', 'admin']
  );
  await client.query(
    'INSERT INTO key_user_credentials (user_id, username, password_hash, provisioned_by, updated_by, idempotency_key, version, last_request_id) VALUES ($1,$2,NULL,$1,$1,$3,1,$4)',
    [managerId, 'manager1', 'seed-manager-1', 'seed-manager-request']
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
  const managerActivation = await managerRepository.issueActivationToken({
    actorId: managerId,
    userId: managerId,
    expiresAt: new Date(Date.now() + 600000),
    requestId: 'seed-manager-activation'
  });
  await managerRepository.activateAccount({
    token: managerActivation.token,
    password: managerPassword,
    requestId: 'seed-manager-password'
  });

  const cliDatabaseUrl = new URL(connectionString);
  cliDatabaseUrl.searchParams.set('options', '-c search_path=' + schema + ',public');
  const preloadDirectory = await mkdtemp(join(tmpdir(), 'keyos-hibp-'));
  const preloadPath = join(preloadDirectory, 'mock-hibp.mjs');
  await writeFile(preloadPath, [
    "globalThis.fetch = async (url, options) => {",
    "  if (!/^https:\\/\\/api\\.pwnedpasswords\\.com\\/range\\/[A-F0-9]{5}$/.test(String(url))) throw new Error('unexpected_hibp_endpoint');",
    "  if (options?.method !== 'GET' || options?.redirect !== 'error' || options?.headers?.['Add-Padding'] !== 'true') throw new Error('hibp_request_policy_invalid');",
    "  if (process.env.KEY_OS_TEST_HIBP_MODE === 'fail') return new Response('', { status: 503 });",
    "  return new Response('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA:1\\\\r\\\\n', { status: 200 });",
    "};"
  ].join('\n'), 'utf8');

  async function runCli({ username, displayName, managerPasswordInput, agentPassword, hibpMode, managerAuthExpected, expectedCode, expectedMarker }) {
    const prompts = [
      ['Manager username:', 'manager1'],
      ['New agent username:', username],
      ['Agent display name:', displayName],
      ['Agent email (optional):', ''],
      ['Manager password (hidden):', managerPasswordInput]
    ];
    if (managerAuthExpected) {
      prompts.push(
        ['New agent password (hidden):', agentPassword],
        ['Confirm agent password (hidden):', agentPassword],
        ['Type CREATE AGENT:', 'CREATE AGENT']
      );
    }
    const env = {
      ...process.env,
      DATABASE_URL: cliDatabaseUrl.toString(),
      KEY_OS_AGENT_PROVISION_ENV: 'local',
      NODE_ENV: 'test',
      KEY_OS_ARGON2_MEMORY_COST_KIB: '19456',
      KEY_OS_ARGON2_TIME_COST: '2',
      KEY_OS_ARGON2_PARALLELISM: '1',
      KEY_OS_ARGON2_HASH_LENGTH: '32',
      KEY_OS_ARGON2_SALT_LENGTH: '16',
      NODE_OPTIONS: '--import=' + preloadPath,
      KEY_OS_TEST_HIBP_MODE: hibpMode
    };
    return new Promise((resolve, reject) => {
      const child = spawn('script', ['-qefc', 'node scripts/provision-local-agent.mjs', '/dev/null'], {
        cwd: process.cwd(),
        env,
        stdio: ['pipe', 'pipe', 'pipe']
      });
      let output = '';
      let sent = 0;
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        child.kill('SIGKILL');
        reject(new Error('provisioning_cli_timed_out'));
      }, 60000);
      const consume = chunk => {
        output += chunk.toString('utf8');
        while (sent < prompts.length && output.includes(prompts[sent][0])) {
          child.stdin.write(prompts[sent][1] + '\n');
          sent += 1;
        }
        if (sent === prompts.length) child.stdin.end();
      };
      child.stdout.on('data', consume);
      child.stderr.on('data', consume);
      child.on('error', error => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      });
      child.on('close', code => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const secrets = [managerPassword, managerPasswordInput, agentPassword].filter(Boolean);
        const safeOutput = secrets.reduce((value, secret) => value.replaceAll(secret, '[REDACTED]'), output);
        if (sent !== prompts.length) return reject(new Error('provisioning_cli_prompt_sequence_incomplete'));
        if (code !== expectedCode) return reject(new Error('provisioning_cli_exit_code_unexpected: ' + safeOutput));
        if (!output.includes(expectedMarker)) return reject(new Error('provisioning_cli_result_marker_missing: ' + safeOutput));
        if (secrets.some(secret => output.includes(secret))) return reject(new Error('provisioning_cli_echoed_a_password'));
        if (/\b[A-Za-z0-9_-]{43}\b/.test(output)) return reject(new Error('provisioning_cli_exposed_a_one_time_token'));
        resolve(output);
      });
    });
  }

  await runCli({
    username: 'agent.rejected',
    displayName: 'Rejected Agent',
    managerPasswordInput: 'WrongManagerPassphrase!2026',
    agentPassword: 'RejectedAgentPassphrase!2026',
    hibpMode: 'ok',
    managerAuthExpected: false,
    expectedCode: 1,
    expectedMarker: 'manager_authentication_rejected'
  });
  const agentPasswords = [];
  for (let index = 1; index <= 10; index += 1) {
    const suffix = String(index).padStart(2, '0');
    const password = 'AgentPassphrase!2026-' + suffix;
    agentPasswords.push(password);
    await runCli({
      username: 'agent.' + suffix,
      displayName: 'Provisioned Agent ' + suffix,
      managerPasswordInput: managerPassword,
      agentPassword: password,
      hibpMode: 'ok',
      managerAuthExpected: true,
      expectedCode: 0,
      expectedMarker: 'Agent account created and activated.'
    });
  }
  await runCli({
    username: 'agent.failure',
    displayName: 'Failure Agent',
    managerPasswordInput: managerPassword,
    agentPassword: failurePassword,
    hibpMode: 'fail',
    managerAuthExpected: true,
    expectedCode: 1,
    expectedMarker: 'invalid_password_policy'
  });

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
  const failedAgent = await scopedPool.query(
    'SELECT u.active, c.password_hash, c.activated_at, c.user_id FROM key_users u JOIN key_user_credentials c ON c.user_id=u.id WHERE c.username=$1',
    ['agent.failure']
  );
  if (failedAgent.rowCount !== 1 || failedAgent.rows[0].active !== false ||
      failedAgent.rows[0].password_hash !== null || failedAgent.rows[0].activated_at !== null) {
    throw new Error('failed_activation_cleanup_left_an_active_credential');
  }
  const failedTokens = await scopedPool.query(
    "SELECT revoked_at, consumed_at FROM key_user_activation_tokens WHERE user_id=$1 AND purpose='activation'",
    [failedAgent.rows[0].user_id]
  );
  if (failedTokens.rowCount !== 1 || !failedTokens.rows[0].revoked_at || failedTokens.rows[0].consumed_at) {
    throw new Error('failed_activation_token_was_not_revoked');
  }
  const secretLeaks = await scopedPool.query(
    "SELECT count(*)::int AS count FROM key_audit_events e WHERE EXISTS (SELECT 1 FROM unnest($1::text[]) AS secret(value) WHERE e.before_state::text LIKE '%' || secret.value || '%' OR e.after_state::text LIKE '%' || secret.value || '%')",
    [ [managerPassword, ...agentPasswords, failurePassword] ]
  );
  if (Number(secretLeaks.rows[0].count) !== 0) throw new Error('plaintext_password_found_in_audit');
  await rm(preloadDirectory, { recursive: true, force: true });

  console.log('PASS: 10 agents provisioned and activated through the manager CLI.');
  console.log('PASS: local CLI manager authentication, agent activation, HIBP fail-closed cleanup, and secret non-disclosure.');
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
