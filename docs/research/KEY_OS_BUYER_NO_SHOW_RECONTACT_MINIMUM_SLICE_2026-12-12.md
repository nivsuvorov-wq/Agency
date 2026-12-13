# KEY OS — buyer no-show and recontact: minimum-scope audit

Date: 2026-12-12  
Status: business rule confirmed; implementation contract approved for the next code slice; no code/schema change in this decision update  
PR: #151

## Business problem

A buyer no-show is a recorded attendance outcome, not a completed client interaction. The agency still needs an accountable next action: the responsible agent should arrange a recontact attempt rather than silently losing the lead after the missed appointment.

The separate `other_not_held` outcome is intentionally not treated as an automatic recontact instruction. It can cover materially different situations (property/site unavailable, weather, agent-side cancellation, access problem, or another operational reason). The current enum does not encode those reasons, so an automatic task or a conversion penalty would be unjustified.

## Current KEY OS source facts

- `key_calendar_events.attendance_result` supports `held`, `buyer_no_show`, `other_not_held`; attendance is separate from calendar scheduling status.
- The held-showing command records a controlled client reaction in `key_interactions`, links it through `calendar_event_id`, and creates the next task atomically with audit/outbox.
- The current interaction command correctly requires `held`; using it for a buyer no-show would falsely create a client interaction and pollute interaction/activity metrics.
- `key_tasks.interaction_id` is currently `NOT NULL UNIQUE`. Every task must be attached to a real interaction. There is no task-to-calendar-event reference.
- The current task read repository exposes list/get/status mutation, not a general create-task command. The only inspected task-creation path is the interaction + task transaction.
- Task visibility joins tasks to leads; task ownership and task mutation policies are separate from calendar event responsibility.
- The notification read model currently reminds about completion, missing attendance, and held-showing reaction. It intentionally does not produce a held-follow-up alert for `buyer_no_show`.

## Donor comparison

- Twenty's workflow record CRUD/action model demonstrates that creating a task as a workflow action is a generic platform capability. It does not define KEY OS's business rule for which no-show reasons require recontact, the task owner, due time, or audit semantics. Do not introduce a workflow graph for this fixed operational rule.
- The reviewed public Topnlab integration evidence establishes domain records, stages, notes, change history and call records, but does not establish a canonical no-show/recontact command or proprietary viewing implementation. Do not infer one.
- KEY OS should keep the existing calendar, task and notification contours and add only the missing event-to-task identity if the agency adopts this follow-up rule.

## Minimum safe design

1. After `attendance_result='buyer_no_show'`, show an unread in-app reminder to the event-time responsible agent and managers: create a recontact task.
2. The agent explicitly chooses the task title/description and due time. Do not invent a universal delay or automatically contact the client.
3. The task must carry a direct nullable `calendar_event_id` reference so the reminder can be resolved by a task tied to this exact no-show event. A generic task for the same lead must not suppress it.
4. Keep interaction provenance honest: a no-show follow-up task may have no `interaction_id`; it is not a fabricated call/meeting. Existing interaction-created tasks continue to retain their interaction link.
5. The event-linked task command must lock and validate the event, require completed showing + `buyer_no_show`, enforce event-time responsible-agent/manager policy, preserve same lead/contact identity, and atomically write task + audit + workflow outbox. It must use idempotency and prevent a second canonical recontact task for the same event.
6. Extend task schema additively: make `interaction_id` nullable only with a constraint that every task has either a real interaction or a calendar event; add composite event/lead/contact FK and a partial unique event-task index. For held-showing reaction tasks, set both `interaction_id` and `calendar_event_id` so all showing follow-ups use one event-linked lookup.
7. Do not auto-create a task for `other_not_held` until a reason/next-action vocabulary exists. Keep it visible as a recorded operational outcome; do not score it as a buyer no-show.
8. No new showing aggregate, generic workflow graph, queue, scheduler, telephony provider or automatic client messaging.

## Permission and lifecycle boundaries

- Event-time responsible agent owns the recontact action even if lead ownership later changes; manager may review and create/assign under explicit manager policy.
- Creating the task does not itself count as a successful contact. The actual outbound attempt must later be recorded as a real interaction.
- Completing/cancelling the task does not rewrite attendance result or booking stage.
- A subsequent rebooked appointment is a new calendar event; do not mutate the cancelled/previous event into a second appointment.
- No-show task due time is selected by the agent based on the client's prior agreement and context; no fixed SLA is inferred from current evidence.

## Decision / implementation gate

**Owner confirmed the business rule:** every recorded `buyer_no_show` must lead to a recontact task. This closes the product-rule gate.

The current branch has a real data-model gap for event-specific no-show follow-up: a task cannot point to a calendar event without inventing an interaction. The smallest coherent extension remains a nullable event reference on the existing task plus an event-scoped task command and notification resolution query.

Implementation default for the first slice: the event-time responsible agent creates and owns the recontact task; managers receive agency-wide visibility/reminders but do not create or reassign this task on the agent's behalf. This is the least-privilege choice until manager delegation is separately approved. The task due time is selected by the agent; no universal recontact delay is imposed. The existing generic task path is not a safe substitute.

Next code slice: forward migration 055, event-scoped idempotent task creation command, event-specific notification resolved only by that event's task, and task read projection exposing the event link. Preserve held-showing reaction + next-task atomicity and attach its task to the same calendar event. No fake interaction, new aggregate, workflow graph, scheduler or outbound messaging.

## Static acceptance checklist for a later implementation window

