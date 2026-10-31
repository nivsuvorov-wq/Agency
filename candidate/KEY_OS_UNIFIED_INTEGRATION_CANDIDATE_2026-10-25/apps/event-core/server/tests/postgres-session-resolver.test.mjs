import test from 'node:test';
import assert from 'node:assert/strict';
import { createPostgresSessionResolver } from '../src/postgres-session-resolver.mjs';

test('resolver rejects missing cookie before database access', async () => {
  let calls = 0;
  const resolve = createPostgresSessionResolver({ pool: { async query() { calls += 1; return { rowCount: 0, rows: [] }; } } });
  assert.equal(await resolve({ headers: {} }), null);
  assert.equal(calls, 0);
});
