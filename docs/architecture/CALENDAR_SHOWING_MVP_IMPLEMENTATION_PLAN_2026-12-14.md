# Calendar & Showing MVP — technical scope reference (2026-12-14)

> **REFERENCE ONLY — NOT THE ACTIVE WORK PLAN.** The only task order is [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). Buyer Matching PR #178 is merged. Calendar/showing stack #180 → #181 → #182 → #183 → #184 → #186 → #187 remains unmerged; PR #196 adds a distinct event-level reaction + next-task slice but is DIRTY (12 ahead / 42 behind #187). AP-01 chain #201 → #202 → #204 is attachment-first; #204 keeps 028 attachments, 029 calendar and dependent AP-01 migrations deferred, with active manifest 001–025 unchanged. PR #185 is closed as superseded; its event-level slice is carried in #196. No runtime, Node, PostgreSQL or browser acceptance is claimed. This document does not authorize feature work before Release Control Gate 0 exit.

> **Current implementation status update (2026-12-14, after PR #178):** this document is the product/implementation plan, not an acceptance record. Buyer Matching PR #178 is merged to main. Calendar/showing implementation remains a stacked, unmerged candidate chain: #180 (sparse migration runner) → #181 (migrations/repository compatibility) → #182 (runtime/HTTP) → #183 (BFF) → #184 (Local Admin UI), with #185 and #186 as sibling follow-ups and #187 stacked on #186. Main's active migration manifest still ends at 025; proposed calendar migrations 028/030/032 and feedback migration 035 are not active. PR #180–#187 have not passed runtime/database/browser acceptance. Do not treat any candidate-branch behavior as present in main until merged and verified.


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

### Canonical migration sequence and source status

The active `main` manifest currently ends at `025`. The calendar base migration is **not present** in the active `main` SQL directory; donor `035_crm_calendar_events.sql` exists only on the divergent Phase2 branch (blob `9d44fcc7fa3091643a05eeb85725ce6e0aa27538`). Do not refer to it as an already-present deferred main migration.

The AP-01 migration registry proposal reserves the following canonical slots:
1. `028_crm_calendar_events.sql` — adapt donor `035` base event/attendee schema; add the main-schema composite lead/contact integrity FK only after preflight.
2. `030_crm_showing_integrity.sql` — adapt deferred PR #151 migration `054`; adds purpose, responsible agent, attendance and interaction linkage.
3. `032_calendar_event_properties.sql` — adapt deferred PR #151 migration `057`; links showings to canonical properties.

Prerequisites already in active main source/manifest:
- `021_background_job_queue.sql` is active.
- `023_real_estate_catalog.sql` is active and supplies `key_properties` / `key_projects`.
- Main base schema supplies `key_leads`, `key_contacts`, `key_users`, `key_interactions`, and audit tables.

The canonical names above follow `docs/audits/KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md`; they are proposed integration names, not files that exist yet. Preserve the active manifest and never copy donor numeric prefixes directly. These migrations MUST NOT be applied to production. Before activation, review the adapted files, migration runner ordering, constraints and historical-data preflight on disposable PostgreSQL. No disposable PostgreSQL instance is currently available in this work session, so no migration has been executed or runtime-validated.

### Reminder decision

The current event repository unconditionally enqueues `calendar.meeting_reminder.v1` during create/update through the already-active background-job queue (`021`). However, the notification persistence migration `036_calendar_reminder_notifications.sql` is deferred and the handler's worker registration/delivery path is unverified. For the first usable calendar MVP, change the repository to accept an explicit `scheduleReminders` option and compose it as disabled; this prevents hidden queue work and avoids claiming that reminders are delivered. Add reminders only in a later slice with migration `036`, worker registration and delivery acceptance.

Do not silently enable reminder enqueueing before the product explicitly includes this behavior.

### Later automation dependencies (not MVP activation)
- `036` notification persistence and worker delivery.
- `040` workflow trigger outbox base + `064` event-type extension and `063` per-property feedback.
- `055` no-show recontact task.
- `033` calendar command idempotency ledger (canonical proposed slot for donor `074`). Current repository validates/audits requestId but does not use this ledger; do not claim replay safety until implemented and tested.

## Static migration review update (2026-12-14)

Detailed findings: `docs/audits/CALENDAR_MIGRATION_STATIC_REVIEW_2026-12-14.md`.

Additional hard blockers identified:
- Current migration runner hard-codes a contiguous 001–025 manifest and array-index ledger versions. AP-01 calendar slots 028/030/032 are sparse because 026/027/029 are separately reserved. Do not add fake migrations; decide and test sparse ledger semantics or approve a complete reordered sequence before manifest changes.
- Existing calendar repository selects `key_properties.status`, but canonical migration 023 defines `external_availability` and `availability_checked_at`; property `status` does not exist. Adapt repository projection and selection policy; do not add a false property status column.
- Donor 035 uses independent lead/contact FKs. Canonical 028 must add the composite `(lead_id, contact_id)` FK to the unique key from main migration 009.
- Repository create/update enqueues reminders unconditionally. Add an explicit reminder option disabled by default for MVP before runtime composition; queue 021 is not proof of notification delivery.
- 032's showing-only property link depends on 028 and 030; 030's interaction FK depends on its event composite unique key. Preserve the chain and existing historical meeting defaults.

No SQL or runtime source was changed. No disposable PostgreSQL is available; migrations were not executed.

## Wiring sequence

1. Resolve sparse migration-runner/ledger semantics and add runner tests without changing the active manifest.
2. Adapt 028/030/032 against main schema 009/023; reconcile stale calendar test expectations.
3. Fix repository property projection/selection and add explicit reminders-disabled option.
4. Validate fresh-install and 001–025 upgrade paths on disposable PostgreSQL; only then add migrations to the active manifest.
5. Compose `createCrmCalendarEventRepository(pool)` in `first-slice-crm-runtime.mjs` and pass it to `createCrmHttpHandler`.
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

- Calendar repository source exists in main but is not instantiated by `first-slice-crm-runtime.mjs`; there are no calendar routes in `crm-http.mjs`, no BFF allowlist entries and no Local Admin calendar UI. The base event migration is also absent from the active main SQL directory.
- `crm-calendar-event-properties.test.mjs` expects `propertyIds` HTTP/UI markers absent from current source; reconcile before treating it as a valid gate.
- AP-01 migration candidates remain deferred and unregistered in the active manifest. PR #204 is an unmerged candidate that must be reviewed as a complete attachment-first chain.
- Current calendar repository reads nonexistent `key_properties.status`; it must be adapted to canonical 023 fields before runtime wiring.
- Command idempotency migration `074` is not used by current event repository.
- Reminder handler worker registration is unverified.
- No tests, PostgreSQL acceptance or browser acceptance have been run for this plan.

## Immediate implementation slice

Do not use this document to select implementation work. Follow Release Control. No calendar/showing or AP-01 feature work is authorized before Gate 0 exit.


## Current-main reminder and calendar-runtime correction — 2026-12-24

The earlier note that reminder-worker registration is "unverified" is superseded by direct current-main source inspection: `background-worker.mjs` registers `calendar.meeting_reminder.v1` using `createMeetingReminderHandler(pool)`. That is a real source registration, but it does **not** make calendar reminders operational.

- The handler reads `key_calendar_events` and `key_calendar_event_attendees`, then inserts into `key_calendar_reminder_notifications`.
- The required calendar event schema is in deferred candidate migration `035_crm_calendar_events.sql`; the reminder notification table is in deferred candidate migration `036_calendar_reminder_notifications.sql`. Neither is in the active migration manifest 001–025.
- Current `first-slice-crm-runtime.mjs` does not compose the calendar-event repository; current `crm-http.mjs` has no calendar route family. Current Local Admin BFF and app.js contain no calendar or notification route/UI.
- `crm-notification-repository.mjs` is source-present but not composed into the first-slice runtime or mounted as an HTTP route. The inbox/read-receipt path is therefore not a current-main user-facing capability.
- The reminder handler writes only an in-app notification record; it does not send email, push or an external provider message. Worker process deployment and PostgreSQL acceptance remain unverified.

**Correct status:** reminder handler = SOURCE_PRESENT / REGISTERED IN WORKER SOURCE; schema prerequisites = DEFERRED / NOT ACTIVE; calendar producer/runtime/UI = NOT_MOUNTED; inbox/read-receipt API/UI = NOT_MOUNTED; external notification delivery = NOT_IMPLEMENTED / NOT_ACCEPTED. Do not equate handler registration with a valid end-to-end reminder path.

No migration, test, Actions, worker, scheduler, database, browser, provider, email, push or deployment was executed. No source, schema, route, BFF, UI or policy changed. Product remains `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.
