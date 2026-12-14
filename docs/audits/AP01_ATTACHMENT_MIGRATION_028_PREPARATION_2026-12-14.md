# AP-01 — canonical attachment migration 028 preparation

Date: 2026-12-14  
Status: **PREPARED / DEFERRED / NOT REGISTERED**  
Parent: PR #201 branch `prep/ap01-calendar-migration-029-2026-12-14`  
Base snapshot: PR #187 head `ffd6ddba44bc1a86e7724fe30b67b6edb17ff4f3`

## Owner decision

The owner approved attachment-first numbering:

- 028 — canonical attachment metadata and lifecycle;
- 029 — CRM calendar events and attendees;
- 030 — showing integrity;
- 031 — deferred no-show recontact task migration;
- 032 — calendar event ↔ property links;
- 033 — calendar command idempotency;
- 034 — intentionally unused; Buyer Matching V2 metadata is already active in main migration 025;
- 035 — per-property showing feedback.

## Donor reconciliation

The canonical candidate `sql/deferred/ap01/028_crm_attachments.sql` consolidates three donor migrations without applying their obsolete historical IDs:

| Donor | Source blob | Adopted contract |
|---|---|---|
| `034_crm_attachments.sql` | `f11f66be91628d5506c7f4c7d642a583cf5db617` | Attachment metadata, private storage key, upload idempotency, scan evidence, audit |
| `058_crm_attachment_scanning_state.sql` | `287d2e8231ce4877b365f0e0f25181aff5ce421b` | Explicit `scanning` state and stale-scan index |
| `059_crm_attachment_manager_review.sql` | `6ef17f7c670f3aab84a5a4dea8b877ef6cc185f4` | Optional manager review fields, consistency check, queue index and audit action |

The runtime repository `src/crm-attachment-repository.mjs` reads and writes the review columns, initializes clean attachments into `review_status='pending'`, and records `manager_reviewed`. Therefore omitting donor 059 while retaining the current runtime would leave missing-column failures. The canonical migration includes its schema contract.

## Canonical schema decisions

- Parent types remain `lead`, `contact`, `deal`, `property`; `parent_id` remains polymorphic and is authorized by Event Core on every operation. No false single-table FK is introduced.
- Uploader, audit actor, deletion actor and reviewer reference canonical `key_users(id)` with `ON DELETE RESTRICT`. Migration 013 already uses this canonical user table for session ownership.
- File bytes and signed URLs are not stored in PostgreSQL; only an opaque private storage key and verified metadata are stored.
- State set is unified as `pending`, `quarantined`, `scanning`, `available`, `rejected`, `deleted`.
- `available` requires server-computed SHA-256, byte size, clean scan result and scan timestamp. `deleted` requires an actor-attributed tombstone.
- Audit rows are append-only for UPDATE, DELETE and TRUNCATE.
- Manager review is an optional internal completeness control. It is not malware scanning, legal review, or a prerequisite for the commercial `contract_signed` milestone.
- No outer `BEGIN/COMMIT`; the migration runner owns the transaction.

## Compatibility evidence

Static source inspection confirms the attachment repository:
- queries `review_status`, `reviewed_by`, `reviewed_at`, `review_note`;
- updates state to `scanning`, `quarantined`, `available`, `rejected`, `deleted`;
- records the audit actions included in the canonical check constraint;
- uses `uploaded_by`, `deleted_by`, and actor identity fields;
- requires the scanner, storage adapter and parent authorization to fail closed.

The scanning recovery module also queries `state='scanning'` and returns stale claims to `quarantined`. Runtime and recovery audit actions now distinguish retryable quarantine from a rejected file: retryable scanner/storage failures and stale-scan recovery append `quarantined`; malware/content rejection appends `scan_rejected`.

## Runtime reconciliation findings

A focused source review found two runtime/audit defects and prepared narrow fixes in the PR #204 branch:

1. **Download/delete race:** the original `createDownload()` checked `state='available'` without holding a row lock through signed-URL issuance. Concurrent deletion could commit a tombstone between the check and URL creation. The repository now performs the row read with `FOR SHARE` inside the same transaction, checks parent authorization and availability, creates the short-lived download URL, and appends `download_authorized` before releasing the lock. The existing source-contract test already requires this locking behavior; it had not been satisfied by the original implementation.
2. **Audit action semantics:** retryable failures (scanner outage, invalid scanner response, promotion failure, object-change/integrity failure, stale scan recovery) returned the record to `quarantined` but wrote `scan_rejected`. These paths now write `quarantined` with retryability context. Actual malware/content rejection continues to write `scan_rejected`.

The SQL action constraint already allowed `quarantined`, so no schema change was required for either fix. Existing source/unit tests were updated to assert the quarantine audit action and stale-recovery action. These tests have **not** been executed.

## Remaining runtime and deployment boundaries

- The S3 adapter and ClamAV client are implemented as injectable application components; this does not prove production credentials, bucket policy, server-side encryption, network isolation, daemon health, virus-definition freshness, or CORS are correctly provisioned.
- Stale scan recovery is implemented, but orphaned-object/deletion cleanup still requires a production-backed reconciliation worker and operational alerting.
- Download URLs are short-lived (default 120 seconds; adapter cap 300 seconds). The row lock prevents a new URL from being issued concurrently with deletion, but cannot revoke a URL that was already issued before deletion; expiry remains the residual access window.
- The polymorphic `parent_type/parent_id` pair intentionally has no direct FK to all four parent tables. Event Core authorization remains the integrity boundary and must be covered by integration tests for every parent type and role.
- SQL CHECK/FK/index/trigger behavior, upgrade compatibility, and ledger/checksum behavior still require disposable PostgreSQL 16 acceptance against the exact candidate SHA and actual deployed-history preflight.
## Explicit blockers / not included

1. The attachment migration remains deferred and unregistered. No manifest or active migration changed.
2. The ledger contract is resolved: numeric filename prefixes are stored as versions; PR #203 aligns the PostgreSQL acceptance harness. Keep 028/029 deferred until they can be activated together.
3. Private S3-compatible storage, ClamAV provisioning, bucket policy, secrets, object reconciliation and staging acceptance remain deployment gates. This SQL does not enable uploads.
4. Polymorphic parent integrity is enforced by Event Core authorization, not a database FK. A future normalized parent relation would be a separate schema decision, not added here.
5. No SQL execution, PostgreSQL, Node tests, GitHub Actions, browser or runtime verification was performed.

## Additional test-harness finding

The source-contract test `crm-attachment-scan-gate.test.mjs` now reads the canonical deferred `sql/deferred/ap01/028_crm_attachments.sql` rather than the historical donor path. Static path alignment is prepared; the test has not been executed.

## Activation gate

Before activation, reconcile the runner/ledger semantics; review the canonical migration against the exact deployed schema history; then register 028 and 029 in one ordered manifest change with the updated runner fixture and PostgreSQL acceptance harness. Keep production storage and scanner disabled until the separate security and operational gates pass.
