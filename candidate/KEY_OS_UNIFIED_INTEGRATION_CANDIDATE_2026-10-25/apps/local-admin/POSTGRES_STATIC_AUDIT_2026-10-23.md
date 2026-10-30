# KEY OS — PostgreSQL adapter and migration static audit

**Date:** 2026-10-23  
**Status:** `INTERNAL_ONLY` — static inspection only; not a release approval.  
**Scope:** `src/repositories/postgres-repository.mjs`, application service contract, migrations 001/002, migration runner, existing contract tests.

## Summary

- Found and fixed one concrete repository-contract defect: task updates did not persist `updated_at`, unlike lead updates. The application service now supplies `updatedAt`, both adapters preserve it, and regression tests cover local behavior and the PostgreSQL SQL contract.
- Identified two migration-tooling risks to resolve before any shared/non-disposable database is considered: migration 002 can fail when pre-existing active users lack a password hash; migration history does not verify migration-file checksums.
- Existing fake-pool tests are useful contract tests but do not establish SQL validity, FK behavior, lock behavior, transaction isolation, or concurrency behavior on PostgreSQL.

## Findings

### A-01 — Task updates did not advance `updated_at`

**Severity:** Medium  
**Status:** Fixed in this isolated branch.

`tasks.updated_at` is defined in migration 001, but the adapter's `updateTask` previously changed the task fields, updater, and version without updating `updated_at`. That could leave the timestamp stale after a successful mutation and made task timestamp semantics inconsistent with leads.

**Change:** `KeyOsService.updateTask` now sets `updatedAt`; `PostgresRepository.updateTask` maps it to `updated_at`; `mapTask` returns `updatedAt`; the local adapter backfills older demo tasks from `createdAt` and preserves the field.

**Regression coverage:** Added a local service test and a fake-pool SQL-contract test.

### A-02 — Auth migration requires credential preflight on non-empty schemas

**Severity:** High for migration rollout; conditional on database contents.  
**Status:** Preflight implemented in isolated draft; credential-enrollment workflow remains open.

Migration `002_auth_credentials_sessions_draft.sql` adds a constraint requiring every `users.status = 'active'` row to have a non-null `password_hash`. This is consistent for a fresh database with no active users, but a database already containing active users from migration 001 or another bootstrap process may fail when the constraint is added.

**Change:** migration 002 now counts active users with a NULL `password_hash` and raises an actionable exception before adding the constraint. It does not deactivate users or insert placeholder hashes.

**Remaining:** the approved account-enrollment/password-reset flow is not implemented. The migration has not been executed against a live PostgreSQL instance.

### A-03 — Migration checksum enforcement and legacy history reconciliation

**Severity:** Medium  
**Status:** Implemented in the isolated draft runner; live PostgreSQL verification pending.

The runner now records a SHA-256 checksum with each migration and compares it before skipping a previously recorded migration. Existing history rows with NULL checksums fail closed; the runner does not infer historical checksums from current files.

**Remaining acceptance:** verify checksum mismatch and legacy NULL-checksum refusal against disposable PostgreSQL. Do not silently backfill unknown historical checksums from current files because that would bless potentially divergent schema state.

### A-04 — Live PostgreSQL semantics remain unverified

**Severity:** Release blocker  
**Status:** Open; environment limitation.

The current PostgreSQL repository tests use a fake pool. They can verify query shape, role predicates, and rollback intent, but cannot prove migrations execute, composite foreign keys work as intended, `ON CONFLICT` behaves under concurrency, advisory locks serialize independent sessions, or audit rollback is atomic in PostgreSQL.

**Required acceptance:** execute migration repeatability, audit-failure rollback, optimistic concurrency, cross-organization FK, inactive-membership, duplicate-event concurrency, and migration-lock tests against a disposable PostgreSQL 16 instance. Keep production credentials/data out of this test.

### A-05 — Assignment role policy

**Severity:** Partially resolved; broader authorization remains a release blocker  
**Status:** Assignment-target role approved by user on 2026-10-23 and implemented in the disconnected adapter draft. Other role and task-mutation decisions remain open.

Lead creation and reassignment now require the target to have an active `agent` membership in the same active organization. Active `manager` and `admin` memberships are rejected as assignment targets. Contract tests cover active-agent acceptance, inactive membership rejection, manager/admin rejection, and invalid reassignment. Tasks inherit responsibility through the assigned lead; the current schema has no independent task-assignee field.

**Remaining release gate:** confirm the broader role matrix, agent task mutation rules, viewer scope, event ingestion identity, and audit requirements. Keep the current HTTP runtime disconnected from PostgreSQL until trusted identity/session and endpoint authorization are implemented.

## Verification performed after A-01, A-02 preflight, A-03 checksum hardening, assignment-target enforcement, and pagination increment

- `npm test`: 56 tests total; 54 passed, 0 failed, 2 skipped. Pagination coverage includes cursor parsing and collection binding, stable keyset ordering, HTTP continuation, and SQL predicate shape.
- The two skipped tests require a real PostgreSQL endpoint and remain unverified.
- `node --check` passed for all `.mjs` files under `src`, `scripts`, and `tests`; `bash -n` passed for the PostgreSQL acceptance script and local launcher.

## Explicit non-claims

This audit does not certify production readiness, SQL execution, performance, security completeness, browser behavior, or compatibility with a real deployment database. Runtime authentication/session handling and HTTP RBAC remain unimplemented; PostgreSQL remains disconnected from the local server.

## Next recommended sequence

1. Implement the approved credential-enrollment/reset flow before any non-empty database migration; verify checksum detection and NULL-history refusal against disposable PostgreSQL.
2. Finish remaining authorization policy decisions (agent task mutations, viewer scope, event ingestion identity, audit requirements).
3. Complete server-side search/status filters only if product requirements justify them; current UI search/status controls operate on loaded pages.
4. Run the disposable PostgreSQL acceptance suite and record actual output, including the keyset pagination SQL against real PostgreSQL.


### A-06 — Pagination increment and remaining limitations

**Severity:** Medium; no production deployment is permitted.
**Status:** API contract, both adapters, and local UI implemented in this isolated branch; PostgreSQL execution not verified.

All four list endpoints now return `{ items, page }`. Limits are bounded (default 50, maximum 100); cursors are collection-bound base64url JSON and do not provide authorization. PostgreSQL applies keyset and actor/organization predicates in SQL and fetches `limit + 1`. Unsupported query parameters fail closed. Server-side search and status/assignee filters are intentionally deferred; local UI filtering applies only to loaded records.
