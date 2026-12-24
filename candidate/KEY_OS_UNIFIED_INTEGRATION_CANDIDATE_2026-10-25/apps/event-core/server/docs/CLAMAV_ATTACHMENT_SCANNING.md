# KEY OS — ClamAV attachment scanning runtime

**Status:** implementation candidate; not deployed. The application-side scanner client is implemented, but this repository does not yet provision production S3 credentials/storage or a ClamAV daemon.

## Data flow

1. Agent uploads bytes to the private S3-compatible quarantine key using the existing short-lived upload URL.
2. The authenticated completion endpoint verifies object size and moves the database row to `scanning`.
3. Event Core reads the quarantined object into a bounded buffer (maximum 50 MiB), validates its actual file signature and filename/MIME agreement, and validates DOCX/XLSX ZIP structure, CRCs, required OOXML parts and expansion limits.
4. The validated bytes are streamed to the private ClamAV daemon using clamd `INSTREAM`; ClamAV independently computes SHA-256. No file is written to local disk.
5. A clean verdict is not sufficient by itself: Event Core verifies byte count and SHA-256 agreement with the content-validation pass, copies the object to the matching private `blob` key, then commits `available`, `scan_result='clean'`, provider reference, SHA-256 and scan timestamp.
6. The quarantine copy is deleted after the database commit. A failed cleanup leaves only a private stale quarantine object; it does not change the clean blob's access policy.
7. Infected files become `rejected`. Scanner outage, timeout, malformed response or promotion failure returns the record to `quarantined` with `scan_result='error'`; it never becomes downloadable.

The existing download route continues to issue URLs only for `available` attachments. Signed-contract confirmation is a separate manager-confirmed commercial milestone based on developer status and signed date. An attachment is optional; when supplied, it must be clean and available, but its optional internal review status does not gate signing.

## Private ClamAV service requirements

Run `clamd` on an isolated private network reachable only from Event Core. Do not publish TCP/3310 to the public internet. The daemon must have current virus definitions and an operational update process.

Configure the daemon to support the application upload ceiling:
- `StreamMaxLength 50M`
- `MaxFileSize 50M`
- `MaxScanSize` must be greater than the largest permitted expanded scan workload; choose and monitor an explicit limit.
- Set an explicit `MaxRecursion` and `MaxFiles` appropriate to the deployment.
- Monitor definition freshness, daemon readiness, scan latency, error rate and queue/backpressure. The application permits one full content-validation/scan pipeline per Event Core process to bound memory and clamd load; scale daemon capacity and application replicas together.

If the daemon rejects a stream because a configured limit is exceeded, KEY OS treats that as a scanner error and keeps the file quarantined. Do not interpret scan-limit errors as clean.

## Application configuration

Server-side only:
- `CLAMAV_HOST`: private DNS name or address of clamd.
- `CLAMAV_PORT`: TCP port, default 3310.
- `CLAMAV_TIMEOUT_MS`: absolute and inactivity timeout, default 120000.
- Full content-validation/scan pipeline concurrency is fixed at one per Event Core process; excess requests fail closed with a retryable response and remain unavailable.
- `KEY_ATTACHMENT_RECOVERY_INTERVAL_MS`: background-worker stale-scan recovery interval, default 60000.
- `KEY_ATTACHMENT_SCAN_STALE_AFTER_SECONDS`: age after which an abandoned scan claim returns to quarantine, default 900.

If `CLAMAV_HOST` is absent, the scanner is not configured and completion fails closed with `attachment_scanner_unavailable`. Do not put these values in browser configuration.

## Remaining integration gates

- Provision and verify private S3-compatible storage, including SDK client, bucket policy, encryption, upload signing and object retention. Configure bucket CORS for the exact Local Admin HTTPS origin only, allowing the signed `PUT` request and `Content-Type` header; do not use wildcard origins. The current active server composition still defaults attachment storage to disabled; this change does not enable uploads in production.
- Verify the deployed clamd version and configure the daemon limits above.
- Operational recovery now resets abandoned `scanning` rows to retryable `quarantined` state after a configurable timeout. This recovery runs in the existing background worker and never marks a file clean. Deletion tombstones are committed before storage deletion, so failed cleanup does not restore access.
- Failed storage cleanup and orphaned-object deletion still require the production S3 adapter to be wired into a dedicated reconciliation pass.
- Run end-to-end tests against real PostgreSQL, a private S3-compatible test bucket and a real ClamAV daemon, including EICAR test signature, timeout, scanner outage, oversize, malformed response, promotion failure and replay.
- Only after these gates should the attachment feature be enabled for real client contracts.

