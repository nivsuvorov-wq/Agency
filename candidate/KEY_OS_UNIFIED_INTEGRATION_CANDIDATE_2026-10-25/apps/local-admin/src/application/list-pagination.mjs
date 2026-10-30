import { Buffer } from 'node:buffer';

export const LIST_DEFAULT_LIMIT = 50;
export const LIST_MAX_LIMIT = 100;
export const LIST_COLLECTIONS = new Set(['leads', 'tasks', 'events', 'audit']);
const SORT_FIELDS = Object.freeze({ leads: 'updatedAt', tasks: 'createdAt', events: 'createdAt', audit: 'createdAt' });

function invalid(code, status = 400) { throw Object.assign(new Error(code), { status }); }

export function parseListOptions(url, collection) {
  if (!LIST_COLLECTIONS.has(collection)) invalid('unsupported_collection', 500);
  for (const key of url.searchParams.keys()) {
    if (!['limit', 'cursor'].includes(key)) invalid('unsupported_filter');
  }
  const rawLimit = url.searchParams.get('limit');
  let limit = LIST_DEFAULT_LIMIT;
  if (rawLimit !== null) {
    if (!/^\d+$/.test(rawLimit)) invalid('invalid_limit');
    limit = Number(rawLimit);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > LIST_MAX_LIMIT) invalid('invalid_limit');
  }
  const rawCursor = url.searchParams.get('cursor');
  const cursor = rawCursor === null ? null : decodeListCursor(rawCursor, collection);
  return { limit, cursor };
}

export function encodeListCursor(collection, item) {
  const sortField = SORT_FIELDS[collection];
  const timestamp = item?.[sortField];
  const date = new Date(timestamp);
  if (!sortField || !item?.id || Number.isNaN(date.getTime())) throw new Error('invalid_cursor_source');
  return Buffer.from(JSON.stringify({ v: 1, c: collection, t: date.toISOString(), id: String(item.id) }), 'utf8').toString('base64url');
}

export function decodeListCursor(token, collection) {
  if (typeof token !== 'string' || token.length < 1 || token.length > 2048 || !/^[A-Za-z0-9_-]+$/.test(token)) invalid('invalid_cursor');
  let payload;
  try { payload = JSON.parse(Buffer.from(token, 'base64url').toString('utf8')); } catch { invalid('invalid_cursor'); }
  const date = new Date(payload?.t);
  if (payload?.v !== 1 || payload?.c !== collection || typeof payload?.id !== 'string' || payload.id.length < 1 || payload.id.length > 128 || Number.isNaN(date.getTime())) invalid('invalid_cursor');
  return { timestamp: date.toISOString(), id: payload.id };
}

export function compareListItems(collection, a, b) {
  const field = SORT_FIELDS[collection];
  const timeDelta = new Date(b[field]).getTime() - new Date(a[field]).getTime();
  if (timeDelta !== 0) return timeDelta;
  return String(a.id).localeCompare(String(b.id));
}

export function itemAfterCursor(collection, item, cursor) {
  if (!cursor) return true;
  const field = SORT_FIELDS[collection];
  const timestamp = new Date(item[field]).getTime();
  const cursorTimestamp = new Date(cursor.timestamp).getTime();
  return timestamp < cursorTimestamp || (timestamp === cursorTimestamp && String(item.id).localeCompare(cursor.id) > 0);
}

export function makePage(collection, rows, limit) {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return { items, page: { limit, hasMore, nextCursor: hasMore && items.length ? encodeListCursor(collection, items.at(-1)) : null } };
}
