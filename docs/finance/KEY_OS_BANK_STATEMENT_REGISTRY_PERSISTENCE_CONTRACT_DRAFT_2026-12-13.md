# KEY OS — bank statement registry persistence contract draft

**Version:** 0.1  
**Date:** 2026-12-13  
**Status:** DESIGN + PURE TRANSACTION PLAN / NOT APPROVED FOR DB PERSISTENCE  
**Work package:** WP-0.4cj

## 1. Scope

This package defines the transaction boundary for persisting the statement registry proposed in WP-0.4ci. It does not activate a repository writer or apply a schema change. The SQL is deliberately stored as a non-runnable `.sql.draft` artifact outside the migration sequence.

The canonical money facts remain exclusively in `key_finance_movements`. Statement imports and lines are source evidence; provenance events link evidence to an existing movement but do not reconcile or mutate it.

## 2. Source artifacts

- `src/tochka-statement-registry-persistence-contract.mjs`: pure transaction-plan builder; no pool, client, SQL or database dependency.
- `sql/drafts/080_tochka_statement_registry.sql.draft`: proposed tables, constraints and append-only guards; not a migration and must not be applied.
- `src/tochka-statement-registry-contract.mjs`: validated metadata builder from WP-0.4ci; now requires a fingerprint key version.
- `tests/tochka-statement-registry-persistence-contract.test.mjs`: authored contract tests, not run.

## 3. Atomic import transaction

A future repository writer must perform the following sequence in one PostgreSQL transaction:

1. Acquire transaction-scoped advisory locks in deterministic sorted order for the account identity and statement identity.
2. Find an existing import by provider, canonical account, fingerprint-key version and provider statement fingerprint.
3. If an existing row has the same original artifact SHA-256, return its existing batch and lines with no writes.
4. If the digest differs or cannot be verified, return an identity conflict. Never update the original row, overwrite the archive or silently create a second canonical batch for the same identity.
5. Otherwise insert the immutable batch row.
6. Insert all statement-line occurrences.
7. Insert account-scoped transaction observation rows. Repeated transaction fingerprints in overlapping statements are retained as additional observations; they do not create cash movements.
8. Insert candidate provenance events only for exact movement candidates returned by the existing read-only matcher. Candidate is not confirmation.
9. Commit. Any failure rolls back every database insert; the already archived original remains available for an idempotent retry.

No `key_finance_movements` INSERT/UPDATE, no reconciliation command, no payment API and no mutation of an existing movement are permitted in this transaction.

## 4. Idempotency and concurrency

- Batch identity is provider + canonical account + fingerprint-key version + provider statement fingerprint.
- The original artifact digest is compared on every identity replay.
- Database unique constraints remain the final race guard; advisory locks serialize cooperating import attempts and account-scoped observation updates.
- Lock keys are sorted before acquisition to avoid lock-order deadlocks.
- The repository must not use `ON CONFLICT DO UPDATE` for any immutable registry row.
- A uniqueness race is resolved by re-reading the winning row and applying the same digest comparison.
- A same-digest retry is a read-only replay. A different/unverifiable digest is a hard conflict.
- A partially inserted batch is impossible after transaction rollback. The archive object is not deleted as compensation.

## 5. Provenance semantics

The SQL draft allows multiple provenance events per line and per movement because the owner has not approved one-to-one, one-to-many or many-to-one cardinality. A candidate event is only a suggested link. A confirmed provenance event requires an evidence reference and an explicit actor; it still does not change `key_finance_movements.reconciliation_status`.

Rejected and superseding decisions are new events, not updates. No event is automatically confirmed merely because the source identity or amount matches.

## 6. Fingerprint key versioning

The metadata builder now requires `fingerprintKeyVersion` and passes it to the injected fingerprint function. The registry records that version alongside keyed fingerprints.

This is not a complete key-rotation solution. Before persistence, the owner/security team must approve key storage, rotation, retention of old HMAC keys, cross-version duplicate detection and account identity continuity. A new HMAC key can produce a different fingerprint for the same provider identifier; the schema therefore scopes uniqueness by key version and does not pretend cross-version identity is solved.

## 7. SQL draft boundary

The SQL draft proposes four append-only record sets:
- statement import batches;
- statement-line occurrences;
- account-scoped transaction identity observations;
- statement-line-to-movement provenance decisions.

It references the existing canonical finance account and movement tables with `ON DELETE RESTRICT`, adds immutable update/delete/truncate guards, and deliberately avoids cardinality uniqueness constraints on provenance. It does not modify any existing finance table or historical movement.

The draft is not part of the migration runner and has not been applied. Do not rename it to a migration or execute it before owner/security approval and an explicitly authorized DB implementation stage.

## 8. Open gates

1. HMAC key lifecycle, version retention and cross-version identity strategy.
2. Final mapping of the single Tochka account to canonical `key_finance_accounts.account_ref`.
3. Import/review permissions and service-principal audit identity.
4. Provenance cardinality and split/aggregate handling.
5. Retention, archive conflict quarantine and data residency.
6. Evidence standard for confirmed provenance and its relationship to the existing reconciliation workflow.
7. Baseline duplicate/orphan diagnostics and migration rollback/recovery plan.

## 9. Verification status

Static source and documentation retrieval only. Tests are `AUTHORED / NOT_RUN`. No test command, GitHub Actions, database, migration, live bank API, object storage, HTTP endpoint, scheduler or deployment was invoked. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


### Integrity validation refinement

The persistence-plan builder now revalidates the full batch/line envelope rather than trusting a previously constructed object: provider/account/key-version consistency, archive key shape and digest, signed balances, statement period, line ordering, transaction fingerprint identity, dates, positive decimal amounts, currency/direction, UUID movement candidates, and the normalized line SHA-256 are checked again. It rejects actor mismatch and never accepts pre-confirmed provenance links. Candidate events are materialized as explicit `decision: candidate` plan entries only.


## Current-main draft-path and availability correction — 2026-12-24

The source-artifact path in §2 is stale. The path docs/finance/sql/drafts/080_tochka_statement_registry.sql.draft is not present in the current repository. The exact current-main artifact is:

- candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/deferred/pr154/drafts/080_tochka_statement_registry.sql.draft
- Blob: ad481320619e880462ca84d1e8dfd032484e091c
- Its first-line contract says DESIGN DRAFT ONLY / NOT A MIGRATION / DO NOT APPLY.

The file is under sql/deferred/pr154/drafts/, outside migration discovery and the active manifest 001–025. The pure persistence planner remains non-database code and returns persistenceEnabled=false; no runtime writer, repository, API, scheduler or bank connection is mounted. Current Finance remains source/schema primitives only and not mounted in Event Core/Local Admin.

The old INTERNAL_ONLY / NOT_RELEASE_READY label in §9 is historical. Current status is PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Tests remain AUTHORED / NOT_RUN; no database, migration, bank provider, object storage, runtime or deployment acceptance exists. No draft SQL or source file was moved or changed by this correction.
