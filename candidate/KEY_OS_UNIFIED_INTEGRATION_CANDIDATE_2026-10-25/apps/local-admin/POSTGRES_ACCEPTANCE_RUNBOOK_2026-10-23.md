# KEY OS — isolated PostgreSQL acceptance runbook

**HISTORICAL RUNBOOK — NOT CURRENT EXECUTION INSTRUCTIONS.** Current product status is `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. This 2026-10-23 procedure documents the earlier standalone Local Admin PostgreSQL draft only; it is not the current Event Core migration/acceptance path.

## Prerequisites

- Node.js >= 20 and npm.
- Docker Compose (or an independently provisioned disposable PostgreSQL 16 database).
- Network access to download the official `postgres:16-alpine` image and npm dependency `pg`.
- Work only in this extracted diagnostic copy. Do not copy the database URL from any production environment.

## Option A — disposable local PostgreSQL with Docker Compose

1. From the project directory, start the test-only database:

   ```sh
   docker compose -f compose.postgres-test.yml up -d --wait
   ```

   The port is bound only to `127.0.0.1:55432`, and database storage is temporary (`tmpfs`). The credentials are deliberately test-only and must never be reused.

2. Install the declared dependency in this diagnostic copy:

   ```sh
   npm install
   ```

3. Set the test database URL in the current shell (do not paste a production URL):

   ```sh
   export KEY_DATABASE_URL='postgresql://key_os_test:key_os_test_only@127.0.0.1:55432/key_os_test'
   export KEY_ALLOW_INTERNAL_MIGRATIONS=1
   ```

4. The runner refuses non-loopback database hosts and database names other than `key_os_test` by default. It also has separate opt-in flags for an independently verified disposable remote or nonstandard test database; do not use these flags for production or shared databases.

5. Run the acceptance script:

   ```sh
   ./scripts/run-postgres-acceptance.sh
   ```

6. Stop and remove the temporary database when done:

   ```sh
   docker compose -f compose.postgres-test.yml down --remove-orphans
   ```

## Option B — existing isolated PostgreSQL instance

Use a database dedicated to this test run. It must contain no valuable data. Set `KEY_DATABASE_URL` to that database and `KEY_ALLOW_INTERNAL_MIGRATIONS=1`, install dependencies in this diagnostic copy, then run the acceptance script. The current suite expects the draft schema to be installed and writes/deletes synthetic test rows in its own generated organizations. The runner temporarily adds a deliberately failing migration to this isolated working copy to prove that its DDL and history row roll back; it removes that probe file automatically.

## Acceptance gates

- `npm test` exits zero; the gated live-PostgreSQL suite is expected to be skipped in this first command.
- First migration pass applies the draft migration successfully.
- Second migration pass prints `SKIP` for the already-applied migration.
- `npm run test:postgres` runs against the real server and all nested tests pass: organization isolation, audit rollback, optimistic concurrency, duplicate event delivery, foreign-organization assignment rejection, and active membership checks.
- `node --test tests/postgres-auth-schema.integration.test.mjs` passes password-hash, session digest length/uniqueness, expiry ordering, revocation metadata, and user/session cascade checks.
- Save output, PostgreSQL server version, and the migration history rows in the acceptance report. The runner injects two failures in a disposable test DB: (1) a SQL statement fails after creating a table; (2) a trigger rejects the migration-history INSERT after the migration DDL ran. It verifies that both DDL probes are rolled back and no history rows remain for either failed migration.

## Important limitation

The included runner tests verify transaction structure and migration serialization statically; the acceptance script verifies fresh application/repeat-run behavior. The acceptance script now separately simulates failure of the migration-history INSERT, in addition to a failing migration SQL statement. This test is harness code until run against a real disposable PostgreSQL instance. The runner has target guards, but they are not proof that an externally supplied database is disposable. Role authorization, HTTP authentication/session integration, runtime repository wiring, and production readiness are separate gates.

## Safety

- Never set the database URL to production or a shared team database.
- Do not expose the test database port beyond loopback.
- Do not enter real client data.
- If any gate fails, stop and preserve logs. This historical procedure does not change current product status or authorize a release.

## Additional migration hardening checks (required)

The migration runner now stores SHA-256 checksums. Verify that a second run reports existing migrations as checksum-verified, a modified already-applied SQL file fails closed, and a legacy history row with a NULL checksum is refused. Do not backfill unknown checksums from the current file. For a disposable database, recreate it to test from a clean history.

Migration 002 now preflights active users without password hashes and fails with an actionable error. Add a fixture with an active user and NULL password hash and verify the transaction rolls back. Do not deactivate the user or add a placeholder hash to make the migration pass.

Role/assignment policy remains a separate decision gate; see `docs/security/ROLE_POLICY_DECISIONS_REQUIRED_2026-10-23.md`.


> **Superseding notice — 2026-12-24:** The active database owner is Event Core; Local Admin is a loopback-only UI/BFF and its PostgreSQL adapter/checkpoints are historical. The current active Event Core migration manifest is 001–025. This old runbook uses the former `KEY_DATABASE_URL` / `KEY_ALLOW_INTERNAL_MIGRATIONS` and Local Admin scripts; do not execute it or infer current migration readiness from it. The current migration-runner PostgreSQL acceptance harness has stale 001–023 expectations and must be reconciled before any separately authorized run. No PostgreSQL test, migration or restore was executed during this inventory.
