# KEY OS — interaction without follow-up task: skills and donor research

**Date:** 2026-12-26  
**Scope:** first-agency CRM interaction command; up to 10 agents  
**Branch:** `feat/agent-provisioning-clean-main` / PR #219  
**Disposition:** bounded ADAPT; no donor code or dependency adopted

## 1. Concrete problem

The active first-slice Event Core command `recordInteractionAndCreateTask` requires `nextTask.title` and `nextTask.dueAt`. Its HTTP payload validator also requires a complete `nextTask`, and the Local Admin interaction form always requires a next-contact date and task title.

The first-agency operating process already states a different rule: every meaningful interaction ends with either a recorded next action or an explicit reason why no next action exists. The current command cannot represent the second valid outcome, so agents must create artificial tasks or leave the interaction unrecorded.

This is a real active-path gap, not a legacy Source Tree issue. The selected scope is only the ordinary lead interaction command; no calendar/showing/no-show workflow is activated.

## 2. Source evidence

- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-repository.mjs`: `recordInteractionAndCreateTask` validates task title/due date as mandatory, writes one interaction + one task + two audit events, and verifies all three records on idempotent replay.
- `.../apps/event-core/server/src/crm-http.mjs`: `POST /api/crm/leads/:id/interactions` strict allowlist requires `nextTask`; trusted actor/contact are derived server-side; named action, CSRF/Origin verification and assigned-lead read are checked before write.
- `.../apps/local-admin/public/crm-ui.js`: the authenticated first-slice workspace loads this file from `index.html`; its `crmInteractionForm` required a next task and always sent `nextTask`. The separate `app.js` is the legacy demo shell and is not the authenticated first-slice UI.
- `.../apps/event-core/server/tests/crm-repository.test.mjs` and `crm-http.test.mjs`: focused command, HTTP, idempotency and privacy test homes.
- `.../apps/local-admin/tests/crm-ui-contract.test.mjs`: authenticated workspace UI contract test home.
- Implementation correction: an initial attempt modified the legacy demo `app.js` and its request-sequence tests. That was identified by tracing `index.html`, then fully reverted. The feature was implemented in the actual authenticated `crm-ui.js`; no legacy demo behavior remains changed.
- `docs/operations/KEY_OS_BUYER_OPERATING_PROCESS_DRAFT_v0.1.md` §1: every meaningful interaction ends with a next step or explicit no-next-action reason.

## 3. Contract selected for the bounded pilot

Exactly one of two shapes is accepted:

1. `nextTask` is present and validated as today; `noNextActionReason` is absent.
2. `nextTask` is absent; a non-empty `noNextActionReason` (maximum 200 characters) is required; ordinary `outcome` is omitted.

The reason is persisted in the existing interaction `outcome` field, which is already the user-visible free-text interaction result. This avoids an unnecessary schema migration for the first-slice capability. The UI labels the field explicitly as the reason when task creation is disabled. No new interaction or task aggregate is introduced.

Both shapes retain the existing trusted principal, active-agent and current-assignee checks, lead row lock, closed-lead rejection, strict HTTP body allowlist, CSRF/Origin check, named action, and actor-scoped idempotency lock.

For the no-task shape, the transaction inserts one interaction and one interaction audit event, but no task and no task-created audit event. Replay verifies the interaction and its single audit event, confirms no task exists, compares the full payload, and returns `taskId: null`. A changed reason under the same idempotency key remains a 409 conflict. Audit metadata continues to exclude free-text outcome, notes, task title and task description.

## 4. Skills / engineering methods

- **TDD / test-first:** repository characterization covers no-task success, missing reason rejection, no task/audit side effects and exact idempotent replay; HTTP tests cover allowlist/mutual-exclusion; authenticated `crm-ui-contract.test.mjs` asserts the optional-follow-up form and mandatory reason. Preserve the existing task-backed behavior.
- **API design principles:** retain a closed request schema and mutually exclusive command variants; validate on the server; do not infer absence of a task from omitted/empty UI fields; return a clear validation error.
- **Systematic debugging:** trace one command through UI → BFF → HTTP → trusted scope → repository transaction → audit/replay; use exact CI diagnostics rather than editing unrelated legacy tests.
- **Post-patch validation:** exact-head focused CRM fast lane, authenticated Local Admin UI contract, PostgreSQL 16 Event Core acceptance and Chromium first-slice acceptance. No claim of pass until the exact code head's workflow result is read.

These methods are applied manually in the current connector workflow; no external skill package is claimed installed or executed.

## 5. Donor review and decision

- **NextCRM (MIT, previously source-reviewed): ADAPT PATTERN-ONLY.** Reuse the reviewed principle of resource-scoped write authorization and negative-path tests. Its generic status-ID update is not a suitable model for this command and no source is copied.
- **Atomic CRM (MIT, previously source-reviewed): REJECT for this backend command.** Its React/Supabase UI patterns do not establish KEY OS's PostgreSQL transaction, trusted actor, lead-lock or idempotency semantics. No UI package or backend is copied.
- **Twenty CRM:** not relevant to the specific interaction/task transaction; prior review found no matching native operational contract. No code copied.
- **Temporal / generic workflow engine:** REJECT. This is one synchronous, single-database transaction; a workflow engine adds no value and is outside the product boundary.

No dependency, donor code, migration or new table is added.

## 6. Risks and explicit non-goals

- Reusing `outcome` for the no-next-action reason is a deliberate first-slice storage decision; it must remain distinguishable in UI copy and must not be written into audit free-text.
- No task completion/recontact linkage, no-show event linking, calendar/showing behavior, notification, SLA automation, automatic nurture or lead reassignment is included.
- No policy for a future standalone no-next-action reason taxonomy is introduced.
- No tests are skipped, weakened, deleted, filtered or quarantined.
- PR #219 remains Draft; no main merge, production migration, deployment or real customer data.

## 7. Pilot acceptance

- Both payload variants are validated and mutually exclusive.
- No-task interaction is durable and visible through existing interaction history.
- No task row or task-created audit event is produced in the no-task variant.
- Idempotent retry returns the same interaction and `taskId: null`; payload drift conflicts.
- Authorization, CSRF/Origin, lead lock, closed-lead and privacy guarantees remain intact.
- Exact-head focused and impacted regression CI is read before declaring acceptance.

**Decision:** ADAPT the existing command and authenticated `crm-ui.js` interaction form. Do not modify the legacy demo shell, fork a donor, add a dependency, add a migration, or expand the product scope.
