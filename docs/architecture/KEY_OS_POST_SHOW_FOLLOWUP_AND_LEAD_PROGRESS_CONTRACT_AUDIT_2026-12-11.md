# KEY OS — post-show follow-up and lead progression contract audit

**Audit date:** 2026-12-11  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Scope:** static trace of Local Admin follow-up UI, Event Core interaction and recontact HTTP routes, `crm-repository.mjs`, calendar event repository, task status route, lead details/creation commands, audit/outbox producers and focused test inventory. No tests, PostgreSQL, browser or runtime processes were executed.

## 1. Executive conclusion

The post-show workflow has two distinct source-level command paths:

1. A completed, held showing can produce an interaction and a next task atomically.
2. A completed, buyer-no-show showing can produce one event-linked recontact task, separately.

Both paths contain meaningful authorization, locking, audit and idempotency safeguards. The code does not create a fabricated interaction for a no-show.

Two product/contract gaps remain:

- **P1 — lead status progression is not exposed as a command in the inspected active Event Core HTTP handler or Local Admin UI.** Lead creation accepts an initial status, but the inspected lead detail command edits descriptive fields only. The HTTP handler has no lead status transition route; the only generic `/status` mutation in this area is for tasks. Therefore the audited user journey cannot explicitly move a lead through `new → in_progress → qualified → closed` from the authenticated workspace.
- **P2 — no-show recontact completion is not one atomic business action.** The no-show task is created without an interaction link. The generic interaction command only accepts a calendar event when its attendance result is `held`; it rejects a `buyer_no_show` event. A later call can be logged against the lead without the event ID, and the task can be completed through a separate task-status command, but there is no command linking the call to the original recontact task and completing it atomically. This is a traceability/workflow gap, not evidence of duplicate writes or an authorization bypass.

## 2. Completed showing → interaction → next task

### HTTP and UI contract

- Local Admin posts to `POST /api/crm/leads/:leadId/interactions`.
- The handler requires mutation-request verification and named action `interaction.record_and_followup`.
- For a normal lead interaction, the handler reads the assigned lead and derives contact ID from that record. Actor ID and task assignee are derived from the authenticated principal.
- If a calendar event ID is supplied, the body is strict and the repository verifies the event/lead/contact identity.
- The HTTP response distinguishes a new command (201) from repository-confirmed idempotent replay (200).

### Repository safeguards

`createCrmRepository.recordInteractionAndCreateTask`:

- serializes actor + idempotency key with a transaction advisory lock;
- locks the lead row before contact/event access and rechecks assignment ownership;
- when linked to a showing, requires a completed showing, `attendance_result='held'`, elapsed showing window and the event's responsible agent;
- reloads an active actor and requires agent role for showing-linked interaction;
- inserts interaction and next task in one transaction;
- appends the two audit events and their workflow-outbox occurrences in the same transaction;
- verifies the existing interaction/task/audit relationship on replay and rejects changed payloads or relationship drift;
- rolls back all writes if task or audit/outbox insertion fails.

The repository unit test inventory covers successful atomic interaction/task creation, duplicate replay, changed-payload conflict, audit completeness, rollback, lead ownership and invalid input. The HTTP test inventory covers trusted actor/contact derivation, named action/CSRF denial and 200 replay behaviour.

## 3. Buyer no-show → event-linked recontact task

### HTTP and UI contract

- Local Admin's `createBuyerNoShowRecontactTask` sends `POST /api/crm/calendar/events/:eventId/recontact-task`.
- The UI asks for a local date/time and converts it to an ISO timestamp before sending it.
- Event Core requires agent role, mutation-request verification and named action `calendar.event.recontact_task.create`.
- Actor identity is taken from the authenticated principal; the body only accepts idempotency key, due date, description and priority.

### Repository safeguards

`createBuyerNoShowRecontactTask`:

- serializes creation by calendar-event ID using a transaction advisory lock;
- locks the lead and then the event, verifies event/lead/contact identity;
- requires a completed showing, elapsed window and `buyer_no_show` result;
- requires the event's responsible active agent;
- checks for an existing non-cancelled event-linked task and compares the stored payload;
- creates a task with `calendar_event_id` and `interaction_id=NULL`;
- writes audit and workflow outbox in the same transaction.

Migration 055 supplies the event/lead/contact relationship and a partial uniqueness constraint for one non-cancelled recontact task per event. The repository's duplicate check uses the same non-cancelled condition. Because completed tasks are also non-cancelled, this represents one recontact task for the event's lifetime unless that task is cancelled; confirm this is the intended business rule before changing it.

No focused repository test or Event Core HTTP test for this no-show command was found in the inspected test inventory.

## 4. Cross-command seam: follow-up call and task completion

The two commands intentionally enforce different event outcomes:

- `recordInteractionAndCreateTask` only permits a calendar-linked interaction for a `held` showing.
- `createBuyerNoShowRecontactTask` creates a standalone event-linked task for a `buyer_no_show` showing.

Consequently, a follow-up call after a no-show cannot be attached to that showing through the current interaction route. It can be recorded as a normal lead interaction without `calendarEventId`, while the recontact task is completed separately through `PATCH /api/crm/tasks/:taskId/status`.

The task-status route only exposes completion/cancellation (not reopening), requires CSRF and the matching named action, and delegates to the scoped task repository. The task repository's assignee/lead-owner policy remains authoritative.

This separation avoids falsely classifying a no-show as a held showing and avoids manufacturing an interaction at task-creation time. However, the system currently lacks an explicit command to:
- record the actual recontact attempt;
- attach that interaction as the result of the existing recontact task;
- complete the recontact task;
- optionally create the next task;

