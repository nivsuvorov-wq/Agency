# KEY OS — calendar, showings and reminders acceptance audit
**Audit date:** 2026-12-11  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Scope:** static inspection of Local Admin/BFF routes, Event Core calendar HTTP handlers, calendar/task repositories, authz action map, worker registration, migrations 023/035/036/054/055/057 and test/acceptance harness references. No tests, SQL or runtime processes were executed.

## 1. Executive conclusion

The calendar and showing domain is substantially implemented: meetings and showings share one canonical calendar-event aggregate; showing responsibility and attendance are explicit; property targets are a junction over the canonical catalogue; buyer no-show follow-up is an event-linked task rather than a fabricated interaction; meeting reminders use version-fenced background jobs.

However, **the current PostgreSQL reminder acceptance helper is wired to an incomplete schema**. It applies migrations 020, 035 and 036, then calls the current calendar-event repository. That repository inserts columns introduced by migration 054 and always reads the event-property junction introduced by 057. The fresh acceptance schema also lacks the catalogue migration 023 that creates `key_properties`, which 057 references. Thus the helper's current migration setup cannot validate the current repository as authored. This is a confirmed static acceptance-harness defect, not evidence that production calendar operations are broken.

The showing-specific invariants in 054/055/057 are not executed by the inspected PostgreSQL acceptance harness. The similarly named calendar property test is source-text/static assertion only, not a transactional integration test.

## 2. UI, BFF and Event Core route coverage

The Local Admin uses the calendar route family for:
- `GET /api/crm/calendar?from&to&assigneeId`
- `POST /api/crm/calendar/events`
- `PATCH /api/crm/calendar/events/:eventId`
- `POST /api/crm/calendar/events/:eventId/attendance`
- `POST /api/crm/calendar/events/:eventId/response`
- `POST /api/crm/calendar/events/:eventId/recontact-task`

The BFF declares explicit method/query allowlist entries for these paths. Mutations are forwarded only for the allowed methods and require the authenticated session plus CSRF verification. No wildcard CRM forwarding is used.

Event Core handlers exist for all six operations. Mutation handlers require request-integrity verification; create/update/attendance/recontact operations also invoke named action authorization. The recontact endpoint is additionally agent-only. The response endpoint delegates to the repository, which requires the caller to be an event attendee.

## 3. Calendar aggregate and scope rules

### Meetings and calendar projection

- `crm-calendar-repository.mjs` combines task, interaction and deal projections into one bounded date range (maximum 42 days), with a maximum of 500 returned rows.
- Agent calendar scope is assigned task or lead responsibility; manager can filter to an active agent.
- `crm-calendar-event-repository.mjs` separately projects calendar events, attendees and linked properties; the HTTP handler merges and sorts both projections.
- Event records retain their own aggregate and are also projected into lead timeline; no second activity store is introduced.

### Event create/update

Source-present safeguards:
- Active agent/manager principal and UUID validation.
- Lead row is locked before creating the event; an agent can create only for their assigned lead.
- Contact identity is derived from the lead, not accepted from the request.
- Showing responsible agent is validated as an active agent; an agent can only assign themselves, while a manager may assign another active agent.
- Attendees are bounded, unique UUIDs and must be active users.
- Property targets are bounded/unique and may be attached only to a showing.
- Create writes event, attendees, property links, audit and reminder jobs in one transaction.
- Update locks event, checks optimistic `expectedVersion`, validates role/scope and showing time/status restrictions, then writes attendees/property links/audit/reminders transactionally.
- Showing details and schedule freeze at start; completed/cancelled showings are terminal; completion cannot occur before the showing ends.
- Manager assignment is separately gated by `calendar.event.assign`; complete/cancel and update have distinct action keys.

### Attendance

- Only a completed showing whose end time has passed can receive an attendance outcome.
- Outcomes are `held`, `buyer_no_show`, `other_not_held`.
- First record requires the responsible agent (or manager) and expected version.
- Manager correction requires a reason.
- Correction is blocked once a linked interaction or active event-linked follow-up task exists.
- Attendance write increments version and appends audit in the same transaction.
- Repeating the same result is idempotent.

