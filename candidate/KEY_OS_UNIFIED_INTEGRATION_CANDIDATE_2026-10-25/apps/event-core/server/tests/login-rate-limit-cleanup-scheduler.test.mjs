import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLoginRateLimitCleanupScheduler,
  LOGIN_RATE_LIMIT_CLEANUP_INTERVAL_MS
} from '../src/login-rate-limit-cleanup-scheduler.mjs';

function fakeTimers() {
  let callback = null;
  let delay = null;
  let cleared = false;
  let unrefed = false;
  const handle = { unref() { unrefed = true; } };
  return {
    get callback() { return callback; },
    get delay() { return delay; },
    get cleared() { return cleared; },
    get unrefed() { return unrefed; },
    setInterval(fn, ms) { callback = fn; delay = ms; return handle; },
    clearInterval(value) { assert.equal(value, handle); cleared = true; }
  };
}

test('cleanup runs immediately and hourly, with an unreferenced timer cleared on stop', async () => {
  const timers = fakeTimers();
  let calls = 0;
  const scheduler = createLoginRateLimitCleanupScheduler({
    cleanup: async () => { calls += 1; return { deletedCount: 2 }; },
    setIntervalImpl: timers.setInterval,
    clearIntervalImpl: timers.clearInterval
  });

  assert.equal(await scheduler.initialRun, true);
  assert.equal(calls, 1);
  assert.equal(timers.delay, LOGIN_RATE_LIMIT_CLEANUP_INTERVAL_MS);
  assert.equal(timers.delay, 60 * 60 * 1000);
  assert.equal(timers.unrefed, true);

  assert.equal(await timers.callback(), true);
  assert.equal(calls, 2);
  scheduler.stop();
  scheduler.stop();
  assert.equal(timers.cleared, true);
  assert.equal(await scheduler.run(), false);
});

test('stop before the queued initial cleanup prevents database work from starting', async () => {
  const timers = fakeTimers();
  let calls = 0;
  const scheduler = createLoginRateLimitCleanupScheduler({
    cleanup: async () => { calls += 1; },
    setIntervalImpl: timers.setInterval,
    clearIntervalImpl: timers.clearInterval
  });

  const stopped = scheduler.stop();
  assert.equal(await scheduler.initialRun, false);
  await stopped;
  assert.equal(calls, 0);
  assert.equal(timers.cleared, true);
  assert.equal(await timers.callback(), false);
  assert.equal(calls, 0);
});

test('cleanup runs never overlap when a previous bounded prune is still active', async () => {
  const timers = fakeTimers();
  let calls = 0;
  let release;
  const scheduler = createLoginRateLimitCleanupScheduler({
    cleanup: () => {
      calls += 1;
      return new Promise(resolve => { release = resolve; });
    },
    setIntervalImpl: timers.setInterval,
    clearIntervalImpl: timers.clearInterval
  });

  const first = scheduler.initialRun;
  assert.equal(await scheduler.run(), false);
  assert.equal(calls, 1);
  release();
  assert.equal(await first, true);
  scheduler.stop();
});

test('stop waits for an in-flight cleanup before allowing its pool owner to close', async () => {
  const timers = fakeTimers();
  const events = [];
  let release;
  const scheduler = createLoginRateLimitCleanupScheduler({
    cleanup: () => new Promise(resolve => {
      events.push('cleanup.start');
      release = () => { events.push('cleanup.finish'); resolve(); };
    }),
    setIntervalImpl: timers.setInterval,
    clearIntervalImpl: timers.clearInterval
  });

  const initial = scheduler.initialRun;
  // Let the queued initial callback enter cleanup before requesting shutdown.
  await Promise.resolve();
  const stopped = scheduler.stop();
  let stopResolved = false;
  void stopped.then(() => { stopResolved = true; });
  await Promise.resolve();
  assert.equal(stopResolved, false);
  assert.deepEqual(events, ['cleanup.start']);
  release();
  assert.equal(await initial, true);
  await stopped;
  assert.equal(stopResolved, true);
  assert.deepEqual(events, ['cleanup.start', 'cleanup.finish']);
});

test('cleanup failures are sanitized and retried on the next interval', async () => {
  const timers = fakeTimers();
  let calls = 0;
  let reported = 0;
  const scheduler = createLoginRateLimitCleanupScheduler({
    cleanup: async () => { calls += 1; throw new Error('database_secret'); },
    setIntervalImpl: timers.setInterval,
    clearIntervalImpl: timers.clearInterval,
    onError: () => { reported += 1; }
  });

  assert.equal(await scheduler.initialRun, false);
  assert.equal(await timers.callback(), false);
  assert.equal(calls, 2);
  assert.equal(reported, 2);
  scheduler.stop();
});

test('cleanup scheduler rejects invalid intervals and missing cleanup dependencies', () => {
  assert.throws(() => createLoginRateLimitCleanupScheduler(), /cleanup_required/);
  const timers = fakeTimers();
  for (const intervalMs of [0, 1000, 25 * 60 * 60 * 1000, 1.5]) {
    assert.throws(() => createLoginRateLimitCleanupScheduler({
      cleanup: async () => {},
      intervalMs,
      setIntervalImpl: timers.setInterval,
      clearIntervalImpl: timers.clearInterval
    }), /invalid_login_rate_limit_cleanup_interval/);
  }
});