all under one transaction and one idempotency boundary. Until such a command is designed, the UI/process must treat interaction logging and recontact-task completion as separate user actions. Do not solve this by allowing a no-show event to pass the `held`-showing validation.

## 5. Lead status progression — confirmed active-surface gap

Source comparison of the active Local Admin UI and Event Core HTTP handler found:

- Manual lead creation accepts only initial statuses `new`, `in_progress`, `qualified`, `closed`.
- `lead-details-command-repository.mjs` only updates source, channel, property, interest type, interest and next action; it does not accept status.
- The active CRM HTTP handler exposes lead read, lead details PATCH, assignment, interactions, relations/timeline and domain-specific commands, but no lead status transition endpoint.
- The Local Admin's inspected lead workspace uses lead status for display/filtering, but no lead status mutation request was found.
- The generic task `/status` route is not a lead status route and must not be reused for leads.

This is a functional gap if the intended operating model expects agents/managers to progress leads after contact. It is not a request to add arbitrary generic PATCH. The next design should define a dedicated lead lifecycle command with:
1. an explicit allowed transition graph and terminal-state semantics;
2. agent/manager policy and current-assignment recheck under row lock;
3. expected version / optimistic concurrency;
4. actor-scoped idempotency and payload-conflict behaviour;
5. before/after audit and workflow outbox in the same transaction;
6. an explicit UI action and negative HTTP/repository tests.

Do not infer the final transition graph from the initial status allowlist alone. Confirm agency process semantics first.

## 6. Duplicate-write and event-history assessment

No source evidence was found that the two showing outcome paths create the same interaction automatically:

- a no-show creates only a task with `interaction_id=NULL`;
- a held showing's actual result is recorded as an interaction and next task;
- a later call after a no-show is a separate lead interaction unless a future command explicitly links it to the recontact task.

This separation is structurally safe from automatic duplicate interaction creation. The open issue is linkage and atomic completion, not a second activity store. Continue to use the canonical `key_interactions`, `key_tasks`, `key_calendar_events` and audit/outbox tables; do not introduce a parallel follow-up history table.

## 7. Test and acceptance coverage

| Slice | Source/test evidence | Acceptance status |
|---|---|---|
| Held showing interaction + next task | Repository tests cover transaction, audit, replay and rollback; HTTP tests cover route, scope and CSRF/action checks | Source-tested; tests not run |
| No-show recontact task | Repository and HTTP implementation present; no focused repository/HTTP test found | NOT_ACCEPTED |
| Task completion/cancellation | Task route and scoped repository tests exist for task status policy | Source-present; tests not run |
| Lead status progression | No active mutation route or UI request found | MISSING_ON_ACTIVE_SURFACE |
| Full showing → no-show → recontact → actual call → task completion → next task | No composed HTTP/DB acceptance scenario found | NOT_ACCEPTED |
| Workflow execution after outbox | Producer writes are transactional, but general workflow worker dispatch remains unconnected per workflow runtime audit | NOT_OPERATIONAL_AS_GENERAL_RUNTIME |

The calendar reminder PostgreSQL helper remains invalid as currently wired due to missing migration prerequisites documented in the calendar audit. No test or PostgreSQL execution was performed for this audit.

## 8. Recommended implementation order

1. **Approve lead lifecycle semantics** and design the dedicated lead-status command; this is the clearest functional blocker in the requested journey.
2. Define the no-show recontact outcome contract: whether a recontact interaction should be attached to the original task and whether task completion plus next-task creation should be atomic.
3. Add repository and Event Core HTTP tests for no-show task creation, responsible-agent scope, duplicate/replay, changed-payload conflict and rollback.
4. Add a composed end-to-end acceptance scenario covering no-show → task → actual recontact → task completion → next task, including concurrent retries.
5. Repair the existing PostgreSQL calendar acceptance migration set before using it as evidence.
6. Only run tests/PostgreSQL/GitHub Actions after the owner's January 2027 authorization.

## 9. Execution boundary

This was a static source audit only. No production code, SQL, migrations, tests, lockfiles or workflow files were changed. No unit tests, PostgreSQL, browser, worker, scheduler or GitHub Actions were run. The standing prohibition on GitHub Actions and PR creation before January 2027 remains in force.

## Current-main post-show and follow-up correction — 2026-12-24 (G157)

This audit is a feature-branch source trace. Its held-showing/calendarEventId and buyer-no-show/recontact paths are not current-main capabilities. Current main does mount the generic POST /api/crm/leads/:id/interactions command with the named interaction.record_and_followup action; it calls crmRepository.recordInteractionAndCreateTask and atomically records a lead interaction plus a next task. The current payload does not accept calendarEventId and does not verify a showing event. Current first-slice runtime does not compose calendar-event or showing-feedback repositories, and crm-http has no calendar/showing/no-show recontact route. Calendar migrations 035/036 remain deferred.

Current main's generic interaction repository writes audit records but does not append workflow outbox rows; the calendar/showing feedback repository is source-only and not composed. No general workflow dispatcher/worker execution path is active. The task-status command exposes completion/cancellation only; it does not link a no-show recontact call to the original task or atomically complete that task while creating a next task. The lead lifecycle status-transition route also remains absent. Therefore the branch's two showing-specific paths, outbox publication and full showing → no-show → recontact → next-task journey remain NOT CURRENT-MAIN / NOT ACCEPTED. No code, schema, route, BFF, UI or workflow behavior changed; static review only.

