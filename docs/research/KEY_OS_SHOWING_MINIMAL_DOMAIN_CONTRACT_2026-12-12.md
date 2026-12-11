# KEY OS — minimal showing domain contract (2026-12-12)

## Status

**DOMAIN DESIGN PROPOSAL — NOT OWNER-APPROVED FOR IMPLEMENTATION.** This document resolves the design questions raised by the read-only showing audit. It does not authorize schema, API, UI, analytics or workflow changes.

## 1. Product decision

A showing is a scheduled client appointment represented by the existing `key_calendar_events` record. It is not a new top-level aggregate, calendar or funnel stage entity.

One calendar event represents one client appointment, even when the agent presents several residential projects or apartments during that appointment. The appointment is counted once for showing volume and conversion. The presented inventory is recorded as a collection of references attached to that event.

A single event can therefore cover:
- one or more `key_projects` (residential complexes);
- one or more `key_properties` (specific apartments/units).

A property already has a canonical `project_id`; the project should be derived from the property when rendering/reporting, not duplicated as a second target. A project-only target is valid when the client visits a ЖК without a specific unit. Do not create one calendar event per apartment.

## 2. Why not reuse generic record relations as-is

The generic `key_record_relations` table supports many-to-many links, but the current `record-relation-repository.mjs` object registry does not include `calendar_events`, `projects` or `properties`. The table stores UUIDs without target-specific foreign keys; extending it requires object visibility, projections, relation metadata, API and UI support.

For this bounded use case, prefer a narrowly typed association table between calendar events and inventory targets over broadening the generic relation subsystem. This is a relationship, not a new showing aggregate.

Candidate shape (not an approved migration):
- `key_calendar_event_inventory_items`
- `event_id` FK → `key_calendar_events(id)`
- `project_id` FK → `key_projects(id)`, required
- `property_id` nullable, with composite FK `(property_id, project_id)` → `key_properties(id, project_id)`
- `position` for the agent's presentation order
- unique/partial constraints preventing duplicate project-only and property rows for the same event.

A row with `property_id IS NULL` means a project-level visit. A row with `property_id IS NOT NULL` means a specific unit in that project. The composite FK prevents attaching a property to the wrong project. Do not persist both a project-only row and property rows for the same project unless a distinct project-level visit is intentionally recorded; UI should avoid redundant display.

## 3. Appointment lifecycle vs actual result

Keep calendar scheduling state separate from the fact that the client attended:
- `scheduled`: appointment is planned and may be changed;
- `cancelled`: appointment was cancelled; cancellation reason should be captured in audit/interaction context;
- existing `completed`: calendar item is administratively completed, but **does not by itself prove the client attended**.

Candidate additional attendance result on the existing event (or an equivalent immutable result record) is nullable until the appointment is resolved:
- `held`: client-facing showing actually took place;
- `buyer_no_show`: client did not attend;
- `agent_unavailable` / `other_not_held`: appointment did not take place for another reason.

Do not infer `held` from elapsed time, calendar `completed`, employee attendee acceptance or a generic meeting interaction. Do not count cancellations as no-shows. Rescheduling should retain the original cancelled event and create a new scheduled event; do not overwrite history. A future explicit reschedule link is optional and should be added only if operational reporting needs it.

Permission proposal: the responsible agent or manager may record the actual attendance result after the appointment window; every change must use existing version fencing and append-only audit. Manager correction should not erase the prior value.

## 4. Client confirmation and employee participation

`key_calendar_event_attendees` remains the internal employee participation list. Its accepted/declined response is not a buyer RSVP.

For the first release, buyer confirmation can be captured through the existing interaction history (call/message outcome) and/or a small event-level confirmation value only if a real client-facing confirmation workflow is added. Do not add a separate buyer-attendee subsystem merely to store a checkbox. The UI must label employee responses as staff participation.

## 5. Result, feedback and next action

Reuse the existing `key_interactions` record for the post-showing conversation/result and `key_tasks` for the agreed follow-up. The current gap is that an interaction has no direct `calendar_event_id` link.

