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
  const commit = method.lastIndexOf("await client.query('COMMIT')");

  assert.ok(begin >= 0);
  assert.ok(assignmentLock > begin);
  assert.ok(managerRecordLock > begin);
  assert.ok(write > assignmentLock);
  assert.ok(commit > write);
  assert.match(method, /finally \{ client\.release\(discardClientError\); \}/);
});


test('listObjects filters role-hidden fields and never returns field settings', async () => {
  const { createObjectFieldMetadataRepository } = await import('../src/object-field-metadata-repository.mjs');
  const userId = '11111111-1111-4111-8111-111111111111';
  const fields = [
    { id: 'field-visible-agent', field_key: 'visible_agent', settings: { agentVisible: true, managerVisible: true } },
    { id: 'field-hidden-agent', field_key: 'hidden_agent', settings: { agentVisible: false, managerVisible: true } },
    { id: 'field-hidden-manager', field_key: 'hidden_manager', settings: { agentVisible: true, managerVisible: false } },
    { id: 'field-default-visible', field_key: 'default_visible', settings: null }
  ];
  const pool = { query: async () => ({ rows: [{
    id: 'object-1', object_key: 'leads', table_name: 'key_leads',
    label_singular: 'Lead', label_plural: 'Leads', fields
  }] }) };
  const repository = createObjectFieldMetadataRepository(pool);

  const agentObjects = await repository.listObjects({ userId, role: 'agent', active: true });
  assert.deepEqual(agentObjects[0].fields.map(field => field.key), ['visible_agent', 'hidden_manager', 'default_visible']);
  assert.ok(agentObjects[0].fields.every(field => !Object.hasOwn(field, 'settings')));

  const managerObjects = await repository.listObjects({ userId, role: 'manager', active: true });
  assert.deepEqual(managerObjects[0].fields.map(field => field.key), ['visible_agent', 'hidden_agent', 'default_visible']);
  assert.ok(managerObjects[0].fields.every(field => !Object.hasOwn(field, 'settings')));
});

test('manager-only object definitions retain presentation settings while agents cannot read them', async () => {
  const { createObjectFieldMetadataRepository } = await import('../src/object-field-metadata-repository.mjs');
  const fields = [
    { id: 'field-manager', field_key: 'manager_only', settings: { agentVisible: false, managerVisible: true } },
    { id: 'field-agent', field_key: 'agent_only', settings: { agentVisible: true, managerVisible: false } }
  ];
  let queryCount = 0;
  const pool = { query: async () => {
    queryCount += 1;
    return { rows: [{
      id: 'object-1', object_key: 'leads', table_name: 'key_leads',
      label_singular: 'Lead', label_plural: 'Leads', fields
    }] };
  } };
  const repository = createObjectFieldMetadataRepository(pool);

  await assert.rejects(
    repository.getObject({ userId: '11111111-1111-4111-8111-111111111111', role: 'agent', active: true }, 'leads'),
    error => error.status === 403
  );
  assert.equal(queryCount, 0);

  const result = await repository.getObject({
    userId: '22222222-2222-4222-8222-222222222222', role: 'manager', active: true
  }, 'leads');
  assert.deepEqual(result.fields.map(field => field.key), ['manager_only']);
  assert.deepEqual(result.fields[0].settings, { agentVisible: false, managerVisible: true });
});

