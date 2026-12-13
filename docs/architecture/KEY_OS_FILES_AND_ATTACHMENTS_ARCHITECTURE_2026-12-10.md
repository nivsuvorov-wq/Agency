# KEY OS — files and attachments architecture contract

**Date:** 2026-12-10  
**Status:** implementation contract draft; no runtime or storage provider enabled  
**Scope:** secure attachments for CRM leads, contacts, confirmed bookings and real-estate catalogue records.

## Product boundary

KEY OS remains the system of record. Attachment metadata and authorization belong to the canonical Event Core API and PostgreSQL database. File bytes must live in a private object-storage service or private filesystem adapter; they must not be stored in PostgreSQL rows, browser local storage, public web roots, or public object buckets. Local Admin remains a UI and loopback BFF only.

Twenty is a UX reference only. Do not copy Twenty runtime, schema, API, or licensed source.

## Current repository findings

- The Twenty transfer inventory marks Files as not started.
- The active CRM runtime composes repositories over the canonical Event Core PostgreSQL pool and a trusted principal resolver.
- CRM resource access is enforced by scoped repositories and authenticated Event Core routes; frontend hiding is not an authorization boundary.
- The Local Admin Event Core proxy uses an explicit route/method/query allowlist.
- The repository does not currently declare a production file-storage provider or malware-scanning service in the CRM runtime contract.
- Therefore this document does not claim that uploads, downloads, storage, scanning, or retention are available. No file endpoint should be enabled until the provider and security gates below are satisfied.

## Canonical data model

Introduce an attachment metadata record only after the storage adapter is selected. Proposed fields:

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

## Required API shape (proposed; not implemented)

- `GET /api/crm/attachments?parentType=&parentId=&limit=&cursor=` — scoped metadata list.
- `POST /api/crm/attachments/upload-intents` — authorized, idempotent upload-intent creation.
- `POST /api/crm/attachments/:id/complete` — trusted completion/verification; not a client assertion.
- `GET /api/crm/attachments/:id/download` — scoped download or short-lived capability.
- `DELETE /api/crm/attachments/:id` — audited soft delete and asynchronous object cleanup.

The route must reject unknown query/body keys, cap list sizes, enforce CSRF/mutation verification on writes, and avoid revealing whether an inaccessible parent or attachment exists. The Local Admin proxy must allow only the exact methods and paths that are implemented.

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

1. Owner selects the private storage provider and confirms the policy limits/retention.
2. Add migration for attachment metadata, idempotency and audit constraints.
3. Implement a storage adapter interface with a disabled-by-default configuration and a private provider implementation.
4. Implement scoped repository commands and authenticated Event Core routes.
5. Add exact Local Admin proxy allowlist entries and record-panel attachment UI.
6. Add quarantine/scanning and cleanup worker only after the operational runtime is selected.
7. Perform security and end-to-end verification in staging before enabling production use.

Until step 1 is decided, keep the Files capability unavailable. This is intentional fail-closed behavior, not a partially working upload feature.
