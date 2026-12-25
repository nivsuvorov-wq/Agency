# AP-01 — calendar migration 029 preparation

Date: 2026-12-14
Status: **PREPARED / DEFERRED / NOT REGISTERED**
Parent candidate: PR #187 → PR #201 → PR #202; reconciliation is prepared in PR #204.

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

`sql/deferred/ap01/029_crm_calendar_events.sql` is the canonical calendar migration copied from PR #187's former 028 file, with the migration identity changed to 029. Its schema body retains the composite lead/contact FK to migration 009, event and attendee tables, indexes, and runner-owned transaction semantics.

PR #204 moves the former active calendar file out of `sql/` and makes the 029 deferred artifact the only canonical calendar migration file. It also moves dependent migrations 030, 032, 033 and 035 into the same deferred AP-01 directory. The active manifest remains unchanged at 001–025 until attachment 028 and calendar 029 can be activated together in the approved order.

## Resolved contracts

1. **Runner ledger:** filename numeric prefixes are stored as ledger versions. Gaps are intentional; manifest order controls execution order. PR #200's ordinal-ledger proposal is superseded, and PR #203 aligns PostgreSQL acceptance.
2. **Attachment 028:** PR #202 prepares a canonical migration reconciling donors 034/058/059. Storage and ClamAV remain separate deployment/acceptance gates.
3. **Downstream calendar chain:** 030 depends on 029; 032 depends on 029/030 and catalogue 023; 035 depends on 030/032.
4. **Transaction ownership:** the outer BEGIN/COMMIT wrapper has been removed from deferred migration 035; the migration runner owns each migration transaction.
5. **Signed-contract evidence:** optional signed-contract evidence remains a separate decision. Donors 061 and 071 overlap; do not apply both.

## Not performed

- No active manifest change; manifest remains 001–025.
- No SQL execution, database access, Node tests, Actions or runtime verification.
- No PR merge or activation authorization is implied.
- No deployed database history has been assumed.

## Activation gate

Register canonical 028/029 and the approved dependent sequence only after static review, exact deployed-history preflight, unit tests and disposable PostgreSQL 16 acceptance all pass.
