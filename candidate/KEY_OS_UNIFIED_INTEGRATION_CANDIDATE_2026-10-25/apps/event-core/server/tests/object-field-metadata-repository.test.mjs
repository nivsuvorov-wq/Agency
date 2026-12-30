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


test('custom field writes require a transaction-capable pool', async () => {
  const { createObjectFieldMetadataRepository } = await import('../src/object-field-metadata-repository.mjs');
  const repository = createObjectFieldMetadataRepository({
    query: async () => ({ rows: [{ id: 'object-1', table_name: 'key_leads' }] })
  });
  await assert.rejects(
    repository.updateRecordValues({
      userId: '11111111-1111-4111-8111-111111111111', role: 'manager', active: true
    }, 'leads', '22222222-2222-4222-8222-222222222222', {}),
    /transaction_capable_pool_required/
  );
});

test('custom field writes lock the assigned lead or manager record before commit', async () => {
  const { createObjectFieldMetadataRepository } = await import('../src/object-field-metadata-repository.mjs');
  const recordId = '22222222-2222-4222-8222-222222222222';
  const cases = [
    { role: 'agent', objectKey: 'leads', tableName: 'key_leads', userId: '11111111-1111-4111-8111-111111111111' },
    { role: 'manager', objectKey: 'contacts', tableName: 'key_contacts', userId: '33333333-3333-4333-8333-333333333333' }
  ];
  for (const item of cases) {
    const statements = [];
    const pool = {
      query: async sql => {
        if (sql.startsWith('SELECT id,table_name')) return { rows: [{ id: 'object-1', table_name: item.tableName }] };
        if (sql.startsWith('SELECT 1 FROM') && sql.includes('LIMIT 1')) return { rows: [{}] };
        if (sql.startsWith('SELECT f.field_key')) return { rows: [] };
        throw new Error('unexpected_pool_query');
      },
      connect: async () => ({
        query: async (sql, params) => {
          statements.push({ sql, params });
          if (sql.includes('FROM key_field_metadata') && sql.includes('FOR SHARE')) {
            return { rows: [{ id: 'field-1', field_key: 'notes', field_type: 'text', is_nullable: true, options: [] }] };
          }
          return { rows: sql.includes('FOR SHARE') ? [{}] : [] };
        },
        release: error => { assert.equal(error, null); }
      })
    };
    const repository = createObjectFieldMetadataRepository(pool);
    await repository.updateRecordValues({
      userId: item.userId, role: item.role, active: true
    }, item.objectKey, recordId, { notes: 'locked write' });
    const lockIndexes = statements.map((statement,index) => statement.sql.includes('FOR SHARE') ? index : -1).filter(index => index >= 0);
    const writeIndex = statements.findIndex(statement => statement.sql.includes('INSERT INTO key_custom_field_values'));
    const commitIndex = statements.findIndex(statement => statement.sql === 'COMMIT');
    assert.equal(lockIndexes.length, 2);
    assert.ok(lockIndexes[0] > statements.findIndex(statement => statement.sql === 'BEGIN'));
    assert.ok(lockIndexes[1] > lockIndexes[0]);
    assert.ok(writeIndex > lockIndexes[1]);
    assert.ok(commitIndex > writeIndex);
    assert.match(statements[lockIndexes[1]].sql, /FROM key_field_metadata[\\s\\S]*FOR SHARE/);
    if (item.role === 'agent') {
      assert.match(statements[lockIndexes[0]].sql, /AND responsible_user_id=\\$2::uuid FOR SHARE/);
      assert.deepEqual(statements[lockIndexes[0]].params, [recordId,item.userId]);
    } else {
      assert.equal(statements[lockIndexes[0]].sql, 'SELECT 1 FROM "key_contacts" WHERE "id"=$1::uuid FOR SHARE');
      assert.deepEqual(statements[lockIndexes[0]].params, [recordId]);
    }
  }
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

