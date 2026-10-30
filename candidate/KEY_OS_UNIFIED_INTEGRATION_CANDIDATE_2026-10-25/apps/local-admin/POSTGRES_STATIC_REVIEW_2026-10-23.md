# KEY OS — PostgreSQL static review checkpoint

**Date:** 2026-10-23  
**Status:** `INTERNAL_ONLY`; no production approval.

## Latest changes

1. Protected PostgreSQL repository read methods (`list`, `getDashboardSummary`) with a transaction and active-organization/active-actor-membership checks before any data query.
2. Added regression tests ensuring suspended memberships cannot read leads or dashboard summaries.
3. Serialized concurrent migration-runner instances using a PostgreSQL session advisory lock; the same connection owns the lock and migration transactions.
4. Preserved atomicity: migration DDL and the corresponding history row are committed together, with rollback on failure.
5. Added a disposable PostgreSQL 16 Compose service, acceptance shell script, and runbook.

## Local verification

- `npm test`: 24 passed, 0 failed, 1 skipped. The skipped suite requires a real PostgreSQL database and is not a pass.
- Syntax checks: PASS for the server, service, repositories, migration runner, client script, and modified tests.
- Migration guard checks: PASS when tested without a URL and without explicit migration opt-in; both cases must exit non-zero before importing the PostgreSQL driver.
- ZIP integrity: PASS for the resulting checkpoint archive.

## Remaining blockers

- Live PostgreSQL integration not executed in this environment.
- Failure-injection test for failure while inserting the migration-history row still needs execution against a fresh disposable database.
- No runtime authentication/session integration, role-based authorization, or organization-scope enforcement in the HTTP runtime. The adapter is not wired to the server.
- Agent lead visibility policy is not implemented/accepted.

## Decision

Keep `INTERNAL_ONLY`. Do not use real client data or connect the adapter to runtime until live database acceptance and independent authorization gates pass.
