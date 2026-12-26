# KEY OS — manager task workload pilot

**Date:** 2026-12-26  
**Status:** IMPLEMENTED / FOCUSED ACCEPTANCE VERIFIED — broad Source Tree regression gate remains red  
**Branch:** `feat/agent-provisioning-clean-main` / PR #219  
**Scope:** first agency, 10 agents

## 1. Evidence-based gap

The current manager workload view is a server-side PostgreSQL aggregate for leads. Its UI explicitly states that agent tasks are not included. The current first-slice product also supports agent-owned follow-up tasks and manager reassignment with atomic handoff of open tasks. A manager therefore cannot see whether lead distribution is creating an unbalanced open-task backlog.

This is a bounded first-agency operational gap, not a request to activate the deferred calendar/task-management platform.

## 2. Current source ownership

- Event Core HTTP: `apps/event-core/server/src/crm-http.mjs`, manager-only `GET /api/crm/workload`.
- Event Core aggregate repository: `apps/event-core/server/src/lead-scope-repository.mjs`, `getManagerWorkloadSummary(principal)`.
- Task visibility/mutation policy: `apps/event-core/server/src/task-scope-repository.mjs`.
- Local Admin workload rendering/loading: `apps/local-admin/public/crm-ui.js`.
- Task table: active migration `003_crm_interactions_tasks.sql`; `key_tasks` has `assigned_to`, `lead_id`, `due_at`, `status` and timestamps.

No new permission framework, task endpoint, task mutation or migration is required for this aggregate.

## 3. Proposed behavior

Extend the existing manager workload aggregate with task counts per active agent:

- `openTasks`: count of `key_tasks.status = 'open'` assigned to the agent.
- `overdueTasks`: subset of open tasks with `due_at < transaction_timestamp()`.
- `dueTodayTasks`: subset of open tasks due on the database's current date in the PostgreSQL session timezone. This count can overlap with `overdueTasks` for tasks whose due time earlier today has passed.
- `openTasksForInactiveOwners`: open tasks assigned to a user who is not an active agent, reported as one aggregate. The active schema's `key_tasks.assigned_to` foreign key prevents an unknown user ID; inactive agents and non-agent owners remain countable, while an orphaned assignee is a referential-integrity violation, not a supported fixture state.
- Include only tasks linked to a current lead (`key_tasks.lead_id` joined to `key_leads.lead_id`), matching the existing first-slice task visibility boundary. Standalone/unlinked tasks are not included. `assigned_to` is a non-null foreign key to `key_users`, so an unknown assignee cannot be represented under the active schema.
- Count by `key_tasks.assigned_to`, not by lead owner. This matches the explicit task assignee and the task handoff behavior; after a manager reassigns a lead, open tasks are handed off in the same transaction.
- Completed and cancelled tasks are excluded from open/overdue/due-today counts.

The aggregate must remain a single bounded SQL statement/snapshot. Return counts only; no task IDs, titles, descriptions, contact fields, lead IDs or notes.

## 4. Authorization and data minimization

- Keep the existing manager-role check and existing `lead.read.agency` + `lead.assign` authorization checks before repository access. Do not weaken them.
- Agent requests and managers denied either action must be rejected before the SQL repository is called.
- The Local Admin BFF continues to allow only the existing GET route without caller-supplied query parameters.
- Do not expose task-level details or introduce a manager task-list route as part of this pilot.

## 5. TDD implementation sequence

1. Add repository contract tests that fail first for active-agent task counts, overdue/due-today boundaries, inactive/unknown assignees, unlinked tasks exclusion and absence of task-level fields.
2. Extend the single aggregate SQL query with a bounded task aggregate CTE and a deterministic join into active-agent results.
3. Extend HTTP tests for manager-only access and fail-closed authorization before repository access; preserve the current route contract.
4. Extend real PostgreSQL HTTP acceptance with literal fixtures: open, overdue, due-today, completed, cancelled, inactive-owner and unlinked tasks. Compare API totals against independently queried fixture counts.
5. Extend Local Admin contract/browser assertions for per-agent task counts and the inactive-owner aggregate, while preserving stale-response protection and the no-task-details boundary.
6. Run focused repository/HTTP/BFF/UI tests, real PostgreSQL acceptance, Chromium, Fast Feedback and exact-head Source Tree. Do not call the pilot complete while any required lane is queued or failed.

## 6. Donor and skill disposition

- NextCRM source review supports actor/entity scoping and multi-actor PostgreSQL acceptance as patterns; no code transplant is needed.
- Atomic CRM task-list UI is React/react-admin/Supabase-specific and is not directly compatible with current browser-JavaScript Local Admin. Retain only the principle of showing bounded task status summaries.
- Apply the adopted Superpowers-derived plan-first, RED-GREEN-REFACTOR, systematic debugging, independent review and verification-before-completion methods manually.
- No new dependency, external skill installation, donor code or architecture change is proposed.

## 7. Rollback and exit criteria

Rollback is limited to reverting the workload query, response projection, UI labels and their tests; it must not affect task CRUD, task assignment, lead reassignment or the existing lead aggregate.

