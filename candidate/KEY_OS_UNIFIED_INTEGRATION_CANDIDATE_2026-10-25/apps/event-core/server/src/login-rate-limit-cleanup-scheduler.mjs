const DEFAULT_INTERVAL_MS = 60 * 60 * 1000;
const MIN_INTERVAL_MS = 60 * 1000;
const MAX_INTERVAL_MS = 24 * 60 * 60 * 1000;

/**
 * Own the bounded PostgreSQL login-bucket cleanup lifecycle for one Event Core
 * process. Run once at startup and then hourly; each prune is batch-bounded by
 * the limiter configuration. Failures are reported through a sanitized hook
 * and retried on the next interval. No request-derived values are logged.
 */
export function createLoginRateLimitCleanupScheduler({
  cleanup,
  intervalMs = DEFAULT_INTERVAL_MS,
  setIntervalImpl = setInterval,
  clearIntervalImpl = clearInterval,
  onError = () => {}
} = {}) {
  if (typeof cleanup !== 'function') throw new TypeError('login_rate_limit_cleanup_required');
  if (!Number.isSafeInteger(intervalMs) || intervalMs < MIN_INTERVAL_MS || intervalMs > MAX_INTERVAL_MS) {
    throw new TypeError('invalid_login_rate_limit_cleanup_interval');
  }
  if (typeof setIntervalImpl !== 'function' || typeof clearIntervalImpl !== 'function') {
    throw new TypeError('login_rate_limit_cleanup_timer_required');
  }
  if (typeof onError !== 'function') throw new TypeError('login_rate_limit_cleanup_error_handler_required');

  let stopped = false;
  let activeRun = null;

  const run = () => {
    if (stopped || activeRun) return Promise.resolve(false);
    activeRun = Promise.resolve()
      .then(() => {
        // stop() may run before this queued startup/timer callback begins.
        // Do not start new database work after shutdown has been requested.
        if (stopped) return false;
        return Promise.resolve().then(() => cleanup()).then(() => true);
      })
      .catch(() => {
        try { onError(); } catch {}
        return false;
      })
      .finally(() => { activeRun = null; });
    return activeRun;
  };

  const timer = setIntervalImpl(() => run(), intervalMs);
  timer?.unref?.();
  const initialRun = run();

  return Object.freeze({
    initialRun,
    run,
    stop() {
      stopped = true;
      clearIntervalImpl(timer);
      return activeRun ?? Promise.resolve();
    }
  });
}

export const LOGIN_RATE_LIMIT_CLEANUP_INTERVAL_MS = DEFAULT_INTERVAL_MS;