## Safety boundary

ClamAV is malware scanning, not legal review, document authenticity verification, OCR, PDF active-content sanitization or a guarantee that a document is safe in every downstream viewer. Content validation checks signatures and OOXML package structure; it is not full PDF/image rendering validation, document authenticity verification or active-content sanitization. Migration 059 adds a separate optional manager-review state (`pending`, `approved`, `rejected`, `changes_requested`) and an authenticated manager review queue for internal completeness checks. Manager review is not legal approval and does not gate signed-contract confirmation. The local-admin deal-page upload/list/download controls and optional manager review queue were implemented on the PR #151 candidate branch; they are not present in current main (see §9). AI document analysis remains separate work. AI/OCR remains outside V1.


## 9. Current-main integration reconciliation — 2026-12-24

This document's scanner and route/UI implementation notes describe PR #151 candidate source. Current-main inspection finds reusable modules but not a wired feature:

- `clamav-scanner.mjs`, `attachment-content-validator.mjs`, `attachment-scanner-runtime.mjs`, `attachment-storage-runtime.mjs`, `s3-compatible-attachment-storage.mjs` and `crm-attachment-repository.mjs` are present.
- Current-main `server.mjs` does not instantiate attachment storage/scanner runtimes or inject the attachment repository; `first-slice-crm-runtime.mjs` does not compose it; `crm-http.mjs` contains no attachment endpoints; Local Admin `event-core-auth-proxy.mjs`, `server.mjs` and `public/app.js` contain no attachment routes or UI.
- Migrations 034, 056, 058, 059 and 060 are under `sql/deferred/pr151/`; the active migration manifest contains only 001–025.
- `attachment-storage-runtime.mjs` dynamically imports `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`, but current-main Event Core `package.json` declares only `pg` and `argon2`; the lockfile does not contain those AWS SDK packages. Enabling S3 requires dependency and lockfile work before runtime can start.
- No private S3 bucket/credentials or private clamd endpoint was provisioned or verified. The current Event Core startup banner still prints `INTERNAL_ONLY, not production approved`; that label is stale relative to repository visibility `PUBLIC` and product status `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`, but it is a code string and has not been changed in this documentation-only pass.

**Current-main status:** scanner/storage/repository modules PRESENT; server/runtime composition NOT WIRED; HTTP/BFF/UI NOT PORTED; schema DEFERRED; AWS SDK dependencies MISSING; S3/ClamAV providers UNPROVISIONED; acceptance NOT RUN. Keep uploads unavailable. No tests, database or deployment were run.


## Current-main startup-banner correction — 2026-12-24

The §9 statement that current-main Event Core startup still prints `INTERNAL_ONLY, not production approved` is stale. Current `server.mjs` blob `92da6c7c5535bd75a90c0d3ae30365bcc936d84a` prints that employee login, deferred MFA and CRM handlers are mounted, and labels the product “internal product, not production-ready, production use not approved”. Current repository/product status is `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

This correction affects only the startup-banner wording. The attachment boundary in §9 remains unchanged: storage/scanner/repository modules are present but not composed; HTTP/BFF/UI and migrations remain deferred; AWS SDK packages are absent from both Event Core package manifest and lockfile; S3/ClamAV providers are unprovisioned; upload remains unavailable. The worker's attachment-scan recovery routine is a separate stale-claim reset that checks for the attachment table and skips safely when the schema is absent; it does not scan files or make attachments available.

No source, dependency, schema, route, storage provider, worker, scanner, object or real file was changed or accessed. No tests, Actions, database, migration, ClamAV, S3 or deployment were executed.
