import test from 'node:test';
import assert from 'node:assert/strict';
import { createGracefulShutdown } from '../src/graceful-shutdown.mjs';

test('awaits background stop, drains HTTP, then ends the database pool; idempotent', async () => {
  const events = [];
  let finishBackground;
  let finishClose;
  const server = {
    listening: true,
    close(callback) {
      events.push('server.close');
      finishClose = callback;
    }
  };
  const pool = {
    async end() { events.push('pool.end'); }
  };
  const shutdown = createGracefulShutdown({
    server,
    pool,
    stopBackground() {
      events.push('background.stop');
      return new Promise(resolve => { finishBackground = resolve; });
    }
  });

  const first = shutdown();
  const second = shutdown();
  assert.strictEqual(second, first);
  assert.deepEqual(events, ['background.stop']);

  finishBackground();
  await Promise.resolve();
  assert.deepEqual(events, ['background.stop', 'server.close']);
  finishClose();
  await first;
  assert.deepEqual(events, ['background.stop', 'server.close', 'pool.end']);
});

test('does not end the database pool when HTTP draining fails', async () => {
  const events = [];
  let finishClose;
  const shutdown = createGracefulShutdown({
    server: {
      listening: true,
      close(callback) { finishClose = callback; }
    },
    pool: { async end() { events.push('pool.end'); } },
    stopBackground() { events.push('background.stop'); }
  });

  const pending = shutdown();
  await Promise.resolve();
  finishClose(new Error('http_close_failed'));
  await assert.rejects(pending, /http_close_failed/);
  assert.deepEqual(events, ['background.stop']);
});

test('closes the pool without calling close when the HTTP server is not listening', async () => {
  const events = [];
  const shutdown = createGracefulShutdown({
    server: {
      listening: false,
      close() { events.push('server.close'); }
    },
    pool: { async end() { events.push('pool.end'); } },
    stopBackground() { events.push('background.stop'); }
  });

  await shutdown();
  assert.deepEqual(events, ['background.stop', 'pool.end']);
});

test('still drains HTTP and closes the pool when stopping background work fails', async () => {
  const events = [];
  const shutdown = createGracefulShutdown({
    server: {
      listening: true,
      close(callback) { events.push('server.close'); callback(); }
    },
    pool: { async end() { events.push('pool.end'); } },
    stopBackground() {
      events.push('background.stop');
      throw new Error('background_stop_failed');
    }
  });

  await assert.rejects(shutdown(), /background_stop_failed/);
  assert.deepEqual(events, ['background.stop', 'server.close', 'pool.end']);
});