### Attendee response

- Only an attendee can accept/decline their own invitation.
- Event and attendee rows are locked.
- Response changes append audit; duplicate response is a no-op.

## 4. Buyer no-show recontact task

The Event Core route is agent-only, CSRF-protected and guarded by `calendar.event.recontact_task.create`.

`createBuyerNoShowRecontactTask`:
- serializes by calendar event using an advisory transaction lock;
- locks lead then event, verifies event/lead/contact identity;
- requires completed showing, ended window, `buyer_no_show` result and the event's responsible active agent as actor;
- allows at most one non-cancelled task per event using the partial unique index from migration 055;
- validates same-payload duplicate vs conflicting replay;
- creates a task with `calendar_event_id` and no fabricated `interaction_id`;
- writes audit and workflow outbox occurrence in the same transaction.

Migration 055 adds the composite event/lead/contact FK, interaction-or-event check and one-active-follow-up-per-event index. No focused repository, HTTP or PostgreSQL acceptance test for this recontact flow was found.

## 5. Reminder worker

- Calendar create/update enqueues 24-hour and 1-hour reminder jobs for each attendee when event status is scheduled.
- Job payload includes event ID, event version, recipient and offset; idempotency key includes event/version/recipient/offset.
- Worker explicitly registers `calendar.meeting_reminder.v1` using `createMeetingReminderHandler`.
- Handler rejects malformed payloads permanently, checks event version/status/start time and attendee response, suppresses stale/cancelled/declined reminders and inserts a deduplicated notification.
- The reminder PostgreSQL assertion covers intended create/reschedule, duplicate delivery, stale-version fencing, decline suppression and cancellation semantics.

This is source evidence only; worker process operation, lease recovery and actual notification delivery were not executed.

## 6. Confirmed PostgreSQL acceptance harness defect

In `tests/postgres-acceptance.mjs`, the fresh-schema migration list does not apply:
- `023_real_estate_catalog.sql` — creates `key_properties`, referenced by migration 057;
- `054_crm_showing_integrity.sql` — adds `event_purpose`, `responsible_agent_id`, `attendance_result` and the event-reaction integrity constraints used by the current calendar-event repository;
- `057_calendar_event_properties.sql` — creates `key_calendar_event_properties`, which `readEventProperties()` queries on every event create/update response.

The helper `assertMeetingReminderEngine` itself applies only `020_background_job_queue.sql`, `035_crm_calendar_events.sql` and `036_calendar_reminder_notifications.sql` (twice each). It then calls the current `createCrmCalendarEventRepository`. That repository's INSERT names `event_purpose` and `responsible_agent_id` (from 054), and after creating the event always calls `readEventProperties()` (table from 057). Therefore the first create cannot be validated against the helper's declared migration set. Even after adding 054/057, 057 requires `key_properties` from 023.

Migration 055 is also absent from the acceptance harness and is required before testing the recontact-task schema and uniqueness constraints.

This is a static contradiction between test migration setup and repository SQL references. No PostgreSQL run was made.

## 7. Test coverage classification correction

The inspected calendar-related test files are:
- `meeting-reminder-postgres-assertions.mjs`: PostgreSQL assertions invoked by the acceptance harness, but currently missing schema prerequisites above.
- `crm-calendar-event-properties.test.mjs`: reads migration/repository/HTTP/UI source as text and asserts regex fragments. It does **not** create a database, run a transaction, or exercise the HTTP handler. Its description says transactional behaviour, but the actual test is static source inspection.
- `timeline-calendar-event-projection.test.mjs`: static source assertions for timeline projection and UI labels.
- No dedicated `crm-calendar-event-repository.test.mjs`, showing attendance/response/recontact repository test, or calendar-specific Event Core HTTP test was found in the inspected server test inventory.

