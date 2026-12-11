# KEY OS — Showing implementation slice (2026-12-12)

## Status

**CODE WRITTEN ON PR #151 / NOT RUNTIME-VERIFIED / MIGRATION NOT APPLIED.**

This slice implements the previously approved minimal showing model on top of existing calendar events and interactions. It does not create a `key_showings` aggregate, a second task system, or a second interaction system.

## 1. Files changed

- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/054_crm_showing_integrity.sql`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-calendar-event-repository.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-repository.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-http.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/authz.mjs`

## 2. Database migration 054

- Existing events default to `event_purpose='meeting'`; no historical showing is inferred.
- Adds `responsible_agent_id` and nullable `attendance_result`.
- Checks purpose, responsible-agent presence for showings, no accountable agent on generic meetings, allowed attendance vocabulary, attendance only on completed showings, and no attendance on cancelled events.
- Adds composite event identity uniqueness `(id, lead_id, contact_id)`.
- Adds nullable `key_interactions.calendar_event_id` with composite FK to event/lead/contact identity and a check requiring lead ID when linked.
- Adds partial unique index for one canonical linked interaction per event.
- Adds queue indexes for accountable-agent calendar and completed showings awaiting outcome.
- The migration is additive and idempotent by named constraint checks; it has not been applied to any database.

## 3. Calendar repository and HTTP

- Event creation accepts `eventPurpose` and `responsibleAgentId`; default remains generic meeting.
- Agent-created showings assign the agent as responsible. Manager-created showings select an active agent or default to the active agent currently assigned to the lead.
- The responsible agent is also added as an internal attendee, so existing reminder/RSVP mechanisms include them.
- Manager calendar listing is agency-wide; optional agent filter uses accountable agent for showings and existing creator/attendee semantics for generic meetings.
- Agent visibility includes current owned leads, event-time responsible-agent events, and internal attendee events.
- Showing event edit authority belongs to the event-time responsible agent while scheduled; manager can assign/reassign only before appointment start.
- Responsible-agent assignment and schedule/details freeze at appointment start. Rescheduling remains cancel + replacement event.
- Showing completion is allowed only after `ends_at`; cancelled/completed showings are terminal.
- Attendance is recorded through `POST /api/crm/calendar/events/:id/attendance` with `expectedVersion`, `attendanceResult`, `requestId`. Allowed values: `held`, `buyer_no_show`, `other_not_held`.
- First attendance result can be recorded by responsible agent or manager. A changed result requires manager role and a non-empty correction reason. Same-result replay returns duplicate without incrementing version, after authorization.
- Attendance correction writes append-only before/after audit and increments version.
- Existing generic meeting behavior is preserved separately from showing transitions.

## 4. Post-showing reaction and follow-up

- Existing `POST /api/crm/leads/:leadId/interactions` accepts optional `calendarEventId`.
- When linked, the command locks lead then event, verifies same lead/contact, completed + held showing, event-time responsible agent, active agent role and ended appointment window.
- Reaction uses the existing interaction `outcome` field with controlled values: `interested`, `considering`, `not_interested`, `wants_another_showing`.
- Existing interaction + next task + audit + workflow outbox transaction is reused.
- No event-linked interaction means existing lead-owner permission behavior remains unchanged.
- Partial unique index prevents more than one canonical linked reaction per event; duplicate reaction conflict has a dedicated 409 response.
- Manager on-behalf reaction entry/correction is not implemented in this slice.

## 5. Named actions

Added to `KEY_OS_FIRST_SLICE_ACTION_POLICY`:
- `calendar.event.create`
- `calendar.event.update`
- `calendar.event.assign`
- `calendar.event.complete`
- `calendar.event.cancel`
- `calendar.event.attendance.record`
- `calendar.event.attendance.correct`

The HTTP layer checks named actions; repositories independently enforce row-level and temporal invariants.

## 6. Deliberately deferred

- Buyer-facing confirmation / buyer RSVP.
- Typed multiple-project/property association for one appointment.
- Showing analytics and cohort conversion reports.
- UI changes and operational dashboard.
- Manager on-behalf reaction recording with separate explicit audit command.
- KPI targets and incentive linkage.
- Reinterpretation of legacy `meetings_logged`.

## 7. Verification status

- Static source review only.
- No unit/integration tests were run or changed in this slice.
- GitHub Actions were not started.
- No database connection, migration execution, runtime verification, deployment, or production access occurred.
- Code is not considered operational until migration and compatible application code are deployed in the approved order and runtime checks are later authorized.