Accept only if:
- all expected task counts reconcile against independent PostgreSQL fixture queries;
- authorization-negative tests prove no repository read for agents or denied managers;
- no task-level or contact-level data is returned;
- one SQL statement provides a consistent bounded snapshot;
- UI shows counts without loading task records and stale responses cannot overwrite current navigation;
- all focused and required exact-head checks are reported accurately.

PR #219 stays Draft/Open/Unmerged. `main` remains unchanged. Product status remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


## 8. Implementation and verification result

Implemented on PR #219 without adding a route, migration, permission, dependency or task-level read capability.

- `lead-scope-repository.mjs`: the existing manager summary now uses one SQL statement with a `task_counts` CTE joined to current leads. It groups by `key_tasks.assigned_to`, counts only open tasks, and calculates overdue and current-day counts against PostgreSQL transaction time. Active-agent rows receive `openTasks`, `overdueTasks` and `dueTodayTasks`; a separate `openTasksForInactiveOwners` total captures open linked tasks whose assignee is not an active agent.
- The task aggregate does not select task IDs, titles, descriptions, interaction notes, contact fields or lead IDs. The existing lead summary fields and manager authorization remain intact.
- Schema correction: `key_tasks.assigned_to` is a non-null foreign key to `key_users`; an unknown user cannot be represented while referential integrity is enforced. The aggregate therefore includes inactive agents and other non-active-agent owners, not orphaned assignee IDs.
- `crm-ui.js`: the manager workload view renders the three per-agent task counts and a separate inactive/other-owner total. It does not request or render task records. Existing stale-response protection is unchanged.
- Repository SQL contract, HTTP authorization/response, Local Admin UI, and real PostgreSQL HTTP acceptance fixtures were extended. The PostgreSQL fixture covers linked overdue and due-now tasks, an inactive assignee, an unlinked task, and completed/cancelled tasks; an independent SQL aggregate is compared with the HTTP response. The response is checked for absence of task IDs, titles and descriptions.
- A first PostgreSQL attempt placed task fixture interactions before the existing interaction-history pagination assertions, increasing the expected second page from five to ten. The fixtures were moved after those assertions; this was test-fixture interference, not a product defect.
- The SQL no-detail test initially used a substring pattern that matched the suffix of `agent.id`; it was tightened to word-boundary task-column checks.

**Exact final code head:** `6ed7d44758d03c1e2b0c978e58bbcfa964497f00`.

- Fast Feedback `51957670436`: **SUCCESS**.
- Local Admin authentication UI `51957670377`: **SUCCESS**.
- CRM integration compatibility audit `51957670397`: **SUCCESS**.
- Source Tree `51957670696`: **FAILURE** only in the broad Event Core server and Local Admin unit/contract regression matrices. Focused first-agency and platform acceptance lanes passed:
  - Event Core PostgreSQL 16 acceptance: Node 22.23.4, 24 and 26 — **PASS**.
  - Local Admin PostgreSQL 16 acceptance: Node 22.23.4, 24 and 26 — **PASS**.
  - First-agency Chromium browser and CRM UI/BFF contract acceptance — **PASS**.
  - Employee credential lifecycle + PostgreSQL browser acceptance — **PASS**.
  - Provisioning, opaque-session and native Argon2id checks on Node 22.23.4, 24 and 26 — **PASS**.
  - Migration runner PostgreSQL 16 acceptance — **PASS**.
- Broad Source Tree remains a release blocker. No tests were removed, skipped, weakened, filtered or quarantined; no CI gate was removed.

**Decision:** ACCEPT the manager task workload as a focused first-agency MVP capability on the draft branch. Do not equate focused acceptance with full release readiness. PR #219 remains Draft/Open/Unmerged; `main` remains unchanged; product status remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


## 8. Implementation and acceptance result

Implemented on PR #219 without a new route, migration, dependency or permission framework.

- The existing `GET /api/crm/workload` aggregate reports per-active-agent open, overdue and due-today task counts and a single open-task total for inactive/non-agent owners.
- The query counts by `key_tasks.assigned_to`, includes only tasks linked to current leads, excludes completed/cancelled tasks and returns no task-level fields.
- The Local Admin view renders counts only. Manager role, `lead.read.agency` and `lead.assign` checks and the GET-only/no-query BFF boundary are preserved.
- Real PostgreSQL acceptance uses open, overdue, due-today, completed, cancelled, inactive-owner and unlinked task fixtures; API counts reconcile with an independent SQL query. Tests also verify no task IDs/titles/descriptions are returned.
- Exact verified source head: `6ed7d44758d03c1e2b0c978e58bbcfa964497f00`. Fast Feedback, Local Admin auth UI and compatibility audit passed. Event Core and Local Admin PostgreSQL acceptance, browser, migration, session, credential, provisioning and Argon2id focused gates passed.
- Broad Source Tree remains red at 66 Event Core and 47 Local Admin failures across Node 22.23.4/24/26; the workload tests pass and did not increase failure counts. This pilot is not overall release readiness.

**Decision:** ACCEPT the bounded manager task workload capability for the first-agency MVP on PR #219. Keep the PR Draft/Open/Unmerged and main unchanged.
