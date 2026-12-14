# Calendar / Showing migrations 028–032 — static review

Date: 2026-12-14  
Branch: `feat/calendar-showing-migrations-028-032`  
Dependency: PR #180 (`fix/sparse-migration-version-ledger`)

## Scope

Prepare canonical SQL migrations for the existing calendar/showing repositories without activating them in the production migration allowlist and without wiring the calendar into the application runtime.

- `028_crm_calendar_events.sql`: calendar events and attendees.
- `030_crm_showing_integrity.sql`: meeting/showing purpose, responsible agent, attendance outcome, and interaction-to-event integrity.
- `032_calendar_event_properties.sql`: many-to-many links from one showing to canonical catalogue properties.
- `033_calendar_event_command_idempotency.sql`: immutable actor-scoped replay ledger for create/update/attendance/response commands.

These files are adapted from the Phase 2 donor migrations 035, 054 and 057. They are rewritten for the current main schema and the canonical migration runner's transaction ownership.

## Canonical dependency decisions

1. Migration 028 uses the composite foreign key `(lead_id, contact_id) -> key_leads(lead_id, contact_id)`. The referenced unique key is established by migration 009. This prevents a calendar event from combining a lead with a different contact.
2. Migration 030 adds the unique event key `(id, lead_id, contact_id)` and the matching composite foreign key from `key_interactions(calendar_event_id, lead_id, contact_id)`. A showing reaction therefore cannot be attached to a different lead/contact.
3. Migration 032 depends on calendar/showing migrations 028 and 030 and catalogue migration 023. It links canonical `key_properties`; it does not create a second property or showing aggregate.
4. Existing events default to `event_purpose='meeting'`. No historical showing purpose, responsible agent or attendance is inferred.
5. The canonical catalogue migration 023 defines `key_properties.external_availability`, not `key_properties.status`. Calendar, timeline, showing-feedback and Buyer Matching property projections/filters now use `external_availability` (with the existing response aliases retained where needed).

## Repository changes

- `createCrmCalendarEventRepository(pool, { scheduleReminders = false })` now disables reminder enqueue by default.
- All four state-changing repository commands require a bounded `requestId`. An actor/request advisory transaction lock serializes retries; the SHA-256 payload hash rejects changed-payload reuse; the original JSON result is stored in the same transaction as the event mutation and audit.
- Replayed attendee responses are resolved before checking current attendee membership, so an exact retry still returns the original result if a later event update removed that attendee. The actor identity and request key remain part of the replay lookup. Reminder delivery is not part of this MVP acceptance.
- Calendar property projections now read `external_availability`; the previous `p.status` references did not match canonical migration 023.
- Buyer Matching's inventory availability checks and property projection were corrected to use `external_availability` as well. This fixes a schema mismatch in source that would otherwise make those SQL paths fail against the canonical catalogue.
- Showing-feedback and timeline property projections were aligned to the same canonical field.
- Static source-contract tests were updated to assert the current migration/repository contract; stale assertions for calendar HTTP endpoints and UI controls were removed because those layers are not implemented yet.
- Added `calendar-event-idempotency-postgres-assertions.mjs` and wired it into the disposable PostgreSQL acceptance harness. It covers concurrent create/update/attendance/response retries, changed-payload conflicts, actor isolation, immutable replay rows, and rollback atomicity. This is a prepared test harness, not a passing test result.
- Showing property links now validate and lock the canonical inventory rows: property availability must be `available`, project status `active` or `completed`, and developer status `active`.

## Deliberately not activated

The active `migrations.manifest.json` remains unchanged and ends at 025. Migrations 028/030/032/033 are not yet in the manifest and have not been applied to any database.

PR #180 supplies sparse migration-ledger semantics for these reserved IDs, but PR #180 remains a separate draft dependency and its Node tests have not run. This branch is stacked on that PR.

## Remaining acceptance blockers

- Run Node unit/source tests after GitHub Actions capacity is restored.
- Run the new calendar replay acceptance helper and apply 001–025 then 028/030/032/033 to a disposable PostgreSQL 16 database; verify constraints, indexes, migration ledger versions 28/30/32/33, rollback on failure, and idempotent runner behavior.
- Add focused PostgreSQL repository scenarios for assigned-agent/manager scope, create/update, property links, held-showing attendance and interaction identity. The replay/idempotency scenario is now prepared but unexecuted.
- Reconcile the legacy reminder acceptance helper. It still references donor migration filenames and reminder migration 036. Reminders remain disabled by default until 036, worker registration and delivery are separately accepted.
- Only after schema and repository acceptance, mount the existing calendar repositories through runtime → HTTP → Local Admin BFF → UI and run browser acceptance.

## Verification boundary

Static GitHub source re-fetch and source assertions only. No Node tests, PostgreSQL, browser, CI workflow, migration execution, production database or production service was used. This branch is **prepared source**, not an operational calendar and not production-ready.
