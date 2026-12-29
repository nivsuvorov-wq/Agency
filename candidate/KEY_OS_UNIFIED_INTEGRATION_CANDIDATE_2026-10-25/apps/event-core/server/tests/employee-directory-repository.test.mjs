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
  assert.match(query.sql, /^SELECT agent\\.id, agent\\.display_name, agent\\.email FROM key_users AS agent/);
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
