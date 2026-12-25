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


## Follow-up access-control and lifecycle trace — 2026-12-14

Reviewed the attachment repository, its tests, deal lifecycle evidence checks, storage adapter, current CRM HTTP handler and runtime composition against the owner-approved FIELD-02/FIELD-03 policies.

### Access policy reconciled in this PR

- Current lead owner: may list and manage attachments on assigned leads, contacts and deals, subject to the existing repository scope.
- Immutable former booking agent: may list and download attachments belonging to that specific deal; may not upload, complete, review or delete them. This does not grant access to the originating lead/contact.
- Manager: agency-wide attachment access; manager-only review and property attachment writes.
- Property attachments: agent read requires a linked booked deal on a currently assigned lead, or a linked scheduled/completed showing where the agent is the current lead owner, responsible agent or attendee. Catalogue visibility alone is insufficient.
- Agent list projection excludes reviewer identity/time, uploader identity and verification timestamp; actionable review status/note remain visible. Manager projection retains internal metadata.

The attachment repository and its tests previously diverged from the approved policy: deal reads checked only current lead assignment; property reads checked only property existence; and agent list queries selected manager-only metadata. The repository now applies the approved read predicates and role-specific projection. The contradictory reassignment test was narrowed to an unrelated former agent who is neither current owner nor immutable booking agent; the separate former-booking-agent read-only test remains authoritative.

### Signed-contract protection trace

- contract_signed requires a manager-authorized lifecycle transition and a valid signedAt; an attachment is optional.
- If evidence is supplied, the lifecycle repository requires that it is attached to the same deal, is available, has a clean scan verdict, SHA-256 and scan timestamp.
- Attachment deletion checks the lifecycle evidence reference and rejects deletion of a referenced signed-contract file. The deferred retention/FK migrations provide the corresponding database-level guard when activated.
- Manager document review is not a legal approval and is not a prerequisite for the signed milestone.
- A previously issued download URL cannot be revoked by a later tombstone; the residual exposure is bounded by the signed URL TTL (default 120 seconds; adapter maximum 300 seconds).

### Remaining findings — not silently changed

1. ATT-AUTH-RACE-01 / P1 — parent reassignment vs signed URL issuance. createDownload() locks the attachment row, but authorizeParent() does not lock the lead/deal assignment rows. Under READ COMMITTED, a reassignment can commit after the scope SELECT and before signed URL issuance. A consistent parent-before-attachment lock order is needed across download, delete, upload completion and signed-evidence confirmation; do not patch this with an attachment-only lock because lifecycle confirmation already locks deal/lead before evidence and an inverted order can deadlock.
2. ATT-CLEANUP-01 / P1 operational — physical object cleanup is best-effort. Delete commits a deleted tombstone before calling storage. On storage failure, API returns storageCleanupPending; list/download remain blocked, but no production-backed reconciliation worker or alerting was found in this slice. The private object can remain orphaned until cleanup is implemented.
3. ATT-DELETE-POLICY-01 / owner decision — non-uploader deletion. Any agent with current write scope can request deletion of an attachment uploaded by another employee. The owner-approved policy record still marks uploader-only vs parent-scope deletion as unresolved; behavior was not changed.
4. ATT-ROUTE-WIRING-01 / P0 acceptance — no active HTTP exposure. The inspected crm-http.mjs contains no attachment or deal-lifecycle routes and accepts no attachment/lifecycle repository dependency; first-slice-crm-runtime.mjs does not compose these repositories. The active server composition remains separately gated/unmounted. Repository code is not evidence of a live API.
5. ATT-UPLOAD-CAPABILITY-01 / residual — reassignment cannot revoke an issued PUT URL. A short-lived quarantine upload capability remains usable until expiry. Completion rechecks current parent write scope and only clean promoted objects become downloadable; nevertheless, the old capability can still write a private quarantine object during its TTL.

### Verification boundary

Static source and test-contract review only. The updated repository/test files were committed to the PR branch, but Node tests, PostgreSQL, route/BFF integration, concurrency tests, browser acceptance and GitHub Actions were not run. No SQL was activated and no database was accessed.


Additional reassignment reconciliation: the deal lifecycle repository previously denied the immutable former booking agent access to lifecycle history even though the approved FIELD-03 policy grants read-only history access. Its read scope now includes booking_agent_id; both transition paths explicitly request write scope and continue to deny the former agent. A regression test covers history read and transition denial. The deal-document register already follows the same current-owner/former-booking-agent read split.


## Parent-first authorization lock ordering — ATT-AUTH-RACE-01 follow-up

Implemented a consistent row-lock order for attachment operations that depend on mutable parent authorization:

