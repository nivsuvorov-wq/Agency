# Calendar migration static review — 2026-12-14

> **Status update (2026-12-14):** this is a historical static review of main baseline `f725d9b`, before the current calendar implementation PR stack. Follow-up source candidates address several findings: PR #180 prepares sparse migration ledger support; PR #181 prepares migrations 028/030/032, canonical `external_availability` projections and opt-in reminder scheduling disabled by default; PR #182–#184 prepare runtime/HTTP/BFF/UI wiring; PR #186–#187 prepare shortlist/showing handoff and per-property feedback. These PRs remain unmerged and untested in runtime/PostgreSQL/browser. Therefore the findings below remain valid for main until the stack is merged and accepted. No migration is active beyond 025 in main.


## Disposition

**STATIC REVIEW ONLY — SQL implementation and database acceptance remain blocked.**

Reviewed the current main migration manifest, migration runner, canonical base schema, catalogue schema, calendar repository source, and AP-01 donor provenance for the proposed calendar MVP sequence. No SQL, application source, manifest or runtime files were changed. No migration was executed.

## Reviewed source identities

- Main baseline: `f725d9b932b00126ba36fc9d2db1870830186aaf`.
- Active manifest: `apps/event-core/server/sql/migrations.manifest.json`, blob `9656df2ba9514deec38ba4bfa5d6ba17945ec453`.
- Migration runner: `apps/event-core/server/src/migration-runner.mjs`, blob `5047cf5c413094a6c487e6f6573d59c265fee8e5`.
- Base schema 001: blob `6df653ed637988a958fd6bd32c424352bd6d041a`.
- Relational integrity migration 009: blob `9486a7fd132aa46a8444619d1f8a1755661779a8`.
- Background queue migration 021: blob `40c14b10bcf8485a446b4300a7e36cec717b4990`.
- Canonical catalogue migration 023: blob `d85a834704bb060cba9e57fa787198914e629091`.
- Donor calendar base 035 on Phase2 branch: blob `9d44fcc7fa3091643a05eeb85725ce6e0aa27538`.
- Donor showing migration 054 from PR #151: blob `19a9b3c65a323b7cd9d4f287bfbd8fad9073aa13`.
- Donor event-property migration 057 from PR #151: blob `fc2f5b27aa3656a2f8fa735e0f23b23f424f2000`.
- Calendar event repository in main: blob `da144e065b8901577fa36ec0d9f6fece8fc91e9c`.

## Findings — blockers before SQL activation

### 1. Migration runner only accepts a contiguous 001–025 manifest

`validateManifest()` hard-codes the exact 25 filenames and rejects any additional entry. `runMigrations()` assigns ledger versions by array index (`i + 1`) and expects applied versions to be contiguous.

AP-01 reserves canonical slots 028, 030 and 032 for the calendar chain, while 026, 027 and 029 are separate capabilities (deal lifecycle, attachments, workflow outbox). We must not add fake/no-op migrations to fill these gaps or silently renumber the approved registry.

**Required design decision:** update runner/ledger semantics to support a strictly increasing sparse canonical filename sequence while preserving existing ledger versions 1–25, or revise and approve a complete topological migration sequence. Any runner change needs dedicated tests for fresh install, existing 001–025 ledger continuation, gaps, duplicate/out-of-order prefixes, unknown applied versions and checksum mismatch. Do not edit the active manifest until this is resolved.

### 2. Existing calendar repository is incompatible with canonical property schema

Main migration 023 defines `key_properties.external_availability`, `availability_checked_at`, and `key_projects.status`; it does **not** define `key_properties.status`.

Current `crm-calendar-event-repository.mjs`:
- `readEventProperties()` selects `p.status`, which will fail against the canonical 023 schema.
- `syncEventProperties()` checks only that property IDs exist; it does not enforce the accepted project/developer state or availability policy.
- The donor's old `p.status` assumption must not be repaired by adding a misleading property status column.

**Required source adaptation:** project canonical property display fields from `external_availability` and `availability_checked_at`, join project/developer state, and explicitly define the allowed property-selection policy. Keep external stock as an observation, never as an agency reservation state. This is a runtime repository fix, not a calendar migration.

