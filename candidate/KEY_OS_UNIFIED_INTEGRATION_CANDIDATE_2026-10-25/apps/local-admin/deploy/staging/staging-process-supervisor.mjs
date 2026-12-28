const DEFAULT_TERMINATE_TIMEOUT_MS = 5000;
const DEFAULT_KILL_TIMEOUT_MS = 1000;

function waitForClose(children, activeChildren) {
  const pending = activeChildren.filter(child => children.has(child));
  return Promise.all(pending.map(child => new Promise(resolve => child.once('close', resolve))));
}

/**
 * Own every staging child process from spawn through close. An unexpected child
 * exit/error initiates one shared shutdown; registration and startup are refused
 * once shutdown begins so a late startup continuation cannot orphan a process.
 */
export function createStagingProcessSupervisor({
  onUnexpectedExit = () => {},
  onUnexpectedError = () => {},
  setExitCode = code => { process.exitCode = code; },
  delayImpl = ms => new Promise(resolve => setTimeout(resolve, ms)),
  terminateTimeoutMs = DEFAULT_TERMINATE_TIMEOUT_MS,
  killTimeoutMs = DEFAULT_KILL_TIMEOUT_MS
} = {}) {
  if (typeof onUnexpectedExit !== 'function' || typeof onUnexpectedError !== 'function' ||
      typeof setExitCode !== 'function' || typeof delayImpl !== 'function' ||
      !Number.isSafeInteger(terminateTimeoutMs) || terminateTimeoutMs < 1 ||
      !Number.isSafeInteger(killTimeoutMs) || killTimeoutMs < 1) {
    throw new TypeError('invalid_staging_process_supervisor_options');
  }

  const children = new Set();
  let shuttingDown = false;
  let shutdownPromise = null;
  let requestedExitCode = 0;

  function assertRunning() {
    if (shuttingDown) throw new Error('staging_startup_interrupted');
  }

  function register(name, child) {
    if (!child || typeof child.kill !== 'function' || typeof child.once !== 'function') {
      throw new TypeError('staging_child_process_required');
    }
    if (shuttingDown) {
      try { child.kill('SIGTERM'); } catch {}
      throw new Error('staging_startup_interrupted');
    }
    children.add(child);
    child.once('exit', (code, signal) => {
      if (!shuttingDown) onUnexpectedExit(name, code, signal);
    });
    child.once('error', error => {
      if (!shuttingDown) onUnexpectedError(name, error);
    });
    child.once('close', () => children.delete(child));
    return child;
  }

  function shutdown(exitCode = 0) {
    if (!Number.isSafeInteger(exitCode) || exitCode < 0) {
      throw new TypeError('invalid_staging_shutdown_exit_code');
    }
    requestedExitCode = Math.max(requestedExitCode, exitCode);
    setExitCode(requestedExitCode);
    if (shutdownPromise) return shutdownPromise;

    shuttingDown = true;
    const activeChildren = [...children];
    for (const child of activeChildren) {
      try { child.kill('SIGTERM'); } catch {}
    }

    shutdownPromise = (async () => {
      if (activeChildren.length) {
        await Promise.race([
          waitForClose(children, activeChildren),
          delayImpl(terminateTimeoutMs)
        ]);
      }
      const remaining = activeChildren.filter(child => children.has(child));
      for (const child of remaining) {
        try { child.kill('SIGKILL'); } catch {}
      }
      if (remaining.length) {
        await Promise.race([
          waitForClose(children, remaining),
          delayImpl(killTimeoutMs)
        ]);
      }
      setExitCode(requestedExitCode);
    })();
    return shutdownPromise;
  }

  return Object.freeze({
    assertRunning,
    register,
    shutdown,
    get shuttingDown() { return shuttingDown; }
  });
}