1. Read the attachment's parent reference without locking the attachment row.
2. Lock the authorization source first. For a deal this is `key_deals` and its owning `key_leads` row using `FOR SHARE OF d,l`; for lead/contact and agent property scopes, lock the relevant lead/deal/showing rows before touching the attachment.
3. Re-run authorization under the parent lock.
4. Lock/re-read the attachment row (`FOR SHARE` for download, `FOR UPDATE` for deletion and upload claim), verify its parent reference did not change, and then check state / issue the signed URL / mutate state.
5. Keep the transaction open until the signed download URL and audit event are committed.

Applied to attachment list, upload-intent creation, upload completion claim, download authorization and deletion. Deal lifecycle confirmation already locks deal + lead with `FOR UPDATE OF d,l` before locking its evidence attachment; this is now the same parent-before-attachment order. The deal-document register already uses deal + lead before document-item locking.

This prevents reassignment from committing between an agent's authorization check and the protected attachment operation. If the reassignment obtains the lead update lock first, the attachment operation waits and then evaluates the new owner. If the attachment operation obtains `FOR SHARE` first, reassignment waits until that operation commits. Attachment parent references are revalidated after the locks are acquired.

Added source-contract tests for parent-before-attachment order in list, download, delete and upload completion, plus fixture support for the new query sequence.

### Remaining boundaries

- A signed URL issued before a later reassignment or deletion remains valid until its short TTL expires; this is not revocable with the current storage adapter.
- Upload PUT URLs already issued cannot be revoked on reassignment; completion still rechecks authorization and objects remain private until scanning.
- The locking behavior is source-reviewed only; real PostgreSQL concurrency/deadlock acceptance remains pending. No test command or Actions workflow was run.


## PostgreSQL concurrency acceptance prepared

Added `tests/attachment-concurrency-postgres-assertions.mjs` and wired it into the existing disposable PostgreSQL 16 acceptance harness. The scenarios use the actual lead-assignment, attachment and deal-lifecycle repositories; database triggers/advisory locks create deterministic overlap windows rather than relying on timing-only races.

Acceptance cases:
1. Reassignment owns the lead row first; a download started by the previous responsible agent waits, rechecks authorization after commit, receives 404, and never requests a signed URL.
2. Reassignment owns the lead row first; a delete started by the previous responsible agent waits, is denied after commit, and neither tombstones the attachment nor calls object-storage deletion.
3. Reassignment owns the lead row first; manager `contract_signed` confirmation waits for the same deal/lead locks, then commits the lifecycle event with the clean evidence attachment.
4. Manager contract confirmation owns the deal/lead locks first; a concurrent delete waits, then is rejected because the attachment is now retained signed-contract evidence.

The PostgreSQL acceptance harness now applies the deferred booking-inventory, lifecycle, AP-01 attachment/calendar and signed-evidence migrations only inside its freshly created disposable schema, then drops that schema during cleanup. This does not register or activate any migration in `migrations.manifest.json`; production migration state remains 001–025. The harness refuses to connect unless an explicit disposable test URL and destructive-test consent are provided.

Execution status: NOT_RUN. GitHub Actions were not manually launched. These scenarios are prepared as executable acceptance coverage, not claimed as passed.


Latest preparation note: static review confirmed the acceptance harness invokes the race suite after the existing Event Core/Finance/HTTP assertions, uses the actual assignment command as the competing transaction, and leaves the active manifest at exactly 001–025. The manifest is present in PR #204's diff because this PR restores that canonical list relative to its stacked base; no deferred 026/028/029/030/032/033/035/071/072/073 migration is registered.

For head `840f6d4e7227604c836ef3f40ae10ad8a1a11ce3`, GitHub automatically created pull-request workflows `49305398112` and `49305398162`. All 16 jobs show `runner_id=0` and zero steps, so none of the unit or PostgreSQL tests executed. These are runner-allocation failures, not code test outcomes. Subsequent source-only commits were not manually dispatched to Actions.


Latest branch verification (`13759e1d123d3a3a1b317edfcae7b6f0a6f2904b`):
- `migrations.manifest.json` contains exactly 25 entries and ends at `025_buyer_matching_v2_requirement_metadata.sql`; no deferred migration is registered.
- The new acceptance suite contains all four race outcomes and uses the actual `createLeadAssignmentRepository.assignLead()` command for the competing reassignment.
- The race suite runs last in the fresh-schema acceptance sequence, after the pre-existing Event Core, Finance, Calendar and HTTP assertions.
- Latest automatic workflows `49305701393` (15 jobs) and `49305701511` (1 job) again failed before runner allocation: every job has `runner_id=0` and `steps=0`. No tests executed. Neither workflow was manually dispatched.