- Buyer no-show shows a reminder for the event-time responsible agent and managers.
- A generic task on the same lead does not clear the reminder.
- An event-linked recontact task clears only the reminder for that event.
- A no-show task can be created without a fake interaction; existing interaction-linked tasks remain valid.
- Duplicate event-task creation is idempotent and cannot create two canonical tasks.
- Cross-lead/contact event-task linkage is rejected by FK/command validation.
- Held-showing reaction + next task remains atomic and is linked to the same event.
- `other_not_held` does not silently create a recontact task.
- Creating/completing a recontact task does not claim that a call occurred.
- No tests, Actions, runtime, database or deployment validation was run for this audit.


## Implemented code slice on PR #151

Business rule was confirmed by the owner. The first implementation slice is now authored in the working branch:

- Migration `055_crm_showing_recontact_tasks.sql` adds nullable `key_tasks.calendar_event_id`, a composite FK to the event's lead/contact identity, and a check requiring every task to reference either a real interaction or a calendar event. Existing tasks remain valid because they already have `interaction_id`.
- The event-task unique index permits one non-cancelled task per event. A cancelled task does not resolve the no-show reminder and can be replaced; completed/open tasks suppress it.
- `createBuyerNoShowRecontactTask` locks lead then event, validates completed showing + `buyer_no_show` + ended time + event-time responsible agent + active agent, then writes task, audit and workflow outbox in one transaction. Task has `interaction_id=NULL`; no call/meeting is fabricated.
- HTTP command: `POST /api/crm/calendar/events/:eventId/recontact-task`. Body accepts `idempotencyKey`, agent-selected `dueAt`, optional `description`, optional `priority`. Title is a stable domain label. The event identity itself is the idempotency scope: same payload returns the existing task; a different payload conflicts; advisory lock serializes concurrent attempts.
- Named action `calendar.event.recontact_task.create` is agent-only. Repository independently verifies the actor is the event-time responsible agent. Managers receive agency-wide notification visibility but cannot create or assign on behalf of the agent in this slice.
- Notification kind `showing_buyer_no_show_recontact` appears while no non-cancelled event-linked task exists. Cancelling a task reopens the reminder; creating a replacement resolves it.
- Existing held-showing interaction + next-task transaction now stores the same `calendar_event_id` on its task. Task list/detail projections expose the event reference.
- `other_not_held` remains excluded from automatic recontact.

Files changed:
- `apps/event-core/server/sql/055_crm_showing_recontact_tasks.sql`
- `apps/event-core/server/src/crm-repository.mjs`
- `apps/event-core/server/src/crm-http.mjs`
- `apps/event-core/server/src/crm-notification-repository.mjs`
- `apps/event-core/server/src/task-scope-repository.mjs`
- `apps/event-core/server/src/authz.mjs`

Static review only. Migration 055 has not been applied. No tests, GitHub Actions, runtime, database or deployment validation was run. UI affordance for choosing the due time is not included in this server/API slice.


## CRM UI integration (PR #151)

- Calendar create form now distinguishes generic meeting from real-estate showing. Managers may choose an active responsible agent; when omitted, backend uses the lead's current responsible agent. Agent-created showings remain assigned to the creating agent.
- Calendar cards identify showings and display recorded attendance result.
- Once a showing is completed and its end time has passed, the responsible agent (or manager for attendance recording) sees the attendance action. It records held / buyer no-show / other reason through the existing attendance API; no inference from calendar completion.
- For buyer no-show, the responsible agent gets a calendar action to create the event-linked recontact task.
- Inbox notification for buyer no-show now exposes a direct "Создать задачу" action to agent users. It asks for local due date/time (suggested default: next day at 10:00, editable) and submits the event-scoped API command. The manager sees the reminder but no create action, matching the least-privilege rule.
- After task creation, Inbox refreshes and the reminder is resolved by the server query; the task is visible in the ordinary Tasks object and includes its calendar event reference in the record projection.
- No separate no-show screen or duplicate task list was added. UI uses existing calendar, Inbox, Tasks and API.

Static source review only. No browser interaction, JavaScript runtime check, tests, Actions or deployment was run.


### Follow-up integrity audit — manager correction UI (2026-12-12)

Static review found a UI gap: Event Core already allowed a manager to correct an existing attendance result only with a non-empty reason, and persisted the before/after result plus correction reason in audit. Local Admin previously rendered the attendance action only while the result was null, so the correction path was unreachable from the calendar.

The calendar now exposes the result action to managers for completed showings after the appointment end, including when a result already exists. If the manager selects a different result, the UI requires a reason and sends it as `correctionReason`; agents still see the action only for unresolved results on their own accountable showings. Same-result manager replay does not request a correction reason.

The audit also rechecked the event → attendance → held reaction/next task or buyer-no-show recontact → notification resolution chain, migrations 054/055, task projections, and existing sales/KPI queries. No additional schema or analytics change was justified. Existing `meetings_logged` remains an outbound interaction count; no held-showing KPI is introduced because no reporting contract has been approved.

Static source inspection only. No tests, Actions, browser interaction, migration execution, database access, runtime validation or deployment.


### Attendance correction integrity guard (2026-12-12)

A second static review identified a downstream consistency edge case: changing a previously recorded attendance result after a linked client-reaction interaction or an active event-linked task exists could leave a held-showing follow-up or no-show recontact task inconsistent with the corrected outcome.

The attendance command now rejects a changed result with `409 showing_outcome_already_used` when the event already has a linked interaction or a non-cancelled event-linked task. Same-result replay remains idempotent. Managers can correct an unresolved downstream-free result with a required reason; once the workflow has produced a linked business action, the historical attendance outcome is frozen rather than silently invalidating that action. A cancelled event-linked task alone does not block correction, but a linked interaction still does.

Static source review only; no tests, Actions, runtime, database or deployment validation.
