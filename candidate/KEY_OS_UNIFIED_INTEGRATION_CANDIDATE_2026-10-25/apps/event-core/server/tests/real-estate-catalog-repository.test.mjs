import test from 'node:test';
import assert from 'node:assert/strict';
import { createRealEstateCatalogRepository } from '../src/real-estate-catalog-repository.mjs';

const principal = Object.freeze({
  userId: '11111111-1111-4111-8111-111111111111',
  role: 'manager',
  active: true
});

test('catalog list binds limit and offset as SQL parameters', async () => {
  let captured;
  const pool = {
    async query(sql, values) {
      captured = { sql, values };
      return { rows: [{ id: 'property-1' }] };
    },
    async connect() {
      throw new Error('connect_not_expected_for_list');
    }
  };

  const repository = createRealEstateCatalogRepository(pool);
  const items = await repository.list(principal, 'properties', {
    limit: 25,
    offset: 50,
    query: 'корпус',
    projectId: '22222222-2222-4222-8222-222222222222',
    externalAvailability: 'available'
  });

  assert.deepEqual(items, [{ id: 'property-1' }]);
  assert.match(captured.sql, /LIMIT \$4 OFFSET \$5$/);
  assert.deepEqual(captured.values, [
    '%корпус%',
    '22222222-2222-4222-8222-222222222222',
    'available',
    25,
    50
  ]);
});