Candidate minimum extension:
- nullable `calendar_event_id` FK on `key_interactions`;
- add the link only for the interaction that records the outcome of that appointment;
- keep interaction history append-only in its existing model;
- keep `outcome` as a controlled outcome code only if the product defines a small stable vocabulary; otherwise retain free-text notes and defer enum design;
- next task continues to use the existing task model and is linked through the interaction as today.

Minimum useful post-showing capture:
1. actual attendance result (held / buyer no-show / other not held);
2. overall client reaction (interested / considering / not interested / needs another showing), with optional short factual note;
3. agreed next action and due date, using the existing task;
4. selected inventory references already attached to the event.

Avoid scoring sentiment, purchase probability or agent quality from free text. Do not make a long mandatory questionnaire; require only the actual result and next step when a showing is marked held.

## 6. Booking and conversion

Booking remains a separate commercial milestone and is not the same as a showing result. Existing `key_deals` references `project_id` and `property_id`; preserve that canonical booking path. A showing can cover several candidate properties, but a booking points to the one selected property (and its project). Do not automatically create a booking or mark the lead won from a positive showing result. `won` remains reserved for a verified signed contract under the existing owner decision.

Showing-to-booking conversion must be cohort-based and attribution-window-defined. Do not claim that a booking was caused by the latest showing merely because it followed it chronologically. A later analytics design should specify whether attribution is first, last, or explicitly agent-confirmed.

## 7. Initial metrics (definitions before implementation)

- Scheduled showings: distinct calendar events with showing purpose and status scheduled in the period.
- Held showings: distinct events with explicit attendance result `held`, not completed calendar events.
- Buyer no-show rate: explicit `buyer_no_show` / resolved appointments; exclude cancellations and unresolved appointments from denominator.
- Showings per lead: count distinct held showing events per lead.
- Qualification-to-first-held-showing time: elapsed time between qualification timestamp and first explicit held event.
- Held-showing-to-booking conversion: cohort of leads with at least one held showing, measured over a documented attribution window; booking is based on canonical `key_deals`.
- Next-step coverage: held events with an agreed follow-up task / held events.

Do not set agent KPI targets until sample volume, inventory availability, lead source, project and cohort context are available.

## 8. Proposed implementation order after owner approval

1. Confirm the domain contract and exact outcome vocabulary.
2. Add the typed event-to-inventory association table with FKs and repository-level visibility checks.
3. Add the smallest explicit attendance result while preserving calendar status semantics and version/audit controls.
4. Add nullable event link to interaction; reuse task follow-up.
5. Extend calendar detail UI to select multiple projects/properties and capture a short result.
6. Build read-model analytics from explicit held events and canonical bookings.
7. Only then add automation/reminders beyond existing calendar reminders.

No new `key_showings` table, no second calendar, no separate finance qualification, no standalone КЭВ stage, and no new task system.

## 9. Evidence and limits

Static source files inspected:
- `sql/003_crm_interactions_tasks.sql`
- `sql/023_real_estate_catalog.sql`
- `sql/023_record_relations.sql`
- `sql/025_canonical_booking_inventory.sql`
- `sql/035_crm_calendar_events.sql`
- `sql/036_calendar_reminder_notifications.sql`
- `src/crm-calendar-event-repository.mjs`
- `src/crm-calendar-repository.mjs`
- `src/meeting-reminder-handler.mjs`
- `src/real-estate-catalog-repository.mjs`
- `src/record-relation-repository.mjs`

This is static code inspection only. No tests, GitHub Actions, runtime, production DB, deployment or external provider calls were performed.


## 10. Management analytics companion

The reporting semantics, three dashboard layers, current attribution gaps, cohort policy and KPI safeguards are specified in `docs/research/KEY_OS_SHOWING_MANAGEMENT_ANALYTICS_CONTRACT_2026-12-12.md`. The two documents are complementary: this contract defines the showing operational data model; the companion defines what management may safely conclude from that data. Analytics implementation and KPI targets remain unapproved.
