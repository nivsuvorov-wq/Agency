# KEY OS — bank statement archive storage design

**Version:** 0.1  
**Date:** 2026-12-13  
**Status:** IMPLEMENTATION SCAFFOLD / STORAGE OWNER APPROVAL REQUIRED / NOT ENABLED IN DEPLOYMENT  
**Scope:** First Tochka Bank account; provider-neutral storage boundary for later bank expansion.

## 1. Purpose and invariants

The archive stores the original bank statement response as evidence for management accounting and reconciliation. It is not a payment system, a financial ledger, or a replacement for canonical KEY OS movements.

- Bank remains the only payment execution layer.
- Archived source evidence is immutable from the application interface.
- A statement artifact never creates, edits, reconciles, reverses or deletes a canonical financial movement.
- A parsed transaction is an import candidate until separately matched and reviewed.
- Raw statement data is sensitive financial information and must never be copied into Git, fixtures, logs, analytics events or client-visible URLs.
- A statement batch/line metadata registry and append-only line-to-movement provenance remain separate future schema work; no database persistence is implemented here.

## 2. Source-level scaffold

Added apps/event-core/server/src/tochka-statement-archive-storage.mjs in the isolated Event Core candidate.

The adapter:
- is disabled by default;
- accepts only bounded JSON bytes (20 MiB maximum);
- derives an opaque object key from SHA-256 digests of the provider account ID and statement ID;
- uses a dedicated private prefix key-os/private/bank-statements/tochka/;
- requests server-side encryption (AES256) and a conditional create-only write (IfNoneMatch: *);
- stores SHA-256 content digest and opaque provider/account/statement digests in object metadata;
- exposes only put, head and server-side read operations;
- exposes no list, public/presigned URL, delete or overwrite method;
- does not create database rows or finance movements.

The Event Core runtime composes the adapter as bankIntegrations.tochkaStatementArchive, disabled unless a deployment explicitly injects a configured storage adapter. No bucket, credentials or storage SDK are configured by this change.

## 3. Deployment security requirements

Before enabling storage, owner and security review must approve:
1. Provider/region and data-residency location for the private bucket.
2. Encryption policy (SSE-S3 or KMS-managed key) and key rotation/ownership.
3. Bucket Block Public Access, no public ACL/policy, TLS-only transport and least-privilege application role.
4. Deny application-principal DeleteObject, version deletion and unconditional overwrite. Conditional writes are an additional guard, not a substitute for IAM policy or Object Lock where required.
5. Versioning/Object Lock and retention schedule based on legal/accounting requirements; do not invent a retention period in code.
6. Backup, recovery, access audit and incident-response ownership.
7. Separation between bank API credentials and object-storage credentials.
8. No storage access from browser clients; no signed URLs for raw statements.

## 4. Idempotency and provenance

The deterministic object key makes the same account/statement identity target the same artifact location. Conditional creation prevents silent replacement. A precondition conflict must be treated as an existing-artifact review case; a future ingestion service must compare stored content digest and metadata before deciding whether the import is an exact duplicate or a provider identity collision. It must not overwrite the original artifact.

The content SHA-256 is integrity metadata, not proof of bank authenticity. Authenticity derives from the authenticated provider channel and must be recorded separately in the future import manifest.

Future append-only metadata must include at least provider, configured account reference, statement ID, requested period, statement currency, opening/closing balances, source content digest, storage key, imported-at timestamp, parser/adapter version, actor or service principal, and import outcome. Statement lines need stable provider transaction IDs, line-level digest/fingerprint, booking date, value date, amount, amountNat, currency, direction and source evidence reference. Do not duplicate raw counterparty/purpose fields into broad logs.

## 5. Integration sequence

1. Configure and security-review a private bucket and restricted server-side SDK.
2. Implement the exact Tochka API transport and preserve original response bytes before parsing.
3. Store the raw artifact with conditional create-only semantics.
4. Create append-only import-batch/statement-line metadata only after owner-approved schema and migration.
5. Normalize rows through the Tochka adapter.
6. Match only exact stable identities automatically; ambiguous candidates remain for review.
7. Link a statement line to an existing or separately created canonical movement through append-only provenance; reconciliation remains its own one-way audited action.
8. Expose archive and reconciliation coverage in CFO journal without treating the archive as a cash movement.

## 6. Explicit non-goals

No DB schema, migration, import endpoint, upload UI, scheduled poller, API credentials, JWT lifecycle, bank API request, real statement file, object bucket, live storage client, movement mutation, reconciliation mutation, payment execution or deployment is included in this source scaffold.

Tests are authored / NOT_RUN. The product remains PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY.
