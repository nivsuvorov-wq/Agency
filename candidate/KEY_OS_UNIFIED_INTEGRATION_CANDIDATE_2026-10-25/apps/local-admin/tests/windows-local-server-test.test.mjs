import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = await readFile(path.resolve(here, '../scripts/windows-local-server-test.ps1'), 'utf8').catch(() => '');
const ignore = await readFile(path.resolve(here, '../.gitignore'), 'utf8');
const compose = await readFile(path.resolve(here, '../../event-core/server/docker-compose.postgres-test.yml'), 'utf8');



test('local server-test PostgreSQL uses the same immutable PostgreSQL 16 image as CI', () => {
  assert.match(compose, /^    image: postgres:16\\.15-alpine@sha256:0cefaabd882e42bcb2a2f3dc56d3ce4770560ba62fd7f197f1a2e008fd5731ab$/m);
  assert.match(script, /^\\$postgresImage = 'postgres:16\\.15-alpine@sha256:0cefaabd882e42bcb2a2f3dc56d3ce4770560ba62fd7f197f1a2e008fd5731ab'$/m);
  assert.match(script, /if \\(\\$LASTEXITCODE -ne 0 -or \\$image -ne \\$postgresImage\\)/);
  assert.match(script, /if \\(\\$image -ne \\$postgresImage\\)/);
});

test('Windows runner targets only the existing loopback PostgreSQL 16 disposable fixture', () => {
  assert.match(script, /docker-compose\.postgres-test\.yml/);
  assert.match(script, /keyos_test/);
  assert.match(script, /127\.0\.0\.1:55432/);
  assert.match(script, /postgres:16\\.15-alpine@sha256:0cefaabd882e42bcb2a2f3dc56d3ce4770560ba62fd7f197f1a2e008fd5731ab/);
  assert.match(script, /Docker Desktop must be running in Linux containers mode/);
  assert.match(script, /KEY_OS_ALLOW_DESTRUCTIVE_TESTS = '1'/);
});

test('database reset is explicit and app-only restart does not rerun migrations', () => {
  assert.match(script, /\[switch\]\$ResetDatabase/);
  assert.match(script, /Use -StartOnly to restart apps, or -ResetDatabase to explicitly erase and rebuild/);
  assert.match(script, /if \(\$StartOnly\)/);
  assert.match(script, /Run the full setup or -ResetDatabase/);
  assert.match(script, /A stopped KEY OS database container already exists/);
});

test('canonical PostgreSQL 16 runtime-role acceptance and manifest migration are reused', () => {
  assert.match(script, /run-runtime-role-postgres16-acceptance\.mjs/);
  assert.match(script, /keyos_migrator_acceptance/);
  assert.match(script, /keyos_runtime_acceptance/);
  assert.match(script, /keyos_bootstrap_owner/);
  assert.match(script, /key_schema_migrations/);
  assert.match(script, /Protect-LocalState/);
  assert.match(script, /postgres-acceptance\.log/);
  assert.match(script, /Get-Content -Path \$acceptanceLog -Tail 60/);
});

test('synthetic acceptance fixtures are cleared while the migration ledger is preserved', () => {
  assert.match(script, /TRUNCATE TABLE/);
  assert.match(script, /tablename <> 'key_schema_migrations'/);
  assert.match(script, /DROP SCHEMA %I CASCADE/);
});

test('runtime processes are loopback-only and Local Admin must use Event Core auth proxy', () => {
  assert.match(script, /HOST=127\.0\.0\.1/);
  assert.match(script, /KEY_EVENT_CORE_URL=http:\/\/127\.0\.0\.1:8787/);
  assert.match(script, /KEY_EVENT_CORE_ORIGIN=https:\/\/localhost:4173/);
  assert.match(script, /KEY_LOCAL_ADMIN_ALLOW_LOOPBACK_HTTP_ORIGIN=true/);
  assert.match(script, /\/health/);
  assert.match(script, /\/ready/);
  assert.match(script, /\/api\/runtime/);
  assert.match(script, /authProxyEnabled -ne \$true/);
  assert.match(script, /function Clear-ApplicationEnvironment/);
  assert.match(script, /Remove-Item "Env:\$name/);
  assert.match(script, /KEY_OS_BOOTSTRAP_ENV/);
});

test('local-only security profile requires explicit approval and generated secrets stay ignored', () => {
  assert.match(script, /ACCEPT LOCAL TEST PROFILE/);
  assert.match(script, /RandomNumberGenerator/);
  assert.match(script, /\.local-test/);
  assert.match(ignore, /^\.local-test\/$/m);
});

test('runner contains no public tunnel, paid hosting or cloud deployment path', () => {
  assert.doesNotMatch(script, /cloudflared|trycloudflare|railway|ngrok|quick.?tunnel/i);
});
