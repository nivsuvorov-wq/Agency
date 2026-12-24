# KEY OS — contact identity review spike

**Status:** INTERNAL_ONLY / isolated proof / no CRM runtime wiring.

A matching normalized phone or email is evidence for manual review, not proof of identity. A new enquiry is never silently attached to an existing contact and contacts are never automatically merged.

## Included

- Separate contact-point records for phone and email; multiple contacts may share an identifier.
- Every intake creates a new provisional contact and lead.
- Phone/email collisions create a durable review case with all matching contacts and matched key types.
- Submission and identity keys are serialized with transaction-scoped advisory locks.
- Normalization functions are injected; no national phone-number normalization policy is silently selected.
- Raw lead metadata and review summaries do not copy names, phone numbers or email values.
- Exact duplicate provider submissions replay the original lead/review case.
- A pure, read-only preflight summarizer groups legacy contact rows by injected application normalizers and returns only contact IDs and counts.
- Synthetic PostgreSQL acceptance demonstrates why preflight is needed: legacy SQL uniqueness can admit phone/email variants that the application normalizer treats as equal.

## Preflight limitations

The preflight in this package is an in-memory summarizer, not an operational database scanner. It does not connect to or query a live database, paginate or snapshot production rows, write reports to storage, or modify contacts/indexes. The PostgreSQL test uses a synthetic copy of the legacy table shape. A future operational runner must use a read-only database role, a consistent snapshot, bounded batching, access controls and a reviewed report-retention policy before it is pointed at any real client data.

## Deliberate boundaries

- No contact merge/unmerge command; survivor selection, relationship reassignment and compensating rollback remain open.
- No review queue route/UI; reviewer permissions and minimum visible fields remain open.
- No backfill, index changes, writer cutover, production migration, CRM runtime, real client data or deployment.
- The package does not modify the canonical candidate source tree or checksum-controlled release archive.

See [DESIGN.md](./DESIGN.md) for the model, transaction contract and unresolved gates.

## Run

```sh
npm ci
npm test
KEY_OS_TEST_DATABASE_URL=postgres://... KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1 npm run test:postgres
```

PostgreSQL acceptance refuses to run without an explicit disposable database URL and destructive-test opt-in.


## Current repository and canonical-main boundary — 2026-12-24 (G161)

The INTERNAL_ONLY label above describes this isolated technical proof's purpose and lack of production approval; it does not describe repository visibility. The repository is PUBLIC and the product is INTERNAL_PRODUCT / NOT_PRODUCTION_READY. This package remains a standalone spike and is not composed into the canonical CRM runtime. Its test normalizer, contact-point schema and migration/cutover proposal are not approved production contracts. Current contact identity behavior and the split-writer inconsistency must be read from the Main Implementation Catalog and Release Control; no production migration, index retirement, merge, route or data backfill is authorized. Keep this package and its tests as provenance; do not execute against real client data.
