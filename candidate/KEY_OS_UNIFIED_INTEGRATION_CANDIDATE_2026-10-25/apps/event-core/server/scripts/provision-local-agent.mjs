#!/usr/bin/env node
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout, stderr } from 'node:process';
import { Pool } from 'pg';
import { createArgon2idAdapter } from '../src/argon2id-adapter.mjs';
import { createEmployeeCredentialRepository } from '../src/employee-credential-repository.mjs';
import { createEmployeePasswordPolicy } from '../src/employee-password-policy.mjs';
import { createPwnedPasswordChecker } from '../src/pwned-password-checker.mjs';

function required(name) {
  const value = process.env[name];
  if (typeof value !== 'string' || !value.trim()) throw new Error('missing_required_environment:' + name);
  return value.trim();
}
function positiveInteger(name, min = 1) {
  const raw = required(name);
  if (!/^[0-9]+$/.test(raw)) throw new Error('invalid_environment:' + name);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min) throw new Error('invalid_environment:' + name);
  return value;
}
function assertLocalDatabase(databaseUrl) {
  const target = new URL(databaseUrl);
  const localHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
  if (!['postgres:', 'postgresql:'].includes(target.protocol) || !localHosts.has(target.hostname)) {
    throw new Error('local_agent_provisioning_requires_loopback_postgres');
  }
  return target;
}
async function readTtyLine(prompt, { echo = false } = {}) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') throw new Error('interactive_tty_required');
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding('utf8');
  return new Promise((resolvePromise, reject) => {
    let value = '';
    const cleanup = () => {
      stdin.removeListener('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
    };
    const onData = chunk => {
      for (const char of chunk) {
        if (char === '\u0003') {
          cleanup();
          stdout.write('\n');
          reject(new Error('cancelled'));
          return;
        }
        if (char === '\r' || char === '\n') {
          cleanup();
          stdout.write('\n');
          resolvePromise(value);
          return;
        }
        if (char === '\u007f' || char === '\b') {
          if (value.length > 0) {
            value = Array.from(value).slice(0, -1).join('');
            if (echo) stdout.write('\b \b');
          }
          continue;
        }
        if (char >= ' ' && char !== '\u007f') {
          value += char;
          if (echo) stdout.write(char);
        }
      }
    };
    stdin.on('data', onData);
    stdout.write(prompt);
  });
}
async function readHidden(prompt) {
  return readTtyLine(prompt);
}
function trace(stage) { if (process.env.KEY_OS_AGENT_PROVISION_TRACE === '1') stderr.write('[provisioning] ' + stage + '\n'); }
function isManager(actor) { return ['manager', 'admin'].includes(actor?.role); }
function createProvisioningPolicies() {
  const agentTargetOnly = ({ actor, target }) => isManager(actor) && target?.role === 'agent';
  return Object.freeze({
    authorizeProvisionEmployee: ({ actor, employee }) => isManager(actor) && employee?.role === 'agent',
    authorizeIssueActivationToken: agentTargetOnly,
    authorizeIssuePasswordResetToken: agentTargetOnly,
    authorizeDeactivateEmployee: agentTargetOnly
  });
}
async function authenticateManager(pool, argon2, username, password) {
  const result = await pool.query(
    `SELECT c.user_id, c.password_hash, u.role, u.active
     FROM key_user_credentials AS c
     JOIN key_users AS u ON u.id=c.user_id
     WHERE c.username_normalized=lower($1)
     LIMIT 1`,
    [username]
  );
  const row = result.rows[0];
  if (!row || row.active !== true || !isManager({ role: row.role }) || typeof row.password_hash !== 'string') throw new Error('manager_authentication_rejected');
  let valid = false;
  try { valid = await argon2.verifyPassword(row.password_hash, password); }
  catch { throw new Error('manager_authentication_rejected'); }
  if (valid !== true) throw new Error('manager_authentication_rejected');
  return Object.freeze({ id: row.user_id, role: row.role });
}
async function main() {
  if (process.env.NODE_ENV === 'production' || required('KEY_OS_AGENT_PROVISION_ENV') !== 'local') throw new Error('agent_provisioning_is_local_environment_only');
  if (!stdin.isTTY || !stdout.isTTY) throw new Error('interactive_tty_required');
  const databaseUrl = required('DATABASE_URL');
  const target = assertLocalDatabase(databaseUrl);
  const argon2 = createArgon2idAdapter({
    memoryCostKiB: positiveInteger('KEY_OS_ARGON2_MEMORY_COST_KIB'),
    timeCost: positiveInteger('KEY_OS_ARGON2_TIME_COST'),
    parallelism: positiveInteger('KEY_OS_ARGON2_PARALLELISM'),
    hashLength: positiveInteger('KEY_OS_ARGON2_HASH_LENGTH', 16),
    saltLength: positiveInteger('KEY_OS_ARGON2_SALT_LENGTH', 16)
  });
  const isCommonOrCompromised = createPwnedPasswordChecker();
  const sharedPasswordPolicy = createEmployeePasswordPolicy({ isCommonOrCompromised });
  const rl = createInterface({ input: stdin, output: stdout });
  let pool, repository, actor, provisionedUserId;
  try {
    stdout.write('\nKEY OS — local agent provisioning\n');
    stdout.write('Creates one active agent account in loopback PostgreSQL. No manager/admin roles can be created.\n');
    stdout.write('Compromised-password screening uses HIBP Pwned Passwords k-anonymity; only a 5-character SHA-1 prefix is sent. Network/checker errors reject the password.\n\n');
    const managerUsername = (await rl.question('Manager username: ')).trim();
    const username = (await rl.question('New agent username: ')).trim();
    const displayName = (await rl.question('Agent display name: ')).trim();
    const email = (await rl.question('Agent email (optional): ')).trim() || null;
    rl.close();
    const managerPassword = await readHidden('Manager password (hidden): ');
    if (Buffer.byteLength(managerPassword, 'utf8') > 1024) throw new Error('manager_password_exceeds_1024_byte_limit');
    pool = new Pool({ connectionString: databaseUrl, ssl: false, max: 1 });
    actor = await authenticateManager(pool, argon2, managerUsername, managerPassword);
    trace('manager_authenticated');
    const agentPassword = await readHidden('New agent password (hidden): ');
    const confirmation = await readHidden('Confirm agent password (hidden): ');
    if (agentPassword !== confirmation) throw new Error('password_confirmation_mismatch');
    if (agentPassword === managerPassword) throw new Error('agent_password_must_differ_from_manager_password');
    if (Buffer.byteLength(agentPassword, 'utf8') > 1024) throw new Error('password_exceeds_1024_byte_limit');
    const confirmationText = await readTtyLine(
      '\nCreate agent in local database "' + target.pathname.slice(1) + '"? Type CREATE AGENT: ',
      { echo: true }
    );
    if (confirmationText !== 'CREATE AGENT') throw new Error('agent_provisioning_confirmation_failed');
    trace('confirmation_accepted');
    repository = createEmployeeCredentialRepository({
      pool,
      hashPassword: argon2.hashPassword,
      passwordPolicy: async (password, context = {}) =>
        Buffer.byteLength(password, 'utf8') <= 1024 && await sharedPasswordPolicy(password, context),
      ...createProvisioningPolicies()
    });
    trace('provision_employee:start');
    const provisioned = await repository.provisionEmployee({
      actorId: actor.id, username, displayName, email, role: 'agent',
      idempotencyKey: randomUUID(), requestId: randomUUID()
    });
    if (provisioned.duplicate) throw new Error('Provisioning returned an existing idempotent result; refusing to activate or deactivate an existing account.');
    trace('provision_employee:complete');
    provisionedUserId = provisioned.userId;
    trace('activation_token:start');
    const activation = await repository.issueActivationToken({
      actorId: actor.id, userId: provisionedUserId,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000), requestId: randomUUID()
    });
    trace('activation_token:complete');
    trace('activate_account:start');
    await repository.activateAccount({ token: activation.token, password: agentPassword, requestId: randomUUID() });
    trace('activate_account:complete');
    trace('success');
    stdout.write('\nAgent account created and activated.\n');
    stdout.write('Username: ' + provisioned.username + '\n');
    stdout.write('User ID: ' + provisioned.userId + '\n');
    stdout.write('Role: agent\n');
  } catch (error) {
    if (repository && actor && provisionedUserId) {
      try { await repository.deactivateEmployee({ actorId: actor.id, userId: provisionedUserId, requestId: randomUUID() }); }
      catch { stderr.write('WARNING: automatic cleanup failed; the incomplete account requires owner review.\n'); }
    }
    throw error;
  } finally {
    rl.close();
    if (pool) await pool.end();
  }
}
main().catch(error => {
  stderr.write('Agent provisioning failed: ' + (error?.message || 'unknown_error') + '\n');
  process.exitCode = 1;
});
