# AP-01 — calendar/showing migration chain: static preparation review

Date: 2026-12-14
Status: **DEFERRED / NOT REGISTERED / RUNTIME UNVERIFIED**
Candidate branch: `fix/ap01-defer-calendar-chain-until-028-029-ready-2026-12-14`

## Canonical owner-approved numbering

- 028 — attachment metadata and lifecycle (PR #202).
- 029 — CRM calendar events and attendees (PR #201).
- 030 — showing purpose, responsible agent and attendance integrity.
- 031 — no-show recontact task; intentionally deferred.
- 032 — calendar event ↔ canonical property links.
- 033 — calendar command idempotency.
- 034 — intentionally unused; Buyer Matching V2 metadata already exists as active main migration 025.
- 035 — per-property showing feedback.

## Reconciled file layout

All AP-01 migrations remain under `server/sql/deferred/ap01/`. The prior PR #187 calendar migration named 028 was moved to the canonical deferred 029 path. Its dependent migrations 030, 032, 033 and 035 were moved out of the active SQL directory as well. Attachment migration 028 remains deferred in PR #202.

The active `migrations.manifest.json` therefore remains exactly 001–025. This is intentional: registering 029 or any dependent migration before attachment migration 028 would make a later append-only insertion of 028 impossible. No AP-01 migration is active or applied.

## Dependency order

- 029 requires the existing lead/contact composite key from 009.
- 030 extends 029 calendar events and adds showing identity/attendance integrity.
- 032 depends on 029, 030 and catalogue migration 023.
- 033 depends on the calendar event table from 029.
- 035 depends on 030 and 032.
- 031 remains out of scope; no-show follow-up must not be inferred from held-showing feedback.

## Runner and test contract

The ledger version is the numeric filename prefix, not manifest ordinal position. Sparse IDs are allowed, but the manifest remains strictly increasing. The 001–025 prefix is immutable. PR #200's ordinal-ledger implementation is superseded; PR #203 aligns PostgreSQL acceptance with filename-derived versions.

The migration-runner fixture covers a future append sequence 028/029/030/032/033/035. This fixture is not an instruction to activate those migrations now. Source-contract tests read the deferred AP-01 paths and explicitly assert that the active manifest ends at 025.

## Acceptance gates

1. Review attachment 028 against the current runtime, including scanning and manager-review columns; resolve the known attachment test-path mismatch.
2. Review calendar 029 and dependent 030/032/033/035 against the exact current schema and source.
3. Confirm migration checksums and actual deployed database history before any activation; that history is currently unknown.
4. Run Node tests and PostgreSQL 16 acceptance on a disposable database only.
5. Register the complete approved sequence in one manifest change, only after all preceding gates pass.

## Verification boundary

Static GitHub source inspection and edits only. No Node tests, PostgreSQL, browser, CI/Actions, migration execution, shared/production database or runtime verification was performed. The branch is prepared source, not an operational or production-ready calendar.
