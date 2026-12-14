# Calendar & Showing MVP — implementation plan (2026-12-14)

## Purpose

Deliver a usable calendar and property-showing workflow for a 10-person new-build real-estate agency, reusing the existing CRM calendar/event repositories. This is an implementation contract, not evidence that the feature is already mounted or accepted.

## Product boundary

### In scope for MVP
- Calendar view for a selected date range (maximum 42 days, repository currently caps result rows at 500).
- Create and edit a meeting or showing attached to an existing buyer lead.
- Show event time, title, lead/contact, location, creator, attendees, event status and version.
- For showings: responsible agent, one or more canonical developer properties, explicit outcome.
- Attendance outcome after event completion: `held`, `buyer_no_show`, `other_not_held`; corrections must carry a reason and be audited.
- Agent and manager visibility according to the existing repository scope.
- Optimistic concurrency via `expectedVersion`; audit history through `key_audit_events`.
- Responses to an event invitation for an attendee.

### Explicitly out of scope for first calendar release
- Buyer per-property feedback and ranking after showing.
- Automatic no-show recontact tasks.
- Automated reminders/notifications until worker registration and delivery are verified.
- Availability/conflict detection across all staff or external calendars.
- External calendar sync (Google/Outlook), recurring events, drag-and-drop rescheduling.
- Any owner/seller listing workflow, rental, secondary-market workflows or Finance Agent.

## Existing source to reuse

- `crm-calendar-repository.mjs`: combined calendar projection over CRM tasks/interactions/deals.
- `crm-calendar-event-repository.mjs`: `list`, `create`, `update`, `recordAttendance`, `respond`; includes lead scope checks, attendees, showing purpose/responsible agent, property links, optimistic version and audit.
- `crm-showing-feedback-repository.mjs`: later phase only; not required for MVP.
- `meeting-reminder-handler.mjs`: later phase only until notification schema and worker registration are accepted.

No parallel calendar/event aggregate should be created.

## Authorization contract

- Agent: may list events visible through assigned lead, own responsibility as showing agent, or own attendee membership. Cannot request another agent's calendar through `assigneeId`. May create events only for a lead assigned to them. For a showing, responsible agent is the acting agent. Repository disallows changing the responsible agent as an agent.
- Manager: may list agency-wide events; may filter by responsible agent; may create a showing and assign an active agent; may manage events subject to repository checks.
- Other roles: denied by repository principal guard (agent/manager only).
- The HTTP layer must call the established `authorizeAction` capability checks and must not weaken repository scope. Proposed named capabilities: `calendar.read`, `calendar.event.create`, `calendar.event.update`, `calendar.showing.attendance`, `calendar.event.respond`. Add them only after matching policy is added to the authoritative authz capability map; fail closed if absent.
- All mutations require existing `verifyMutationRequest` CSRF/mutation protection.

## Proposed HTTP contract

All routes remain under `/api/crm`; no generic unscoped event endpoint.

- `GET /api/crm/calendar/events?from=<ISO>&to=<ISO>[&assigneeId=<UUID>]`
  - response: `{ items: [...] }`; enforce strict query allowlist, valid ISO timestamps, end > start, max 42 days.
  - agent supplying `assigneeId` receives 403; manager may filter.
- `POST /api/crm/calendar/events`
  - body fields: `requestId, leadId, startsAt, endsAt, title, description?, location?, attendeeIds?, eventPurpose, responsibleAgentId?, propertyIds?`.
  - eventPurpose is `meeting` or `showing`; properties only allowed for showings.
  - use repository create; return 201 for new event.
- `PATCH /api/crm/calendar/events/:eventId`
  - body requires `expectedVersion`; only repository-supported mutable fields; return 409 on version conflict.
- `POST /api/crm/calendar/events/:eventId/attendance`
  - body requires `expectedVersion, attendanceResult, requestId`; correction reason when correcting an existing outcome; only completed showings.
