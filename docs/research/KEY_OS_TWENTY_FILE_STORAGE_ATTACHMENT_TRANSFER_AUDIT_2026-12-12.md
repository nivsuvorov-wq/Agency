# KEY OS — Twenty file-storage and attachment transfer audit

**Status:** source-level donor comparison, donor-pattern transfer and remaining production gates.  
**KEY OS branch:** `feature/key-os-workflow-steps-integrated`, PR #151.  
**Twenty snapshot:** `twentyhq/twenty@2742dd438930cf0ebd5e4e971b8d23e93f57dd7c`.

## 1. Twenty implementation inspected

Reviewed:
- `file-storage/drivers/interfaces/storage-driver.interface.ts`
- `file-storage/drivers/validated-storage.driver.ts`
- `file-storage/drivers/s3.driver.ts`
- `file-upload/services/file-upload.service.ts`
- `file-upload/services/file-upload-completion.service.ts`
- `file-upload/services/file-upload-target.service.ts`
- `file-upload/services/pending-file-cleanup.service.ts`
- `file-upload/guards/file-upload-token.guard.ts`
- `file-upload/utils/assert-valid-direct-upload-size.util.ts`
- `file/utils/sanitize-file.util.ts`

### Transferable patterns

1. **Storage-driver contract:** the domain uses a provider-neutral interface for read, prefix read, stream write, metadata, checksum, move/copy, delete, existence and presigned URL operations.
2. **Validated wrapper:** all storage operations pass through one path-validation decorator; absolute paths, null bytes and traversal are rejected before reaching the provider.
3. **Pending object isolation:** upload bytes go to a dedicated pending path. Completion never falls back to an existing final object if the pending object is missing.
4. **Completion verification:** actual object size is compared with the declared size; MIME is detected from file bytes rather than trusted from the browser; allowed MIME types are checked for the destination folder.
5. **Content normalization:** SVG is sanitized under a strict size bound. Other formats are not silently rewritten.
6. **Content identity and promotion:** checksum is captured, then the pending object is moved to the final path with a source-identity precondition. A concurrent change is not silently promoted.
7. **Abandoned-upload cleanup:** stale pending records and their storage objects are reaped with concurrency guards.

**Important security distinction:** the inspected Twenty upload-completion path performs size/type validation and SVG sanitization. It is not evidence of an antivirus/malware scanner. KEY OS retains a separate malware-scanning gate.

## 2. Existing KEY OS implementation

The canonical attachment aggregate and API are retained; no second file/document store was created.

Source-present in the candidate branch:
- `sql/034_crm_attachments.sql`: canonical attachment metadata, states, SHA-256 field and append-only audit ledger.
- `sql/058_crm_attachment_scanning_state.sql`: explicit `scanning` state and recovery index.
- `crm-attachment-repository.mjs`: parent-scoped list, idempotent upload intent, completion, available-only download and audited delete.
- `s3-compatible-attachment-storage.mjs`: private signed upload/download URLs, HEAD, quarantine-only object streaming, same-attachment promotion with `CopySourceIfMatch`, and delete. Disabled by default.
- `attachment-content-validator.mjs`: actual signature/MIME/extension agreement for PDF, PNG, JPEG, UTF-8 text, DOCX and XLSX; bounded ZIP/OOXML package validation.
- `clamav-scanner.mjs`: clamd `INSTREAM` client, absolute/inactivity deadline, bounded concurrency and server-computed SHA-256.
- `attachment-scan-recovery.mjs`: transactional recovery of abandoned `scanning` claims to retryable quarantine, with append-only audit evidence.
- `background-worker.mjs`: periodic invocation of the stale-scan recovery repository.
- `crm-http.mjs`: authenticated Event Core list, upload-intent, completion, download, delete, manager review queue and review decision routes with mutation verification on writes.

## 3. Donor-derived implementation transferred

### 3.1 Validated storage boundary

KEY OS's S3-compatible adapter accepts only exact canonical object keys:
`key-os/private/attachments/{UUID}/blob` and `.../quarantine`.
Traversal, foreign prefixes and arbitrary suffixes are rejected before SDK calls. Read is quarantine-only; promotion requires source and destination keys for the same attachment.

### 3.2 Pending/quarantine isolation and content verification

