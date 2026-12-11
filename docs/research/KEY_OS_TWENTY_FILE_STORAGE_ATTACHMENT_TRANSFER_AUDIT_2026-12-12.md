# KEY OS — Twenty file-storage and attachment transfer audit

**Status:** source-level donor comparison, current lifecycle gap inventory and one targeted storage-path hardening. Runtime acceptance pending.  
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

**Important security distinction:** the inspected Twenty upload-completion path performs size/type validation and SVG sanitization. It is not evidence of an antivirus/malware scanner. KEY OS must retain its separate malware-scanning gate.

## 2. Existing KEY OS implementation

Source-present:
- `sql/034_crm_attachments.sql`: canonical attachment metadata, states `pending/quarantined/available/rejected/deleted`, scan-result fields, SHA-256 field, and append-only audit table.
- `crm-attachment-repository.mjs`: parent-scoped list, idempotent upload intent, completion, available-only download and audited delete.
- `s3-compatible-attachment-storage.mjs`: private S3-compatible signed upload/download URLs, HEAD and delete; disabled by default.
- `crm-http.mjs`: authenticated Event Core list, upload-intent, completion, download and delete routes with mutation verification on writes.

The canonical attachment aggregate and API are retained. No second file/document store is needed.

## 3. Confirmed lifecycle gaps

### 3.1 Upload completion stops at quarantine

Current `completeUpload`:
- reads the stored object metadata through HEAD;
- verifies actual ContentLength equals the declared size;
- changes the record to `quarantined` and records verification audit.

It does not:
- read file bytes server-side;
- sniff the actual MIME type;
- compute and persist `sha256_hex`;
- invoke a trusted malware scanner;
- persist a trusted scanner provider reference/result/timestamp;
- promote the quarantine object to the final object key;
- transition it to `available`.

The database CHECK correctly requires size, SHA-256, clean scan result and scanned timestamp before `available`. No source path currently supplies that trusted clean transition.

### 3.2 Storage adapter cannot finish the lifecycle

The current adapter:
- creates uploads under the `quarantine` suffix;
- creates downloads under the `blob` suffix;
- supports HEAD and DELETE;
- does not expose a server-side object stream/read, checksum operation or conditional promotion/copy.

Therefore the upload and download keys are not connected by a trusted promotion path. The adapter remains disabled by default and no production provider is configured.

### 3.3 Additional operational gap

The current repository calls object deletion while a database transaction is still open, before the metadata soft-delete transaction commits. Object storage and PostgreSQL cannot share that transaction; a later SQL failure could leave a live metadata row pointing at a deleted object. The architecture contract's retryable cleanup/outbox approach should replace this when a supported cleanup worker/provider is selected.

### 3.4 Product/UI gap

The complete deal-page agent upload/list/download and manager review experience is absent. The source endpoints are not equivalent to an operational signed-contract workflow.

## 4. Targeted donor-derived hardening implemented

Twenty's `ValidatedStorageDriver` establishes a single invariant: unsafe storage paths never reach the provider.

Applied the same principle to KEY OS's existing S3 adapter:
- added strict canonical storage-key validation for `headObject` and `deleteObject`;
- only exact `key-os/private/attachments/{UUID}/blob` and `.../quarantine` keys are accepted;
- traversal fragments, foreign prefixes and arbitrary suffixes are rejected before any SDK command is sent;
- disabled-by-default behavior is unchanged.

Added `s3-compatible-attachment-storage.test.mjs` for valid keys, traversal/foreign-key rejection and disabled fail-closed behavior.

No new entity, migration, storage provider, scanner, queue, worker, UI or production configuration was added.

## 5. Safe next implementation sequence

1. Select private storage and malware-scanning providers, plus retention/residency/limits. Do not assume AWS/S3 merely because the adapter accepts an AWS-compatible SDK.
2. Extend the existing adapter contract with server-side read/stream, content metadata and conditional quarantine-to-final promotion. Reuse the Twenty driver/promotion pattern, independently implemented.
3. Add a trusted scanner adapter. Only its authenticated result, bound to the exact attachment ID and content SHA-256, may transition the existing record to available.
4. Ensure the bytes scanned are the same bytes whose checksum is persisted and whose object is promoted; use an object-version/ETag precondition to prevent replacement races.
5. Move deletion to a durable cleanup/outbox process; keep metadata tombstones and retry failed storage deletion.
6. Add upload/list/download and manager review controls inside the existing deal record page.
7. Verify size/type/hash, infected/error/timeout, stale upload, replay, object replacement, parent-scope reassignment, signed-contract retention and unauthorized download cases.

Do not copy Twenty's React/NestJS runtime, add a second file entity, or treat its MIME sniffing as malware scanning. AI/OCR and AI contract review remain deferred.

## 6. Verification boundary

The adapter and test were fetched back from GitHub after writing. The new test was **not executed**. GitHub Actions remain blocked by usage limits. No S3-compatible provider, malware scanner, cleanup worker, database migration, browser flow, staging or production deployment was run.
