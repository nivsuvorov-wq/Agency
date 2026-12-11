# KEY OS — PostgreSQL migration and command contract for showings (2026-12-12)

## Status

**DESIGN BASELINE IMPLEMENTED IN BRANCH — NOT APPLIED OR RUNTIME-VERIFIED.** The contract was implemented by migration 054 and the related repository/HTTP changes. The migration has not been applied to any database. See `docs/research/KEY_OS_SHOWING_IMPLEMENTATION_SLICE_2026-12-12.md` for exact implementation scope and deferred items.

## 1. Confirmed current schema

- `key_calendar_events` stores lead/contact, schedule, generic status, creator/updater, version. It has a lead FK and contact FK, but no composite uniqueness tying event ID to its lead/contact pair.
- `key_interactions` requires `contact_id`, allows nullable `lead_id`, has actor, idempotency key, channel, direction, free-text outcome/notes and occurrence timestamp.
- `key_tasks.interaction_id` is unique and FK-restricted; the existing command creates interaction, next task and both audit entries atomically.
- `key_audit_events` is append-only by triggers for UPDATE/DELETE/TRUNCATE. It stores actor, event/entity, before/after JSON, request ID and timestamp. Application audit payloads should remain metadata-only.
- `key_users.role` includes agent, manager, admin, operations; `active` is a separate boolean. A normal FK cannot prove that a referenced user is an active agent.
- Existing calendar repository uses row locks and optimistic event version. Current event update audit records only status/version, so the new contract must expand it to full relevant before/after metadata.
- Existing calendar reminders are enqueued in the same transaction through the current background-job repository.

## 2. Forward migration placement

Next migration number on this branch is **054**. Candidate file name:

`sql/054_crm_showing_integrity.sql`

It must be applied only after 003, 005, 006, 017 and 035. It is a forward-only additive migration; do not rewrite old migrations or alter `main`.

## 3. Proposed calendar event columns

Add to `key_calendar_events`:

| Column | Type | Nullability / default | Purpose |
|---|---|---|---|
| `event_purpose` | text | NOT NULL DEFAULT 'meeting' | `meeting` or `showing` |
| `responsible_agent_id` | uuid | nullable FK `key_users(id)` RESTRICT | Accountable agent for showing |
| `attendance_result` | text | nullable | Actual showing outcome |

Constraints:
- `event_purpose IN ('meeting','showing')`.
- A showing requires non-null `responsible_agent_id`.
- A generic meeting must have null `attendance_result`; do not silently treat ordinary meetings as showings.
- `attendance_result IS NULL OR attendance_result IN ('held','buyer_no_show','other_not_held')`.
- Non-null attendance result requires event `status='completed'`.
- `status='cancelled'` requires null attendance result.
- Unresolved completed showings are valid and visible for follow-up.
- No DB default for attendance result; never infer attendance.
- Add a composite unique constraint on `(id, lead_id, contact_id)` to support an interaction FK that proves same event/lead/contact.

Backfill:
- All existing rows get `event_purpose='meeting'`.
- `responsible_agent_id` and `attendance_result` remain null.
- Do not infer showings from title, description, location, attendees, event status or linked interactions.
- No historical KPI backfill from ambiguous legacy rows.

Agent activity/role validation:
- FK ensures the user exists, but cannot ensure role=agent and active=true.
- Command must validate `key_users.role='agent' AND active=true` when assigning a responsible agent.
- Consider a narrow DB trigger only if the existing user role/active update flows make API-only validation unsafe; do not introduce a general user-role trigger without inspecting those flows.

## 4. Proposed interaction link

Add nullable `calendar_event_id uuid` to `key_interactions`.

Use a composite FK:
- Add `UNIQUE(id, lead_id, contact_id)` on `key_calendar_events` (or equivalent unique constraint).
- Add FK `(calendar_event_id, lead_id, contact_id)` → `key_calendar_events(id, lead_id, contact_id)`, with `ON DELETE RESTRICT`.
- For `calendar_event_id IS NOT NULL`, require `lead_id IS NOT NULL`.
- Partial unique index on `key_interactions(calendar_event_id) WHERE calendar_event_id IS NOT NULL` to allow at most one canonical post-showing reaction interaction per event.
- Add partial index for event-linked interactions as needed; the unique partial index already serves direct event lookup.

This composite FK is intentional: a simple event ID FK would allow an interaction for client A to reference a showing for client B.

The FK does not prove event purpose or held attendance. The existing interaction command must lock the event row and validate:
1. event exists, purpose is showing, status is completed, attendance result is held;
2. event lead/contact equal command lead/contact;
3. actor is active and is the event's frozen accountable agent, or an explicitly authorized manager correction;
4. one linked reaction per event;
5. idempotency key reuse has identical payload including event ID;
6. task, interaction, audit and outbox writes commit or roll back together.

