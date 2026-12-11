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
    status: 'available'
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
    status: 'available'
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
