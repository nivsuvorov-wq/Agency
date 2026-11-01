import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const migration = await readFile(new URL('../sql/013_employee_sessions.sql', import.meta.url), 'utf8');

test('employee sessions store only token hashes and require explicit expiry values', () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS key_sessions/i);
  assert.match(migration, /token_hash char\(64\) NOT NULL UNIQUE/i);
  assert.match(migration, /csrf_token_hash char\(64\) NOT NULL/i);
  assert.match(migration, /REFERENCES key_users\(id\) ON DELETE RESTRICT/i);
  assert.match(migration, /expires_at timestamptz NOT NULL/i);
  assert.match(migration, /idle_expires_at timestamptz NOT NULL/i);
  assert.match(migration, /idle_expires_at <= expires_at/i);
  assert.doesNotMatch(migration, /DEFAULT\s+now\(\)\s*\+\s*interval/i);
  assert.doesNotMatch(migration, /raw_token|plaintext_token|password/i);
});