Do not change generic interaction ownership rules when `calendar_event_id` is absent.

## 5. DB constraints vs command-level invariants

### Enforce with PostgreSQL declarative constraints/FKs
- Allowed purpose and attendance values.
- Showing requires responsible agent ID.
- Attendance only on completed event; cancelled event cannot have attendance.
- Interaction event/lead/contact identity consistency.
- One canonical linked interaction per event.
- Referential integrity and delete restriction.

### Enforce in the transactional command/repository
- Agent/manager authorization and active agent role.
- Appointment end-time requirement for completion/attendance.
- Responsible-agent assignment freezes at appointment start.
- Only managers may correct resolved attendance, with non-empty reason.
- Only event-time responsible agent or manager may resolve attendance.
- Linked reaction allowed only after held attendance.
- Interaction/task actor and task assignee rules.
- Idempotency payload equality and audit completeness.
- Calendar reminder updates in the same transaction as schedule/attendee changes.

Do not put `now()`/current-time comparisons into CHECK constraints; PostgreSQL CHECK constraints must be immutable and time-relative checks would become stale. Enforce temporal conditions under row lock using database time in the command.

## 6. Scheduling and attendance state constraints

Keep existing `status` as scheduling state. Do not add a second lifecycle column.

For showing events:
- `scheduled → completed` only after `ends_at` (database time) and by accountable agent or manager.
- `scheduled → cancelled` by accountable agent before start, or manager at any time.
- `cancelled` is terminal; reschedule creates a new event.
- `completed` cannot be reopened or cancelled to rewrite history.
- Attendance may be resolved only when `status='completed'` and `ends_at <= clock_timestamp()`.
- First result: null → held/no-show/other-not-held.
- Same result replay is idempotent.
- Correction of non-null result is manager-only, requires reason, increments version, writes full before/after audit.
- No-show and other-not-held are distinct; cancellation is not a no-show.

For generic meetings, preserve existing behavior in the initial slice; do not silently impose all new showing transitions on old meeting events.

## 7. Event-time accountable agent

Responsible agent may be reassigned only before appointment start. Once `starts_at <= clock_timestamp()`, freeze it. If the appointment must move to another agent/time, cancel the original and create a replacement event.

This means the event's `responsible_agent_id` is the event-time attribution key and does not need a second snapshot column. The append-only audit preserves pre-start assignment history.

The command must lock the event row before checking the start boundary and updating assignment, so reassignment and appointment start cannot race.

## 8. Transaction and lock order

Use one documented lock order for commands that touch lead and event:

1. Idempotency advisory lock (interaction command only).
2. Lead row `FOR UPDATE`.
3. Calendar event row `FOR UPDATE`.
4. Contact row `FOR UPDATE` where required.
5. Write business rows.
6. Write audit rows and workflow outbox occurrence.
7. Enqueue/reschedule reminders where relevant.
8. Commit.

All commands that lock both lead and event must use the same lead→event order. Calendar-only updates may lock event only, but must never acquire lead after event. Audit and outbox must remain in the same transaction. The exact lock order must be reconciled with any existing workflow trigger and lead-assignment code before implementation.

## 9. Audit payload contract

For event create/update/attendance/assignment:
- actor ID, event ID, request ID, event purpose;
- before/after status, responsible agent ID, attendance result;
- schedule timestamps only when changed;
- correction reason for manager attendance correction;
- version before/after.

Never copy client notes, free-text reaction notes, contact PII, financial context or full request body into audit JSON. Existing interaction audit remains metadata-only; it can include event ID but not reaction notes.

Audit row and event/interaction/task state must commit atomically. Do not claim stronger tamper-proof guarantees than current append-only trigger model provides; DB owner/superuser can bypass triggers.

## 10. Migration rollout

1. Migration 054 is authored in the branch; apply only after separate review in an approved non-production environment.
2. Deploy compatible application code only after migration is available; old clients may omit new optional fields, with purpose defaulting to meeting.
3. Enable showing creation only when purpose, accountable agent and new validations are active.
4. Historical events remain generic meetings and are excluded from showing analytics.
5. Begin analytics only after data entry coverage is measured.
6. Inventory association (multiple projects/properties per event) remains a separate future migration and is not included here.

## 11. Explicit non-goals

- No `key_showings` table/repository.
- No duplicate interaction or task aggregate.
- No buyer RSVP field/table.
- No project/property association in this migration.
- No KPI targets, incentives or causal conversion claims.
- No redefinition of legacy `meetings_logged`.
- This document is the design contract, not the implementation record. The DB/repository/HTTP subset is now authored in the branch; UI and analytics remain deferred. See `docs/research/KEY_OS_SHOWING_IMPLEMENTATION_SLICE_2026-12-12.md`.

## 12. Verification limits

Static source inspection only. No tests, GitHub Actions, database connection, migration execution, runtime, deployment or production DB access.
