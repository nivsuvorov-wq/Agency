# KEY OS — PostgreSQL acceptance harness checkpoint

**Date:** 2026-10-23  
**Status:** `INTERNAL_ONLY`; this checkpoint does not authorize production use.

## What changed in this isolated copy

1. Added `tests/postgres-auth-schema.integration.test.mjs`, a live PostgreSQL suite gated behind `KEY_RUN_POSTGRES_INTEGRATION=1` and `KEY_DATABASE_URL`.
2. The auth schema suite checks:
   - active users require a non-empty password hash;
   - invited users may have no password hash;
   - session token and CSRF digests are 32 bytes;
   - expiry ordering and revocation metadata are enforced;
   - token digest uniqueness is enforced;
   - deleting a user cascades to that user's server-side sessions.
3. Hardened `scripts/run-postgres-acceptance.sh` with target guards. By default it accepts only a loopback PostgreSQL host and database name `key_os_test`. Remote or nonstandard disposable targets require separate explicit opt-ins.
4. The runner now requires both draft migrations to be reported as `SKIP` on the second pass, injects a deliberately failing migration to verify rollback of its DDL and history row, and runs both repository integration tests and auth-schema integration tests.

## Verification performed here

- `npm test`: 38 tests total, 36 passed, 0 failed, 2 skipped. The two skipped tests are the live PostgreSQL suites because no test database URL and integration opt-in were provided.
- `sh -n scripts/run-postgres-acceptance.sh`: passed.
- `node --check tests/postgres-auth-schema.integration.test.mjs`: passed.
- `node --check scripts/migrate-postgres.mjs`: passed.
- Target-guard checks: remote database host rejected by default; nonstandard database name rejected by default.
- The environment has Node.js 22 and npm 10. Docker, Podman and `psql` are unavailable; `node_modules` is absent in this copy. Therefore no real PostgreSQL server was started, no migrations were executed against PostgreSQL, and the new live constraints tests have not been run here.

## Remaining acceptance work

1. Run the acceptance script on a machine or CI runner with Docker Compose and network access, using only the provided ephemeral test database.
2. Preserve test output and PostgreSQL server version.
3. Add a separate fault-injection case where the migration-history `INSERT` itself fails, to verify rollback at that precise failure point.
4. Keep authentication/session service, HTTP middleware, role authorization, browser security testing and production wiring as separate gates.

## Safety boundaries

- The running HTTP application remains on `LocalJsonRepository`; no PostgreSQL or auth/session runtime was wired into the application.
- No production URL or real client data was used.
- Never set either migration or acceptance environment variables against production/shared data.

## Optional CI entry point

`.github/workflows/postgres-acceptance.yml` defines a GitHub Actions job with a disposable PostgreSQL 16 service. It uses synthetic test-only credentials, no repository secrets, and runs the same acceptance script. This workflow has been authored but **not executed from this environment**; it requires the project to be pushed to a GitHub repository and Actions enabled.
