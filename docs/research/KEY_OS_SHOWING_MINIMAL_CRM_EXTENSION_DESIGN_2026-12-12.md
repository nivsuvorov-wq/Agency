# KEY OS — minimal showing CRM extension contract (2026-12-12)

## Status

**IMPLEMENTATION DESIGN PROPOSAL — NOT OWNER-APPROVED FOR CODE OR MIGRATIONS.** This note translates the showing domain and analytics contracts into the smallest candidate extension of the existing CRM. It is not a request to create a parallel showing subsystem.

## 1. Existing implementation evidence

Static source inspection on the current working branch:

- `sql/035_crm_calendar_events.sql`: calendar event has lead/contact, title, description, time, generic status (`scheduled|completed|cancelled`), location, creator/updater and version. No purpose, accountable agent or actual attendance result.
- `src/crm-calendar-event-repository.mjs`: create derives contact from lead, adds creator and employee attendees, writes audit and reminders. Update uses row lock and optimistic `expectedVersion`, writes audit and reschedules reminders. Agent scope is based on current lead owner, creator or attendee.
- `sql/003_crm_interactions_tasks.sql`: interaction has contact/lead/actor/channel/direction/free-text outcome/notes/occurred_at. Task is linked to interaction and requires assigned_to/due_at.
- `src/crm-repository.mjs`: existing interaction + next-task command writes both records and both audit events in one transaction, with idempotency and lead ownership lock. There is no separate interaction repository file.
- `src/crm-http.mjs` and `src/first-slice-crm-runtime.mjs`: calendar event and CRM command repositories are composed through the existing authenticated HTTP runtime.
- `src/crm-sales-analytics-repository.mjs`: `meetings_logged` counts outbound interactions with channel `meeting`, not calendar showings. KPI plan schema includes this legacy metric.

No runtime/deployed database state was inspected.

## 2. Smallest candidate data contract

### Existing `key_calendar_events` — add only three concepts

1. `event_purpose`: `meeting` or `showing`. Existing rows backfill to `meeting`; do not infer showing from title/location.
2. `responsible_agent_id`: FK to `key_users(id)`, required for showing events and null/optional for generic meetings. This is the accountable agent, distinct from creator and internal attendees.
3. `attendance_result`: nullable until resolved; values `held`, `buyer_no_show`, `other_not_held`. Calendar `status` remains scheduling/admin state (`scheduled|completed|cancelled`).

Do not add a separate showing table or second status machine. Attendance result is independent from event status. Cancelled events cannot receive an attendance result. A calendar event with status completed may remain unresolved until the agent explicitly records attendance; it must not count as held.

Assignment rule:
- At creation, default responsible agent to the lead's current responsible agent.
- Manager may explicitly select another active agent.
- Agent may create only for self / their currently assigned lead.
- Persist the event-time accountable agent; later lead reassignment does not rewrite historical event ownership.
- Creator remains audit provenance and must not be used for performance attribution.
- If a manager changes the accountable agent before the event, record the change in the existing append-only audit. After a resolved result, correction requires manager action with before/after audit; no silent reassignment.

The exact permission matrix must reuse the existing authorization model and be reviewed before implementation. Do not silently broaden agent event visibility.

### Existing `key_interactions` — add one nullable event reference

Add nullable `calendar_event_id` FK to `key_calendar_events(id)`. Keep all existing interaction semantics and task relationship. This allows one post-showing client interaction to reference the appointment and its next task to remain linked through `interaction_id`.

Validation for a linked outcome interaction:
- event exists and belongs to the same `lead_id` and `contact_id`;
- event purpose is `showing`;
- attendance result is `held` before recording client reaction;
- the acting agent is the accountable agent or a manager with correction authority;
- one canonical outcome interaction per event (unique partial index on non-null `calendar_event_id`), unless a later real use case proves multiple outcome interactions are required.
- Existing interaction + next-task + audit writes remain one transaction and retain idempotency. Do not add a second interaction write path.

Use existing `outcome` for a small controlled showing-reaction vocabulary only when the linked event is a showing, e.g. `interested`, `considering`, `not_interested`, `wants_another_showing`. Keep notes optional. Do not introduce a separate feedback table or sentiment score. Existing non-showing interactions keep their current outcome behavior.

## 3. Calendar command behavior

- Creation accepts optional purpose (default `meeting`) and accountable agent; showing requires an accountable active agent.
- Existing create idempotency/audit/reminder transaction stays intact.
- Update retains optimistic version fencing. Changes to purpose/agent/attendance must be included in the before/after audit payload, not just version/status.
- Attendance is recorded through the existing event update command with explicit result and expectedVersion; validate allowed transition and actor. No attendance inferred from elapsed time, employee RSVP, generic interaction or `completed`.
- Cancellation is mutually exclusive with attendance result. Reschedule means cancel original and create new event; history preserved.
- Client reaction and next task are recorded through existing interaction + task command with optional `calendarEventId`, not a new showing-result command.

## 4. Inventory association remains a separate bounded slice

Do not combine catalog multi-select and inventory association into this first implementation slice. The previously documented typed event-to-inventory association remains a separate dependency. It can follow after the core attendance/result chain is stable. This prevents a single change from mixing assignment, event outcomes, catalog relations and analytics.

## 5. First useful reports enabled by this slice

After these fields are implemented and historical coverage is explicitly disclosed:
- scheduled showing count by event date;
- held / buyer no-show / other-not-held / cancelled / unresolved counts;
- held showings by accountable agent at event time;
- linked post-showing reaction distribution;
- held events with linked next-task coverage;
- unresolved past appointments.

Do not yet claim qualification-to-showing time or showing-to-booking conversion. These require reliable qualification timestamp and cohort policy. Do not claim inventory effectiveness until event-to-inventory association exists. Do not silently replace `meetings_logged` in old KPI plans; introduce any new KPI key through separately reviewed plan-versioning policy.

## 6. Implementation order and gates

1. Owner approves this bounded contract and permission matrix.
2. Migration adds purpose, accountable agent and attendance result to existing calendar events; adds nullable event FK to interactions, checks/indexes, and safe legacy defaults.
3. Extend existing calendar repository/HTTP command with purpose, agent and attendance result; preserve transaction, reminders, optimistic version and audit semantics.
4. Extend existing CRM interaction+task command with optional event reference and showing-specific validation; preserve idempotency and atomic writes.
5. Add minimal calendar UI controls: purpose, accountable agent, explicit attendance result; add linked outcome entry using existing interaction/task form.
6. Extend manager analytics only after data writes are in place; report historical coverage and unresolved rows.
7. Inventory association and project/property analytics remain a separate later slice.

## 7. Explicit non-goals

- No `key_showings` aggregate or separate showing repository.
- No second calendar, new task system or new interaction system.
- No new qualification/financial-qualification stage and no standalone КЭВ stage.
- No buyer RSVP subsystem until a real client confirmation channel exists.
- No AI sentiment, purchase-probability score, causal attribution or compensation KPI.
- No reinterpretation of legacy `meetings_logged`.
- No migration, API/UI code or KPI target is approved by this design note.

## 8. Verification limits

Static source inspection only. No tests, GitHub Actions, runtime, database migration, production DB, deployment or provider calls were performed.
