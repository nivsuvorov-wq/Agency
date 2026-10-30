# KEY OS V46.8 — Atomic Task Status Audit

Date: 2026-10-21  
Status: `INTERNAL_ONLY`; production release remains prohibited.

## Objective

Ensure a task status mutation cannot commit unless its audit record is written successfully. Avoid adding an audit event when a request repeats the task's current status.

## Implemented

- Added `server/sql/005_crm_audit_events.sql` with `key_audit_events`, actor/entity/time indexes, JSON before/after state, request correlation field, and a foreign key to `key_users`.
- Updated `server/src/task-scope-repository.mjs` so status updates:
  1. require a transaction-capable pool and fail closed if unavailable;
  2. begin a transaction and select the task through the actor-scoped lead join with `FOR UPDATE OF t`;
  3. return no result for resources outside the actor's scope;
  4. skip duplicate audit records when status is unchanged;
  5. update status and insert `task.status_changed` audit data in one transaction;
  6. roll back the status change if audit insertion fails.
- Added unit coverage for transaction ordering, scoped lock, audit payload, fail-closed pool behavior, and rollback on audit failure.
- Extended PostgreSQL acceptance harness to check successful audit creation and forced audit-write failure rollback.
- Updated `server/README.md` and `server/ACCEPTANCE_TESTS.md` with migration order and acceptance gates.

## Verification results

- Server test suite: **42/42 passed**.
- Root `npm test`: **exit code 0** in a detached run; all 42 server tests plus existing root regression suites passed. A foreground tool invocation timed out while output was being streamed, so completion was independently verified by the detached run's exit file and final log.
- `npm run build`: **PASS**; component integrity and release integrity passed.
- Release artifact SHA-256: `32b1567e8da1e4f3a28f21c10c8ad976dbe596c6490569fc2fd8f9ee61df2802`.
- ZIP archive integrity: checked after packaging.
- PostgreSQL acceptance: **NOT RUN**. `docker`, `psql`, and `pg_isready` were not available in the environment. Unit tests do not prove actual PostgreSQL transaction behavior.

## Known limitations / blockers

- The route factory remains unmounted; no real host session adapter has been verified.
- Audit schema migration and transactional behavior still need to run against disposable PostgreSQL.
- The audit table's immutability, retention, privileged access, and backup/restore policy are not implemented by this migration and require operational/security design.
- The event ledger currently covers task status changes in this slice, not all CRM reads/writes.
- Contacts, search, exports, manager/team visibility, tasks without leads, CSRF/origin policy, production rate limiting, and end-to-end HTTP-to-PostgreSQL tests remain open.

## Release decision

Remain `INTERNAL_ONLY`. Do not mount CRM routes or deploy migrations to production until real session integration, approved authorization policy, PostgreSQL acceptance, security/privacy review, audit controls, and production QA are complete.
