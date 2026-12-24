# KEY OS — files and attachments architecture contract

**Date:** 2026-12-11  
**Status:** application-side security pipeline is present in PR #151 candidate source; current-main runtime/HTTP/UI integration is not complete. Production storage, scanner provisioning and end-to-end acceptance remain disabled/unverified.  
**Scope:** minimal, secure file retention for agency-owned CRM records where operationally necessary. The agency cooperates with developers whose legal teams own legal preparation, review and registration; KEY OS is not a legal-document management system.

## Product boundary

KEY OS remains the system of record for agency CRM records and operational handoff status. Attachment metadata and authorization belong to the canonical Event Core API and PostgreSQL database. File bytes, when the agency has a real need to retain them, must live in private object storage; never in PostgreSQL rows, browser local storage, public web roots or public buckets. Local Admin remains a UI and loopback BFF only. The developer's legal team remains responsible for legal preparation, document validation and registration; KEY OS records agency-side progress and evidence, not legal approvals.

Twenty is the primary platform/CRM donor. Transfer its provider-neutral storage-driver, validated-path, pending-object, content-sniffing, checksum, promotion and cleanup patterns into KEY OS through compatible implementations and migrations. Do not embed Twenty as a runtime or copy AGPL-covered source into the closed KEY OS codebase.

## Current repository findings

- Migration `034_crm_attachments.sql` defines canonical attachment metadata and an append-only audit ledger; migration `058_crm_attachment_scanning_state.sql` adds the explicit `scanning` state.
- `crm-attachment-repository.mjs` provides parent-scoped list/upload-intent/completion/download/delete commands over the canonical Event Core pool.
- `s3-compatible-attachment-storage.mjs` provides private signed upload/download URLs, HEAD, quarantine-only streaming reads, same-attachment quarantine-to-blob promotion with a source ETag precondition, and delete. It remains disabled by default and is not a selected or production-enabled provider.
- `attachment-content-validator.mjs` detects PDF, PNG, JPEG, UTF-8 text, DOCX and XLSX signatures and requires agreement between actual MIME type, declared MIME type and filename extension. DOCX/XLSX packages are checked for ZIP structure, local/central header consistency, supported compression, encryption, safe paths, duplicate names, CRC/size integrity, required OOXML parts and expansion limits.
- `clamav-scanner.mjs` streams validated bytes to a private clamd endpoint using INSTREAM and independently computes SHA-256. The content-validation hash, scanner hash and byte count must agree before promotion.
- The upload-completion path verifies HEAD size and ETag, checks the GET ETag against HEAD, validates the bytes, scans them, then copies the quarantine object to the final private blob key with `CopySourceIfMatch`. Only after the database commits the clean evidence may the record become `available`.
- Scanner absence, timeout, scanner error, malformed content, ETag mismatch, promotion failure or size/hash mismatch never creates an available attachment. Invalid content is rejected; retryable infrastructure failures remain quarantined.
- The existing background worker recovers abandoned `scanning` rows to retryable `quarantined` state after a configurable timeout. It safely skips when the attachment migration is not installed and never manufactures a clean verdict.
- Deletion commits the metadata tombstone and audit event before attempting object deletion. Deletion is blocked while a scan is active, preventing a race with promotion. Failed object cleanup remains a separate operational reconciliation requirement.
- In the PR #151 candidate branch, the runtime defaults attachment storage to disabled unless the complete private-storage configuration is explicitly enabled. Production S3-compatible storage, clamd service, bucket policy and credentials are not provisioned. Candidate deal-page upload/list/download controls and manager review UI are branch evidence only; current-main UI/runtime integration is not established.

## Canonical data model

The existing migration `034_crm_attachments.sql` defines the canonical attachment metadata record with:

- opaque UUID attachment ID;
- parent resource type and canonical parent ID;
- private storage object key (never a public URL);
- original display filename, normalized for safe display;
- declared/detected media type, byte size and server-computed SHA-256;
- upload state: `pending`, `quarantined`, `scanning`, `available`, `rejected`, `deleted`;
- uploader principal ID and creation timestamp;
- scan result/provider reference and verification/scanning timestamps;
- deletion timestamp and actor, retaining an audit tombstone.

The database stores metadata and opaque object keys only. Never store file bytes, signed download URLs, credentials, or raw provider payloads in the CRM database or audit JSON. Never use a client-supplied MIME type or filename as proof of content.

