# PostgreSQL acceptance blockers — KEY OS Local Admin

**Status:** `INTERNAL_ONLY`.

## Closed in the diagnostic copy (not live-DB verified)

- Active organization and active actor membership checks now apply to repository reads and writes.
- Inactive assignee checks remain in place.
- Migration DDL and history-row write share a transaction.
- Advisory lock serializes migration runner instances.
- Local regression tests cover suspended actor read/write denial and migration-runner contract.

## Open blockers

1. Real PostgreSQL instance unavailable in this execution environment; the integration suite is skipped.
2. No real verification of DDL syntax, foreign keys, row locks, optimistic concurrency, event upsert under contention, or rollback.
3. Migration history insert failure injection must prove that DDL rolls back and no migration version is recorded.
4. Runtime authentication/session handling and server-side role authorization are not implemented.
5. PostgreSQL repository is not wired into the HTTP runtime; do not treat it as production-ready.
6. Agent visibility rules and authorization acceptance remain open.

## Safe next step

Use the disposable PostgreSQL 16 setup and commands in `POSTGRES_ACCEPTANCE_RUNBOOK_2026-10-23.md`; the harness now tests rollback both after a SQL statement fails and when the migration-history INSERT itself fails. Never use production credentials or real client data. Keep `INTERNAL_ONLY` until all database and authorization gates pass.
