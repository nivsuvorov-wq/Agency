# KEY OS Event Core migration runner — 2026-12-14

## Purpose

Provide one controlled path for applying the Event Core schema sequence with an immutable 001–025 baseline and append-only sparse numeric migration IDs. The runner is a safety boundary for the 10-person KEY OS first release; it is not permission to migrate a live or existing business database.

## Added implementation

- `apps/event-core/server/src/migration-runner.mjs`: explicit CLI and injectable runner.
- `apps/event-core/server/sql/migrations.manifest.json`: ordered allowlist preserving the immutable 001–025 prefix and permitting later, strictly increasing sparse filename IDs. Preflight SQL files are deliberately excluded.
- `apps/event-core/server/tests/migration-runner.test.mjs`: unit coverage for SHA-256, manifest validation, outer transaction normalization, fresh install, idempotent rerun, checksum drift refusal, unknown history refusal, and rollback behavior using an isolated PostgreSQL-client test double.
- `npm run migrate`: explicit command. Server startup does not invoke migrations.
- `npm run test:migrations:postgres`: guarded PostgreSQL 16 acceptance harness. It first verifies the exact local disposable `keyos_test` database is empty using the test guard account, then applies the current manifest through the separate migration role, verifies a second idempotent invocation, first runs 001–022 and injects invalid SQL into a temporary copy of migration 023 to prove PostgreSQL rolls back both its DDL and ledger insert, then recovers by applying the real 023; verifies idempotent rerun; temporarily tampers with and restores a ledger checksum to prove refusal; temporarily inserts and removes an unknown history row to prove refusal; checks the final ledger and buyer/catalogue/queue schema objects, and verifies the runtime role is distinct and has no database/schema CREATE rights.
- `.env.example`: documents separate runtime and migration database credentials.

## Safety behavior

1. Requires `DATABASE_MIGRATION_URL`; never falls back to `DATABASE_URL`.
2. Requires `DATABASE_URL` only to verify that runtime and migration credentials identify different database roles.
3. Requires exact `KEY_OS_MIGRATION_ROLE`, `KEY_OS_MIGRATION_ENV` (`development`, `test`, or `staging`) and `KEY_OS_MIGRATION_CONFIRM_DATABASE`. The database name must explicitly contain the matching environment marker (`dev`, `test`, or `staging`/`stage`).
4. Refuses production-like database names, PostgreSQL versions below 16, superuser/CREATEDB/CREATEROLE migration roles, and roles without CREATE on the confirmed database and `public` schema. The database-level CREATE grant supports the initial `pgcrypto` extension install without granting the role-level CREATEDB attribute.
5. Takes a PostgreSQL advisory lock before inspecting or applying migration history.
6. Preserves the immutable 001–025 manifest prefix and accepts only append-only migrations with unique, strictly increasing numeric filename prefixes. Preflight files are not migration entries.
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
3. Create a disposable PostgreSQL 16 database named `keyos_test`. The guard account is used only to prove the local disposable target is empty; create a dedicated migration role with database-level CREATE and `public` schema CREATE (but no superuser/CREATEDB/CREATEROLE), plus a runtime role with no database/schema CREATE rights.
4. Verify fresh install of the current manifest, including sparse migration IDs, idempotent second invocation, rollback on a deliberately failing migration in a disposable copy, checksum mismatch refusal, unknown-ledger refusal, and existing-schema/no-ledger refusal.
5. Review and execute the relevant data preflights against a disposable upgrade fixture before attempting any upgrade path.
6. Keep PR #169 draft until unit and PostgreSQL acceptance evidence exists.

## Example invocation

Only in a disposable local PostgreSQL 16 environment with `keyos_test`, after creating the roles above and independently verifying the credentials and exact target database, the full fresh-install/idempotency harness can be run with:

```sh
KEY_OS_MIGRATION_ENV=development \
KEY_OS_MIGRATION_ROLE=key_migrator \
KEY_OS_MIGRATION_CONFIRM_DATABASE=key_os_dev \
DATABASE_URL='postgres://key_runtime:...@localhost:5432/key_os_dev' \
DATABASE_MIGRATION_URL='postgres://key_migrator:...@localhost:5432/key_os_dev' \
npm run migrate
```


```sh
KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1 \
KEY_OS_TEST_DATABASE_URL='postgres://key_os_test:...@127.0.0.1:5432/keyos_test' \
KEY_OS_MIGRATION_ENV=test \
KEY_OS_MIGRATION_ROLE=key_migrator \
KEY_OS_MIGRATION_CONFIRM_DATABASE=keyos_test \
DATABASE_MIGRATION_URL='postgres://key_migrator:...@127.0.0.1:5432/keyos_test' \
DATABASE_URL='postgres://key_runtime:...@127.0.0.1:5432/keyos_test' \
PGSSL=disable \
npm run test:migrations:postgres
```

The guard account is read-only for the purpose of this harness; schema changes use only the separately checked migration role. The runtime role must be distinct and lack database/schema CREATE privileges. This harness is destructive to the empty disposable target only; it refuses remote hosts, non-`keyos_test` database names, non-empty public schemas and non-PostgreSQL-16 targets.

Do not copy example credentials into a real environment. Never point either command at production.


### Real PostgreSQL rollback scenario added (2026-12-14)

The guarded acceptance harness now exercises the runner's transaction boundary on PostgreSQL itself. It copies the migration directory to a temporary OS directory, appends deliberately invalid SQL to the temporary copy of migration 023, and runs the actual runner against the verified empty `keyos_test` database. Expected result: migrations 001–022 remain recorded, all DDL from 023 is rolled back, and the runner reports the migration failure. The harness then removes the temporary fixture and applies the unmodified 023 from the repository, proving recovery from the retained ledger.

This is authored test logic only. It has not been executed. Keep acceptance status pending until the guarded harness completes on a disposable PostgreSQL 16 instance.


### Sparse migration ledger version contract — reconciled 2026-12-14

The ledger `version` is the numeric three-digit prefix in the canonical migration filename, not the migration's ordinal position in the manifest. Therefore sparse filenames such as `028_...`, `030_...`, `032_...`, `033_...`, and `035_...` are recorded as versions 28, 30, 32, 33, and 35. The immutable 001–025 prefix retains its existing values.

The runner validates that appended filenames have unique, strictly increasing numeric prefixes; gaps are intentional and no no-op migrations are created to fill them. The PostgreSQL acceptance harness derives expected ledger versions from `migrationVersion(filename)`, selects its unknown-history probe above the maximum registered filename version, and compares every ledger row against the manifest. Manifest ordinal position remains relevant only for ordered application/recovery counts, never as the stored ledger version.

This contract matches the sparse migration IDs already asserted by the showing/calendar candidate tests. It supersedes the ordinal-ledger proposal in PR #200; do not combine the two runner implementations unchanged. No live database history was inspected, and no database was migrated as part of this reconciliation.