Parent resource types for the first release are limited to existing canonical records: lead, contact, deal, and property. Do not add attachments to arbitrary object types or user profiles in v1.

## Agency document boundary

KEY OS must not reproduce the developer's legal department. The agency-side workflow is limited to: identify which documents are needed for the developer handoff; record requested/received/handed-over states; record who transferred them and when; track developer processing, signing and registration status; and retain only the minimum evidence the agency has a legitimate operational need to keep.

A manager's `contract_signed` confirmation is a sales-lifecycle decision, not a legal opinion or a review of every page of the contract. It may rely on a trusted developer status/notification and, where justified, an attachment reference. Do not require a separate manager approval of every attachment by default. Keep the existing review mechanism dormant/optional until a specific agency control requirement is confirmed.

Do not collect or retain passports, bank statements, income proofs or other highly sensitive files simply because the developer's legal team requires them. Before enabling such uploads, define purpose, lawful basis, minimum data, access scope, retention/deletion and the agency/developer controller/processor roles.

## Authorization contract

Authorization is checked on every operation in Event Core, not in the browser or proxy alone.

- Agents may list, upload, download and delete only attachments whose parent record they can currently access under the corresponding canonical scoped repository.
- Managers may operate across agency records only where the existing manager policy grants access.
- A contact attachment must be authorized through the same contact-scope rule as contact detail; a contact ID alone must not bypass lead ownership scope.
- Deal access follows the existing deal scope and current lead responsibility rules.
- Property attachments follow the existing catalogue read/write policy; write access remains manager-only unless a separate owner decision changes it.
- Unknown parent type, missing parent, inactive principal, missing policy, storage failure, and unresolved scope all fail closed.
- Do not expose storage keys or permanent public URLs to clients. Download uses a short-lived signed URL generated only after authorization. Signed URLs must be short-lived and must not be persisted or logged.

## Upload lifecycle

1. Authenticated client requests an upload intent for a supported parent record.
2. Event Core resolves the principal, authorizes the parent scope, validates requested size/type policy, and creates a pending metadata row with an idempotency key.
3. Storage adapter issues a short-lived upload capability restricted to one opaque quarantine object key and approved size/content constraints.
4. Client uploads bytes directly to private storage; the browser never receives storage credentials.
5. Completion verifies object existence, exact byte size and source ETag; it moves the row to `scanning`.
6. Event Core reads the quarantine object, verifies the read ETag matches HEAD, validates actual file content and bounded DOCX/XLSX package structure, then streams those exact bytes to ClamAV.
7. Only a clean ClamAV verdict with matching SHA-256/byte count and successful ETag-conditional promotion may set `scan_result='clean'`, `scanned_at` and `state='available'`.
8. Infected or structurally invalid content becomes `rejected`. Scanner outage, timeout, object replacement, or promotion failure remains unavailable and retryable in quarantine. Stale in-progress claims are recovered by the background worker.
9. Download rechecks parent scope and `available` state, then issues a short-lived download capability for the final blob key.
10. Deletion commits a tombstone first, then attempts private object deletion. A failed cleanup cannot restore download access and must be reconciled by a future storage cleanup worker.

No endpoint may mark an attachment available solely because the browser reports upload success or a manager approves the business document.

## API route contract in PR #151 candidate source (not wired in current main)

- `GET /api/crm/attachments?parentType=&parentId=&limit=` — scoped metadata list; cursor pagination is not currently exposed.
- `POST /api/crm/attachments/upload-intents` — authorized, idempotent upload-intent creation.
- `POST /api/crm/attachments/:id/complete` — authenticated completion with size/ETag verification, actual content validation, ClamAV scan and conditional promotion. It is not production-usable until private storage and clamd are provisioned.
- `GET /api/crm/attachments/:id/download` — scoped download capability; repository permits it only for `available` attachments.
- `GET /api/crm/attachments/review-queue?limit=` — manager-only list of clean attachments awaiting business review.
- `POST /api/crm/attachments/:id/review` — manager-only approve/reject/request-corrections decision with audit evidence.
- `DELETE /api/crm/attachments/:id` — audited soft-delete tombstone followed by best-effort storage deletion.

