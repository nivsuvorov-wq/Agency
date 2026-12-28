import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDockerExecInvocation } from './postgres-backup-restore-assertions.mjs';

test('docker exec inherits the backup password without placing it in argv', () => {
  const password = 'test-secret-that-must-not-appear-in-argv';
  const invocation = buildDockerExecInvocation(
    'keyos-eventcore-postgres',
    ['pg_dump', '--dbname=keyos_test'],
    { password }
  );

  assert.deepEqual(invocation.args, [
    'exec',
    '--env',
    'PGPASSWORD',
    'keyos-eventcore-postgres',
    'pg_dump',
    '--dbname=keyos_test'
  ]);
  assert.equal(invocation.args.some(argument => argument.includes(password)), false);
  assert.equal(invocation.env.PGPASSWORD, password);
});

test('docker exec does not add a password argument when no password is supplied', () => {
  const invocation = buildDockerExecInvocation(
    'keyos-eventcore-postgres',
    ['pg_restore', '--list']
  );

  assert.deepEqual(invocation.args, [
    'exec',
    'keyos-eventcore-postgres',
    'pg_restore',
    '--list'
  ]);
});
