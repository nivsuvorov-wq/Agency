/**
 * Stop background work, drain the HTTP listener, then close the shared database pool.
 * Repeated SIGTERM/SIGINT notifications share one shutdown operation.
 */
export function createGracefulShutdown({ server, pool, stopBackground = () => {} } = {}) {
  if (!server || typeof server.close !== 'function') {
    throw new TypeError('http_server_close_required');
  }
  if (!pool || typeof pool.end !== 'function') {
    throw new TypeError('database_pool_end_required');
  }
  if (typeof stopBackground !== 'function') {
    throw new TypeError('background_stop_callback_required');
  }

  let shutdownPromise = null;
  return function shutdown() {
    if (shutdownPromise) return shutdownPromise;
    shutdownPromise = (async () => {
      let backgroundStopError = null;
      try {
        await stopBackground();
      } catch (error) {
        backgroundStopError = error;
      }

      if (server.listening !== false) {
        await new Promise((resolve, reject) => {
          try {
            server.close(error => error ? reject(error) : resolve());
          } catch (error) {
            reject(error);
          }
        });
      }

      await pool.end();
      if (backgroundStopError) throw backgroundStopError;
    })();
    return shutdownPromise;
  };
}