- `POST /api/crm/calendar/events/:eventId/response`
  - body carries attendee response; caller must be an attendee.
- No separate showing CRUD: a showing is a calendar event with `eventPurpose='showing'`.

Route names are proposed; before coding, reconcile them with current CRM route naming and exact error mapping.

## Schema activation gate

Required for event/showing core:
1. `035_crm_calendar_events.sql` — base events and attendees.
2. `054_crm_showing_integrity.sql` — showing purpose, responsible agent, attendance and interaction linkage.
3. `057_calendar_event_properties.sql` — canonical property links.

The migrations are currently deferred and MUST NOT be applied to production. Before activation, review them as one ordered bundle on disposable PostgreSQL after checking prerequisites (`key_leads`, `key_contacts`, `key_users`, `key_properties`, audit tables) and migration runner compatibility. Confirm rollback/recovery strategy and active manifest integration.

### Reminder decision

The current event repository enqueues `calendar.meeting_reminder.v1` during create/update. That makes reminder queue support a runtime dependency even if reminders are not visible in the UI. Before enabling the repository, choose exactly one:
- wire and accept the existing background-job queue, notification schema migration `036`, handler registration and delivery path; or
- make reminder scheduling an explicit injected/disabled capability for MVP, with tests proving event CRUD does not require the queue.

Do not silently run create/update against a schema without its queue dependencies.

### Later automation dependencies (not MVP activation)
- `036` notification persistence and worker delivery, if reminders enabled.
- `040` workflow trigger outbox base + `064` event-type extension and `063` per-property feedback.
- `055` no-show recontact task.
- `074` command idempotency ledger. Current repository validates/audits requestId but does not use this ledger; do not claim replay safety until implemented and tested.

## Wiring sequence

1. Reconcile stale calendar test expectations with the current source contract.
2. Agree and activate the minimal schema bundle on disposable PostgreSQL only.
3. Resolve reminder dependency as above.
4. Compose `createCrmCalendarEventRepository(pool)` in `first-slice-crm-runtime.mjs` and pass it to `createCrmHttpHandler`.
5. Add capability checks, strict request validation and status/error mapping in `crm-http.mjs`.
6. Add exact method/path/query allowlist to Local Admin BFF; mutations require CSRF.
7. Add calendar list/date navigation and event create/edit panels in Local Admin UI. Reuse existing lead and developer property selectors; do not add a separate contacts or inventory store.
8. Add browser acceptance for agent and manager workflows.

## Acceptance criteria

- Agent sees assigned-lead events, own showing responsibility and own attendee events; cannot read another agent's calendar by changing query parameters.
- Manager sees agency-wide events and can filter by responsible agent.
- Create meeting and create showing both persist and appear in calendar.
- Showing can link multiple active canonical property records; non-showing cannot.
- Only a completed showing can receive attendance outcome; invalid timing, role, version or correction reason fails closed.
- Buyer Matching's `presented` status remains blocked unless a held showing exists for the same lead/property.
- Mutation requests without valid CSRF/mutation protection fail.
- Every mutation writes attributable audit records.
- No production migration or production write occurs during development acceptance.

## Known unresolved issues

- Calendar modules are not mounted in current CRM runtime, HTTP routes, BFF or Local Admin UI.
- `crm-calendar-event-properties.test.mjs` expects `propertyIds` HTTP/UI markers absent from current source; reconcile before treating it as a valid gate.
- Command idempotency migration `074` is not used by current event repository.
- Reminder handler worker registration is unverified.
- No tests, PostgreSQL acceptance or browser acceptance have been run for this plan.

## Immediate implementation slice

Implement only schema/repository/runtime/HTTP/BFF/UI for event CRUD + showing properties + attendance, with agent/manager scope. Keep feedback, reminders, no-show automation and command replay as separate explicit work items unless their dependencies are deliberately brought into MVP and accepted.
