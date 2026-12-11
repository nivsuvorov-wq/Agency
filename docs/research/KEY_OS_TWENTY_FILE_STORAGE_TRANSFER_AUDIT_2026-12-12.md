# KEY OS — Twenty file storage and upload transfer audit

**Date:** 2026-12-12  
**Status:** source-level donor comparison; implementation intentionally gated on scanner selection  
**KEY OS:** `feature/key-os-workflow-steps-integrated`, PR #151  
**Twenty snapshot:** `twentyhq/twenty@2742dd438930cf0ebd5e4e971b8d23e93f57dd7c`

## 1. Executive conclusion

Twenty is a useful donor for the technical upload/storage lifecycle: pending upload identity, short-lived upload targets, server-side completion, content sniffing, sanitization, server-computed SHA-256, storage-driver abstraction and signed downloads.

It is **not** a donor for the agency's legal document approval process. Twenty's generic file service does not establish a legal review or malware-scanning workflow. KEY OS must retain its own parent-scoped attachment aggregate, quarantine state, audit and manager confirmation.

A critical KEY OS integration gap was confirmed: uploaded attachments can reach `quarantined`, but the inspected repository exposes no scanner, content-hash computation, quarantine-to-final-object promotion or scan-result transition. The deal lifecycle requires `available + scan_result='clean' + sha256_hex + scanned_at` before `contract_signed`. Therefore the current upload API cannot by itself produce evidence eligible for signed-contract confirmation. This is a blocker, not a reason to bypass the gate.

## 2. Twenty implementation inspected

Pinned source files:
- `packages/twenty-server/src/engine/core-modules/file/file-upload/services/file-upload.service.ts`
- `packages/twenty-server/src/engine/core-modules/file/file-upload/services/file-upload-completion.service.ts`
- `packages/twenty-server/src/engine/core-modules/file/file-upload/services/file-upload-target.service.ts`
- `packages/twenty-server/src/engine/core-modules/file-storage/services/file-storage.service.ts`
- `packages/twenty-server/src/engine/core-modules/file/services/file.service.ts`
- `packages/twenty-server/src/engine/core-modules/file/entities/file.entity.ts`
- `packages/twenty-server/src/engine/core-modules/file/types/file-status.type.ts`

Observed pattern:
1. Create a server-owned file ID and a `PENDING` file row before bytes are uploaded.
2. Use a storage-driver abstraction; S3-compatible storage may return a presigned upload URL, while local/non-presigned storage uses an authenticated streaming endpoint.
3. Enforce declared size during streaming and verify exact byte count at completion.
4. Read file content from storage and derive MIME information by content sniffing rather than trusting the client declaration.
5. Sanitize supported active content (including SVG) before promotion.
6. Promote the pending object to its final storage path and mark the file `UPLOADED`.
7. Compute and persist SHA-256 from the server-side stored content; never trust a client-supplied digest.
8. Serve only completed files through signed URLs or controlled streams. Storage drivers remain replaceable.

The inspected generic Twenty upload lifecycle has `PENDING / UPLOADED / REMOTE` states. It does not expose a malware/antivirus scanner or legal manager approval in this path. Its content sniffing and sanitization are not equivalent to malware scanning.

## 3. Existing KEY OS implementation

### Existing strengths to retain

- `key_crm_attachments` is a domain attachment aggregate, not a generic file entity.
- Parent references are explicitly limited to lead/contact/deal/property and are checked against caller visibility and write scope.
- Upload intent is idempotent and binds the filename, declared media type, byte size and parent identity.
- Private S3-compatible object keys are server-generated under `key-os/private/attachments/{id}/quarantine`.
- Upload URLs are short-lived and capped at five minutes; server-side encryption is requested.
- Storage is disabled by default unless the deployment explicitly enables it.
- A download URL is issued only when state is `available`.
- Append-only attachment audit records exist.
- Signed-contract evidence is retained: referenced evidence cannot be deleted.
- `deal-lifecycle-repository.mjs` accepts `contract_signed` only for an attachment belonging to that exact deal and satisfying `available`, `clean`, SHA-256 and scan timestamp requirements.

### Confirmed gap

The current `crm-attachment-repository.mjs`:
- creates a pending intent and signed upload target;
- on completion checks object existence/size using `headObject`;
- changes the state to `quarantined`;
- does not retrieve or stream object bytes;
- does not content-sniff the file;
- does not compute `sha256_hex`;
- does not call an antivirus/malware scanner;
- does not move/copy a clean object from quarantine to the final `blob` key;
- exposes no repository command or HTTP route for a verified scan result.

The S3 adapter exposes only create-upload URL, create-download URL, HEAD and delete. There is no scanner or object-read capability in the inspected attachment source directory. The lifecycle migration's CHECK constraint correctly prevents `available` without clean scan evidence, so the signed-contract command remains safely blocked rather than accepting unverified uploads.

## 4. Product and safety decision

The owner-approved V1 scope correction remains binding:
- agent uploads the contract/document;
- technical security checks run;
- manager manually reviews the document;
- only an authorized manager confirms `contract_signed`;
- AI/OCR/document understanding is deferred and must not be added to this slice.

Do not copy Twenty's generic `FileEntity`, workspace storage subsystem or queue. Do not add a second document aggregate. Preserve the KEY OS parent-scoped attachment records and manager-only deal lifecycle command.

## 5. Minimum next implementation gate

Before code that can mark an attachment `available`:
1. Select and provision the actual malware-scanning service/runtime. Do not invent a successful scan result or write `scan_result='clean'` directly from the browser.
2. Extend the storage adapter with a server-only read/stream and final-object promotion/copy contract.
3. Compute SHA-256 and sniff actual MIME from stored bytes server-side; reject declared/actual mismatch according to an explicit policy.
4. Submit quarantined bytes to the selected scanner. `clean` is the only result that can proceed; `infected`, scanner error, timeout or unknown outcome must remain unavailable and fail closed.
5. Promote the verified object to the final private blob key, persist digest/scanner reference/result/timestamp, and append audit in a transactionally consistent state transition.
6. Keep downloads and signed-contract confirmation gated on `available`; manager review is a separate legal/business decision after technical checks.
7. Add tests for clean, infected, timeout/error, size mismatch, MIME mismatch, digest mismatch, replay, cross-parent access and retention.

No scanner provider is selected in the current project context. Therefore this audit deliberately makes no provider choice and does not implement a fake scanner.

## 6. Verification boundary

This is static source inspection only. No storage bucket, scanner, external service, database, test suite, GitHub Actions, browser or deployment was accessed. The current attachment upload path must not be described as malware-scanned or production-ready for signed-contract evidence.


## Superseding owner decision and source update (2026-12-11)

The earlier description above that made a signed-contract file mandatory is superseded. KEY OS serves one internal agency; the developer's legal team owns legal processing. An authorized manager confirms signing from the developer's trusted status and records signed_at. evidence_attachment_id is optional; if supplied, it must reference a clean, available, integrity-verified file belonging to the same deal. Manager review is optional internal completeness checking and does not gate contract_signed.

The current source has since added the ClamAV INSTREAM scan path, content validation, SHA-256 verification, quarantine promotion and stale-scan recovery, plus optional S3 runtime wiring (storage remains disabled by default). Production provisioning and full end-to-end acceptance remain unverified. See the current attachment transfer audit and corrected signed-contract scope document for the authoritative state.