Therefore:
- reminder queue/handler behaviour has intended PostgreSQL assertions, but the helper is not runnable against its declared schema as currently wired;
- showing status/attendance/attendee/property integrity is mostly source-present and statically asserted, not PostgreSQL-accepted;
- recontact task invariants are source-present, with no focused test evidence found;
- UI/BFF route presence is not end-to-end browser acceptance.

## 8. Required repair and test order (not performed)

1. Repair the isolated calendar acceptance schema: apply 023 before 057; apply 035 before 054; apply 054 before 057; apply 055 before testing recontact tasks; retain 020 and 036 prerequisites. Review the complete migration dependency map before final ordering.
2. Keep the existing reminder assertion, then prove it creates and reschedules against the complete current schema.
3. Add repository tests for agent/manager scope, lead/contact derivation, responsible-agent assignment, expected-version conflicts, showing freeze/terminal rules, attendee response, attendance correction and rollback.
4. Add concurrent attendance/response and property-link update tests; assert no partial event/audit/queue side effects.
5. Add recontact task tests for non-no-show denial, wrong responsible agent, one active task per event, idempotent replay, changed-payload conflict and audit/outbox rollback.
6. Add Event Core HTTP tests for every calendar route: CSRF, action gates, role/scope, unknown body fields, UUID validation, duplicate/retry semantics and response status.
7. Only after tests are authored, run isolated PostgreSQL/unit/HTTP acceptance when the user's January 2027 restriction is lifted and they separately authorize test execution.

Do not create a second showing aggregate, duplicate timeline store or generic workflow subsystem. Keep the existing calendar event as canonical and the property/task links as domain extensions.

No application source, SQL migration, test, lockfile or workflow was changed. No tests, GitHub Actions, PostgreSQL, browser, worker or server were run.

## 9. Status

- Calendar UI/BFF/Event Core route presence: **SOURCE_PRESENT / STATICALLY_MATCHED**.
- Calendar event create/update transaction and scope: **SOURCE_PRESENT / NOT_RUNTIME_VERIFIED**.
- Showing attendance and correction rules: **SOURCE_PRESENT / STATIC_ASSERTIONS_ONLY**.
- Multi-property showing links: **SOURCE_PRESENT / STATIC_ASSERTIONS_ONLY**.
- Buyer no-show recontact task: **SOURCE_PRESENT / NO_FOCUSED_TEST_FOUND**.
- Reminder worker handler: **SOURCE_PRESENT / PG_ASSERTION_AUTHORED_BUT_SCHEMA_INCOMPLETE**.
- PostgreSQL calendar acceptance: **INVALID_AS_CURRENTLY_WIRED** (missing 023/054/057 prerequisites in reminder helper; 055 absent for recontact).
- End-to-end showing → attendance → no-show recontact → next contact: **NOT_ACCEPTED**.


## Current-main reconciliation — 2026-12-24

This audit is a static snapshot of branch feature/key-os-phase2-won-milestone-ui, not the current main runtime. Current main contains some calendar/showing source files, but first-slice-crm-runtime.mjs does not compose the calendar-event or showing-feedback repositories; crm-http.mjs has no calendar/showing routes; Local Admin main app.js does not expose the branch calendar/showing UI; and the active migration manifest contains only 001–025. The calendar migration families described in this branch audit are not active on main.

The current candidate chain is #180 → #181 → #182 → #183 → #184 → #186 → #187, with #204 providing the AP-01 attachment-first deferral. These PRs remain unmerged Draft candidates. #187 includes overall held-showing reaction plus next task and append-only per-property feedback; #196 is an overlapping BLOCKED / DIRTY alternative, not the sole source of event-level behavior. Reminder handler/source presence does not establish a mounted calendar runtime or a valid PostgreSQL acceptance path.

The original migration-helper defect findings apply to the inspected branch snapshot. They must not be used as evidence that current main has a calendar runtime. No tests, PostgreSQL, Actions, browser, worker or deployment acceptance was run. Current product label: PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY.
