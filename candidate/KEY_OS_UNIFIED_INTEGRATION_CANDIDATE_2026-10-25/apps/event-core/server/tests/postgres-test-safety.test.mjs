import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePostgresTestTarget } from '../src/postgres-test-safety.mjs';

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
