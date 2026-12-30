import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeDirectoryRepository } from '../src/employee-directory-repository.mjs';

const manager = { userId: 'a8b0d1e2-1234-4234-9234-123456789abc', role: 'manager', active: true, authMethod: 'server-session', sessionIdHash: 'a'.repeat(64) };

test('returns only active agents and minimal directory fields', async () => {
  let query;
  const repository = createEmployeeDirectoryRepository({ async query(sql, values) {
    query = { sql, values };
    return { rows: [{ id: 'b8b0d1e2-1234-4234-9234-123456789abc', display_name: 'Agent', email: 'agent@example.test' }] };
  } });
  const rows = await repository.listAssignableAgents(manager);
  assert.equal(rows.length, 1);
  assert.match(query.sql, /agent\.role='agent' AND agent\.active=true/);
  assert.match(query.sql, /manager\.role='manager' AND manager\.active=true/);
  assert.deepEqual(query.values, [manager.userId, 100]);
  assert.match(query.sql, /^SELECT agent\.id, agent\.display_name, agent\.email FROM key_users AS agent/);
  assert.doesNotMatch(query.sql, /password|session|phone|created_at|updated_at/);
});

test('denies agents, malformed principals and non-server sessions before database access', async () => {
  let queries = 0;
  const repository = createEmployeeDirectoryRepository({ async query() { queries++; return { rows: [] }; } });
  await assert.rejects(repository.listAssignableAgents({ ...manager, role: 'agent' }), error => error.status === 403);
  await assert.rejects(repository.listAssignableAgents({ ...manager, sessionIdHash: 'bad' }), error => error.status === 403);
  await assert.rejects(repository.listAssignableAgents({ ...manager, authMethod: 'browser' }), error => error.status === 403);
  assert.equal(queries, 0);
});

const admin = { userId: 'c8b0d1e2-1234-4234-9234-123456789abc', role: 'admin', active: true, authMethod: 'server-session', sessionIdHash: 'b'.repeat(64) };

test('admin directory returns all active and inactive agents with exactly the approved five fields', async () => {
  let query;
  const repository = createEmployeeDirectoryRepository({ async query(sql, values) {
    query = { sql, values };
    return { rows: [
      { id: 'd8b0d1e2-1234-4234-9234-123456789abc', username: 'agent.one', display_name: 'Agent One', active: true, activated_at: new Date('2026-12-01T10:00:00Z') },
      { id: 'e8b0d1e2-1234-4234-9234-123456789abc', username: 'agent.two', display_name: 'Agent Two', active: false, activated_at: null }
    ] };
  } });
  const rows = await repository.listAdminEmployeeDirectory(admin);
  assert.deepEqual(rows.map(row => Object.keys(row)), [
    ['id', 'username', 'displayName', 'active', 'activatedAt'],
    ['id', 'username', 'displayName', 'active', 'activatedAt']
  ]);
  assert.equal(rows.length, 2, 'inactive accounts remain visible for administration');
  assert.equal(rows[0].active, true);
  assert.equal(rows[1].active, false);
  assert.equal(rows[1].activatedAt, null);
  assert.match(query.sql, /users\.role='agent'/);
  assert.match(query.sql, /JOIN key_user_credentials AS credentials/);
  assert.match(query.sql, /credentials\.activated_at/);
  assert.deepEqual(query.values, [100]);
  assert.doesNotMatch(query.sql, /email|password_hash|token|session|phone|audit|metadata/i);
});

test('admin directory denies non-admin and non-server principals before database access', async () => {
  let queries = 0;
  const repository = createEmployeeDirectoryRepository({ async query() { queries++; return { rows: [] }; } });
  for (const principal of [
    { ...admin, role: 'manager' },
    { ...admin, role: 'agent' },
    { ...admin, active: false },
    { ...admin, authMethod: 'browser' },
    { ...admin, sessionIdHash: 'not-a-session-hash' },
    { ...admin, userId: 'not-a-uuid' }
  ]) {
    await assert.rejects(repository.listAdminEmployeeDirectory(principal), error => error.status === 403);
  }
  await assert.rejects(repository.listAdminEmployeeDirectory(admin, { limit: 101 }), error => error.status === 403);
  assert.equal(queries, 0);
});
