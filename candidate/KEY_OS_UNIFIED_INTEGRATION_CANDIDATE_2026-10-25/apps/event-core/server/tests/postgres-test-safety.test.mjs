import test from 'node:test';
import assert from 'node:assert/strict';
import { assertLivePostgresTestTarget, validatePostgresTestTarget } from '../src/postgres-test-safety.mjs';

const valid = {
  connectionString: 'postgres://keyos_test:keyos_test_local_only@127.0.0.1:55432/keyos_test',
  allowDestructiveTests: '1'
};

test('acceptance target accepts only the declared disposable loopback target', () => {
  assert.deepEqual(validatePostgresTestTarget(valid), {
    database: 'keyos_test', host: '127.0.0.1', port: '55432'
  });
});

test('acceptance target requires explicit destructive-test opt-in', () => {
  assert.throws(() => validatePostgresTestTarget({ ...valid, allowDestructiveTests: undefined }), /KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1/);
});

test('acceptance target rejects non-loopback hosts', () => {
  assert.throws(() => validatePostgresTestTarget({
    ...valid, connectionString: 'postgres://keyos_test:pw@db.example.com:5432/keyos_test'
  }), /host must be loopback/);
});

test('acceptance target rejects databases outside the exact disposable name', () => {
  assert.throws(() => validatePostgresTestTarget({
    ...valid, connectionString: 'postgres://keyos_test:pw@127.0.0.1:5432/production'
  }), /database name must be exactly/);
});

test('acceptance target rejects unexpected database users', () => {
  assert.throws(() => validatePostgresTestTarget({
    ...valid, connectionString: 'postgres://postgres:pw@127.0.0.1:5432/keyos_test'
  }), /database user must be exactly/);
});

test('acceptance target rejects non-PostgreSQL URLs', () => {
  assert.throws(() => validatePostgresTestTarget({
    ...valid, connectionString: 'https://127.0.0.1/keyos_test'
  }), /PostgreSQL protocol/);
});

function liveClient({ identity = {}, objects = {}, staleSchemas = 0 } = {}) {
  const calls = [];
  return {
    calls,
    async query(sql) {
      calls.push(sql);
      if (sql.includes('current_database()')) return { rows: [{
        database: 'keyos_test', username: 'keyos_test', version_num: 160004,
        server_address: '127.0.0.1', client_address: '127.0.0.1', ...identity
      }] };
      if (sql.includes('AS relations')) return { rows: [{
        relations: 0, routines: 0, types: 0, extensions: 0, ...objects
      }] };
      if (sql.includes('information_schema.schemata')) return {
        rowCount: staleSchemas,
        rows: Array.from({ length: staleSchemas }, (_, i) => ({ schema_name: 'keyos_it_stale_' + i }))
      };
      throw new Error('unexpected_test_query');
    }
  };
}

test('live acceptance guard verifies exact PostgreSQL 16 loopback identity and clean public schema', async () => {
  const client = liveClient();
  const result = await assertLivePostgresTestTarget(client, valid);
  assert.equal(result.database, 'keyos_test');
  assert.equal(result.serverAddress, '127.0.0.1');
  assert.equal(result.clientAddress, '127.0.0.1');
  assert.equal(client.calls.length, 3);
});

test('live acceptance guard rejects Unix socket / unknown server address', async () => {
  const client = liveClient({ identity: { server_address: null } });
  await assert.rejects(assertLivePostgresTestTarget(client, valid), /TCP server address must be loopback or RFC1918 private/);
});

test('live acceptance guard rejects a non-empty public schema even without tables', async () => {
  const client = liveClient({ objects: { routines: 1 } });
  await assert.rejects(assertLivePostgresTestTarget(client, valid), /public schema is not empty/);
});

test('live acceptance guard rejects stale test schemas', async () => {
  const client = liveClient({ staleSchemas: 1 });
  await assert.rejects(assertLivePostgresTestTarget(client, valid), /stale keyos_it_\*/);
});

test('live acceptance guard rejects unexpected live database identity and version', async () => {
  const wrongDatabase = liveClient({ identity: { database: 'production' } });
  await assert.rejects(assertLivePostgresTestTarget(wrongDatabase, valid), /live database\/user/);
  const wrongVersion = liveClient({ identity: { version_num: 170000 } });
  await assert.rejects(assertLivePostgresTestTarget(wrongVersion, valid), /PostgreSQL 16 required/);
});
test('live acceptance guard accepts a private Docker bridge address', async () => {
  const client = liveClient({ identity: { server_address: '172.20.0.2', client_address: '172.20.0.1' } });
  const result = await assertLivePostgresTestTarget(client, valid);
  assert.equal(result.serverAddress, '172.20.0.2');
  assert.equal(result.clientAddress, '172.20.0.1');
});

test('live acceptance guard rejects public server and client addresses', async () => {
  const publicServer = liveClient({ identity: { server_address: '198.51.100.10' } });
  await assert.rejects(assertLivePostgresTestTarget(publicServer, valid), /server address must be loopback or RFC1918 private/);
  const publicClient = liveClient({ identity: { client_address: '198.51.100.11' } });
  await assert.rejects(assertLivePostgresTestTarget(publicClient, valid), /client address must be loopback or RFC1918 private/);
});

test('acceptance target accepts GitHub Actions dynamically allocated loopback PostgreSQL ports', () => {
  const target = validatePostgresTestTarget({
    ...valid,
    connectionString: 'postgres://keyos_test:keyos_test_local_only@127.0.0.1:49153/keyos_test'
  });
  assert.deepEqual(target, { database: 'keyos_test', host: '127.0.0.1', port: '49153' });
});