In the PR #151 candidate branch, Event Core exposes scoped list, upload-intent, completion, download and delete routes with mutation verification on writes, and the Local Admin proxy/browser UI expose deal-page controls and a manager review queue. These routes and controls must not be attributed to current main until their composition and source are verified there. Routes must continue rejecting unknown query/body keys, cap list sizes, enforce CSRF/mutation verification on writes, and avoid revealing whether an inaccessible parent or attachment exists.

## Security and operations gates

Before runtime implementation or real client files:

1. Select and configure a private storage provider/adapter; define encryption at rest, TLS, region/data residency, backup and restore.
2. Define per-record and per-agency quotas, upload/download rate limits, retention and signed URL policy.
3. Provision clamd on a private network, keep virus definitions current, monitor readiness/latency/errors, and configure limits consistent with the 50 MiB upload ceiling.
4. Add retryable cleanup for stale quarantine objects, rejected uploads, orphaned promoted blobs and failed delete requests. Keep this outside the business transaction and use idempotent storage operations.
5. Complete PDF/image decoding and OOXML active-content policy review; current content validation verifies signatures and package structure but is not full rendering validation or sanitization.
6. Ensure server logs, traces, analytics and audit payloads never contain file bytes, signed URLs, credentials or sensitive document contents.
7. Review access matrix for lead/contact/deal/property attachments, including reassignment and historical deal access.
8. Complete real PostgreSQL + private S3-compatible storage + clamd end-to-end acceptance for clean, EICAR, timeout, outage, oversize, malformed package, ETag replacement, promotion failure, replay and deletion retention.
9. Verify the existing deal-page upload/list/download UI only if the agency's approved retention policy requires uploads. Treat manager review as optional internal completeness control, never as malware verdict or legal review.
10. Perform security review and staging acceptance before enabling production uploads.

## Explicit non-goals for v1

- In-house legal processing or legal review; legal drafting; document e-signing; AI/OCR extraction or classification; public sharing links; external client portals; email attachments; bulk archive import; and external-drive synchronization.
- Generic attachment access based only on knowing an attachment UUID.
- Public buckets or permanent signed URLs.
- Direct browser-to-database writes.
- Storing raw file content in PostgreSQL.

## Implementation sequence

1. **Done in candidate source:** retain the canonical attachment aggregate and transfer Twenty's validated storage-driver/pending-object/checksum/promotion patterns into the existing KEY OS adapter.
2. **Done in candidate source:** add ClamAV INSTREAM scanning, server-computed SHA-256, ETag-bound object identity, and a fail-closed `available` gate.
3. **Done in candidate source:** add actual MIME/extension validation, bounded DOCX/XLSX ZIP/OOXML structure validation, and stale scan-claim recovery.
4. **Next:** provision and wire the chosen private storage provider and private clamd service; do not enable uploads before this is complete.
5. **Source-present, policy to simplify:** a manager-review queue and decision API exist. Treat this as optional internal completeness control only; it is not legal review and must not automatically block signing confirmation unless the agency explicitly adopts that control.
6. **Next:** add storage-object reconciliation for stale quarantine objects, rejected files, orphaned blobs and failed deletions.
7. **Done in candidate UI:** complete agent-side deal-page upload/list/download controls without creating another document store.
8. **Deferred:** AI document analysis/OCR. Do not build it for V1.
9. **Next:** execute real PostgreSQL/S3/ClamAV end-to-end and security acceptance in staging.

Until private storage, malware scanning, object reconciliation and staging acceptance are complete, keep file uploads unavailable. The operational document-handoff checklist may still be used without uploading sensitive files. This is intentional fail-closed behavior.


## 12. Current-main integration reconciliation — 2026-12-24

The detailed lifecycle above describes the PR #151 candidate implementation. A direct current-main read-back distinguishes reusable source files from an integrated feature:

