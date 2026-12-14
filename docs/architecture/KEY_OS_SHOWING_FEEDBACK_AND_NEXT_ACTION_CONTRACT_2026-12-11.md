# KEY OS — showing feedback and next-action contract

**Date:** 2026-12-11  
**Status:** event-level feedback + next-task and per-property feedback source-wired in stacked candidate PR #187; NOT_RUNTIME_VERIFIED / INTERNAL_ONLY  
**Scope:** completed held showing → buyer reaction → next task  
**Canonical owner:** Event Core. Local Admin is a client/BFF only.

## 1. Decision

Use two distinct, complementary records at their correct grains:
- Overall buyer reaction and next action reuse the existing `key_interactions` + `key_tasks` command path.
- Reaction to each exact property uses the append-only `key_calendar_event_property_feedback` history.

Do not create a second calendar/showing subsystem or collapse per-property feedback into one event-level outcome.

The existing command supports a showing-linked interaction through `calendarEventId`, a constrained showing reaction, notes, a next task, actor-scoped idempotency, one transaction and audit events. Workflow-trigger publication remains deferred.

The generic lead interaction form remains unchanged. The calendar workspace adds a dedicated held-showing summary form that sends the exact `calendarEventId` and creates the next task through the existing atomic interaction command. A separate per-property form records versioned reactions for each object linked to that showing. Both are source-wired in stacked PR #187; neither has runtime acceptance.

## 2. Command contract

Local Admin submits to the existing route:

`POST /api/crm/leads/:leadId/interactions`

Payload:
- `calendarEventId`: required for showing feedback; exact showing ID from the selected calendar event.
- `channel`: `meeting`.
- `direction`: explicit `inbound | outbound | internal` selection.
- `outcome`: one of `interested | considering | not_interested | wants_another_showing`.
- `notes`: concise buyer impression, objections and property-specific remarks. The linked showing remains the source of the property IDs; do not duplicate or trust client-supplied property IDs.
- `occurredAt`: current timestamp.
- `idempotencyKey`: stable for a single form submission and retained on retry.
- `nextTask`: required title and due date; priority defaults to `normal`.

The route derives the actor from the authenticated principal. The lead ID comes from the route. Contact ID is resolved from the lead. Property IDs are read from the showing's canonical property links.

## 3. Preconditions and authorization

The command is available only to the active agent responsible for the showing. Event Core remains authoritative and verifies:
- lead, contact and showing identity match;
- event purpose is `showing`;
- event status is `completed`;
- attendance result is `held`;
- the showing window has ended;
- the authenticated actor is the responsible active agent;
- the named `interaction.record_and_followup` action is authorized;
- mutation request integrity/CSRF checks pass.

A manager may correct attendance under the separate correction policy but must not impersonate the responsible agent to submit buyer feedback.

No-show cannot use the held-showing feedback command. An event-linked no-show recontact task is a separate deferred slice (reserved migration 031) and is not part of this PR stack. Never create a fabricated held-showing interaction for `buyer_no_show` or `other_not_held`.

## 4. Transaction and data guarantees

Reuse `createCrmRepository.recordInteractionAndCreateTask`:
1. Acquire actor-scoped idempotency lock.
2. Lock lead, then showing; recheck identity, attendance, responsible agent and elapsed window.
3. Insert `key_interactions` with `calendar_event_id`.
4. Insert the next `key_tasks` row linked to the interaction and showing.
5. Append interaction/task audit events.
6. Commit atomically; any failure rolls back the full command.

Do not write feedback into attendance fields, overwrite the showing, or mutate the shortlist status as a substitute for an interaction. Timeline and immutable audit remain separate concepts.

## 5. UI acceptance

For a completed held showing, the responsible agent can:
- open the overall “Впечатление покупателя и следующий шаг” form;
- select the overall reaction, direction, notes, next task and due date;
- separately open per-property feedback and record a reaction/comment for each linked property;
- correct a previous per-property reaction only with a reason; the previous version remains in history;
- submit with idempotent retry behavior and receive a clear result.

Feedback and next-task authoring are available only to the responsible agent. Other agents cannot author feedback. Managers have read-only oversight in the calendar: they can inspect per-property feedback history and the latest task linked to the showing (title, due date, status and assignee), but cannot submit or correct feedback. The responsible-agent form must retain its idempotency key on retry, prevent double submission, and refresh the calendar after success. No-show recontact is not implemented by this stack.

## 6. Deliberate limitations

- The event-level interaction notes remain a summary; they are not copied to every property.
- Per-property reactions are stored separately in append-only versions and require the exact property/showing link, held attendance, elapsed showing window and responsible agent.
- This is not a reservation, booking, commission event or automated workflow trigger. Reminder delivery, no-show automation and downstream deal lifecycle remain separate.

## 7. Verification boundary

Source implementation and contract tests are authored in stacked PR #187 (including the event-level interaction/next-task work previously isolated in #185 and manager read-only oversight). The manager calendar projection exposes the latest showing-linked follow-up task and per-property feedback history. These changes have not been executed. Do not claim runtime acceptance. GitHub Actions capacity is unavailable; disposable PostgreSQL, browser automation, workers and deployment have not been run. Runtime and production acceptance remain open.
