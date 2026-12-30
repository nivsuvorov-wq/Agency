import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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



test('every operational Event Core PostgreSQL pool registers the idle-client error handler', async () => {
  const entrypoints = [
    {
      name: 'API server',
      url: new URL('../src/server.mjs', import.meta.url)
    },
    {
      name: 'background worker',
      url: new URL('../src/background-worker.mjs', import.meta.url)
    },
    {
      name: 'job scheduler',
      url: new URL('../src/job-scheduler.mjs', import.meta.url)
    },
    {
      name: 'first-admin bootstrap',
      url: new URL('../scripts/bootstrap-first-admin.mjs', import.meta.url)
    }
  ];

  for (const entrypoint of entrypoints) {
    const source = await readFile(entrypoint.url, 'utf8');
    assert.match(
      source,
      /import\s*\{\s*registerPoolErrorHandler\s*\}\s*from\s*['"][^'"]*runtime-error-logging\.mjs['"]/,
      entrypoint.name + ' must import the shared pool error handler'
    );

    const poolCreation = source.match(/(?:const|let)?\s*pool\s*=\s*new Pool\([\s\S]*?\);/);
    assert.ok(poolCreation, entrypoint.name + ' must construct its PostgreSQL pool');
    const afterPoolCreation = source.slice(poolCreation.index + poolCreation[0].length);
    assert.match(
      afterPoolCreation,
      /^\s*registerPoolErrorHandler\(pool\);/,
      entrypoint.name + ' must register the handler immediately after pool creation'
    );
    assert.equal(
      (source.match(/registerPoolErrorHandler\(pool\);/g) || []).length,
      1,
      entrypoint.name + ' must register exactly one pool error handler'
    );
  }
});
