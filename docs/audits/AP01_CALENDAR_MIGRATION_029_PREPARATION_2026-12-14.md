# AP-01 — calendar migration 029 preparation

Date: 2026-12-14  
Status: **PREPARED / DEFERRED / NOT REGISTERED**  
Parent snapshot: PR #187 head `ffd6ddba44bc1a86e7724fe30b67b6edb17ff4f3`

## Owner decision

The owner approved the attachment-first layout:

- 028 — attachment metadata foundation;
- 029 — CRM calendar events and attendees;
- 030 — showing integrity;
- 031 — deferred no-show recontact task migration;
- 032 — calendar event ↔ property links;
- 033 — calendar command idempotency;
- 034 — intentionally unused; Buyer Matching V2 metadata already exists as active main migration 025;
- 035 — per-property showing feedback.

## Prepared artifact

`sql/deferred/ap01/029_crm_calendar_events.sql` is a canonical candidate copied from PR #187's `028_crm_calendar_events.sql`, with the migration identity/comment changed to 029. Its schema body retains the composite lead/contact FK to migration 009, event and attendee tables, indexes, and runner-owned transaction semantics.

The file is intentionally stored under `sql/deferred/ap01/`. It is not in the active migration directory or manifest. PR #187's original 028 file, manifest, tests and branch remain untouched.

## Blocking integration contracts

1. **Runner contract conflict:** PR #187's current migration-runner/test expectations use numeric filename prefixes as ledger versions (28, 30, 32, 33, 35). PR #200 changes the contract to ordinal manifest positions (26, 27, 28, ...). These cannot be combined unchanged. Resolve the runner/ledger contract first, then update migration-runner tests and PostgreSQL acceptance harness consistently.
2. **028 attachment foundation:** the donor 034 metadata migration does not by itself match the current attachment runtime's `scanning` state. The canonical 028 must reconcile donor 034 with the later scanning-state change (donor 058), actor-FK policy, append-only audit semantics and current repository constraints. Private storage and ClamAV remain external deployment/acceptance gates; SQL does not provision them.
3. **Downstream calendar chain:** 030 adds `event_purpose`, `responsible_agent_id` and `attendance_result`; 032 consumes `event_purpose` and catalogue 023; 035 consumes the 030/032 columns and tables. Keep this order.
4. **Existing 035 transaction wrapper:** PR #187's `035_calendar_event_property_feedback.sql` contains outer `BEGIN/COMMIT`, while the migration runner owns each migration transaction. Remove those wrappers in the canonical rewrite before registration.
5. **Signed-contract evidence:** optional signed-contract evidence is not provided by the attachment metadata migration alone. The lifecycle/attachment alignment donor 071 must be separately reconciled after 027 and 028, without also applying overlapping donor 061.

## Not performed

- No active manifest change; no renumbering of PR #187 files.
- No SQL execution, database access, tests, Actions or runtime changes.
- No PR merge or activation authorization is implied by this preparation.

## Activation gate

Register the canonical 028/029 files only after the append-only runner contract is selected and its ledger semantics, unit fixture and PostgreSQL harness agree. Then update PR #187's 035 dependency comment, migration registration tests, runner tests and acceptance expectations as one coherent stack.