- **Source present:** `crm-attachment-repository.mjs` (blob `a4108e4f325bf8afdb7679156a1f1f36c475f42e`) contains parent-scoped repository operations and scanner-gated completion; `s3-compatible-attachment-storage.mjs` (blob `854cf3f72d76ce57dbaa8dad70e3ca32c36a4778`) contains canonical-key validation, quarantine reads and conditional promotion; `attachment-content-validator.mjs`, `clamav-scanner.mjs`, `attachment-scanner-runtime.mjs` and focused test sources are also present.
- **Not wired:** current-main `first-slice-crm-runtime.mjs` (blob `c86e4663618bb48519ed4fb0397c5236093d2d3e`) does not compose the attachment repository/scanner, and `crm-http.mjs` (blob `78342539c6dfb989189b54251260a24f052ea433`) contains no attachment routes. Current-main Local Admin `app.js` (blob `6d307723149e45587b94b9a38478612254d819e3`) contains no attachment UI.
- **Schema deferred:** migrations 034, 056, 058, 059 and 060 are under `sql/deferred/pr151/`; the active `migrations.manifest.json` lists only migrations 001–025. Their presence in the repository does not mean they are active.
- **Infrastructure/dependency gap:** `attachment-scanner-runtime.mjs` requires explicit private ClamAV host/port configuration. No current-main runtime composition, private S3 provider configuration, bucket policy or clamd provisioning was verified. `attachment-storage-runtime.mjs` dynamically imports `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`, but current-main Event Core `package.json` declares only `pg` and `argon2`, and its lockfile contains no AWS SDK packages; S3 cannot be enabled until dependencies and lockfile are updated.

**Current-main status:** REPOSITORY / STORAGE ADAPTER / CONTENT VALIDATOR / SCANNER SOURCE PRESENT; RUNTIME NOT WIRED; HTTP NOT PORTED; UI NOT PORTED; MIGRATIONS DEFERRED; AWS SDK DEPENDENCIES MISSING; PROVIDER NOT PROVISIONED; ACCEPTANCE NOT RUN. Event Core startup still prints `INTERNAL_ONLY, not production approved`, a stale code string relative to `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; it was not changed in this documentation-only pass. The candidate lifecycle remains valuable implementation material, but file upload must remain unavailable until the integration and security gates are completed. No tests, database or deployment were run for this recheck.


## 13. Current-main retention and deletion boundary — 2026-12-24

The 2026-12-24 source re-read confirms the §12 integration status and narrows the retention/deletion claim:

- The attachment repository source implements a soft-delete tombstone (`state='deleted'`, `deleted_at`, `deleted_by`) and records `delete_requested` before best-effort object deletion. A failed object deletion returns `storageCleanupPending: true`; no current worker reconciliation of failed deletes, orphaned blobs, stale quarantine objects or rejected objects was found. The background worker's attachment recovery handles stale `scanning` rows only.
- The current delete method explicitly blocks deletion when `key_deal_lifecycle_events.evidence_attachment_id` references the attachment, with `signed_contract_evidence_retention_required`. This is a signed-contract lifecycle evidence guard. Do not describe it as a general retention schedule or as proof that commission-basis evidence is protected by this active method.
- Related commission-basis evidence constraints found in `sql/deferred/pr154/` are deferred donor schema, not active migration-manifest evidence. The active manifest remains 001–025; these constraints are not accepted as current database behavior.
- No approved general retention period, legal-hold policy, automatic purge schedule, deletion SLA, orphan-object reconciliation or complete export/erasure procedure was evidenced. The current attachment schema/migrations are deferred and attachment HTTP routes/runtime/UI are not wired into the first-slice application.
- The architecture's data-minimization rule remains controlling: do not collect passports, bank statements, income proofs or other highly sensitive documents merely because a developer requests them. A concrete purpose, lawful basis, minimum data, access scope, controller/processor allocation and retention/deletion decision are prerequisites before any such collection.

**Current decision:** attachment upload remains unavailable. Preserve the source as dormant reusable implementation material; do not activate attachment routes, storage, scanner or retention behavior without owner-approved scope, active migration reconciliation and end-to-end security/operations acceptance. No source, migration, storage provider, object or real file was changed or accessed in this review.


## Current-main startup-banner status correction — 2026-12-24

The §12 sentence claiming that current Event Core startup still prints `INTERNAL_ONLY, not production approved` is stale. Re-fetched `server.mjs` blob `92da6c7c5535bd75a90c0d3ae30365bcc936d84a` prints: “employee login, deferred MFA route and CRM handlers mounted; internal product, not production-ready, production use not approved”. The current product status is `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; repository visibility is public.

This correction is limited to the banner/status wording. The attachment boundary in §§12–13 remains unchanged: storage/scanner source exists but is not composed; attachment routes/UI/schema remain deferred; AWS SDK dependencies/provider provisioning are absent; upload remains unavailable; general retention, legal hold, cleanup, export and erasure remain unapproved. No source, dependency, schema, route, storage provider or file was changed.
