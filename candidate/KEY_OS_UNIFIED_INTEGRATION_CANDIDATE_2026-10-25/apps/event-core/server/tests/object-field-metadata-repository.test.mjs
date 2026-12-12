import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/object-field-metadata-repository.mjs', import.meta.url), 'utf8');

test('custom field writes hold the lead assignment lock through commit', () => {
  const start = source.indexOf('async updateRecordValues(principal, objectKey, recordId, values)');
  const end = source.indexOf('\n    }\n  });', start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const method = source.slice(start, end);

  const begin = method.indexOf("await client.query('BEGIN')");
  const assignmentLock = method.indexOf('AND responsible_user_id=$2::uuid FOR SHARE');
  const managerRecordLock = method.indexOf('`SELECT 1 FROM "${tableName}" WHERE "${primaryKey}"=$1::uuid FOR SHARE`');
  const write = method.indexOf('INSERT INTO key_custom_field_values');
  const commit = method.indexOf("await client.query('COMMIT')");

  assert.ok(begin >= 0);
  assert.ok(assignmentLock > begin);
  assert.ok(managerRecordLock > begin);
  assert.ok(write > assignmentLock);
  assert.ok(commit > write);
  assert.match(method, /finally \\{ client\\.release\\(discardClientError\\); \\}/);
});
