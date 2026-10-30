# KEY OS Local Admin — PostgreSQL acceptance checkpoint

**Date:** 2026-10-23 (continued hardening pass)  
**Status:** `INTERNAL_ONLY` — not approved for production or real client data.

## Verified in this diagnostic copy

- Original source archive remains separate; work is performed only in this extracted diagnostic copy.
- `npm test`: **24 passed, 0 failed, 1 skipped**. The skipped test is the explicitly gated real-PostgreSQL integration suite; it is not counted as passed.
- Syntax checks pass for the six application/repository/runtime files listed in the prior checkpoint, plus the migration runner and updated test files.
- Repository reads (`list` and `getDashboardSummary`) now run inside a transaction that checks active organization and active actor membership before executing read queries. Two regression tests cover suspended membership.
- The migration runner now uses a PostgreSQL session advisory lock to serialize concurrent migration runs. Each migration SQL file and its history row remain in one transaction; errors trigger rollback.
- Added `compose.postgres-test.yml` for a disposable PostgreSQL 16 test instance bound to loopback and using temporary `tmpfs` storage.
- Added `scripts/run-postgres-acceptance.sh` and `POSTGRES_ACCEPTANCE_RUNBOOK_2026-10-23.md` to run local tests, first migration, repeat migration, and live integration tests when a disposable database is available.
- Migration safety gates still require `KEY_DATABASE_URL` and `KEY_ALLOW_INTERNAL_MIGRATIONS=1`.

## Still not verified

- No PostgreSQL server/client or Docker/Podman is available in this environment; dependency installation previously timed out. The compose service has not been started here.
- No live SQL migration, foreign-key check, rollback, or concurrent transaction test has run against PostgreSQL. The live integration suite remains skipped.
- Failure injection specifically proving rollback when the migration-history insert fails is still an explicit acceptance item.
- HTTP authentication/session integration, role-based authorization, runtime wiring of the PostgreSQL repository, and agent-level lead visibility remain separate release blockers.

## Next safe step

On a machine with Docker Compose and network access, extract this package, install the `pg` dependency in this diagnostic copy, and follow `POSTGRES_ACCEPTANCE_RUNBOOK_2026-10-23.md`. Use only the disposable local database. Preserve logs and server version. If any check fails, keep `INTERNAL_ONLY`.

## Release boundary

Do not use real client data, expose the local HTTP service beyond loopback, wire PostgreSQL into runtime, or treat this as production-ready until all database and authorization gates pass. V45.9/V46.8 and the separate Event Core/transactional ingress baselines must remain untouched.
