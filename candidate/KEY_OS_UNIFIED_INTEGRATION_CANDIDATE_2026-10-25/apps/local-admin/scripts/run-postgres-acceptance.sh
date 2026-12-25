#!/usr/bin/env sh
set -eu

if [ "${KEY_ALLOW_INTERNAL_MIGRATIONS:-}" != "1" ]; then
  echo "Refusing: set KEY_ALLOW_INTERNAL_MIGRATIONS=1 only for a disposable test database." >&2
  exit 2
fi
if [ -z "${KEY_DATABASE_URL:-}" ]; then
  echo "Refusing: KEY_DATABASE_URL must point to a disposable PostgreSQL test database." >&2
  exit 2
fi

# Safety defaults: loopback host and the dedicated key_os_test database only.
# Remote/custom targets require separate explicit opt-ins; never use production credentials.
node --input-type=module <<'NODE'
const raw = process.env.KEY_DATABASE_URL;
let url;
try { url = new URL(raw); } catch { console.error('Refusing: KEY_DATABASE_URL is not a valid URL.'); process.exit(2); }
if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
  console.error('Refusing: KEY_DATABASE_URL must use postgres:// or postgresql://.'); process.exit(2);
}
const host = url.hostname.toLowerCase();
const loopback = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(host);
if (!loopback && process.env.KEY_ALLOW_NONLOCAL_TEST_DATABASE !== '1') {
  console.error('Refusing non-loopback database host. Use only a disposable test DB; set KEY_ALLOW_NONLOCAL_TEST_DATABASE=1 only after independently verifying isolation.'); process.exit(2);
}
const dbName = decodeURIComponent(url.pathname.replace(/^\//, ''));
if (dbName !== 'key_os_test' && process.env.KEY_ALLOW_NONSTANDARD_TEST_DATABASE !== '1') {
  console.error('Refusing database name other than key_os_test. For a verified disposable DB only, set KEY_ALLOW_NONSTANDARD_TEST_DATABASE=1.'); process.exit(2);
}
console.log(`Target guard passed: host=${host}, database=${dbName}. This does not prove the target is disposable.`);
NODE

printf '\n== 1/6 Local unit and contract tests ==\n'
if [ "${KEY_SKIP_LOCAL_UNIT_TESTS:-}" = "1" ]; then
  echo 'SKIP: canonical Local Admin unit/contract suite runs in the source-integrity job for this commit.'
else
  npm test
fi

printf '\n== 2/6 First migration pass ==\n'
KEY_ALLOW_INTERNAL_MIGRATIONS=1 node scripts/migrate-postgres.mjs

printf '\n== 3/6 Repeat migration pass (must skip both draft migrations) ==\n'
second_pass="$(KEY_ALLOW_INTERNAL_MIGRATIONS=1 node scripts/migrate-postgres.mjs 2>&1)"
printf '%s\n' "$second_pass"
printf '%s\n' "$second_pass" | grep -q '^SKIP 001_team_scaling_schema_draft.sql' || {
  echo "Expected repeat pass to skip 001_team_scaling_schema_draft.sql." >&2; exit 1;
}
printf '%s\n' "$second_pass" | grep -q '^SKIP 002_auth_credentials_sessions_draft.sql' || {
  echo "Expected repeat pass to skip 002_auth_credentials_sessions_draft.sql." >&2; exit 1;
}

printf '\n== 4/6 Migration failure-injection rollback check ==\n'
probe_file='docs/db/migrations/999_test_failure_injection.sql'
if [ -e "$probe_file" ]; then
  echo "Refusing: $probe_file already exists. Inspect and remove it only if it is an abandoned test artifact." >&2
  exit 2
fi
cleanup_probe() { rm -f -- "$probe_file"; }
trap cleanup_probe EXIT HUP INT TERM
cat > "$probe_file" <<'SQL'
CREATE TABLE key_os_migration_rollback_probe (id integer PRIMARY KEY);
SELECT 1 / 0;
SQL
set +e
failure_output="$(KEY_ALLOW_INTERNAL_MIGRATIONS=1 node scripts/migrate-postgres.mjs 2>&1)"
failure_status=$?
set -e
printf '%s\n' "$failure_output"
if [ "$failure_status" -eq 0 ]; then
  echo 'Expected intentionally failing migration to exit non-zero.' >&2
  exit 1
fi
cleanup_probe
trap - EXIT HUP INT TERM
node scripts/assert-postgres-migration-rollback.mjs

printf '\n== 5/7 Migration history INSERT failure-injection rollback check ==\n'
history_probe_file='docs/db/migrations/998_test_history_insert_failure.sql'
if [ -e "$history_probe_file" ]; then
  echo "Refusing: $history_probe_file already exists. Inspect and remove it only if it is an abandoned test artifact." >&2
  exit 2
fi
history_probe_cleanup() {
  node --input-type=module <<'NODE_CLEANUP'
const { Pool } = await import('pg');
const pool = new Pool({ connectionString: process.env.KEY_DATABASE_URL, max: 1, connectionTimeoutMillis: 5000 });
try {
  await pool.query('DROP TRIGGER IF EXISTS key_os_test_fail_history_insert ON key_os_schema_migrations');
  await pool.query('DROP FUNCTION IF EXISTS key_os_test_fail_history_insert_fn()');
} finally { await pool.end(); }
NODE_CLEANUP
  rm -f -- "$history_probe_file"
}
trap history_probe_cleanup EXIT HUP INT TERM
node --input-type=module <<'NODE_TRIGGER'
const { Pool } = await import('pg');
const pool = new Pool({ connectionString: process.env.KEY_DATABASE_URL, max: 1, connectionTimeoutMillis: 5000 });
try {
  await pool.query(`CREATE OR REPLACE FUNCTION key_os_test_fail_history_insert_fn() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.version = '998_test_history_insert_failure.sql' THEN
        RAISE EXCEPTION 'intentional_migration_history_insert_failure';
      END IF;
      RETURN NEW;
    END; $$`);
  await pool.query('CREATE TRIGGER key_os_test_fail_history_insert BEFORE INSERT ON key_os_schema_migrations FOR EACH ROW EXECUTE FUNCTION key_os_test_fail_history_insert_fn()');
} finally { await pool.end(); }
NODE_TRIGGER
cat > "$history_probe_file" <<'SQL'
CREATE TABLE key_os_migration_history_insert_probe (id integer PRIMARY KEY);
SQL
set +e
history_failure_output="$(KEY_ALLOW_INTERNAL_MIGRATIONS=1 node scripts/migrate-postgres.mjs 2>&1)"
history_failure_status=$?
set -e
printf '%s\n' "$history_failure_output"
if [ "$history_failure_status" -eq 0 ]; then
  echo 'Expected migration-history INSERT failure to exit non-zero.' >&2
  exit 1
fi
printf '%s\n' "$history_failure_output" | grep -q 'intentional_migration_history_insert_failure' || {
  echo 'Migration failed for an unexpected reason; expected history INSERT failure was not observed.' >&2; exit 1;
}
history_probe_cleanup
trap - EXIT HUP INT TERM
node scripts/assert-postgres-migration-history-rollback.mjs

printf '\n== 6/7 PostgreSQL repository integration tests ==\n'
KEY_RUN_POSTGRES_INTEGRATION=1 KEY_DATABASE_URL="$KEY_DATABASE_URL" npm run test:postgres

printf '\n== 7/7 PostgreSQL auth schema integration tests ==\n'
KEY_RUN_POSTGRES_INTEGRATION=1 KEY_DATABASE_URL="$KEY_DATABASE_URL" node --test tests/postgres-auth-schema.integration.test.mjs

printf '\nPASS: migrations, repeat-run checks, both rollback probes, repository integration and auth-schema constraints completed. This does not approve production use.\n'
