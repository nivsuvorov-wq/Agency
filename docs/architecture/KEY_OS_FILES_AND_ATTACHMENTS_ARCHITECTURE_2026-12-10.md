# KEY OS — files and attachments architecture contract

**Date:** 2026-12-10  
**Status:** source implementation present; runtime, production storage and scanning remain disabled/unverified  
**Scope:** secure attachments for CRM leads, contacts, confirmed bookings and real-estate catalogue records.

## Product boundary

KEY OS remains the system of record. Attachment metadata and authorization belong to the canonical Event Core API and PostgreSQL database. File bytes must live in a private object-storage service or private filesystem adapter; they must not be stored in PostgreSQL rows, browser local storage, public web roots, or public object buckets. Local Admin remains a UI and loopback BFF only.

Twenty is the primary platform/CRM donor. Transfer its storage contracts and security behavior into KEY OS through compatible implementations and migrations; do not embed Twenty as a runtime or copy AGPL-covered source into the closed KEY OS codebase.

## Current repository findings

- Migration `034_crm_attachments.sql` already defines canonical attachment metadata and an append-only audit ledger; `crm-attachment-repository.mjs` provides scoped list/upload-intent/completion/download/delete commands.
- `s3-compatible-attachment-storage.mjs` provides a private S3-compatible adapter with short-lived signed URLs and a disabled-by-default configuration; it is not a selected or production-enabled provider.
- The active CRM runtime composes repositories over the canonical Event Core PostgreSQL pool and a trusted principal resolver.
- CRM resource access is enforced by scoped repositories and authenticated Event Core routes; frontend hiding is not an authorization boundary.
- The Local Admin Event Core proxy uses an explicit route/method/query allowlist.
- The current upload-intent route writes to a quarantine object key. Completion checks object existence/declared byte size and marks metadata `quarantined`; it does not calculate the SHA-256, sniff actual content type, run a malware scanner, promote the object to the final `blob` key, or transition it to `available`.
- The S3 adapter currently has no server-side object stream/read or quarantine-to-final promotion method. The download path addresses the final `blob` key, so the end-to-end file lifecycle is incomplete.
- No production storage provider or malware-scanning service is configured. The deal page has no complete upload/review UI. These endpoints are source-present, not an available production feature.

## Canonical data model

The existing migration `034_crm_attachments.sql` defines the canonical attachment metadata record with these fields:

- opaque UUID attachment ID;
- parent resource type and canonical parent ID;
- private storage object key (never a public URL);
- original display filename, normalized for safe display;
- detected media type, byte size and cryptographic checksum;
- upload state: `pending`, `quarantined`, `available`, `rejected`, `deleted`;
- uploader principal ID and creation timestamp;
- optional category/description only if a reviewed product requirement exists;
- scan result/provider reference and timestamps;
- deletion timestamp and actor, retaining an audit tombstone.

The database stores metadata and opaque object keys only. Never store file bytes, signed download URLs, credentials, or raw provider payloads in the CRM database or audit JSON. Do not use a client-supplied MIME type or filename as proof of content.

Parent resource types for the first release are limited to existing canonical records: lead, contact, deal, and property. Do not add attachments to arbitrary object types or user profiles in v1.

## Authorization contract

Authorization is checked on every operation in Event Core, not in the browser or proxy alone.

- Agents may list, upload, download and delete only attachments whose parent record they can currently access under the corresponding canonical scoped repository.
- Managers may operate across agency records only where the existing manager policy grants access.
- A contact attachment must be authorized through the same contact-scope rule as contact detail; a contact ID alone must not bypass lead ownership scope.
- Deal access follows the existing deal scope and current lead responsibility rules.
- Property attachments follow the existing catalogue read/write policy; write access remains manager-only unless a separate owner decision changes it.
- Unknown parent type, missing parent, inactive principal, missing policy, storage failure, and unresolved scope all fail closed.
- Do not expose storage keys or permanent public URLs to clients. Download uses a short-lived, narrowly scoped server-mediated response or signed URL generated only after authorization. Signed URLs must be short-lived and must not be persisted or logged.

## Upload lifecycle

