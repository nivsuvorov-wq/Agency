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

The scanning recovery module also queries `state='scanning'`, returns stale claims to `quarantined`, and appends `scan_rejected` audit records. The canonical schema supports these paths.

## Explicit blockers / not included

1. The attachment migration remains deferred and unregistered. No manifest or active migration changed.
2. PR #200's ordinal ledger contract conflicts with PR #187's filename-prefix numeric expectations. Resolve that contract before registering 028/029 or changing acceptance expectations.
3. Private S3-compatible storage, ClamAV provisioning, bucket policy, secrets, object reconciliation and staging acceptance remain deployment gates. This SQL does not enable uploads.
4. Polymorphic parent integrity is enforced by Event Core authorization, not a database FK. A future normalized parent relation would be a separate schema decision, not added here.
5. No SQL execution, PostgreSQL, Node tests, GitHub Actions, browser or runtime verification was performed.

## Additional test-harness finding

The existing `tests/crm-attachment-scan-gate.test.mjs` reads `../sql/058_crm_attachment_scanning_state.sql`, but the inspected repository tree contains the 058 donor only under `sql/deferred/pr151/`; there is no active/top-level 058 file. The canonical 028 deliberately consolidates that state into `sql/deferred/ap01/028_crm_attachments.sql`. When this candidate is activated, update the source-contract test to read the canonical 028 path (or an explicitly documented fixture), rather than expecting the historical donor path. This is a statically identified test-path mismatch; the test was not executed.

## Activation gate

Before activation, reconcile the runner/ledger semantics; review the canonical migration against the exact deployed schema history; then register 028 and 029 in one ordered manifest change with the updated runner fixture and PostgreSQL acceptance harness. Keep production storage and scanner disabled until the separate security and operational gates pass.
