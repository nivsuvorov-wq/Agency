import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { registerPoolErrorHandler } from '../src/runtime-error-logging.mjs';

test('idle PostgreSQL pool errors are handled and logged without raw error content', () => {
  const pool = new EventEmitter();
  const events = [];
  const listener = registerPoolErrorHandler(pool, { logger: event => events.push(event) });
  assert.equal(pool.listenerCount('error'), 1);

  const error = Object.assign(new Error('password=secret host=db.internal SQL SELECT * FROM contacts'), {
    code: 'ECONNRESET'
  });
  error.name = 'DatabaseError';
  pool.emit('error', error);

  assert.equal(events.length, 1);
  assert.deepEqual(events[0], {
    event: 'postgres_pool_idle_client_error',
    errorName: 'DatabaseError',
    errorCode: 'ECONNRESET'
  });
  assert.doesNotMatch(JSON.stringify(events), /password|secret|db\.internal|SELECT|contacts/);
  assert.equal(typeof listener, 'function');
});

test('pool error handler rejects invalid dependencies and contains logger failures', () => {
  assert.throws(() => registerPoolErrorHandler(null), /postgres_pool_event_emitter_required/);
  const pool = new EventEmitter();
  assert.doesNotThrow(() => {
    registerPoolErrorHandler(pool, { logger: () => { throw new Error('logger_failed'); } });
    pool.emit('error', new Error('database unavailable'));
  });
});