### 3. Base event migration needs main-schema integrity adaptation

Donor 035 has independent foreign keys from event `lead_id` and `contact_id`. Main 009 already creates `key_leads_lead_contact_uq` after its own preflight.

The adapted 028 should preserve the event's canonical lead/contact pair with a composite FK to `key_leads(lead_id, contact_id)`, not merely two unrelated references. Verify the named unique constraint exists before applying 028. Keep the creator/updater user FKs and the donor's duration/title/location checks.

The donor file wraps itself in BEGIN/COMMIT; the canonical runner already owns each migration transaction and strips a matched outer pair, but the canonical adaptation should follow the current main convention (no wrapper) to make transaction ownership unambiguous.

### 4. Showing/property migrations are not standalone

- 030 depends on 028's `key_calendar_events` and main `key_interactions` / `key_users`.
- 030's composite FK from `key_interactions(calendar_event_id, lead_id, contact_id)` depends on the unique key `key_calendar_events(id, lead_id, contact_id)` created in 030 itself.
- 032 depends on 023's `key_properties`, 028's events and 030's `event_purpose`.
- Keep the donor checks: only showings may carry properties; attendance values are constrained and only valid for completed showings; historical meetings remain meetings with NULL attendance.
- Event purpose is not mutable through current repository update payload, which helps preserve the 032 showing-only guard. If event-purpose mutation is later introduced, the DB guard must also prevent changing an event with linked properties back to meeting.

### 5. Reminder enqueue is unconditional in current repository

Repository create/update calls `enqueueMeetingReminders()` unconditionally. Migration 021 supplies queue storage, but not verified worker registration or notification delivery.

Before runtime composition, introduce an explicit option such as `scheduleReminders: false` (default false for MVP) and test that create/update do not enqueue reminder jobs when disabled. Do not add notification migration 036 to the calendar core merely to silence this dependency.

### 6. Environment and runner preconditions are not met

The migration runner requires PostgreSQL 16+, a database explicitly named dev/test/staging, a dedicated migration role distinct from runtime role, and a verified migration ledger/checksum history. No disposable PostgreSQL instance or migration credentials were available in this work session. The container environment previously lacked PostgreSQL client and Docker.

No database has been touched. No applied migration history has been inferred.

## Safe next implementation order

1. Decide and test sparse migration ledger semantics without changing the active manifest.
2. Adapt the donor 035 schema into proposed 028 with the composite lead/contact FK and current main SQL style.
3. Adapt 054 → 030 and 057 → 032; run a full dependency scan.
4. Fix repository property projection/selection against schema 023 and add the explicit reminder option.
5. Add migrations 028/030/032 to the active manifest only after runner tests and disposable PostgreSQL fresh-install/upgrade tests pass.
6. Only then compose runtime → HTTP → BFF → Local Admin UI and run browser acceptance.

## Explicit non-actions

- No migration SQL files were created or activated.
- The active migration manifest and runner were not changed.
- No Node tests, CI jobs, PostgreSQL or browser tests were run.
- No production database, credentials or runtime were accessed.


## Current-main status precedence correction — 2026-12-24 (G155)

The opening paragraph's PR-stack status is historical and must not be used as the current calendar/showing implementation summary. Current main still has no calendar/showing runtime composition, Event Core HTTP routes, Local Admin BFF route or UI workflow. Calendar/showing candidate work remains Draft/blocked and unaccepted; the owner decision in the current Release Control and G148 governs candidate provenance. The active Event Core migration manifest remains 001–025; calendar/showing migrations are deferred and no calendar schema is accepted/applied. Migration 021 job queue presence and the worker's reminder handler do not make reminders operational: calendar producer is not composed, reminder schema is deferred, and no external delivery channel is implemented. No calendar/showing acceptance is claimed. Preserve this document's static SQL findings as historical provenance; do not follow its implementation steps without current Release Control authorization. Repository PUBLIC; product INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No tests, Actions, PostgreSQL, browser, migration or deployment were run.