1. Authenticated client requests an upload intent for a supported parent record.
2. Event Core resolves the principal, authorizes the parent scope, validates the requested size/type policy, and creates a pending metadata row with an idempotency key.
3. Storage adapter issues a short-lived upload capability restricted to one opaque object key and the approved size/content constraints.
4. Client uploads bytes directly to private storage; the browser never receives storage credentials.
5. A trusted completion callback or server-side verification checks object existence, actual byte size and checksum, then moves the object into quarantine.
6. Malware/content scanning and file-type detection run before the attachment becomes available.
7. Only a successful scan transitions the record to available. Rejected, timed-out, incomplete or unverifiable uploads remain inaccessible and are cleaned up by a controlled retention job.
8. Download rechecks parent scope and available state, then streams or issues a short-lived download capability.
9. Deletion is an audited soft-delete request followed by storage deletion; metadata tombstones remain for audit and idempotent retry.

No endpoint may mark an attachment available solely because the browser reports upload success.

## API routes present in source (runtime acceptance pending)

- `GET /api/crm/attachments?parentType=&parentId=&limit=` — scoped metadata list; cursor pagination is not currently exposed.
- `POST /api/crm/attachments/upload-intents` — authorized, idempotent upload-intent creation.
- `POST /api/crm/attachments/:id/complete` — authenticated client-triggered object-size verification that leaves the record quarantined; it is not a trusted scan completion and cannot make the file available.
- `GET /api/crm/attachments/:id/download` — scoped download capability; repository permits it only for `available` attachments.
- `DELETE /api/crm/attachments/:id` — audited soft-delete path; current implementation calls storage deletion synchronously inside the database transaction and must be replaced with retryable cleanup/outbox handling.

The Event Core source currently exposes scoped list, upload-intent, completion, download and delete routes with mutation verification on writes. The Local Admin proxy and browser UI still require end-to-end verification and deal-page controls. Routes must continue rejecting unknown query/body keys, cap list sizes, enforce CSRF/mutation verification on writes, and avoid revealing whether an inaccessible parent or attachment exists.

## Security and operations gates

Before runtime implementation or real client files:

1. Select and configure a private storage provider/adapter; define encryption at rest, TLS, region/data residency, backup and restore.
2. Define maximum file size, allowed extensions/media types, per-record and per-agency quotas, and upload/download rate limits.
3. Add malware scanning and content-type sniffing; quarantine is mandatory. PDFs and office documents must not be trusted because their extension says so.
4. Decide retention, deletion, legal hold, export, backup expiry and subject-access/deletion behavior.
5. Ensure server logs, traces, analytics and audit payloads never contain file bytes, signed URLs, credentials or sensitive document contents.
6. Define cleanup for abandoned intents, rejected uploads, expired quarantine objects and failed deletion retries.
7. Review access matrix for lead/contact/deal/property attachments, including reassignment and historical deal access.
8. Verify provider webhook authentication or use server-side object verification; never trust a public completion callback.
9. Complete security review and runtime verification in a non-production environment before enabling real uploads.

## Explicit non-goals for v1

- Public sharing links, external client portals, email attachments, document e-signing, OCR/AI extraction, automatic document classification, bulk archive import, and external-drive synchronization.
- Generic attachment access based only on knowing an attachment UUID.
- Public buckets or permanent signed URLs.
- Direct browser-to-database writes.
- Storing raw file content in PostgreSQL.

## Implementation sequence

1. Select the private storage provider and a malware-scanning provider; confirm limits, retention, residency, encryption and operational ownership.
2. Complete the existing adapter using Twenty's storage-driver pattern: server-side read/stream, content sniffing, checksum, conditional quarantine-to-final promotion and path validation. Keep the adapter disabled until configured.
3. Add a trusted scanner path. Only a verified clean scanner result plus matching content identity may set `scan_result='clean'`, `scanned_at` and `state='available'`; no browser or manager command may self-assert this result.
4. Reconcile deletion with a durable cleanup/outbox process so object deletion does not occur inside a database transaction before its metadata commit.
5. Complete the existing deal-page upload/list/download and manager review UI, without creating another document store.
6. Add stale pending/quarantine cleanup and retryable object deletion after selecting the runtime scheduler/worker.
7. Perform security and end-to-end verification in staging before enabling production use.

Until step 1 is decided, keep the Files capability unavailable. This is intentional fail-closed behavior, not a partially working upload feature.
