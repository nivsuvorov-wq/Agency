# KEY OS — Event Core CRM assignment write-path inventory

**Status:** SOURCE AUDIT / READ-ONLY / INTERNAL_ONLY  
**Date:** 2026-10-31  
**Inspected base:** `main`, tree `1006e3015b433fd6f868e99bcf500dfba7429f9c`  
**Scope:** all 51 paths under `apps/event-core/server/` were enumerated; all 41 code/SQL files were read, including 15 test files. The remaining 10 non-code support files were path-inventoried but not content-audited. This is a repository snapshot review, not a production database or runtime audit.

## 1. Executive result

The CRM candidate currently has **no lead assignment/reassignment write command** and **no task executor reassignment command**.

The only current application write paths relevant to assignment are:
- inbound lead creation, which omits both assignee columns;
- interaction + next-task creation, which assigns the new task to the acting user only;
- task status update, which changes status but not executor;
- migration 004, which performs a one-time best-effort backfill of the UUID assignee from legacy text.

The scope repositories read `responsible_user_id` and `assigned_to`. There is no runtime synchronization between legacy `responsible_id` and UUID `responsible_user_id`.

## 2. File-level evidence

| Concern | File and lines | Observed behavior |
|---|---|---|
| Lead table | `sql/001_init.sql:19-50` | `responsible_id text NOT NULL DEFAULT ''`; no `responsible_user_id` or `row_version` in initial schema |
| Lead ingress | `src/repository.mjs:154-165` | Inserts lead without either assignee column; database defaults leave legacy field blank and UUID field null |
| Legacy-to-UUID backfill | `sql/004_responsible_user_fk.sql:1-31` | Adds nullable UUID FK, backfills only valid UUID strings resolving to `key_users`; preserves unresolved legacy text |
| Lead read scope | `src/lead-scope-repository.mjs:47-105` | Agent lead reads filter by `responsible_user_id`; manager read path is broader |
| Contact read scope | `src/contact-scope-repository.mjs:28-30` | Agent contact visibility is derived from linked leads whose `responsible_user_id` matches actor |
| Task table | `sql/003_crm_interactions_tasks.sql:34-48` | `assigned_to uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT`; no role/active constraint and no `row_version` |
| Task creation | `src/crm-repository.mjs:24-25, 161-167` | New task executor is constrained to actor; task is inserted, not reassigned |
| Task read scope | `src/task-scope-repository.mjs:34, 69-89` | Task read predicate is executor OR current lead owner; standalone tasks excluded by mandatory lead join |
| Task status update | `src/task-scope-repository.mjs:103-139` | Locks task row, changes status and appends audit in one transaction; does not change `assigned_to` |
| Audit schema | `sql/005_crm_audit_events.sql:1-27` | Audit actor FK and event ledger exist; migration explicitly does not configure production role grants |
| Audit append-only | `sql/006_audit_append_only.sql:1-45` | UPDATE/DELETE/TRUNCATE triggers exist; DB owners/superusers can bypass; production grants/retention/monitoring remain unproven |
| Relational constraints | `sql/009_relational_integrity_constraints.sql:1-59` | Enforces contact/lead/interaction/task relationship consistency; does not enforce assignee role or active state |

## 3. Complete application writer inventory

### 3.1 `key_leads`

1. `src/repository.mjs:154-165` inserts an inbound lead. Neither `responsible_id` nor `responsible_user_id` is included.
2. `sql/004_responsible_user_fk.sql:22-27` is the only inspected backfill that writes `responsible_user_id`.
3. No inspected Event Core application source updates `responsible_user_id` or `responsible_id` after creation.
4. Reads use `responsible_user_id`; no runtime consumer in the inspected Event Core application reads `responsible_id`.

**Consequence:** for the new CRM command, `responsible_user_id` is the correct candidate canonical authorization field. Keep `responsible_id` unchanged as a legacy compatibility column; do not write a guessed display name or UUID string into it, and do not make it nullable. This is a technical recommendation, not an owner-approved migration decision.

### 3.2 `key_tasks`

1. `src/crm-repository.mjs:161-167` inserts a task with `assigned_to = actorId`. Cross-user assignment is explicitly rejected before SQL.
2. `src/task-scope-repository.mjs:118-127` updates task status only; no application source updates `assigned_to`.
3. Test fixtures and PostgreSQL acceptance use direct SQL inserts/updates to build synthetic records and failure scenarios. They are not application runtime writer paths.
4. `assigned_to` has an FK to `key_users`, but that FK permits an inactive user or a user with any allowed role. Recipient eligibility must be checked by the future command in the same transaction.

