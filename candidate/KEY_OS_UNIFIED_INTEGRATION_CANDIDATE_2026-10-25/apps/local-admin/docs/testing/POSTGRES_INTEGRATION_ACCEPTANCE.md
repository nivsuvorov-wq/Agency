# KEY OS — PostgreSQL integration acceptance

**Status:** prepared, not executed. `INTERNAL_ONLY`; not production approval.

## Safety preconditions

- Use a newly created, disposable PostgreSQL database with no business/client data.
- Do not use production credentials, a shared developer database, or a URL copied from a live service.
- The test suite inserts and deletes only rows under two UUID organizations created by the run. It never truncates tables.
- Run the migration review first. The SQL is still a draft and has not been accepted for production.
- Keep the application runtime on local JSON; this suite does not wire PostgreSQL into the HTTP server.

## Execution sequence

From the project root, with Node.js >=20:

1. Install declared dependencies in this isolated copy: `npm install`.
2. Provision a disposable database and set `KEY_DATABASE_URL` to its connection string.
3. Review `docs/db/migrations/001_team_scaling_schema_draft.sql` and confirm the URL points to the disposable database.
4. Run the guarded draft migration: `KEY_ALLOW_INTERNAL_MIGRATIONS=1 npm run db:migrate:internal` (PowerShell: `$env:KEY_ALLOW_INTERNAL_MIGRATIONS='1'; npm run db:migrate:internal`).
5. Run the integration suite: `KEY_RUN_POSTGRES_INTEGRATION=1 node --test tests/postgres.integration.test.mjs` (PowerShell: `$env:KEY_RUN_POSTGRES_INTEGRATION='1'; node --test tests/postgres.integration.test.mjs`).
6. Save the complete logs, PostgreSQL version, migration result, test result, and database disposal confirmation in the acceptance report.

The test is skipped by default unless both `KEY_RUN_POSTGRES_INTEGRATION=1` and `KEY_DATABASE_URL` are set. It must not be reported as passed when skipped.

## Scenarios covered

- Schema presence after migration.
- Organization-scoped reads.
- Transaction rollback if audit persistence fails.
- Two concurrent updates using the same expected version: exactly one winner and one conflict.
- Eight concurrent deliveries of one external event: one insert and seven duplicates, with `delivery_count = 8`.
- Database-level rejection of cross-organization assignee membership.

## Acceptance limitations

- This does not test authentication, sessions, HTTP authorization, role enforcement, rate limiting, production deployment, backup/restore, or migration rollback in a production-like environment.
- The current migration runner records a migration after the SQL file commits. If recording the version fails, the idempotent DDL may run again; verify repeat-run behavior separately.
- A green result is evidence only for the tested PostgreSQL version and disposable environment. It does not authorize production or real client data.