Upload intent targets only the quarantine key. Completion verifies the actual object size and ETag, then reads the object and verifies that the GET ETag matches HEAD. It does not trust the browser's MIME declaration or filename extension as evidence.

The content validator:
- detects PDF, PNG, JPEG and UTF-8 text signatures;
- requires declared MIME type and filename extension to match the detected type;
- validates DOCX/XLSX ZIP central and local headers, compression methods, encryption flags, entry paths, duplicate names, CRCs, sizes, required OOXML parts and expansion limits;
- bounds the original upload to 50 MiB and required XML parts to 10 MiB.

### 3.3 Content identity and conditional promotion

Validated bytes are streamed to clamd using INSTREAM. ClamAV independently computes SHA-256; byte count and hash must match the content-validation pass. The final private blob copy uses the original HEAD/GET ETag as `CopySourceIfMatch`, preventing a replacement object from being promoted after validation.

Only a clean verdict, matching content identity and successful private promotion can set `scan_result='clean'` and `state='available'`. Infected or structurally invalid content is rejected. Scanner outage, timeout, object replacement, promotion failure and other infrastructure errors remain unavailable and retryable in quarantine.

### 3.4 Recovery and deletion ordering

The existing background worker recovers stale `scanning` claims after a configurable timeout. It changes them to retryable `quarantined`, writes append-only audit evidence, and never manufactures a clean verdict. If the attachment migration is not present, recovery safely skips.

Deletion now commits the database tombstone and audit event before attempting object deletion. Deletion is blocked during an active scan. A storage deletion failure therefore cannot leave a deleted metadata row downloadable, although a later storage reconciliation job is still needed to remove the orphaned private object.

## 4. Remaining gaps and release gates

1. **Provider provisioning:** no production S3-compatible provider, bucket policy, encryption/key management, credentials, lifecycle policy or clamd daemon is configured. The active runtime defaults storage to disabled.
2. **Object cleanup/reconciliation:** stale quarantine copies after successful promotion, rejected uploads, orphaned blobs after promotion/DB failures and failed delete requests need an idempotent storage cleanup worker.
3. **Full content validation:** current PDF/image checks establish signatures, not complete rendering validity or active-content sanitization. OOXML structure is checked, but active-content sanitization and external relationship policy remain separate work.
4. **UI:** agent-side deal-page upload/list/download and manager review queue are implemented in Local Admin. AI document analysis is not connected.
5. **Runtime acceptance:** the unit/source-contract and PostgreSQL acceptance tests were added but not executed. GitHub Actions attempts failed before runner assignment (jobs reported no runner and no steps), so this is not a code-level pass or fail.
6. **End-to-end acceptance:** real PostgreSQL, private S3-compatible storage and a real clamd service must verify clean, EICAR, timeout, outage, oversize, malformed OOXML, ETag replacement, promotion failure, replay, retention and unauthorized access.

## 5. Safe next implementation sequence

1. Select and provision the private storage provider and private clamd service; do not assume AWS merely because the adapter accepts an AWS-compatible SDK.
2. Wire the selected SDK client, bucket policy, TLS, encryption, upload signing and storage lifecycle into the active server composition while keeping production enablement gated.
3. Implement idempotent storage-object reconciliation for stale quarantine objects, rejected files, orphaned promoted blobs and failed deletions.
4. **Done in candidate UI:** deal-page upload/list/download and manager review controls use the existing attachment aggregate.
5. Connect AI document analysis as a separate provider-backed step; do not infer document correctness from antivirus results.
6. Run the full unit suite and PostgreSQL 16 acceptance, then real S3 + ClamAV end-to-end and security tests in staging.
7. Only after acceptance, enable uploads for real client contracts.

Manager review is an optional internal completeness decision: clean scan sets `review_status='pending'`; only a manager can approve, reject or request corrections. It is not legal approval and does not gate signed-contract confirmation. AI analysis remains a separate, not-yet-connected step.

Manager review is independent from malware scanning and optional for agency-held files: clean files enter `review_status='pending'`; only managers can approve, reject or request corrections. Signed-contract confirmation no longer requires an approved attachment; it is based on developer confirmation and signed date, with an optional technically verified same-deal file reference. AI analysis remains a separate unconnected step.

Do not copy Twenty's React/NestJS runtime, add a second file entity, or treat MIME sniffing as malware scanning. AI/OCR and AI contract review remain deferred.
