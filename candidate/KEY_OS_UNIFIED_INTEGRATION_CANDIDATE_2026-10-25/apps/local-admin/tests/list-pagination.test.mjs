import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeListCursor, encodeListCursor, itemAfterCursor, makePage, parseListOptions, compareListItems } from '../src/application/list-pagination.mjs';

test('list query defaults to 50 and rejects invalid limits or unsupported filters', () => {
  assert.deepEqual(parseListOptions(new URL('http://local/api/leads'), 'leads'), { limit: 50, cursor: null });
  assert.equal(parseListOptions(new URL('http://local/api/leads?limit=100'), 'leads').limit, 100);
  for (const query of ['?limit=0', '?limit=101', '?limit=1.5', '?limit=abc']) {
    assert.throws(() => parseListOptions(new URL(`http://local/api/leads${query}`), 'leads'), error => error.status === 400 && error.message === 'invalid_limit');
  }
  assert.throws(() => parseListOptions(new URL('http://local/api/leads?status=new'), 'leads'), error => error.status === 400 && error.message === 'unsupported_filter');
});

test('cursor is bound to collection and validates its shape', () => {
  const item = { id: 'lead_demo_001', updatedAt: '2026-01-01T00:00:00.000Z' };
  const token = encodeListCursor('leads', item);
  assert.deepEqual(decodeListCursor(token, 'leads'), { timestamp: item.updatedAt, id: item.id });
  assert.throws(() => decodeListCursor(token, 'tasks'), error => error.status === 400 && error.message === 'invalid_cursor');
  assert.throws(() => decodeListCursor('!!!', 'leads'), error => error.status === 400 && error.message === 'invalid_cursor');
});

test('keyset ordering uses descending timestamp and ascending id tie-breaker', () => {
  const cursor = { timestamp: '2026-01-02T00:00:00.000Z', id: 'b' };
  assert.equal(itemAfterCursor('leads', { id: 'c', updatedAt: cursor.timestamp }, cursor), true);
  assert.equal(itemAfterCursor('leads', { id: 'a', updatedAt: cursor.timestamp }, cursor), false);
  assert.equal(itemAfterCursor('leads', { id: 'z', updatedAt: '2026-01-01T00:00:00.000Z' }, cursor), true);
  const items = [
    { id: 'b', updatedAt: cursor.timestamp },
    { id: 'a', updatedAt: cursor.timestamp },
    { id: 'z', updatedAt: '2026-01-01T00:00:00.000Z' }
  ].sort((a, b) => compareListItems('leads', a, b));
  assert.deepEqual(items.map(x => x.id), ['a', 'b', 'z']);
});

test('page returns a cursor only when an extra row proves there is another page', () => {
  const rows = [1, 2, 3].map((n, i) => ({ id: `id-${n}`, updatedAt: `2026-01-0${n}T00:00:00.000Z` }));
  const page = makePage('leads', rows, 2);
  assert.equal(page.items.length, 2);
  assert.equal(page.page.hasMore, true);
  assert.equal(decodeListCursor(page.page.nextCursor, 'leads').id, 'id-2');
  const last = makePage('leads', rows.slice(0, 2), 2);
  assert.equal(last.page.hasMore, false);
  assert.equal(last.page.nextCursor, null);
});
