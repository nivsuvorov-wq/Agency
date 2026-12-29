# KEY OS Event Core migration runner — 2026-12-14

> **Current-main reconciliation (2026-12-14; supersedes the sequence and PR status below):** The original audit describes manifest 001–023. Current candidate Event Core manifest contains 001–025. PR #169 was merged at `3393409bfffff3ded4cf3df30be507fcc80d8b0a`; PR #176 was merged at `3760587e15ca8db8cb98ff754ed4184f6995c0c5` and extended the runner manifest and unit-test fixtures for migrations 024–025. The unit test now expects 25 migrations. **The PostgreSQL acceptance script remains stale:** it corrupts migration 023 as if it were final, expects only one migration to apply after rollback, expects a 23-row ledger, and inserts version 24 as an unknown history row even though version 024 is now valid. Therefore its current acceptance assertions are inconsistent with the active 25-entry manifest. Static patch review found a manifest-aware correction in closed-unmerged PRs #199 and #203 and in open Draft PR #204; none of those corrections is present in main. PR #204 also keeps the AP-01 calendar/attachment migration chain deferred. Do not run or cite the current main harness as valid acceptance until the correction is separately authorized and integrated. No migration, test, database operation or CI run was performed here. The old 001–023 text below is retained as historical audit evidence, not current instructions.

## Purpose

Provide one controlled path for applying the Event Core schema sequence 001–023. The runner is a safety boundary for the 10-person KEY OS first release; it is not permission to migrate a live or existing business database.

## Added implementation

- `apps/event-core/server/src/migration-runner.mjs`: explicit CLI and injectable runner.
- `apps/event-core/server/sql/migrations.manifest.json`: fixed, ordered allowlist of migrations 001–023. Preflight SQL files are deliberately excluded.
- `apps/event-core/server/tests/migration-runner.test.mjs`: unit coverage for SHA-256, manifest validation, outer transaction normalization, fresh install, idempotent rerun, checksum drift refusal, unknown history refusal, and rollback behavior using an isolated PostgreSQL-client test double.
- `npm run migrate`: explicit command. Server startup does not invoke migrations.
- `npm run test:migrations:postgres`: guarded PostgreSQL 16 acceptance harness. It first verifies the exact local disposable `keyos_test` database is empty using the test guard account, then applies 001–023 through the separate migration role, verifies a second idempotent invocation, first runs 001–022 and injects invalid SQL into a temporary copy of migration 023 to prove PostgreSQL rolls back both its DDL and ledger insert, then recovers by applying the real 023; verifies idempotent rerun; temporarily tampers with and restores a ledger checksum to prove refusal; temporarily inserts and removes an unknown history row to prove refusal; checks the final ledger and buyer/catalogue/queue schema objects, and verifies the runtime role is distinct and has no database/schema CREATE rights.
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
3. Create a disposable PostgreSQL 16 database named `keyos_test`. The guard account is used only to prove the local disposable target is empty; create a dedicated migration role with database-level CREATE and `public` schema CREATE (but no superuser/CREATEDB/CREATEROLE), plus a runtime role with no database/schema CREATE rights.
4. Verify fresh install of 001–023, idempotent second invocation, rollback on a deliberately failing migration in a disposable copy, checksum mismatch refusal, unknown-ledger refusal, and existing-schema/no-ledger refusal.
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


## Current-main migration runner status reconciliation — 2026-12-24 (G155)

The opening 2026-12-14 notice is the controlling historical correction for this report, but its 001–025 manifest and harness description must be read with the current main catalog and Release Control. Current main still registers migrations 001–025; the runner and guarded PostgreSQL acceptance script are source-present. The acceptance script remains stale/inconsistent with the 25-entry manifest as described above; it has not been run or repaired during inventory. Migration 021 queue schema is included in the manifest, while calendar, showing, deal lifecycle 061, document register 066 and other donor SQL remain deferred. Manifest membership proves neither that any database has been migrated nor that a target ledger/checksum is reconciled. Applied migration state remains UNKNOWN / NOT VERIFIED. Do not execute the CLI or harness, alter manifest/SQL, or infer AP-01 readiness from source presence. Release Control §3C is the only active work order. Repository PUBLIC; product INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No tests, Actions, PostgreSQL, migration, runtime or deployment were run.

## Current-main migration runner and readiness reconciliation — 2026-12-29

This addendum supersedes the 2026-12-24 section that described the runner acceptance harness as stale and not run.

- The active Event Core manifest is the contiguous sequence **001–031**, ending with `031_crm_audit_scoped_read_functions.sql`. Migration 031 narrows runtime audit access to two fixed-purpose `SECURITY DEFINER` functions; `src/migration-runner.mjs` and migration-runner tests validate the exact 001–031 sequence.
- Post-merge Source Tree workflow `52512135963` tested merge commit `b323aee1b2d0891795459e6d55caa437da8920f2`. Job `162460270301` passed both isolated migration-runner unit tests and `npm run test:migrations:postgres` using disposable PostgreSQL 16 `keyos_test`, distinct migration/runtime roles, fresh manifest application, idempotent rerun, checksum/history rejection and rollback acceptance. Event Core PostgreSQL acceptance passed on Node 22.23.4/24/26 in the same workflow.
- Runtime `GET /ready` is a loopback-only, read-only check of the complete ordered `key_schema_migrations` ledger against the active source manifest and checksums. The runtime role receives only the read needed for this probe; the handler never applies migrations.
- These results establish migration-runner and schema behavior in disposable CI only. No live/shared/staging database ledger was inspected or modified; no migration was applied outside the disposable CI database. Target database migration state remains UNKNOWN / NOT VERIFIED. Any target execution still requires separately authorized target identity, ledger reconciliation, migration credential and controlled procedure.
- Stage 4 migration 030 is source-committed and post-merge tested; its data minimization and replay-retention effects have not been applied to any live/shared database. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### Follow-up — scoped audit reader migration 031 (2026-12-29)

- The active manifest now ends at migration 031; this supersedes the earlier 001–030 statement above.
- PR #463 merged as `cc008c204a06f3e573c6f32bb533334a2fd635a4`. Exact-head and post-merge disposable PostgreSQL 16 checks passed: migration runner (including rollback of 031 and restoration/revocation of a pre-existing runtime view grant), runtime-role ACL, full runtime-role route acceptance, and Event Core HTTP acceptance. Main push run `52617691581` confirms the merged commit. No shared/live/staging database is migrated or inferred from this source change.
