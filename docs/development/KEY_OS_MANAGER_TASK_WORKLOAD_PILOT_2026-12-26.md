# KEY OS — manager task workload pilot

**Date:** 2026-12-26  
**Status:** MERGED — PR #263 integrated the manager workload aggregate into the current Event Core HTTP, Local Admin BFF and authenticated manager UI. Focused HTTP/BFF/UI, PostgreSQL 16 and Chromium acceptance passed.  
**Merge:** `de7f59bd51fea9d0fbf2449d33985b44a14611b6`; validated code head `c123b7e4019165b7abe771d54bc98591f213c12c`. PR #219 remains an unmerged donor branch; do not merge it wholesale.  
**Scope:** first agency, 10 agents

## 1. Evidence-based gap

The current manager workload view is a server-side PostgreSQL aggregate for leads. Its UI explicitly states that agent tasks are not included. The current first-slice product also supports agent-owned follow-up tasks and manager reassignment with atomic handoff of open tasks. A manager therefore cannot see whether lead distribution is creating an unbalanced open-task backlog.

This is a bounded first-agency operational gap, not a request to activate the deferred calendar/task-management platform.

## 2. Current source ownership

- Current-main Event Core aggregate: `apps/event-core/server/src/lead-scope-repository.mjs`, `getManagerWorkloadSummary(principal)`; repository SQL contract tests are in `tests/lead-scope-repository.test.mjs`.
- Current-main Event Core HTTP handler: `apps/event-core/server/src/crm-http.mjs`; PR #263 adds the manager-only `GET /api/crm/workload` route and checks `lead.read.agency` plus `lead.assign` before repository access.
- Current-main Local Admin BFF: `apps/local-admin/src/event-core-auth-proxy.mjs` and `src/server.mjs`; PR #263 adds the exact queryless GET allowlist and forwarding route.
- Current-main authenticated UI: `apps/local-admin/public/app.js`; PR #263 adds manager-only loading, stale-response protection and aggregate-only rendering. The historical `crm-ui.js` path from PR #219 is not present in the current runtime.
- Task table: active migration `003_crm_interactions_tasks.sql`; `key_tasks` has `assigned_to`, `lead_id`, `due_at`, `status` and timestamps.

No new permission framework, task-list endpoint, task mutation or migration is required for this aggregate.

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


## 8. Historical PR #219 implementation and acceptance (donor evidence only)

The PR #219 branch implemented a broader workload view and reported focused acceptance. PR #219 remains unmerged; its UI and HTTP integration are donor evidence only and must not be assumed to exist on current `main`.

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

**Historical disposition:** PR #219 reported acceptance on its own branch, but it remains Draft/Open/Unmerged and is not the current integration target. Current `main` contains the aggregate method and repository tests only. Product status remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


## 9. Merged integration — PR #263

PR #263 adds the missing current-runtime vertical slice without transplanting PR #219:

- Event Core `GET /api/crm/workload` is manager-only, queryless and requires both existing `lead.read.agency` and `lead.assign` actions before the aggregate repository call.
- Local Admin BFF allows only the exact GET route. The browser requests it only for managers, invalidates the request when role changes, and discards stale responses.
- The UI displays per-agent lead counts and open, overdue and due-today task counts plus agency-level unassigned/inactive-owner counts. It does not display task IDs, titles, descriptions, contact fields or notes.
- The candidate adds route authorization tests, BFF proxy and HTTP integration tests, UI contract tests, and PostgreSQL fixtures that compare the aggregate with an independent SQL result. Fixtures cover overdue, due-today, completed, other-owner and unlinked tasks.
- Validated code head: `c123b7e4019165b7abe771d54bc98591f213c12c`.

- Focused Event Core/PostgreSQL 16/Local Admin + Chromium acceptance: run `52145386770`, job `161243742156` — PASS. Browser coverage verifies manager workload display, per-agent counts, absence of task titles, and 403/no panel for an agent.
- Scoped Event Core route + lead-record/BFF/UI contracts: run `52145386791` — PASS.
- Local Admin auth proxy/UI tests: run `52145386833` — PASS.
- Event Core PostgreSQL 16 acceptance from committed source: run `52145386780`, Node 22/24/26 jobs `161243713333`, `161243713163`, `161243713420` — PASS.
- New manager workload UI/HTTP contract tests pass in Node 22/24/26 source-tree jobs. Broad Source Tree remains red on inherited legacy Local Admin source-marker/Finance tests and deferred Event Core regression/server suites. Local Admin PostgreSQL acceptance remains red on the same legacy Local Admin suite. Do not weaken or skip inherited failures.

PR #263 was squash-merged into `main` at `de7f59bd51fea9d0fbf2449d33985b44a14611b6`. Post-merge verification confirms the `main` ref equals the merge commit. No required-check bypass or manual Actions rerun was used. Broad inherited failures remain visible; do not skip or weaken tests.