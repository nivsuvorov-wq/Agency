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

test('catalog count reuses the same parameterized filters without pagination values', async () => {
  let captured;
  const pool = {
    async query(sql, values) {
      captured = { sql, values };
      return { rows: [{ total: 17 }] };
    },
    async connect() {
      throw new Error('connect_not_expected_for_count');
    }
  };

  const repository = createRealEstateCatalogRepository(pool);
  const total = await repository.count(principal, 'properties', {
    query: 'корпус',
    projectId: '22222222-2222-4222-8222-222222222222',
    status: 'available'
  });

  assert.equal(total, 17);
  assert.match(captured.sql, /COUNT\(\*\)::int AS total/);
  assert.deepEqual(captured.values, [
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
