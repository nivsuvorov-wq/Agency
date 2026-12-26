import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const migration = await readFile(new URL('../sql/014_employee_credentials.sql', import.meta.url), 'utf8');
const phcCompatibilityMigration = await readFile(new URL('../sql/015_argon2_phc_parameter_order.sql', import.meta.url), 'utf8');
const firstLoginMigration = await readFile(new URL('../sql/027_employee_temporary_password_first_login.sql', import.meta.url), 'utf8');

test('employee identity uses an immutable assigned username and optional work email', () => {
  assert.match(migration, /ALTER TABLE key_users ALTER COLUMN email DROP NOT NULL/i);
  assert.match(migration, /username_normalized text GENERATED ALWAYS AS \(lower\(btrim\(username\)\)\) STORED/i);
  assert.match(migration, /key_user_credentials_username_uq UNIQUE \(username_normalized\)/i);
  assert.match(migration, /employee credential identity and username are immutable/i);
});

test('credentials accept only Argon2id PHC hashes and do not contain a default password', () => {
  assert.ok(migration.includes('argon2id'), 'credential hash must use Argon2id');
  assert.match(migration, /password_hash IS NULL AND activated_at IS NULL/i);
  assert.match(migration, /password_hash IS NOT NULL AND activated_at IS NOT NULL/i);
  assert.doesNotMatch(migration, /DEFAULT\s+'[^']+'/i);
});

test('Argon2id PHC validation accepts both established and node-argon2 parameter orderings', () => {
  assert.match(migration, /m=\[1-9\]\[0-9\]\*,t=\[1-9\]\[0-9\]\*,p=\[1-9\]\[0-9\]\*/);
  assert.match(phcCompatibilityMigration, /t=\[1-9\]\[0-9\]\*,p=\[1-9\]\[0-9\]\*\|p=\[1-9\]\[0-9\]\*,t=\[1-9\]\[0-9\]\*/);
});

test('activation and reset tokens are hash-only and one-time', () => {
  assert.match(migration, /token_hash char\(64\) NOT NULL UNIQUE/i);
  assert.match(migration, /purpose IN \('activation', 'password_reset'\)/i);
  assert.match(migration, /consumed_at IS NULL AND revoked_at IS NULL/i);
  assert.match(migration, /one-time token permits exactly one terminal transition/i);
  assert.match(migration, /employee activation\/reset tokens cannot be deleted/i);
  assert.match(migration, /key_user_activation_tokens_one_live_purpose_uq/i);
});

test('credential and token lifecycle changes append to the shared audit ledger', () => {
  assert.match(migration, /INSERT INTO key_audit_events/i);
  assert.match(migration, /auth\.employee\.provisioned/i);
  assert.match(migration, /auth\.employee\.activation_token_issued/i);
  assert.match(migration, /auth\.employee\.password_reset_token_issued/i);
});


test('temporary passwords require a forced first-login change and expire', () => {
  assert.match(firstLoginMigration, /ADD COLUMN must_change_password boolean NOT NULL DEFAULT false/i);
  assert.match(firstLoginMigration, /ADD COLUMN temporary_password_expires_at timestamptz/i);
  assert.match(firstLoginMigration, /must_change_password = true[\\s\\S]*temporary_password_expires_at IS NOT NULL/i);
  assert.match(firstLoginMigration, /auth\\.employee\\.temporary_password_issued/i);
  assert.match(firstLoginMigration, /auth\\.employee\\.first_login_password_changed/i);
});

test('first-login challenges are hash-only, short-lived, version-bound and single-live', () => {
  assert.match(firstLoginMigration, /purpose IN \\('mfa_enrollment', 'mfa_login', 'first_login_change'\\)/i);
  assert.match(firstLoginMigration, /ADD COLUMN credential_version bigint/i);
  assert.match(firstLoginMigration, /credential_version IS NOT NULL AND credential_version > 0/i);
  assert.match(firstLoginMigration, /one_live_first_login_uq/i);
  assert.match(firstLoginMigration, /first_login_challenge_issued/i);
  assert.match(firstLoginMigration, /first_login_challenge_consumed/i);
  assert.doesNotMatch(firstLoginMigration, /temporary_password text|challenge_token text/i);
});
