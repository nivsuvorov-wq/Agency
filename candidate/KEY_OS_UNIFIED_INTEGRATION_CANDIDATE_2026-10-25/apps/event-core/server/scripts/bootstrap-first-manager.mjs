#!/usr/bin/env node
import { Pool } from 'pg';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout, stderr } from 'node:process';
import { createArgon2idAdapter } from '../src/argon2id-adapter.mjs';
import { bootstrapFirstManager } from '../src/first-manager-bootstrap.mjs';
import { createEmployeePasswordPolicy } from '../src/employee-password-policy.mjs';
import { createPwnedPasswordChecker } from '../src/pwned-password-checker.mjs';

function required(name) {
  const value = process.env[name];
  if (typeof value !== 'string' || !value.trim()) throw new Error('missing_required_environment:' + name);
  return value.trim();
}
function positiveInteger(name, min = 1, max = Number.MAX_SAFE_INTEGER) {
  const raw = required(name);
  if (!/^[0-9]+$/.test(raw)) throw new Error('invalid_environment:' + name);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error('invalid_environment:' + name);
  return value;
}
function assertLocalDatabase(databaseUrl) {
  let target;
  try { target = new URL(databaseUrl); }
  catch { throw new Error('first_manager_bootstrap_database_url_invalid'); }
  const localHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
  if (!['postgres:', 'postgresql:'].includes(target.protocol) ||
      !localHosts.has(target.hostname.toLowerCase())) {
    throw new Error('first_manager_bootstrap_requires_loopback_postgres');
  }
  return target;
}

async function readHidden(prompt) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    throw new Error('interactive_tty_required_for_password_input');
  }
  stdout.write(prompt);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding('utf8');
  return new Promise((resolve, reject) => {
    let value = '';
    const onData = chunk => {
      for (const char of chunk) {
        if (char === '\u0003') {
          cleanup();
          reject(new Error('cancelled'));
          return;
        }
        if (char === '\r' || char === '\n') {
          cleanup();
          stdout.write('\n');
          resolve(value);
          return;
        }
        if (char === '\u007f' || char === '\b') {
          value = Array.from(value).slice(0, -1).join('');
          continue;
        }
        if (char >= ' ' && char !== '\u007f') value += char;
      }
    };
    const cleanup = () => {
      stdin.removeListener('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
    };
    stdin.on('data', onData);
  });
}

async function main() {
  if (process.env.NODE_ENV === 'production' || required('KEY_OS_BOOTSTRAP_ENV') !== 'local') {
    throw new Error('bootstrap_is_local_environment_only');
  }
  if (!stdin.isTTY || !stdout.isTTY) throw new Error('interactive_tty_required');
  const databaseUrl = required('DATABASE_URL');
  const target = assertLocalDatabase(databaseUrl);
  const passwordMinLength = positiveInteger('KEY_OS_PASSWORD_MIN_LENGTH', 12, 128);
  const argon2 = createArgon2idAdapter({
    memoryCostKiB: positiveInteger('KEY_OS_ARGON2_MEMORY_COST_KIB'),
    timeCost: positiveInteger('KEY_OS_ARGON2_TIME_COST'),
    parallelism: positiveInteger('KEY_OS_ARGON2_PARALLELISM'),
    hashLength: positiveInteger('KEY_OS_ARGON2_HASH_LENGTH', 16),
    saltLength: positiveInteger('KEY_OS_ARGON2_SALT_LENGTH', 16)
  });

  let pool;
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    stdout.write('\nKEY OS — one-time first manager bootstrap\n');
    stdout.write('Environment: local only. Existing manager/admin accounts block this command.\n\n');
    const username = (await rl.question('Username: ')).trim();
    const displayName = (await rl.question('Display name: ')).trim();
    const email = (await rl.question('Email (optional): ')).trim() || null;
    rl.close();

    const password = await readHidden('Password (hidden): ');
    const confirmation = await readHidden('Confirm password (hidden): ');
    if (password !== confirmation) throw new Error('password_confirmation_mismatch');

    const confirmationText = await new Promise(resolve => {
      const confirmRl = createInterface({ input: stdin, output: stdout });
      confirmRl.question(
        '\nCreate the FIRST manager in database "' + target.pathname.slice(1) +
        '" on host "' + target.hostname + '"? Type CREATE FIRST MANAGER: ',
        answer => { confirmRl.close(); resolve(answer); }
      );
    });
    if (confirmationText !== 'CREATE FIRST MANAGER') throw new Error('bootstrap_confirmation_failed');

    pool = new Pool({
      connectionString: databaseUrl,
      ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: true },
      max: 1
    });
    const passwordPolicy = createEmployeePasswordPolicy({
      isCommonOrCompromised: createPwnedPasswordChecker()
    });
    const result = await bootstrapFirstManager({
      pool,
      hashPassword: argon2.hashPassword,
      passwordPolicy,
      input: { username, displayName, email, password, passwordMinLength }
    });
    stdout.write('\nCreated first manager: ' + result.username + ' (' + result.userId + ').\n');
    stdout.write('Manager login uses the normal password-authenticated session; MFA is deferred for all roles in the first slice.\n');
  } finally {
    rl.close();
    if (pool) await pool.end();
  }
}

main().catch(error => {
  stderr.write('Bootstrap failed: ' + (error?.message || 'unknown_error') + '\n');
  process.exitCode = 1;
});
