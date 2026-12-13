# KEY OS Event Core migration runner — 2026-12-14

## Purpose

Provide one controlled path for applying the Event Core schema sequence 001–023. The runner is a safety boundary for the 10-person KEY OS first release; it is not permission to migrate a live or existing business database.

## Added implementation

- `apps/event-core/server/src/migration-runner.mjs`: explicit CLI and injectable runner.
- `apps/event-core/server/sql/migrations.manifest.json`: fixed, ordered allowlist of migrations 001–023. Preflight SQL files are deliberately excluded.
- `apps/event-core/server/tests/migration-runner.test.mjs`: unit coverage for SHA-256, manifest validation, outer transaction normalization, fresh install, idempotent rerun, checksum drift refusal, unknown history refusal, and rollback behavior using an isolated PostgreSQL-client test double.
- `npm run migrate`: explicit command. Server startup does not invoke migrations.
- `.env.example`: documents separate runtime and migration database credentials.

## Safety behavior

1. Requires `DATABASE_MIGRATION_URL`; never falls back to `DATABASE_URL`.
2. Requires `DATABASE_URL` only to verify that runtime and migration credentials identify different database roles.
3. Requires exact `KEY_OS_MIGRATION_ROLE`, `KEY_OS_MIGRATION_ENV` (`development`, `test`, or `staging`) and `KEY_OS_MIGRATION_CONFIRM_DATABASE`. The database name must explicitly contain the matching environment marker (`dev`, `test`, or `staging`/`stage`).
4. Refuses production-like database names, PostgreSQL versions below 16, superuser/CREATEDB/CREATEROLE migration roles, and roles without CREATE on the confirmed database and `public` schema. The database-level CREATE grant supports the initial `pgcrypto` extension install without granting the role-level CREATEDB attribute.
5. Takes a PostgreSQL advisory lock before inspecting or applying migration history.
6. Uses a fixed 001–023 manifest. Preflight files are not migration entries.
7. Stores the SHA-256 of each exact source file in `public.key_schema_migrations`. Rechecks every applied file before applying anything new; checksum drift, gaps, unknown versions, and out-of-order history stop execution.
8. On a database with no ledger, refuses adoption if public-schema relations, routines, or custom types already exist. An empty ledger with pre-existing objects is also refused. Existing databases require a separate reviewed reconciliation; no automatic baseline adoption is implemented.
9. Each migration and its ledger insert run in one transaction. Donor migrations with a matched outer `BEGIN;` / `COMMIT;` pair are normalized at execution time; procedural PL/pgSQL `BEGIN` blocks are preserved. The checksum remains over the exact original file bytes.
10. A failed migration rolls back its schema changes and ledger insert. The advisory lock is released in a finally path.

## Deliberate limitations

- No migration has been applied to any database.
- No production connection or production data was accessed.
- No existing database is automatically adopted or repaired.
- The runner does not execute standalone `*_preflight.sql` reports. Data-dependent preflights remain explicit acceptance gates and must be reviewed before a disposable-database upgrade test.
- This is not yet a claim of PostgreSQL acceptance. The behavior-level tests use a test double and have been authored but have not been executed in this environment. GitHub Actions monthly quota remains exhausted; do not trigger CI to validate this change.

## Required acceptance before any use beyond isolated development

1. Install the pinned server dependencies under Node 22+.
2. Run `node --test tests/migration-runner.test.mjs` and the full server unit suite when local execution is available.
3. Create a disposable PostgreSQL 16 database with separate least-privilege runtime and migration roles.
4. Verify fresh install of 001–023, idempotent second invocation, rollback on a deliberately failing migration in a disposable copy, checksum mismatch refusal, unknown-ledger refusal, and existing-schema/no-ledger refusal.
5. Review and execute the relevant data preflights against a disposable upgrade fixture before attempting any upgrade path.
6. Keep PR #169 draft until unit and PostgreSQL acceptance evidence exists.

## Example invocation

Only in a disposable, non-production PostgreSQL 16 environment, after independently verifying the credentials and exact target database:

```sh
KEY_OS_MIGRATION_ENV=development \
KEY_OS_MIGRATION_ROLE=key_migrator \
KEY_OS_MIGRATION_CONFIRM_DATABASE=key_os_dev \
DATABASE_URL='postgres://key_runtime:...@localhost:5432/key_os_dev' \
DATABASE_MIGRATION_URL='postgres://key_migrator:...@localhost:5432/key_os_dev' \
npm run migrate
```

Do not copy example credentials into a real environment. Never point this command at production.