### 3.3 Audit

The current task-status command and interaction/task creation append audit events in their own domain transactions. Assignment history tables and assignment-specific audit events do not exist in the inspected schema.

## 4. Concurrency implications

A lead reassignment must lock the lead row before enumerating and locking its open tasks. The lead's foreign-key references from interaction/task creation also serialize inserts against a lead `FOR UPDATE` lock. The handoff command must then lock the exact open-task rows in deterministic ID order and compare the complete set, each executor and each version.

Task status changes currently lock the task row and complete without changing its parent lead. If a handoff waits on such a row, PostgreSQL rechecks the row after the concurrent update; the command must still compare the exact open-task set and versions and conflict if any item changed or left the open set. Any future task command that changes `lead_id`, `assigned_to`, or open/closed status must follow a documented compatible lock protocol.

A database-enforced monotonic row version is preferable to `updated_at` as a concurrency token. The proposal is documented in `KEY_OS_ASSIGNMENT_CONCURRENCY_VERSIONING_DRAFT_2026-10-31.md`; it is not an approved migration.

## 5. Implementation sequence

1. Keep `responsible_user_id` as proposed canonical current assignee; preserve legacy `responsible_id` without dual writes.
2. Add an explicit manager-only assignment/reassignment command to Event Core. Derive actor from the trusted server principal, not request data.
3. Add lead and task assignment-history relations and allowlisted audit events in the same transaction as domain changes.
4. Add complete task-set/version validation, deterministic locks and command idempotency receipt.
5. Enforce task recipient eligibility from locked authoritative `key_users` state. Policy remains open; active agents only is a recommendation, not approved.
6. Implement compatible row-version updates across all writers; do not apply schema changes before source CI and PostgreSQL acceptance cover every existing write path.
7. Mount no HTTP route until D-03/D-04 identity/session and D-05 action authorization gates are closed.

## 6. Scope and limitations

- All 51 paths in the Event Core server directory were enumerated. All 41 code/SQL files were content-inspected, including 15 test files; the remaining 10 non-code support files were not content-audited.
- This audit does not prove there are no external reporting, BI, export or manually operated SQL consumers of `responsible_id`; those must be checked before retiring or changing the legacy column.
- The source tree is a candidate implementation, not a production deployment.
- No source code, SQL migration, schema, runtime route or production configuration was changed by this audit.


## 7. External compatibility gate — tracked separately

This source inventory does not inspect external BI/analytics, scheduled reports, spreadsheet imports, CSV/XLSX exports, data warehouses, downstream integrations, ad-hoc SQL or operator procedures. Therefore it cannot establish that legacy `responsible_id` has no consumers outside the Event Core server tree.

The required real-world consumer inventory is tracked in [Issue #45](https://github.com/nivsuvorov-wq/Agency/issues/45) and linked from assignment implementation [Issue #34](https://github.com/nivsuvorov-wq/Agency/issues/34).

Until that evidence is complete and reviewed, preserve `responsible_id` unchanged: no dual-write, type/nullability change, repurpose, repeat backfill or drop. This external gate does not prevent preparation of an Event Core command that reads/writes only the UUID field under an approved migration; it does prevent claiming legacy-field retirement or compatibility completeness.

Issue #45 requires named consumer owners, exact data sources/queries, representation expectations, refresh/criticality and a tested compatibility/rollback plan. Repository code search alone cannot close it.


## Current-main reconciliation — 2026-12-24

This inventory is a 2026-10-31 source snapshot. Main now contains the lead-assignment repository/command and CRM HTTP route, composed by first-slice-crm-runtime.mjs. Task visibility/status mutation and interaction-plus-next-task commands are also present. The old conclusion that there is no lead assignment/reassignment write command is no longer current. Current-main implementation catalog, source manifest and Local Admin route contract matrix supersede the route inventory in this file.

The security ordering in current main is important: crm-repository.mjs locks and validates the current lead owner before returning an idempotent interaction replay. The unassociated fix/interaction-command-lead-owner-scope branch is weaker because it replays before the owner check; do not reapply it. The external legacy responsible_id consumer inventory remains an open compatibility gate, so preserve the legacy column and do not claim its retirement. No tests or PostgreSQL acceptance were run by this inventory.
