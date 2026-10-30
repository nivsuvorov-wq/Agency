const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

/**
 * Fail-closed configuration validation for the disposable PostgreSQL acceptance runner.
 * This validates intent only; the runner must still inspect the live database identity/version.
 */
export function validatePostgresTestTarget({ connectionString, allowDestructiveTests }) {
  if (allowDestructiveTests !== '1') {
    throw new Error('REFUSED: set KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1 to confirm disposable test intent.');
  }
  if (typeof connectionString !== 'string' || !connectionString.trim()) {
    throw new Error('REFUSED: KEY_OS_TEST_DATABASE_URL is required.');
  }

  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('REFUSED: KEY_OS_TEST_DATABASE_URL is not a valid URL.');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('REFUSED: test target must use the PostgreSQL protocol.');
  }
  if (!LOOPBACK_HOSTS.has(url.hostname)) {
    throw new Error('REFUSED: test target host must be loopback (localhost/127.0.0.1/::1).');
  }

  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (database !== 'keyos_test') {
    throw new Error('REFUSED: database name must be exactly "keyos_test" (the disposable compose database).');
  }
  if (decodeURIComponent(url.username) !== 'keyos_test') {
    throw new Error('REFUSED: database user must be exactly "keyos_test".');
  }
  return { database, host: url.hostname, port: url.port || '5432' };
}
