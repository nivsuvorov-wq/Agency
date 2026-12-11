# KEY OS — ClamAV attachment scanning runtime

**Status:** implementation candidate; not deployed. The application-side scanner client is implemented, but this repository does not yet provision production S3 credentials/storage or a ClamAV daemon.

## Data flow

1. Agent uploads bytes to the private S3-compatible quarantine key using the existing short-lived upload URL.
2. The authenticated completion endpoint verifies object size and moves the database row to `scanning`.
3. Event Core reads the quarantine object as a stream and sends it to the private ClamAV daemon using clamd `INSTREAM`. Bytes are not written to local disk.
4. The same stream is hashed server-side with SHA-256.
5. A clean verdict is not sufficient by itself: Event Core verifies streamed byte count, copies the object to the matching private `blob` key, then commits `available`, `scan_result='clean'`, provider reference, SHA-256 and scan timestamp.
6. The quarantine copy is deleted after the database commit. A failed cleanup leaves only a private stale quarantine object; it does not change the clean blob's access policy.
7. Infected files become `rejected`. Scanner outage, timeout, malformed response or promotion failure returns the record to `quarantined` with `scan_result='error'`; it never becomes downloadable.

The existing download route continues to issue URLs only for `available` attachments. Signed-contract confirmation continues to require the clean scan evidence and a manager's separate approval.

## Private ClamAV service requirements

Run `clamd` on an isolated private network reachable only from Event Core. Do not publish TCP/3310 to the public internet. The daemon must have current virus definitions and an operational update process.

Configure the daemon to support the application upload ceiling:
- `StreamMaxLength 50M`
- `MaxFileSize 50M`
- `MaxScanSize` must be greater than the largest permitted expanded scan workload; choose and monitor an explicit limit.
- Set an explicit `MaxRecursion` and `MaxFiles` appropriate to the deployment.
- Monitor definition freshness, daemon readiness, scan latency, error rate and queue/backpressure. The application limits concurrent scans per Event Core process; scale clamd capacity and application replicas together.

If the daemon rejects a stream because a configured limit is exceeded, KEY OS treats that as a scanner error and keeps the file quarantined. Do not interpret scan-limit errors as clean.

## Application configuration

Server-side only:
- `CLAMAV_HOST`: private DNS name or address of clamd.
- `CLAMAV_PORT`: TCP port, default 3310.
- `CLAMAV_TIMEOUT_MS`: absolute and inactivity timeout, default 120000.
- `CLAMAV_MAX_CONCURRENT_SCANS`: in-process concurrency cap, default 2 (maximum 16); excess requests fail closed and remain quarantined.

If `CLAMAV_HOST` is absent, the scanner is not configured and completion fails closed with `attachment_scanner_unavailable`. Do not put these values in browser configuration.

## Remaining integration gates

- Provision and verify private S3-compatible storage, including SDK client, bucket policy, encryption, upload signing and object retention. The current active server composition still defaults attachment storage to disabled; this change does not enable uploads in production.
- Verify the deployed clamd version and configure the daemon limits above.
- Add actual-content MIME detection and archive structure validation for DOCX/XLSX. The current scan implementation hashes and malware-scans bytes but does not yet prove that a ZIP upload is a valid OOXML document or sanitize active document content.
- Add operational reconciliation for stale `scanning` rows, failed quarantine cleanup and orphaned promoted blobs.
- Run end-to-end tests against real PostgreSQL, a private S3-compatible test bucket and a real ClamAV daemon, including EICAR test signature, timeout, scanner outage, oversize, malformed response, promotion failure and replay.
- Only after these gates should the attachment feature be enabled for real client contracts.

## Safety boundary

ClamAV is malware scanning, not legal review, document authenticity verification, OCR, PDF active-content sanitization or a guarantee that a document is safe in every downstream viewer. The manager's manual document review remains a separate required business step. AI/OCR remains outside V1.