test('catalogue page reads rows and total in one repeatable-read snapshot', async () => {
  const calls = [];
  const client = {
    async query(sql, values) {
      calls.push({ sql, values });
      if (sql === 'COMMIT' || sql.startsWith('BEGIN') || sql === 'ROLLBACK') return { rows: [] };
      return sql.includes('COUNT(*)')
        ? { rows: [{ total: 17 }] }
        : { rows: [{ id: 'property-1' }] };
    },
    release() { calls.push({ release: true }); }
  };
  const pool = {
    async query() { throw new Error('pool_query_not_expected_for_snapshot_page'); },
    async connect() { return client; }
  };
  const repository = createRealEstateCatalogRepository(pool);
  const page = await repository.listPage(principal, 'properties', {
    limit: 25,
    offset: 50,
    query: 'корпус',
    projectId: '22222222-2222-4222-8222-222222222222',
    externalAvailability: 'available'
  });

  assert.deepEqual(page, { items: [{ id: 'property-1' }], total: 17 });
  assert.equal(calls[0].sql, 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const listWhere = calls[1].sql.match(/ WHERE (.*) ORDER BY /)?.[1];
  const countWhere = calls[2].sql.match(/ WHERE (.*)$/)?.[1];
  assert.equal(listWhere, countWhere);
  assert.deepEqual(calls[1].values.slice(0, -2), calls[2].values);
  assert.equal(calls[3].sql, 'COMMIT');
  assert.deepEqual(calls[4], { release: true });
});

test('catalog list and count share the exact parameterized filter predicates', async () => {
  const captured = [];
  const pool = {
    async query(sql, values) {
      captured.push({ sql, values });
      return sql.includes('COUNT(*)')
        ? { rows: [{ total: 17 }] }
        : { rows: [{ id: 'property-1' }] };
    },
    async connect() {
      throw new Error('connect_not_expected_for_catalog_reads');
    }
  };

  const repository = createRealEstateCatalogRepository(pool);
  const options = {
    limit: 25,
    offset: 50,
    query: 'корпус',
    projectId: '22222222-2222-4222-8222-222222222222',
    externalAvailability: 'available'
  };
  const items = await repository.list(principal, 'properties', options);
  const total = await repository.count(principal, 'properties', options);

  assert.deepEqual(items, [{ id: 'property-1' }]);
  assert.equal(total, 17);
  const listWhere = captured[0].sql.match(/ WHERE (.*) ORDER BY /)?.[1];
  const countWhere = captured[1].sql.match(/ WHERE (.*)$/)?.[1];
  assert.equal(listWhere, countWhere);
  assert.deepEqual(captured[0].values.slice(0, -2), captured[1].values);
  assert.deepEqual(captured[1].values, [
    '%корпус%',
    '22222222-2222-4222-8222-222222222222',
    'available'
  ]);
});

test('catalog list keeps pagination bound when optional filters are absent', async () => {
  let captured;
  const pool = {
    async query(sql, values) {
      captured = { sql, values };
      return { rows: [] };
    },
    async connect() {
      throw new Error('connect_not_expected_for_list');
    }
  };

  const repository = createRealEstateCatalogRepository(pool);
  await repository.list(principal, 'developers', { limit: 10, offset: 0 });

  assert.match(captured.sql, /LIMIT \$1 OFFSET \$2$/);
  assert.deepEqual(captured.values, [10, 0]);
});

test('property search matches residential complex names without treating availability as a booking gate', async () => {
  let captured;
  const pool = {
    async query(sql, values) {
      captured = { sql, values };
      return { rows: [{ id: 'property-1', project_name: 'ЖК Северный' }] };
    },
    async connect() {
      throw new Error('connect_not_expected_for_list');
    }
  };
  const repository = createRealEstateCatalogRepository(pool);
  const items = await repository.list(principal, 'properties', {
    limit: 25,
    offset: 0,
    query: 'Северный'
  });

  assert.deepEqual(items, [{ id: 'property-1', project_name: 'ЖК Северный' }]);
  assert.match(captured.sql, /EXISTS \(SELECT 1 FROM key_projects kp WHERE kp\.id=key_properties\.project_id AND kp\.name ILIKE \$1\)/);
  assert.deepEqual(captured.values, ['%Северный%', 25, 0]);
  assert.doesNotMatch(captured.sql, /status\s*=\s*\$/);
});

test('catalog create and update reject non-manager roles before database access', async () => {
  const databaseCalls = [];
  const pool = {
    async query(...args) {
      databaseCalls.push({ method: 'query', args });
      throw new Error('catalog_database_query_not_expected_for_denied_write');
    },
    async connect() {
      databaseCalls.push({ method: 'connect' });
      throw new Error('catalog_database_connect_not_expected_for_denied_write');
    }
  };
  const repository = createRealEstateCatalogRepository(pool);
  const developerId = '22222222-2222-4222-8222-222222222222';

  for (const role of ['agent', 'admin', 'operations']) {
    const actor = Object.freeze({ ...principal, role });
    await assert.rejects(
      repository.create(actor, 'developers', {
        requestId: role + '-developer-create',
        name: 'Forbidden developer'
      }),
      error => error.status === 403 && error.message === 'forbidden'
    );
    await assert.rejects(
      repository.update(actor, 'developers', developerId, {
        requestId: role + '-developer-update',
        expectedVersion: 1,
        name: 'Forbidden developer'
      }),
      error => error.status === 403 && error.message === 'forbidden'
    );
  }

  assert.deepEqual(databaseCalls, []);
});



test('catalogue collection read projections omit internal actor IDs for list and listPage across every entity kind', async () => {
  const expected = {
    developers: 'id,name,legal_name,website,phone,email,description,status,created_at,updated_at,version',
    projects: 'id,developer_id,name,city,address,description,website,status,created_at,updated_at,version',
    properties: 'id,project_id,building,section,unit_number,rooms,area_sqm,floor,floors_total,price,currency,finishing,layout_url,description,external_availability,source_kind,source_label,source_note,availability_checked_at,price_checked_at,created_at,updated_at,version'
  };
  const calls = [];
  const client = {
    async query(sql, values) {
      calls.push({ method: 'client', sql, values });
      if (sql === 'COMMIT' || sql === 'ROLLBACK' || sql.startsWith('BEGIN')) return { rows: [] };
      if (sql.includes('COUNT(*)')) return { rows: [{ total: 0 }] };
      return { rows: [] };
    },
    release() {}
  };
  const pool = {
    async query(sql, values) {
      calls.push({ method: 'pool', sql, values });
      return { rows: [] };
    },
    async connect() { return client; }
  };
  const repository = createRealEstateCatalogRepository(pool);

  for (const [kind, projection] of Object.entries(expected)) {
    for (const method of ['list', 'listPage']) {
      calls.length = 0;
      if (method === 'list') {
        const items = await repository.list(principal, kind, { limit: 10, offset: 0 });
        assert.deepEqual(items, []);
      } else {
        const page = await repository.listPage(principal, kind, { limit: 10, offset: 0 });
        assert.deepEqual(page, { items: [], total: 0 });
      }
      const readSql = calls.find(call => call.sql.startsWith('SELECT ') && !call.sql.includes('COUNT(*)'))?.sql;
      assert.ok(readSql, kind + ' ' + method + ' collection read query must exist');
      assert.ok(readSql.includes('SELECT ' + projection + ' FROM '), kind + ' ' + method + ' must preserve its approved display projection');
      assert.doesNotMatch(readSql, /\bcreated_by\b|\bupdated_by\b/, kind + ' ' + method + ' must not transfer internal actor IDs');
    }
  }
});


test('catalogue developer audit snapshots contain only allowlisted workflow state, never contact or free-text fields', async () => {
  const developerId = '22222222-2222-4222-8222-222222222222';
  const before = {
    id: developerId, name: 'Developer', legal_name: 'Legal Name', website: 'https://before.example.test',
    phone: '+7 900 000-00-01', email: 'before@example.test', description: 'private old description',
    status: 'active', created_by: principal.userId, updated_by: principal.userId,
    created_at: new Date('2026-01-01T00:00:00.000Z'), updated_at: new Date('2026-01-02T00:00:00.000Z'), version: '4'
  };
  const after = {
    ...before, phone: '+7 900 000-00-02', email: 'after@example.test',
    description: 'private updated description', version: '5'
  };
  let auditValues;
  const calls = [];
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [] };
      if (sql.startsWith('SELECT outcome,response_snapshot FROM key_catalog_command_begin')) {
        return { rows: [{ outcome: 'started', response_snapshot: null }] };
      }
      if (sql.startsWith('SELECT id,name,legal_name,website,phone,email,description,status')) {
        return { rows: [before], rowCount: 1 };
      }
      if (sql.startsWith('UPDATE key_developers')) return { rows: [after], rowCount: 1 };
      if (sql.startsWith('INSERT INTO key_audit_events')) {
        auditValues = values;
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith('SELECT key_catalog_command_complete')) return { rows: [{ completed: true }] };
      throw new Error('unexpected_catalogue_sql: ' + sql);
    },
    release() {}
  };
  const pool = {
    async query() { throw new Error('pool_query_not_expected_for_update'); },
    async connect() { return client; }
  };
  const repository = createRealEstateCatalogRepository(pool);

  const updated = await repository.update(principal, 'developers', developerId, {
    requestId: 'developer-audit-minimization', expectedVersion: 4,
    phone: after.phone, email: after.email, description: after.description
  });

  assert.equal(Number(updated.version), 5);
  assert.ok(auditValues, 'developer update must append its immutable audit event');
  assert.deepEqual(JSON.parse(auditValues[4]), { status: 'active', version: 4 });
  assert.deepEqual(JSON.parse(auditValues[5]), { status: 'active', version: 5 });
  const auditJson = JSON.stringify(auditValues);
  for (const forbidden of ['+7 900 000-00-01', '+7 900 000-00-02', 'before@example.test', 'after@example.test', 'private old description', 'private updated description']) {
    assert.equal(auditJson.includes(forbidden), false, 'audit must not retain ' + forbidden);
  }
  assert.ok(calls.some(call => call.sql === 'COMMIT'));
  assert.ok(!calls.some(call => call.sql === 'ROLLBACK'));
});


