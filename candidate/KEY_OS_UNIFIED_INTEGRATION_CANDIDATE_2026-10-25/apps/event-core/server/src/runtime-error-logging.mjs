const SAFE_LOG_TOKEN = /^[A-Za-z0-9_.-]{1,64}$/;

function safeLogToken(value) {
  return typeof value === 'string' && SAFE_LOG_TOKEN.test(value) ? value : undefined;
}

/**
 * pg emits idle-client errors on the Pool. A listener prevents an unhandled
 * EventEmitter 'error' from terminating the process while recording only
 * bounded diagnostic metadata (never the error message, SQL or connection data).
 */
export function registerPoolErrorHandler(pool, {
  logger = event => console.error(JSON.stringify(event))
} = {}) {
  if (!pool || typeof pool.on !== 'function') {
    throw new TypeError('postgres_pool_event_emitter_required');
  }
  if (typeof logger !== 'function') throw new TypeError('pool_error_logger_must_be_function');

  const listener = error => {
    const event = { event: 'postgres_pool_idle_client_error' };
    const errorName = safeLogToken(error?.name);
    const errorCode = safeLogToken(error?.code);
    if (errorName) event.errorName = errorName;
    if (errorCode) event.errorCode = errorCode;
    try { logger(event); } catch { /* Logging must never destabilize the pool. */ }
  };
  pool.on('error', listener);
  return listener;
}
