# KEY OS — Lead Assignment migration 017 review

**Date:** 2026-12-11  
**Status:** STATIC SOURCE REVIEW / RUNTIME ACCEPTANCE NOT EXECUTED  
**Scope:** canonical migration 017, assignment repository, schema dependencies, PostgreSQL acceptance harness and decision gates.  
**No SQL was applied. No tests, PostgreSQL, GitHub Actions, browser, worker or deployment were run.**

## 1. Correction to the previous audit

The prior report `KEY_OS_LEAD_ASSIGNMENT_CANONICAL_SCHEMA_RECONCILIATION_2026-12-11.md` incorrectly stated that the canonical Event Core migration chain lacked the lead version and assignment tables.

That conclusion came from an incomplete migration-chain inspection. The canonical file `apps/event-core/server/sql/017_lead_assignment.sql` exists and is applied by the PostgreSQL acceptance harness. It creates the structures used by the active repository.

**Correct source fact:** the canonical source/schema contract for Lead Assignment exists in migration 017. There is no need to create a duplicate migration for the lead version, assignment history, or command receipts.

The earlier report remains useful for its findings about runtime composition, missing HTTP route, decision gates and legacy-field compatibility, but its schema-gap conclusion is superseded by this review.

## 2. What migration 017 actually creates

Canonical `017_lead_assignment.sql`:

- adds `key_leads.assignment_version bigint NOT NULL DEFAULT 1 CHECK (assignment_version > 0)`;
- includes an idempotent `ADD COLUMN IF NOT EXISTS` for `key_tasks.assignment_version` (already added by migration 010; this is redundant but harmless when the existing definition is compatible);
- creates `key_lead_assignments` with lead, previous/new assignee, actor, request ID, reason and timestamp;
- creates `key_task_assignments` with task, lead, previous/new assignee, actor, request ID and timestamp;
- creates `key_lead_assignment_commands` as the actor/request-keyed idempotency receipt table, including SHA-256 payload hash and JSON result;
- adds indexes for lead/time history access;
- adds database triggers rejecting UPDATE/DELETE/TRUNCATE on assignment history;
- blocks UPDATE/TRUNCATE on command receipts, while deliberately leaving DELETE available for a future approved retention policy.

The canonical migration is substantially the same schema as the isolated spike. The spike is not the only place the DDL exists.

## 3. Migration and acceptance wiring

The PostgreSQL acceptance harness:
- applies migration 017 after the CRM, audit and task-version prerequisites;
- applies migration 017 a second time, exercising the intended idempotent reapplication;
- invokes `assertLeadAssignmentAtomicity()` against the fresh schema;
- separately exercises the assignment repository's transaction behavior.

The assignment acceptance function covers, among other cases:
- initial assignment and version increment;
- exact idempotent replay and changed-payload conflict;
- same-agent no-op without duplicate audit/history/outbox;
- preservation of legacy `responsible_id`;
- exact open-task set preview and explicit handoff mapping;
- task version increments only for changed tasks;
- lead and task audit events;
- lead outbox creation;
- rejection of stale/incomplete task maps and ineligible recipients;
- recipient-role race under row locks;
- rollback on task-audit and outbox failure;
- concurrent managers racing the same lead version;
- append-only assignment history.

This is strong source-level coverage. It is **not a passing acceptance result**: the harness has not been run under the current no-Actions/no-PostgreSQL gate.

## 4. Shared lead version contract

The source now has a coherent shared version mechanism:
- inbound/manual lead inserts rely on migration default version 1;
- lead details updates compare expected version and increment it;
- lead assignment compares expected version and increments it;
- future Lead Lifecycle must use the same `key_leads.assignment_version` and increment it in the same transaction as status/audit/outbox/receipt changes.

No separate `lead_version` column or new version migration should be introduced.

A future lifecycle command must not bypass the row lock/version check or write status through generic PATCH. It must use the shared aggregate version and an explicit command contract.

## 5. Remaining schema-level review points

These are review items, not confirmed production failures:

### 5.1 Task-history relational consistency