test('catalogue property history and audit snapshots retain only approved business-state fields', async () => {
  const propertyId = '33333333-3333-4333-8333-333333333333';
  const projectId = '44444444-4444-4444-8444-444444444444';
  const before = {
    id: propertyId, project_id: projectId, building: 'A', section: '1', unit_number: '101',
    rooms: '2', area_sqm: '55.00', floor: 3, floors_total: 12, price: '1500000.00',
    currency: 'RUB', finishing: 'white_box', layout_url: 'https://example.test/layout-before',
    description: 'private property description', external_availability: 'available',
    source_kind: 'developer', source_label: 'Private source label', source_note: 'private source note',
    availability_checked_at: new Date('2026-01-01T00:00:00.000Z'),
    price_checked_at: new Date('2026-01-02T00:00:00.000Z'),
    created_by: principal.userId, updated_by: principal.userId,
    created_at: new Date('2026-01-01T00:00:00.000Z'), updated_at: new Date('2026-01-02T00:00:00.000Z'), version: '1'
  };
  const after = {
    ...before, price: '2000000.00', price_checked_at: new Date('2026-02-02T00:00:00.000Z'),
    source_note: 'new private source note', description: 'new private description', version: '2'
  };
  const historyValues = [];
  let auditValues;
  const client = {
    async query(sql, values = []) {
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [] };
      if (sql.startsWith('SELECT outcome,response_snapshot FROM key_catalog_command_begin')) {
        return { rows: [{ outcome: 'started', response_snapshot: null }] };
      }
      if (sql.startsWith('SELECT id,project_id,building,section,unit_number')) return { rows: [before], rowCount: 1 };
      if (sql.startsWith('UPDATE key_properties')) return { rows: [after], rowCount: 1 };
      if (sql.startsWith('INSERT INTO key_property_history')) {
        historyValues.push(values);
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith('INSERT INTO key_audit_events')) {
        auditValues = values;
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith('SELECT key_catalog_command_complete')) return { rows: [{ completed: true }] };
      throw new Error('unexpected_property_catalogue_sql: ' + sql);
    },
    release() {}
  };
  const pool = {
    async query() { throw new Error('pool_query_not_expected_for_update'); },
    async connect() { return client; }
  };
  const repository = createRealEstateCatalogRepository(pool);

  const updated = await repository.update(principal, 'properties', propertyId, {
    requestId: 'property-history-allowlist', expectedVersion: 1,
    price: '2000000', priceCheckedAt: '2026-02-02T00:00:00.000Z',
    sourceNote: 'new private source note', description: 'new private description'
  });

  assert.equal(Number(updated.version), 2);
  assert.deepEqual(historyValues.map(values => values[2]), ['price_changed', 'source_changed']);
  const allowed = ['price', 'currency', 'external_availability', 'source_kind', 'availability_checked_at', 'price_checked_at', 'version'].sort();
  const assertAllowlistedState = state => {
    assert.deepEqual(Object.keys(state).sort(), allowed);
    assert.equal(state.price, '1500000.00');
    assert.equal(state.currency, 'RUB');
    assert.equal(state.external_availability, 'available');
    assert.equal(state.source_kind, 'developer');
  };
  for (const values of historyValues) {
    assertAllowlistedState(JSON.parse(values[3]));
    const afterState = JSON.parse(values[4]);
    assert.deepEqual(Object.keys(afterState).sort(), allowed);
    assert.equal(afterState.price, '2000000.00');
    assert.equal(afterState.version, 2);
  }
  assert.ok(auditValues, 'property update must append its immutable audit event');
  assertAllowlistedState(JSON.parse(auditValues[4]));
  const auditAfter = JSON.parse(auditValues[5]);
  assert.deepEqual(Object.keys(auditAfter).sort(), allowed);
  assert.equal(auditAfter.price, '2000000.00');
  const persistedHistoryAndAudit = JSON.stringify({ historyValues, auditValues });
  for (const forbidden of ['Private source label', 'private source note', 'new private source note', 'private property description', 'new private description', 'https://example.test/layout-before']) {
    assert.equal(persistedHistoryAndAudit.includes(forbidden), false, 'history/audit must not retain ' + forbidden);
  }
});