`key_task_assignments` has independent foreign keys to `key_tasks(id)` and `key_leads(lead_id)`. The base task schema does not declare a composite unique key on `(id, lead_id)`, and migration 017 does not add a composite foreign key. Therefore the database alone does not guarantee that the history row's `lead_id` is the same lead currently linked to its `task_id`.

The repository writes both IDs from the validated task/lead command and checks the task's `lead_id` during update. Still, a stronger DB invariant could be considered if a safe composite unique constraint/FK can be introduced without disrupting task deletion semantics (`key_tasks.lead_id ON DELETE SET NULL`, while history lead references are RESTRICT). Do not add a trigger or FK until the intended deletion/retention semantics are designed.

### 5.2 Duplicate task version declaration

Migration 010 owns `key_tasks.assignment_version`; migration 017 repeats an `ADD COLUMN IF NOT EXISTS` with the same intended type/default/check. This is safe for the current chain but duplicates ownership of the task-version schema contract. Do not edit historical migration 017 casually; if cleanup is desired, use migration governance and fresh/upgrade acceptance rather than rewriting already-applied history.

### 5.3 Receipt retention

The schema deliberately permits deleting old command receipts but has no retention job or approved retention duration. Since the assignment command's replay semantics depend on receipts, retention affects the period during which retries are exactly idempotent. Decide retention before enabling the route; do not silently purge receipts.

### 5.4 History actor/user retention

History rows use `ON DELETE RESTRICT` for actor and assignee references. This preserves attribution but means employee deletion must be soft/inactive or otherwise account for historical references. Align this with employee offboarding; do not cascade-delete business history.

## 6. Remaining application/security/product gates

- Assignment repository is composed into `first-slice-crm-runtime.mjs`, but no dedicated assignment/preview HTTP route was found.
- Route authorization, CSRF/Origin, BFF allowlist, response schema and Local Admin handoff UI are therefore not end-to-end connected.
- The active runtime injects an active-agent-only recipient callback. Issue #48 has an owner-decision comment accepting Option A, but issue state/body and later comments still flag a decision-record conflict. Reconcile this before treating the policy as formally approved.
- Preserve legacy `responsible_id` unchanged under Issue #45 until external BI/export/integration consumers are inventoried.
- D-03/D-04/D-05 and broader Issue #34 gates remain relevant. Issue #47 task status policy remains separate.
- Manager preview currently returns only task ID, assignee, due date, priority and version; keep the privacy-minimized shape unless product owner approves more.
- Event Core README migration list is stale: it describes the early chain through 012 and omits migration 017 and later migrations used by acceptance. Update the documentation in a separate docs-only change after verifying the complete migration order; do not use README omission as evidence that migration files do not exist.

## 7. Recommended next steps

1. Treat migration 017 as canonical; do not create another lead-assignment migration.
2. Resolve Issue #48's decision-record conflict and preserve active-agent-only recipient eligibility only if the owner decision is confirmed current.
3. Close or explicitly retain Issue #34/#45/#46/#47/#48 gates; do not infer closure from implementation.
4. Review the task-history composite relationship invariant and employee/receipt retention semantics. Make schema changes only if the review proves they are needed.
5. Refresh the Event Core migration README so it reflects the actual migration chain through 061 and its prerequisites/preflights.
6. After the January gate and explicit authorization, run the existing focused unit/schema/PostgreSQL acceptance. Do not launch GitHub Actions or PostgreSQL before then.
7. Only after route/security and policy gates close, expose assignment/preview via named HTTP actions and BFF allowlist, then integrate Local Admin.
8. Build Lead Lifecycle on the existing shared lead version. No new lead-version migration is needed.

## 8. Execution record

- Read canonical `017_lead_assignment.sql`, active assignment repository, base task schema, lead-details repository, schema tests, README and PostgreSQL acceptance harness.
- Confirmed migration 017 is applied twice in the harness and assignment acceptance is invoked.
- No code or SQL changed.
- No test, PostgreSQL, GitHub Actions, browser, worker, scheduler or deployment operation was run.
- No PR opened.
